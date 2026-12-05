import{createHash}from'node:crypto';
import{readFile,readdir}from'node:fs/promises';
const key=id=>'approved-view-'+createHash('sha256').update(String(id)).digest('hex');
const records=data=>data.rows.map(row=>Object.fromEntries(data.schema.map((field,index)=>[field.name,row[index]])));
const metadata=(name,data)=>({name,columns:data.schema.map(field=>({name:field.name,type:({number:'DOUBLE',boolean:'BOOLEAN'})[field.type]||'VARCHAR'})),row_count:data.rowCount,sample_rows:records({...data,rows:data.rows.slice(0,50)}),source_type:'upload',source_filename:data.name,content_hash:data.version});

/** Per-workspace data/view projection. Native session logs own the conversation. */
export function createApprovedDataAdapter({store,journal}){
  const load=async id=>await journal.get(key(id))||{id:key(id),viewId:id,title:'Untitled analysis',revision:0,aliases:{},createdAt:new Date().toISOString()};
  async function save(view){await journal.put(view);return view;}
  async function bindTable(name,version,viewId){const view=await load(viewId);view.aliases[name]=version;await save(view);}
  async function dispatch({path,method='GET',body={},viewId,form}){
    if(path==='/api/app-config')return{APP_NAME:'Sina',IDENTITY:{type:'local',id:'dsh-native'},WORKSPACE_BACKEND:'local',IS_LOCAL_MODE:false,DISABLE_CUSTOM_MODELS:true,DISABLE_DATA_CONNECTORS:true};
    if(path==='/api/sessions/list'){
      const sessions=[];for(const id of await journal.listIds('approved-view-')){const view=await journal.get(id);if(!view.deletedAt)sessions.push({id:view.viewId,display_name:view.title,created_at:view.createdAt,saved_at:view.savedAt||view.createdAt});}return{sessions};
    }
    if(path==='/api/sessions/examples')return{examples:[]};
    if(path==='/api/connectors')return{connectors:[]};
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
      await save({...view,state,revision:view.revision+1});return{state};
    }
    if(path==='/api/sessions/save'){
      if(!body.id||!body.state||typeof body.state!=='object')throw new Error('Invalid analytical view state.');
      const view=await load(body.id);
      if(view.deletedAt)throw new Error('This analytical session was deleted.');
      if(body.base_revision!==undefined&&body.base_revision!==view.revision)throw new Error('This analytical view changed; reload it before saving.');
      const state=structuredClone(body.state);
      // Model configuration is supplied by DSH, never persisted from the view.
      delete state.globalModels;delete state.models;delete state.serverConfig;
      await save({...view,state,revision:view.revision+1,savedAt:new Date().toISOString(),title:state.activeWorkspace?.displayName||view.title});
      return{revision:view.revision+1};
    }
    if(path==='/api/sessions/delete'){
      if(typeof body.id!=='string'||!body.id)throw new Error('A session identity is required.');
      const view=await load(body.id);
      await save({id:view.id,viewId:view.viewId,title:view.title,revision:view.revision+1,aliases:{},createdAt:view.createdAt,deletedAt:new Date().toISOString()});
      return{deleted:true};
    }
    if(path==='/api/sessions/load'){const view=await load(body.id);if(!view.state||view.deletedAt)throw new Error('Analytical view was not found.');return{state:view.state,revision:view.revision,read_only:false};}
    if(path==='/api/sessions/update-meta'){const view=await load(body.id);await save({...view,title:body.display_name||view.title});return{status:'success'};}
    if(!viewId)throw new Error('An analytical view identity is required.');
    // Table data lives in the table catalog; a fresh native view has no auxiliary files.
    if(path==='/api/workspace/files'){
      if(method!=='GET')throw new Error('This file must be imported as a data table; no file was stored.');
      return{files:[]};
    }
    if(path==='/api/sina-native/bind-table'){await store.readDataset(body.version);await bindTable(body.name,body.version,viewId);return{linked:true};}
    if(path==='/api/tables/create-table'){
      if(!form?.table_name)throw new Error('A table name is required.');
      let data;
      if(Array.isArray(form.rows)){
        const columns=form.columns||Object.keys(form.rows[0]||{});
        data=await store.importRows({name:form.source_name||form.name||form.table_name,columns,rows:form.rows.map(row=>columns.map(column=>row[column]??null))});
      }else if(typeof form.text==='string')data=await store.importCsv({text:form.text,name:form.name||form.table_name});
      else throw new Error('The uploaded table contains no data.');
      await bindTable(form.table_name,data.version,viewId);
      return{table_name:form.table_name,row_count:data.rowCount};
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
      if(body.base_revision!==undefined&&body.base_revision!==view.revision)throw new Error('This analytical view changed; reload it before saving.');
      const revision=view.revision+1;
      await save({...view,chartEdits:charts,revision});return{saved:true,revision};
    }
    if(path==='/api/tables/list-tables'){
      const tables=[];for(const[name,version]of Object.entries(view.aliases))tables.push(metadata(name,await store.readDataset(version)));return{tables};
    }
    if(['/api/tables/sample-table','/api/tables/get-table'].includes(path)){
      const name=body.table||body.table_name;const version=view.aliases[name];if(!version)throw new Error('Dataset is not linked to this analytical view.');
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
