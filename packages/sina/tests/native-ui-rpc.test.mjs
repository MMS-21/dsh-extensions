import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { registerUiRpc } from '../native/ui-rpc.mjs';
import { openThreadStore } from '../native/thread-store.mjs';

async function fixture(t,sessionIds=['session-1'],options={}) {
  const root=await mkdtemp(join(tmpdir(),'sina-rpc-'));
  const routes=new Map();
  const stop=registerUiRpc({connection:{fetch:{register:route=>{routes.set(route.path,route);return()=>routes.delete(route.path);}}},
    workspaceRegistry:{get:id=>id==='workspace-1'?{id,path:root,sessionIds}:undefined}},options);
  t.after(stop);t.after(()=>rm(root,{recursive:true,force:true}));
  const call=async(method,args={})=>{
    const response=await routes.get(`/api/sina-native/${method}`).fetch(new Request(`http://localhost/api/sina-native/${method}`,{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'client-request',rpcId:'test',method:`sina-native/${method}`,payload:{args:{workspaceId:'workspace-1',...args}}})}));
    return (await response.json()).result;
  };
  call.root=root;return call;
}
test('UI upload, chart and reload use persisted data without a model call',async t=>{
  const call=await fixture(t);
  const imported=await call('upload',{name:'test.csv',text:'month,revenue\nJan,10\nFeb,20\n'});assert.equal(imported.ok,true);
  const chart=await call('chart',{version:imported.value.version,kind:'line',x:'month',y:'revenue',title:'Revenue'});assert.equal(chart.ok,true);
  assert.equal(chart.value.artifact.origin.kind,'manual');
  const loaded=await call('load');assert.equal(loaded.value.charts.length,1);assert.equal(loaded.value.datasets.length,1);
  const saved=await call('save',{analysis:{threads:[{sessionId:'session-1',title:'Thread 1'}],activeSessionId:'session-1'}});
  assert.equal(saved.ok,true);assert.equal(saved.value.revision,1);
  assert.equal((await call('load')).value.analysis.threads[0].sessionId,'session-1');
  const stale=await call('save',{expectedRevision:0,analysis:{threads:[],activeSessionId:null}});
  assert.equal(stale.ok,false);assert.equal(stale.error.code,'CONFLICT');
  assert.equal((await call('save',{expectedRevision:1,analysis:{threads:[{sessionId:'session-1',title:'Updated'}],activeSessionId:'session-1'}})).value.revision,2);
  assert.equal((await call('save',{analysis:{threads:[{sessionId:'foreign-session',title:'Other'}]}})).ok,false);
});
test('prompt journal entries cannot overwrite dataset files and remain workspace scoped',async t=>{
  const call=await fixture(t);
  const imported=await call('upload',{name:'test.csv',text:'x,y\na,1\n'});
  const operation={id:imported.value.version,workspaceId:'workspace-1',phase:'prepared'};
  assert.equal((await call('requestPut',{operation})).ok,true);
  assert.equal((await call('page',{version:imported.value.version})).value.rows[0][1],1);
  assert.deepEqual((await call('requestGet',{id:operation.id})).value,operation);
  assert.equal((await call('requestPut',{operation:{...operation,workspaceId:'other'}})).ok,false);
});
test('project chats isolate analyses and dataset links while legacy analysis is preserved',async t=>{
  const call=await fixture(t);
  await call('save',{analysis:{threads:[{sessionId:'session-1',title:'Legacy thread'}],activeSessionId:'session-1'}});
  const imported=await call('upload',{name:'sales.csv',text:'month,revenue\nJan,12\n'});
  const project=(await call('createProject',{title:'Sales',migrateLegacy:true})).value;
  const first=project.chats[0];assert.ok(project.datasetVersions.includes(imported.value.version));
  const initial=await call('load',{projectId:project.id,chatId:first.id});assert.equal(initial.value.analysis.threads[0].title,'Legacy thread');
  const chat=(await call('createChat',{targetProjectId:project.id,title:'Second chat'})).value;
  assert.equal((await call('load',{projectId:project.id,chatId:chat.id})).value.analysis,null);
  await call('save',{projectId:project.id,chatId:chat.id,analysis:{threads:[],activeSessionId:null}});
  assert.equal((await call('load',{projectId:project.id,chatId:first.id})).value.analysis.threads.length,1);
  assert.equal((await call('load',{projectId:'other',chatId:first.id})).ok,false);
});

