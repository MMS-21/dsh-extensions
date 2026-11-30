import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { registerUiRpc } from '../native/ui-rpc.mjs';

async function fixture(t) {
  const root=await mkdtemp(join(tmpdir(),'sina-rpc-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const routes=new Map();
  const stop=registerUiRpc({connection:{fetch:{register:route=>{routes.set(route.path,route);return()=>routes.delete(route.path);}}},
    workspaceRegistry:{get:id=>id==='workspace-1'?{id,path:root,sessionIds:['session-1']}:undefined}});
  t.after(stop);
  return async(method,args={})=>{
    const response=await routes.get(`/api/sina-native/${method}`).fetch(new Request(`http://localhost/api/sina-native/${method}`,{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'client-request',rpcId:'test',method:`sina-native/${method}`,payload:{args:{workspaceId:'workspace-1',...args}}})}));
    return (await response.json()).result;
  };
}
test('UI upload, chart and reload use persisted data without a model call',async t=>{
  const call=await fixture(t);
  const imported=await call('upload',{name:'test.csv',text:'month,revenue\nJan,10\nFeb,20\n'});assert.equal(imported.ok,true);
  const chart=await call('chart',{version:imported.value.version,kind:'line',x:'month',y:'revenue',title:'Revenue'});assert.equal(chart.ok,true);
  assert.equal(chart.value.artifact.origin.kind,'manual');
  const loaded=await call('load');assert.equal(loaded.value.charts.length,1);assert.equal(loaded.value.datasets.length,1);
  assert.equal((await call('save',{analysis:{threads:[{sessionId:'session-1',title:'Thread 1'}],activeSessionId:'session-1'}})).ok,true);
  assert.equal((await call('load')).value.analysis.threads[0].sessionId,'session-1');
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
