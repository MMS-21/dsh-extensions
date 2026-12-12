import {createDatasetStore} from './dataset-store.mjs';
import {createHash} from 'node:crypto';

const idPattern=/^(chart|report)-[a-f0-9]{64}$/;
const forbidden=()=>Object.assign(new Error('The source or artifact is not available in this workspace.'),{code:'NOT_FOUND_OR_FORBIDDEN'});
const excerpt=(value,max)=>typeof value==='string'&&value.length>max?value.slice(0,max)+'…':value;

export async function readArtifactEvidence(registry,{destination,source,ids},signal){
 if(typeof destination!=='string'||!destination||typeof source!=='string'||!source||
    !Array.isArray(ids)||!ids.length||ids.length>4||new Set(ids).size!==ids.length||
    ids.some(id=>typeof id!=='string'||!idPattern.test(id)))throw new Error('Enter one to four exact chart or report IDs.');
 function scope(){
  signal?.throwIfAborted();
  const rows=registry.list();
  const target=rows.filter(row=>row.sessionIds.includes(destination));
  const origin=rows.filter(row=>row.sessionIds.includes(source));
  if(target.length!==1||origin.length!==1||target[0].id!==origin[0].id||target[0].path!==origin[0].path)throw forbidden();
  return target[0];
 }
 const workspace=scope();
 const store=createDatasetStore({workspaceId:workspace.id,workspacePath:workspace.path,
  ownsLegacyReportSession:id=>id===source&&scope().id===workspace.id});
 const result=[];
 for(const id of ids){
  if(id.startsWith('report-')){
   const report=await store.readReport(id);
   if(report.origin.sessionId!==source)throw forbidden();
   result.push({kind:'report',id,sessionId:source,title:report.title,format:report.contentFormat??'markdown',
    revision:createHash('sha256').update(report.content).digest('hex'),text:excerpt(report.content,2400),partial:report.content.length>2400});
  }else{
   const {artifact,preview}=await store.readChart(id,12);
   if(artifact.origin?.sessionId!==source)throw forbidden();
   const axes=artifact.chartSpec?.encodings??artifact.encoding??{};
   const names=[...new Set(Object.values(axes).map(value=>typeof value==='string'?value:value?.field))].filter(Boolean);
   const indexes=preview.schema.map(({name},index)=>names.includes(name)?index:-1).filter(index=>index>=0).slice(0,8);
   if(!indexes.length)throw new Error('This chart has no recognizable saved evidence fields.');
   const cells=preview.rows.map(row=>indexes.map(index=>row[index]));
   result.push({kind:'chart',id,sessionId:source,title:artifact.title,datasetVersion:artifact.dataset.version,
    columns:indexes.map(index=>preview.schema[index].name),rows:cells.map(row=>row.map(value=>excerpt(value,120))),rowCount:preview.rowCount,
    partial:preview.rowCount>cells.length||indexes.length<names.length||cells.some(row=>row.some(value=>typeof value==='string'&&value.length>120))});
  }
  const latest=scope();
  if(latest.id!==workspace.id||latest.path!==workspace.path)throw forbidden();
 }
 if(JSON.stringify(result).length>16000)throw new Error('Saved evidence is too large; review fewer artifacts.');
 return result;
}

// A registered Fetch callback has no principal. Verify owner-only dispatch on an
// inert route before enabling an evidence handler; unsupported hosts fail closed.
export async function qualifyArtifactOwnerRoute(connection){
 if(typeof connection.createSharedFetchHandler!=='function')return false;
 const path=`/api/sina-native/artifact-owner-probe-${crypto.randomUUID()}`;
 let invoked=false,stop;
 try{
  stop=connection.fetch.register({path,methods:['POST'],requestBody:'buffered',fetch(){invoked=true;return new Response(null,{status:204});}});
  const handler=connection.createSharedFetchHandler('/api');
  const request=()=>new Request(`http://localhost${path}`,{method:'POST'});
  const denied=await handler.fetch(request(),{principal:{kind:'sina-evidence-untrusted-probe'}});
  if(denied.status!==403||invoked)return false;
  const allowed=await handler.fetch(request(),{principal:{kind:'owner'}});
  return allowed.status===204&&invoked;
 }catch{return false;}finally{stop?.();}
}
