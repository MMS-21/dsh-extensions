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
  const initial=await adapter.dispatch({path:'/api/sina-native/chart-edits',viewId:'session-1'});
  assert.equal(initial.revision,0);
  const saved=await adapter.dispatch({path:'/api/sina-native/chart-edits',method:'POST',viewId:'session-1',body:{charts:{[chart.id]:chart},base_revision:initial.revision}});
  assert.equal(saved.revision,1);
  const reopened=createApprovedDataAdapter({store,journal});
  const loaded=await reopened.dispatch({path:'/api/sina-native/chart-edits',viewId:'session-1'});
  assert.deepEqual(loaded.charts[chart.id],chart);assert.equal(loaded.revision,1);
  await assert.rejects(reopened.dispatch({path:'/api/sina-native/chart-edits',method:'POST',viewId:'session-1',body:{charts:{[chart.id]:chart},base_revision:0}}),/changed/);
  await assert.rejects(reopened.dispatch({path:'/api/sina-native/chart-edits',method:'POST',viewId:'session-1',body:{charts:{bad:chart}}}),/native DSH chart/);
 }finally{await rm(root,{recursive:true,force:true});}
});
test('approved chat carries per-view revisions through autosave and chart-edit requests',async()=>{
 const entry=await readFile(new URL('../upstream/overrides/src/sina/entry.tsx',import.meta.url),'utf8');
 const client=await readFile(new URL('../native/approved-client-source.js',import.meta.url),'utf8');
 assert.match(entry,/base_revision:chartEditRevision/);
 assert.match(entry,/chartEditRevision=Number\.isSafeInteger\(result\.data\?\.revision\)/);
 assert.match(client,/const viewRevisions=new Map\(\)/);
 assert.match(client,/body\.base_revision=viewRevisions\.get\(revisionTarget\)/);
 assert.match(client,/if\(revisionedWrite&&revisionTarget&&!viewRevisions\.has\(revisionTarget\)\)/);
 assert.match(client,/path:'\/api\/sina-native\/dataset-references',viewId:revisionTarget/);
 assert.match(client,/body:\{name,version,base_revision:viewRevisions\.get\(context\.viewId\)\}/);
 assert.match(client,/if\(Number\.isSafeInteger\(datasets\.revision\)\)viewRevisions\.set\(activeView,datasets\.revision\)/);
 assert.match(client,/viewRevisions\.set\(responseView,data\.revision\)/);
 assert.match(client,/rpc\('resolveAnalysis',\{sessionId\}\)/);
 assert.match(client,/rpc\('resolveAnalysis',\{sessionId:source\.sessionId\}\)/);
 assert.match(client,/This native session has no resolved Sina analysis/);
 assert.match(client,/resolved\.canonical/);
 assert.match(client,/const hasOlder=allowance>0&&\(start>0\|\|session\.getSnapshot\(\)\.hasMore\)/);
 assert.match(client,/historyPages\+\+/);
 assert.match(client,/if\(start===0&&!session\.getSnapshot\(\)\.hasMore\)return/);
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
  const initial=await adapter.dispatch({path:'/api/sina-native/dataset-references',viewId:'one'});
  assert.equal(initial.revision,1);
  await adapter.dispatch({path:'/api/sessions/save',body:{id:'one',state:{globalModels:[{secret:'excluded'}],activeWorkspace:{displayName:'Sales'}},base_revision:initial.revision}});
  await assert.rejects(adapter.dispatch({path:'/api/sessions/save',body:{id:'one',state:{},base_revision:initial.revision}}),/changed/);
  const loaded=await adapter.dispatch({path:'/api/sessions/load',body:{id:'one'}});assert.equal(loaded.state.globalModels,undefined);assert.equal(loaded.revision,2);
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
  const current=await adapter.dispatch({path:'/api/sina-native/dataset-references',viewId:'one'});
  const saved=await Promise.allSettled([1,2].map(()=>adapter.dispatch({path:'/api/sessions/save',body:{id:'one',state:{},base_revision:current.revision}})));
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

test('Connected Data lists agent-created current versions and previews the exact selected dataset', async t => {
 const root=await mkdtemp(join(tmpdir(),'sina-connected-datasets-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const store=createDatasetStore({workspaceId:'workspace',workspacePath:root});
 const v1=await store.createData({tableName:'revenue',rows:[{month:'Jan',total:10}]});
 const v2=await store.updateData({version:v1.version,rows:[{month:'Jan',total:12}]});
 const adapter=createApprovedDataAdapter({store,journal:await store.journal()});
 const listed=await store.list();
 assert.deepEqual(listed,JSON.parse(JSON.stringify(listed)));
 const inventory=await adapter.dispatch({path:'/api/sina-native/dataset-inventory'});
 assert.deepEqual(inventory.datasets,[{name:'revenue',version:v2.version,rowCount:1,columnCount:2,calculated:true}]);
 const preview=await adapter.dispatch({path:'/api/sina-native/dataset-preview',method:'POST',body:{version:v1.version}});
 assert.deepEqual(preview.rows,[['Jan',10]]);
 assert.deepEqual(preview.app.columns,['month','total']);
 assert.equal(preview.table.original_name,'revenue');
 const getTable=viewId=>adapter.dispatch({path:'/api/tables/get-table',method:'POST',viewId,body:{table:preview.table.name}});
 assert.deepEqual((await getTable('connected-data-workspace')).rows,[{month:'Jan',total:10}]);
 await assert.rejects(getTable('analytical-view'),/not linked/);
 const outside=createDatasetStore({workspaceId:'different-workspace',workspacePath:root});
 const other=createApprovedDataAdapter({store:outside,journal:await outside.journal()});
 await assert.rejects(other.dispatch({path:'/api/sina-native/dataset-preview',method:'POST',body:{version:v1.version}}),/mismatch/);
});

test('Connected Data records a workspace source and can create folders without escaping the workspace', async t => {
 const root=await mkdtemp(join(tmpdir(),'sina-connected-files-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const {writeFile}=await import('node:fs/promises');
 const store=createDatasetStore({workspaceId:'workspace',workspacePath:root});
 const adapter=createApprovedDataAdapter({store,journal:await store.journal()});
 const request=(path,body)=>adapter.dispatch({path:'/api/sina-native/'+path,method:'POST',body});
 const folder=await request('create-folder',{parent:'.',name:'Churn project'});
 await writeFile(join(root,folder.path,'customers.csv'),'customer,churn\nA,yes\n');
 const imported=await store.importJson({sourcePath:join(folder.path,'customers.csv'),name:'Customers'});
 const {datasets}=await adapter.dispatch({path:'/api/sina-native/dataset-inventory'});
 assert.equal(datasets[0].version,imported.version);
 assert.equal(datasets[0].sourcePath,join(folder.path,'customers.csv'));
 const {items}=await request('workspace-files',{path:folder.path});
 assert.equal(items[0].path,datasets[0].sourcePath);
 await assert.rejects(request('create-folder',{parent:'..',name:'Escape'}),/active workspace/);
 await assert.rejects(request('create-folder',{parent:'.',name:'../Escape'}),/folder name/);
});

test('native rich-text report edits survive adapter reopen and reject stale saves', async t => {
 const root=await mkdtemp(join(tmpdir(),'sina-rich-report-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const store=createDatasetStore({workspaceId:'workspace',workspacePath:root});
 const journal=await store.journal();
 const {report}=await store.writeReport({sessionId:'session',title:'KPI report',content:'# Original'});
 const request=(body, adapter=createApprovedDataAdapter({store,journal}))=>adapter.dispatch({
   path:'/api/sina-native/report-editor',method:'POST',body:{id:report.id,...body}
 });
 assert.deepEqual(await request({action:'read'}),{content:null,revision:null});
 const content='<h1>Updated</h1><p><strong>Churn rate</strong></p>';
 const {revision}=await request({action:'save',content,revision:null});
 assert.deepEqual(await request({action:'read'}),{content,revision});
 await assert.rejects(request({action:'save',content:'<p>old</p>',revision:null}),/changed/);
 const readable = await store.readReport(report.id);
 assert.equal(readable.content,content);
 assert.equal(readable.contentFormat,'html');
 assert.equal((await journal.get(report.id)).content,'# Original');
 await assert.rejects(request({action:'read',id:'report-'+'0'.repeat(64)}),/not found/);
});


test('dataset preview exposes exact upstream versions and a recorded aggregation', async () => {
  const root = await mkdtemp(join(tmpdir(), 'sina-lineage-'));
  try {
    const store = createDatasetStore({ workspaceId: 'workspace', workspacePath: root });
    const adapter = createApprovedDataAdapter({ store, journal: await store.journal() });
    const source = await store.importRows({ name: 'sales', columns: ['region', 'revenue'], rows: [['Cairo', 12]], connection: 'demo/public.sales' });
    const derived = await store.aggregate(source.version, { groupBy: 'region', value: 'revenue', operation: 'sum' });
    const preview = version => adapter.dispatch({ path: '/api/sina-native/dataset-preview', method: 'POST', body: { version } });
    assert.deepEqual((await preview(derived.version)).lineage, {
      kind: 'aggregate', version: derived.version, inputs: [source.version], calculation: 'sum · revenue · grouped by region',
    });
    assert.equal((await preview(source.version)).lineage.connection, 'demo/public.sales');
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('dataset preview exposes recorded Python and SQL as text', async () => {
  const root = await mkdtemp(join(tmpdir(), 'sina-code-lineage-'));
  try {
    const store = createDatasetStore({ workspaceId: 'workspace', workspacePath: root });
    const adapter = createApprovedDataAdapter({ store, journal: await store.journal() });
    const sql = 'SELECT revenue FROM public.sales LIMIT 100';
    const source = await store.importRows({ name: 'sales', columns: ['revenue'], rows: [[12]], loadSql: sql });
    const python = 'result = source.assign(revenue=source.revenue * 2)';
    const derived = await store.createData({ tableName: 'Doubled', rows: [{ revenue: 24 }], inputVersions: [source.version], pythonCode: python });
    const preview = version => adapter.dispatch({ path: '/api/sina-native/dataset-preview', method: 'POST', body: { version } });
    assert.deepEqual((await preview(source.version)).lineage.transformation, { language: 'sql', code: sql });
    const { lineage } = await preview(derived.version);
    assert.deepEqual(lineage.transformation, { language: 'python', code: python });
    assert.deepEqual(lineage.inputs, [source.version]);
  } finally { await rm(root, { recursive: true, force: true }); }
});
