import { createConnectorProposals } from './connector-proposals.mjs';
import { createRatePlans } from './rate-plan.mjs';
import { createConnectorLoadPlans } from './connector-load-plan.mjs';
import { createConnectorRegistry } from './connector-registry.mjs';
import{createHash}from'node:crypto';
import{readFile,readdir}from'node:fs/promises';
import { importPostgresTable, listPostgresTables } from './postgres-connector.mjs';
const key=id=>'approved-view-'+createHash('sha256').update(String(id)).digest('hex');
const records=data=>data.rows.map(row=>Object.fromEntries(data.schema.map((field,index)=>[field.name,row[index]])));
const metadata=(name,data)=>({name,columns:data.schema.map(field=>({name:field.name,type:({number:'DOUBLE',boolean:'BOOLEAN'})[field.type]||'VARCHAR'})),row_count:data.rowCount,sample_rows:records({...data,rows:data.rows.slice(0,50)}),source_type:'upload',source_filename:data.name,content_hash:data.version});

/** Per-workspace data/view projection. Native session logs own the conversation. */
export function createApprovedDataAdapter({store,journal,threadStore}){
  const connectorProposals = createConnectorProposals({store,journal});
  const ratePlans = createRatePlans({store,journal});
  const loadPlans = createConnectorLoadPlans({store,journal});
  const connectors = createConnectorRegistry({store,journal});
  const empty=id=>({id:key(id),viewId:id,title:'Untitled analysis',revision:0,aliases:{},createdAt:new Date().toISOString()});
  const load=async id=>await journal.get(key(id))||empty(id);
  async function updateView(id,apply,expectedRevision,bumpRevision=false,requireExplicitRevision=false){
    if(typeof journal.update!=='function')throw new Error('Workspace journal does not provide atomic view updates.');
    const canonical=await threadStore?.read();
    if(canonical?.migration.state==='complete'&&!canonical.migration.legacyMode&&(expectedRevision===undefined||requireExplicitRevision))
      throw Object.assign(new Error('Approved-view writes require the loaded base_revision after thread-state activation.'),{code:'CONFLICT'});
    return journal.update(key(id),current=>{
      const base=current||empty(id);
      if(expectedRevision!==undefined&&base.revision!==expectedRevision)throw Object.assign(new Error('This analytical view changed; reload it before saving.'),{code:'CONFLICT'});
      const next=apply(structuredClone(base));
      return {...next,id:key(id),viewId:id,revision:bumpRevision?base.revision+1:base.revision};
    });
  }
  async function bindTable(name,version,viewId,expectedRevision){
    return updateView(viewId,current=>({...current,aliases:{...current.aliases,[name]:version}}),expectedRevision,true);
  }
  const reportUpdates = new Map();
  async function updateRichReport(id, apply) {
    if (typeof journal.update === 'function') return journal.update(id, apply);
    const pending = (reportUpdates.get(id) || Promise.resolve()).catch(() => {}).then(async () => {
      const saved = apply(await journal.get(id));
      await journal.put(saved);
      return saved;
    });
    reportUpdates.set(id, pending);
    try { return await pending; }
    finally { if (reportUpdates.get(id) === pending) reportUpdates.delete(id); }
  }
  async function dispatch({path,method='GET',body={},viewId,form}){
    if(path==='/api/app-config')return{APP_NAME:'Sina',IDENTITY:{type:'local',id:'dsh-native'},WORKSPACE_BACKEND:'local',IS_LOCAL_MODE:false,DISABLE_CUSTOM_MODELS:true,DISABLE_DATA_CONNECTORS:true};
    if(path==='/api/sessions/list'){
      const sessions=[];for(const id of await journal.listIds('approved-view-')){const view=await journal.get(id);if(!view.deletedAt)sessions.push({id:view.viewId,display_name:view.title,created_at:view.createdAt,saved_at:view.savedAt||view.createdAt});}return{sessions};
    }
    if(path==='/api/sessions/examples')return{examples:[]};
    if(path==='/api/sina-native/connection-proposal'&&method==='POST')return connectorProposals.dispatch(viewId,body);
    if(path==='/api/sina-native/rate-plan'&&method==='POST')return ratePlans.dispatch(viewId,body);
    if(path==='/api/sina-native/load-plan'&&method==='POST')return loadPlans.dispatch(viewId,body);
    if(path==='/api/sina-native/workflows'&&method==='GET')return {workflows:await store.listWorkflows()};
    if(path==='/api/sina-native/workflow-history'&&method==='POST'){
      const workflow=await store.readWorkflow(body.id);
      return {workflow,runs:await store.listWorkflowRuns(body.id)};
    }
    if(path==='/api/connectors')return{connectors:[]};
    if (method === 'POST' && viewId?.startsWith('connected-data-')) {
      if (path === '/api/sina-native/connector') return connectors(body.action,body);
      if (path === '/api/sina-native/postgres-tables') return listPostgresTables(body.service);
      if (path === '/api/sina-native/postgres-import') return importPostgresTable(store, body.service, body.schema, body.name);
    }
    if(path==='/api/sina-native/dataset-inventory'&&method==='GET'){
      return {datasets:(await store.list()).filter(row=>row.current).map(({name,version,rowCount,schema,sourceFile,sourcePath,calculated})=>({name,version,rowCount,columnCount:schema.length,...(calculated?{calculated:true}:{}),...(sourceFile?{sourceFile}:{}),...(sourcePath?{sourcePath}:{})}))};
    }
    if(path==='/api/sina-native/workspace-files'&&method==='POST')return store.listFiles(body.path??'.');
    if(path==='/api/sina-native/create-folder'&&method==='POST')return store.createFolder(body.parent??'.',body.name);
    if(path==='/api/sina-native/dataset-preview'&&method==='POST'){
      const data=await store.readDataset(body.version,true);
      const rows=data.rows.slice(0,50);
      return {app:{title:data.name,columns:data.schema.map(field=>field.name)},rowCount:data.rowCount,rows,
        lineage:{...data.lineage, version:data.version, ...(data.sourcePath || data.sourceFile ? {source:data.sourcePath || data.sourceFile} : {})},
        table:{...metadata(`sina_saved_${data.version}`,data),original_name:data.name,source_filename:data.sourceFile}};
    }
    if (path === '/api/sina-native/report-editor' && method === 'POST') {
      const report = await store.readReport(body.id);
      const id = 'rich-' + report.id;
      if (body.action === 'read') {
        const saved = await journal.get(id);
        return { content: saved?.content ?? null, revision: saved?.revision ?? null };
      }
      if (body.action !== 'save' || typeof body.content !== 'string' || !body.content.trim() ||
        Buffer.byteLength(body.content) > 500000 || !(body.revision === null ||
          (typeof body.revision === 'string' && /^[a-f0-9]{64}$/.test(body.revision))))
        throw new Error('Invalid report edit.');
      const apply = current => {
        if ((current?.revision ?? null) !== body.revision) throw new Error('This report changed. Reopen it before saving.');
        return { id, content: body.content, revision: createHash('sha256').update(body.content).digest('hex') };
      };
      const saved = await updateRichReport(id, apply);
      return { revision: saved.revision };
    }
    if(path==='/api/sina-native/app-query'&&method==='POST')return store.queryReactApp(body.id,body.query);
    if(path==='/api/sina-native/dataset-app'&&method==='POST')return store.readApp(body.id);
    if(path==='/api/sina-native/example-archive'){
      if(!/^demo_[a-z-]+\.zip$/.test(body.name||''))throw new Error('Invalid packaged example.');
      const bytes=await readFile(new URL('./approved/'+body.name,import.meta.url));
      return{base64:bytes.toString('base64')};
    }
    if(path==='/api/sessions/import'){
      if(!/^[a-f0-9]{64}$/.test(form?.sha256||'')||!form.workspace_id)throw new Error('A verified session archive is required.');
      const root=new URL('./approved/',import.meta.url);let example;
      for(const file of(await readdir(root)).filter(name=>/^demo_[a-z-]+\.json$/.test(name))){
        const candidate=JSON.parse(await readFile(new URL(file,root),'utf8'));
        if(candidate.sha256===form.sha256){example=candidate;break;}
      }
      if(!example)throw new Error('Only the packaged example archives are supported by this native import adapter.');
      const view=await load(form.workspace_id);
      for(const[name,table]of Object.entries(example.tables)){
        const imported=await store.importRows({name,columns:table.columns,rows:table.rows.map(row=>table.columns.map(column=>row[column]??null))});
        view.aliases[name]=imported.version;
      }
      const state=structuredClone(example.state);delete state.globalModels;
      const saved=await updateView(form.workspace_id,current=>({...current,aliases:{...current.aliases,...view.aliases},state}),form.base_revision??view.revision,true,form.base_revision===undefined);return{state,revision:saved.revision};
    }
    if(path==='/api/sessions/save'){
      if(!body.id||!body.state||typeof body.state!=='object')throw new Error('Invalid analytical view state.');
      const view=await load(body.id);
      if(view.deletedAt)throw new Error('This analytical session was deleted.');
      if(body.base_revision!==undefined&&body.base_revision!==view.revision)throw new Error('This analytical view changed; reload it before saving.');
      const state=structuredClone(body.state);
      // Model configuration is supplied by DSH, never persisted from the view.
      delete state.globalModels;delete state.models;delete state.serverConfig;
      const saved=await updateView(body.id,current=>({...current,state,savedAt:new Date().toISOString(),title:state.activeWorkspace?.displayName||current.title}),body.base_revision??view.revision,true,body.base_revision===undefined);
      return{revision:saved.revision};
    }
    if(path==='/api/sessions/delete'){
      if(typeof body.id!=='string'||!body.id)throw new Error('A session identity is required.');
      const view=await load(body.id);
      await updateView(body.id,current=>({id:current.id,viewId:current.viewId,title:current.title,aliases:{},createdAt:current.createdAt,deletedAt:new Date().toISOString()}),body.base_revision??view.revision,true,body.base_revision===undefined);
      return{deleted:true};
    }
    if(path==='/api/sessions/load'){const view=await load(body.id);if(!view.state||view.deletedAt)throw new Error('Analytical view was not found.');return{state:view.state,revision:view.revision,read_only:false};}
    if(path==='/api/sessions/update-meta'){const view=await load(body.id);const saved=await updateView(body.id,current=>({...current,title:body.display_name||current.title}),body.base_revision??view.revision,true,body.base_revision===undefined);return{status:'success',revision:saved.revision};}
    if(!viewId)throw new Error('An analytical view identity is required.');
    // Table data lives in the table catalog; a fresh native view has no auxiliary files.
    if(path==='/api/workspace/files'){
      if(method!=='GET')throw new Error('This file must be imported as a data table; no file was stored.');
      return{files:[]};
    }
    if(path==='/api/sina-native/bind-table'){await store.readDataset(body.version);const saved=await bindTable(body.name,body.version,viewId,body.base_revision);return{linked:true,revision:saved.revision};}
    if(path==='/api/tables/create-table'){
      if(!form?.table_name)throw new Error('A table name is required.');
      let data;
      if(Array.isArray(form.rows)){
        const columns=form.columns||Object.keys(form.rows[0]||{});
        data=await store.importRows({name:form.source_name||form.name||form.table_name,sourceFile:form.name||form.source_name,columns,rows:form.rows.map(row=>columns.map(column=>row[column]??null))});
      }else if(typeof form.text==='string')data=await store.importCsv({text:form.text,name:form.name||form.table_name});
      else throw new Error('The uploaded table contains no data.');
      const saved=await bindTable(form.table_name,data.version,viewId,form.base_revision);
      return{table_name:form.table_name,row_count:data.rowCount,revision:saved.revision};
    }
    const view=await load(viewId);
    if(path==='/api/sina-native/dataset-references'){
      const references=[];
      for(const[name,version]of Object.entries(view.aliases)){
        const data=await store.readDataset(version);references.push({name,version,schema:data.schema,rowCount:data.rowCount});
      }
      return{references,revision:view.revision};
    }
    if(path==='/api/sina-native/chart-edits'){
      if(method==='GET')return{charts:view.chartEdits||{},revision:view.revision};
      if(method!=='POST'||!body.charts||typeof body.charts!=='object'||Array.isArray(body.charts))throw new Error('Invalid chart edits.');
      const charts={};
      for(const [id,chart] of Object.entries(body.charts)){
        if(!id.startsWith('dsh:')||!chart||chart.id!==id||typeof chart.tableRef!=='string'||!chart.tableRef.startsWith('dsh:'))throw new Error('Only native DSH chart edits may be saved.');
        charts[id]=chart;
      }
      if(JSON.stringify(charts).length>256000)throw new Error('Chart edits exceed the native view limit.');
      const saved=await updateView(viewId,current=>({...current,chartEdits:charts}),body.base_revision??view.revision,true,body.base_revision===undefined);return{saved:true,revision:saved.revision};
    }
    if(path==='/api/tables/list-tables'){
      const tables=[];for(const[name,version]of Object.entries(view.aliases))tables.push(metadata(name,await store.readDataset(version)));return{tables};
    }
    if(['/api/tables/sample-table','/api/tables/get-table'].includes(path)){
      const name=body.table||body.table_name;const version=view.aliases[name]??(viewId?.startsWith('connected-data-')&&typeof name==='string'
        ? /^sina_saved_([a-f0-9]{64})$/.exec(name)?.[1] : undefined);if(!version)throw new Error('Dataset is not linked to this analytical view.');
      const data=await store.readDataset(version);const size=body.size??200;
      if(!Number.isSafeInteger(size)||size<1||size>10000)throw new Error('Invalid dataset page size.');
      return{...metadata(name,data),rows:records({...data,rows:data.rows.slice(0,size)})};
    }
    throw new Error(`Native Sina adapter is not connected for ${path}.`);
  }
  // Upstream autosave, upload and artifact callbacks can overlap. Preserve aliases
  // and revision checks as one ordered workspace transaction stream.
  let pending=Promise.resolve();
  const enqueue=work=>{const result=pending.then(work,work);pending=result.then(()=>{},()=>{});return result;};
  return{bindTable:(...args)=>enqueue(()=>bindTable(...args)),dispatch:request=>enqueue(()=>dispatch(request))};
}
