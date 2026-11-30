import{test}from'node:test';import assert from'node:assert/strict';
import{mkdtemp,rm}from'node:fs/promises';import{tmpdir}from'node:os';import{join}from'node:path';
import{createDatasetStore}from'../native/dataset-store.mjs';import{createApprovedDataAdapter}from'../native/approved-data.mjs';
import{readFile}from'node:fs/promises';
import{createHash}from'node:crypto';
test('native chart edits survive reloading the analytical view',async()=>{
 const root=await mkdtemp(join(tmpdir(),'sina-chart-edits-'));
 try{
  const store=createDatasetStore({workspaceId:'workspace',workspacePath:root});
  const journal=await store.journal();
  const adapter=createApprovedDataAdapter({store,journal});
  const chart={id:'dsh:session-1:chart:c:chart',tableRef:'dsh:session-1:chart:c:table',chartType:'Bar Chart',title:'Edited title'};
  await adapter.dispatch({path:'/api/sina-native/chart-edits',method:'POST',viewId:'session-1',body:{charts:{[chart.id]:chart}}});
  const reopened=createApprovedDataAdapter({store,journal});
  assert.deepEqual((await reopened.dispatch({path:'/api/sina-native/chart-edits',viewId:'session-1'})).charts[chart.id],chart);
  await assert.rejects(reopened.dispatch({path:'/api/sina-native/chart-edits',method:'POST',viewId:'session-1',body:{charts:{bad:chart}}}),/native DSH chart/);
 }finally{await rm(root,{recursive:true,force:true});}
});
test('approved CSV uses native versions, isolates views and protects saved revisions',async()=>{
 const root=await mkdtemp(join(tmpdir(),'sina-approved-'));
 try{
  const store=createDatasetStore({workspaceId:'workspace',workspacePath:root});const journal=await store.journal();
  const adapter=createApprovedDataAdapter({store,journal});
  await adapter.dispatch({path:'/api/tables/create-table',viewId:'one',form:{table_name:'sales',name:'sales.csv',text:'region,revenue\nCairo,12'}});
  const result=await adapter.dispatch({path:'/api/tables/sample-table',viewId:'one',body:{table:'sales',size:2}});
  assert.deepEqual(result.rows,[{region:'Cairo',revenue:12}]);
  await assert.rejects(adapter.dispatch({path:'/api/tables/sample-table',viewId:'two',body:{table:'sales'}}),/not linked/);
  await adapter.dispatch({path:'/api/sessions/save',body:{id:'one',state:{globalModels:[{secret:'excluded'}],activeWorkspace:{displayName:'Sales'}},base_revision:0}});
  await assert.rejects(adapter.dispatch({path:'/api/sessions/save',body:{id:'one',state:{},base_revision:0}}),/changed/);
  const loaded=await adapter.dispatch({path:'/api/sessions/load',body:{id:'one'}});assert.equal(loaded.state.globalModels,undefined);assert.equal(loaded.revision,1);
 }finally{await rm(root,{recursive:true,force:true});}
});
test('all five upstream examples retain their tables and verified archive bytes',async()=>{
 const root=await mkdtemp(join(tmpdir(),'sina-approved-examples-'));
 try{
  const store=createDatasetStore({workspaceId:'workspace',workspacePath:root});
  const adapter=createApprovedDataAdapter({store,journal:await store.journal()});
  for(const name of ['stock-prices','gas-prices','global-energy','movies','unemployment']){
   const example=JSON.parse(await readFile(new URL(`../native/approved/demo_${name}.json`,import.meta.url),'utf8'));
   const archive=await adapter.dispatch({path:'/api/sina-native/example-archive',body:{name:`demo_${name}.zip`}});
   assert.equal(createHash('sha256').update(Buffer.from(archive.base64,'base64')).digest('hex'),example.sha256);
   await adapter.dispatch({path:'/api/sessions/import',form:{workspace_id:name,sha256:example.sha256}});
   const catalog=await adapter.dispatch({path:'/api/tables/list-tables',viewId:name});
   assert.equal(catalog.tables.length,Object.keys(example.tables).length);
   for(const table of catalog.tables)assert.equal(table.row_count,example.tables[table.name].rows.length);
  }
 }finally{await rm(root,{recursive:true,force:true});}
});
test('overlapping uploads and autosave preserve aliases and reject stale revisions',async()=>{
 const root=await mkdtemp(join(tmpdir(),'sina-approved-race-'));
 try{
  const store=createDatasetStore({workspaceId:'workspace',workspacePath:root});const adapter=createApprovedDataAdapter({store,journal:await store.journal()});
  await Promise.all(['first','second'].map(name=>adapter.dispatch({path:'/api/tables/create-table',viewId:'one',form:{table_name:name,text:'x,y\na,1',name:name+'.csv'}})));
  const saved=await Promise.allSettled([1,2].map(()=>adapter.dispatch({path:'/api/sessions/save',body:{id:'one',state:{},base_revision:0}})));
  assert.equal(saved.filter(result=>result.status==='fulfilled').length,1);
  const catalog=await adapter.dispatch({path:'/api/tables/list-tables',viewId:'one'});assert.deepEqual(catalog.tables.map(table=>table.name).sort(),['first','second']);
 }finally{await rm(root,{recursive:true,force:true});}
});
test('packaged stock example imports verified data without a Python runtime',async()=>{
 const root=await mkdtemp(join(tmpdir(),'sina-approved-demo-'));
 try{
  const store=createDatasetStore({workspaceId:'workspace',workspacePath:root});const journal=await store.journal();
  const adapter=createApprovedDataAdapter({store,journal});
  const example=JSON.parse(await readFile(new URL('../native/approved/demo_stock-prices.json',import.meta.url),'utf8'));
  const imported=await adapter.dispatch({path:'/api/sessions/import',form:{workspace_id:'demo',sha256:example.sha256}});
  assert.ok(imported.state.inputTables.length);
  const table=await adapter.dispatch({path:'/api/tables/sample-table',viewId:'demo',body:{table:'history',size:10}});
  assert.equal(table.rows.length,10);assert.equal(table.row_count,738);
  await assert.rejects(adapter.dispatch({path:'/api/sessions/import',form:{workspace_id:'other',sha256:'0'.repeat(64)}}),/Only the packaged/);
 }finally{await rm(root,{recursive:true,force:true});}
});
test('deleting an analytical session survives reload and stale autosave without deleting shared data',async()=>{
 const root=await mkdtemp(join(tmpdir(),'sina-delete-'));
 try{
  const store=createDatasetStore({workspaceId:'workspace',workspacePath:root});const journal=await store.journal();
  let adapter=createApprovedDataAdapter({store,journal});
  await adapter.dispatch({path:'/api/tables/create-table',viewId:'keep',form:{table_name:'sales',text:'x,y\na,1'}});
  await adapter.dispatch({path:'/api/sessions/save',body:{id:'remove',state:{activeWorkspace:{displayName:'Delete me'}},base_revision:0}});
  await adapter.dispatch({path:'/api/sessions/delete',body:{id:'remove'}});
  adapter=createApprovedDataAdapter({store,journal});
  assert.equal((await adapter.dispatch({path:'/api/sessions/list'})).sessions.some(session=>session.id==='remove'),false);
  await assert.rejects(adapter.dispatch({path:'/api/sessions/load',body:{id:'remove'}}),/not found/);
  await assert.rejects(adapter.dispatch({path:'/api/sessions/save',body:{id:'remove',state:{}}}),/deleted/);
  assert.equal((await adapter.dispatch({path:'/api/tables/list-tables',viewId:'keep'})).tables.length,1);
 }finally{await rm(root,{recursive:true,force:true});}
});
test('native uploads accept the upstream normalized table and never acknowledge an unstored file',async()=>{
 const root=await mkdtemp(join(tmpdir(),'sina-normalized-'));
 try{
  const store=createDatasetStore({workspaceId:'workspace',workspacePath:root});const adapter=createApprovedDataAdapter({store,journal:await store.journal()});
  await adapter.dispatch({path:'/api/tables/create-table',viewId:'one',form:{table_name:'sheet',source_name:'book.xlsx',columns:['Account','Amount'],rows:[{Account:'001',Amount:12},{Account:'002',Amount:null}]}});
  const table=await adapter.dispatch({path:'/api/tables/sample-table',viewId:'one',body:{table:'sheet'}});
  assert.deepEqual(table.rows,[{Account:'001',Amount:12},{Account:'002',Amount:null}]);
  await assert.rejects(adapter.dispatch({path:'/api/workspace/files',method:'POST',viewId:'one',form:{name:'unknown.bin',text:'bytes'}}),/no file was stored/);
 }finally{await rm(root,{recursive:true,force:true});}
});