test('analysis resolver follows authorized session identity and never falls back to workspace analysis',async t=>{
  const call=await fixture(t);
  await call('save',{analysis:{threads:[{sessionId:'session-1',title:'Legacy thread'}],activeSessionId:'session-1'}});
  await call('createProject',{title:'Project',migrateLegacy:true});
  const resolved=await call('resolveAnalysis',{sessionId:'session-1'});
  assert.equal(resolved.ok,true);
  assert.match(resolved.value.analysisKey,/^analysis-/);
  assert.equal(resolved.value.analysis.threads[0].title,'Legacy thread');
  assert.equal(typeof resolved.value.analysisId,'string');
  assert.equal((await call('save',{analysisKey:resolved.value.analysisKey,analysis:{threads:[],activeSessionId:null}})).ok,true);
  const rejected=await call('resolveAnalysis',{sessionId:'foreign'});
  assert.equal(rejected.ok,false);assert.equal(rejected.error.code,'NOT_FOUND_OR_FORBIDDEN');
});

test('unmapped authorized sessions resolve as unbound instead of inheriting the workspace-global graph',async t=>{
  const call=await fixture(t);
  await call('save',{analysis:{threads:[],activeSessionId:null}});
  const result=await call('resolveAnalysis',{sessionId:'session-1'});
  assert.equal(result.ok,true);
  assert.equal(result.value.status,'unbound');
  assert.equal(result.value.analysisKey,null);
  assert.equal(result.value.analysis,null);
});

test('canonical thread commands fail closed until migration is activated',async t=>{
  const call=await fixture(t);
  const read=await call('threadCommand',{command:'read',analysisId:'analysis-1'});
  assert.equal(read.ok,false);assert.equal(read.error.code,'UPGRADE_REQUIRED');
  const mutation=await call('threadCommand',{command:'patch',analysisId:'analysis-1',patch:{threads:[]}});
  assert.equal(mutation.ok,false);assert.equal(mutation.error.code,'UNAVAILABLE');
});

test('canonical UI resolution reads active mappings and blocks stale graph replacement',async t=>{
  const sessionIds=Array.from({length:25},(_,index)=>`session-${index+1}`);
  const call=await fixture(t,sessionIds);
  await call('save',{analysis:{threads:sessionIds.map((sessionId,index)=>({sessionId,title:`Legacy ${index+1}`})),activeSessionId:'session-1'}});
  const store=await openThreadStore({root:join(call.root,'.sina','datasets'),workspaceId:'workspace-1',
    assertLegacyWritersQuiesced:async()=>true,assertCompatibleClient:async()=>true,getAuthorizedSessionIds:async()=>sessionIds});
  try{
    await store.commitMigration({requestId:'migration-ui',principal:'test-user'});
    await store.activate({requestId:'activation-ui',principal:'test-user'});
  }finally{await store.dispose();}
  const resolved=await call('resolveAnalysis',{sessionId:'session-1'});
  assert.equal(resolved.ok,true);assert.equal(resolved.value.canonical,true);
  assert.equal(resolved.value.analysis.threads[0].title,'Legacy 1');
  const read=await call('threadCommand',{command:'read',analysisId:resolved.value.analysisId});
  assert.equal(read.ok,true);assert.equal(read.value.analysis.threads.length,20);assert.equal(read.value.analysis.threadCount,25);
  assert.ok(read.value.cursor);
  const page=await call('threadCommand',{command:'read',analysisId:resolved.value.analysisId,cursor:read.value.cursor});
  assert.equal(page.ok,true);assert.equal(page.value.analysis.threads.length,5);assert.equal(page.value.cursor,null);
  const expired=await call('threadCommand',{command:'read',analysisId:resolved.value.analysisId,cursor:read.value.cursor});
  assert.equal(expired.ok,false);assert.equal(expired.error.code,'CONFLICT');
  const stale=await call('save',{analysisKey:resolved.value.analysisKey,analysis:{threads:[],activeSessionId:null}});
  assert.equal(stale.ok,false);assert.equal(stale.error.code,'UPGRADE_REQUIRED');
  const missingViewRevision=await call('approved',{request:{path:'/api/sessions/save',method:'POST',body:{id:'canonical-view',state:{activeWorkspace:{displayName:'View'}}}}});
  assert.equal(missingViewRevision.ok,false);assert.equal(missingViewRevision.error.code,'CONFLICT');
  const savedView=await call('approved',{request:{path:'/api/sessions/save',method:'POST',body:{id:'canonical-view',state:{activeWorkspace:{displayName:'View'}},base_revision:0}}});
  assert.equal(savedView.ok,true);assert.equal(savedView.value.revision,1);
  const imported=await call('upload',{name:'canonical-view.csv',text:'value\n7\n'});
  const missingBindingRevision=await call('approved',{request:{path:'/api/sina-native/bind-table',method:'POST',viewId:'canonical-view',body:{name:'values',version:imported.value.version}}});
  assert.equal(missingBindingRevision.ok,false);assert.equal(missingBindingRevision.error.code,'CONFLICT');
  const bound=await call('approved',{request:{path:'/api/sina-native/bind-table',method:'POST',viewId:'canonical-view',body:{name:'values',version:imported.value.version,base_revision:1}}});
  assert.equal(bound.ok,true);assert.equal(bound.value.revision,2);
});

test('canonical thread metadata patches enforce trusted intent, CAS and durable retry receipts',async t=>{
  const authorizeThreadCommand=async({analysisId,action,args,currentRevision,expectedRevision})=>{
    if(args.requestId==='unapproved-request')return{principal:'fixture-user'};
    const digest=createHash('sha256').update(JSON.stringify({analysisId,targetAnalysisId:analysisId,action,args})).digest('hex');
    return{principal:'fixture-user',userIntent:{approved:true,authority:'dsh-user',principal:'fixture-user',analysisId,
      targetAnalysisId:analysisId,action,requestId:args.requestId,digest,revision:expectedRevision??currentRevision}};
  };
  const sessions=['session-1','session-2'];
  const call=await fixture(t,sessions,{authorizeThreadCommand});
  await call('save',{analysis:{threads:sessions.map((sessionId,index)=>({sessionId,title:`Thread ${index+1}`})),activeSessionId:'session-1'}});
  const store=await openThreadStore({root:join(call.root,'.sina','datasets'),workspaceId:'workspace-1',
    assertLegacyWritersQuiesced:async()=>true,assertCompatibleClient:async()=>true,getAuthorizedSessionIds:async()=>sessions});
  try{await store.commitMigration({requestId:'patch-migration',principal:'fixture'});await store.activate({requestId:'patch-activation',principal:'fixture'});}
  finally{await store.dispose();}
  const resolved=await call('resolveAnalysis',{sessionId:'session-1'});
  const initial=(await call('threadCommand',{command:'read',analysisId:resolved.value.analysisId})).value.revision;
  const denied=await call('threadCommand',{command:'patch',analysisId:resolved.value.analysisId,action:'rename',ids:['session-1'],title:'Must not save',
    requestId:'unapproved-request',expectedRevision:initial});
  assert.equal(denied.ok,false);assert.equal(denied.error.code,'CONFIRMATION_REQUIRED');
  const command={command:'patch',analysisId:resolved.value.analysisId,action:'rename',ids:['session-1'],title:'Renamed',
    requestId:'rename-thread-1',expectedRevision:initial};
  const renamed=await call('threadCommand',command);assert.equal(renamed.ok,true);assert.equal(renamed.value.revision,initial+1);
  const replay=await call('threadCommand',command);assert.equal(replay.ok,true);assert.equal(replay.value.revision,initial+1);
  const changedReplay=await call('threadCommand',{...command,title:'Different'});assert.equal(changedReplay.ok,false);assert.equal(changedReplay.error.code,'CONFLICT');
  const current=(await call('threadCommand',{command:'read',analysisId:resolved.value.analysisId})).value;
  assert.equal(current.analysis.threads.find(row=>row.sessionId==='session-1').title,'Renamed');
  const stale=await call('threadCommand',{command:'patch',analysisId:resolved.value.analysisId,action:'archive',ids:['session-2'],
    requestId:'stale-archive',expectedRevision:initial});
  assert.equal(stale.ok,false);assert.equal(stale.error.code,'CONFLICT');
  const foreign=await call('threadCommand',{command:'patch',analysisId:resolved.value.analysisId,action:'archive',ids:['foreign-session'],
    requestId:'foreign-archive',expectedRevision:current.revision});
  assert.equal(foreign.ok,false);assert.equal(foreign.error.code,'NOT_FOUND_OR_FORBIDDEN');
  const archived=await call('threadCommand',{command:'patch',analysisId:resolved.value.analysisId,action:'archive',ids:['session-2'],
    requestId:'archive-thread-2',expectedRevision:current.revision});
  assert.equal(archived.ok,true);assert.equal(archived.value.revision,current.revision+1);
  const archivedState=(await call('threadCommand',{command:'read',analysisId:resolved.value.analysisId})).value;
  assert.equal(archivedState.analysis.threads.find(row=>row.sessionId==='session-2').archived,true);
});

test('canonical resolver preserves an unstarted approved-view identity without inventing a session',async t=>{
  const call=await fixture(t);
  const saved=await call('approved',{request:{path:'/api/sessions/save',method:'POST',body:{id:'view-unstarted',state:{activeWorkspace:{displayName:'Unstarted'}}}}});
  assert.equal(saved.ok,true);
  const store=await openThreadStore({root:join(call.root,'.sina','datasets'),workspaceId:'workspace-1',
    assertLegacyWritersQuiesced:async()=>true,assertCompatibleClient:async()=>true,getAuthorizedSessionIds:async()=>['session-1']});
  try{
    await store.commitMigration({requestId:'view-migration',principal:'test-user'});
    await store.activate({requestId:'view-activation',principal:'test-user'});
  }finally{await store.dispose();}
  const result=await call('resolveAnalysis',{viewId:'view-unstarted'});
  assert.equal(result.ok,true);assert.equal(result.value.canonical,true);
  assert.equal(result.value.status,'unbound');assert.equal(result.value.viewBinding.sessionId,null);
  assert.deepEqual(result.value.analysis.threads,[]);
});

test('canonical project RPC reads and mutates the migrated project index with CAS and receipt deduplication',async t=>{
  const call=await fixture(t);
  const legacyProject=(await call('createProject',{title:'Legacy project'})).value;
  const imported=await call('upload',{name:'canonical-project.csv',text:'value\n1\n'});
  const store=await openThreadStore({root:join(call.root,'.sina','datasets'),workspaceId:'workspace-1',
    assertLegacyWritersQuiesced:async()=>true,assertCompatibleClient:async()=>true,getAuthorizedSessionIds:async()=>['session-1']});
  try{
    await store.commitMigration({requestId:'project-migration',principal:'fixture'});
    await store.activate({requestId:'project-activation',principal:'fixture'});
  }finally{await store.dispose();}
  const initial=await call('projectState');assert.equal(initial.ok,true);assert.equal(initial.value.canonical,true);assert.equal(initial.value.revision,2);
  const command={title:'Canonical project',expectedRevision:2,requestId:'create-canonical-project'};
  const created=await call('createProject',command);assert.equal(created.ok,true);assert.equal(created.value.canonicalRevision,3);
  const replay=await call('createProject',command);assert.equal(replay.ok,true);assert.equal(replay.value.id,created.value.id);
  assert.equal((await call('projectState')).value.revision,3);
  const stale=await call('createProject',{title:'Stale project',expectedRevision:2,requestId:'stale-create'});
  assert.equal(stale.ok,false);assert.equal(stale.error.code,'CONFLICT');
  const chat=await call('createChat',{targetProjectId:created.value.id,title:'Follow-up',expectedRevision:3,requestId:'create-canonical-chat'});
  assert.equal(chat.ok,true);assert.equal(chat.value.canonicalRevision,4);
  const linked=await call('linkDataset',{targetProjectId:created.value.id,version:imported.value.version,expectedRevision:4,requestId:'link-canonical-dataset'});
  assert.deepEqual(linked.value,{revision:5,canonical:true});
  const final=(await call('projectState')).value;
  assert.equal(final.revision,5);assert.equal(final.items.length,2);
  assert.equal(final.items.find(project=>project.id===created.value.id).chats[1].id,chat.value.id);
  assert.ok(final.items.find(project=>project.id===created.value.id).datasetVersions.includes(imported.value.version));
  const journal=(await import('../native/operation-journal.mjs')).createOperationJournal(join(call.root,'.sina','datasets'),'workspace-1');
  const legacy=await journal.get('projects');assert.equal(legacy.items.length,1);assert.equal(legacy.items[0].id,legacyProject.id);
});
