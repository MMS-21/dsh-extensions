import { test } from 'node:test';
import assert from 'node:assert/strict';
import { threadTools } from '../native/thread-tools.mjs';

test('opt-in owner facade receives exact calls and does not enable other operations', async () => {
  const exec={signal:new AbortController().signal};
  const page={items:[],hasMore:true};
  let live={list(call){assert.equal(call,exec);return page;},read(call,target){assert.equal(call,exec);assert.equal(target,'source');return page;}};
  const tools=Object.fromEntries(threadTools({getOwnerReads:()=>live}).map(tool=>[tool.name,tool]));
  assert.deepEqual(tools.sina_thread_list.parameters.properties,{});
  assert.deepEqual(await tools.sina_thread_list.execute({},exec),{ok:true,value:page});
  assert.deepEqual(await tools.sina_thread_read.execute({sessionId:'source'},exec),{ok:true,value:page});
  assert.equal((await tools.sina_thread_latest.execute({},exec)).error.code,'UNAVAILABLE');
  live=undefined;
  assert.equal((await tools.sina_thread_read.execute({sessionId:'source'},exec)).error.code,'UNAVAILABLE');
});

test('thread tools expose strict bounded schemas and typed UNAVAILABLE results', async () => {
  const calls=[];
  const tools=threadTools({capabilities:{membership:{state:'unverified'}},handlers:{list:()=>calls.push('called')}});
  assert.deepEqual(tools.map(tool=>tool.name),[
    'sina_thread_list','sina_thread_read','sina_thread_latest','sina_thread_focus','sina_thread_branch',
    'sina_thread_reference','sina_thread_synthesize','sina_thread_continue','sina_thread_organize','sina_thread_operation',
  ]);
  for(const tool of tools) assert.equal(tool.parameters.additionalProperties,false);
  const organize=tools.find(tool=>tool.name==='sina_thread_organize').parameters.properties;
  assert.equal(organize.positions.maxProperties,50);
  assert.equal(organize.positions.propertyNames.maxLength,200);
  assert.equal(organize.positions.additionalProperties.properties.x.minimum,-1_000_000);
  assert.equal(organize.positions.additionalProperties.properties.y.maximum,1_000_000);
  assert.equal(organize.ids.uniqueItems,true);
  assert.equal(tools.find(tool=>tool.name==='sina_thread_reference').parameters.properties.referenceIds.uniqueItems,true);
  const reply=await tools.find(tool=>tool.name==='sina_thread_list').execute({},{});
  assert.equal(reply.ok,false);
  assert.equal(reply.error.code,'UNAVAILABLE');
  assert.ok(reply.error.details.capabilities.includes('membership'));
  assert.deepEqual(calls,[]);
});

test('a nominal capability without a qualified operation adapter remains unavailable', async () => {
  const tools=threadTools({capabilities:{membership:{state:'supported'},viewIntent:{state:'supported'}}});
  const focus=tools.find(tool=>tool.name==='sina_thread_focus');
  const reply=await focus.execute({sessionId:'s',action:'reveal',requestId:'r'},{});
  assert.deepEqual(reply,{ok:false,error:{code:'UNAVAILABLE',message:'No qualified operation adapter is installed.',details:{capabilities:['membership','viewIntent']}}});
});

test('tool execution rechecks current host capabilities and bounds serialized replies to 64 KiB', async () => {
  let state='supported',calls=0;
  const capabilities={membership:{state:'supported'},history:{state:'supported'}};
  const read=threadTools({capabilities,capabilityProvider:async()=>({membership:{state},history:{state}}),handlers:{read:()=>{calls++;return{ok:true,value:'x'.repeat(70*1024)};}}})
    .find(item=>item.name==='sina_thread_read');
  state='unavailable';
  const blocked=await read.execute({sessionId:'s'},{});
  assert.equal(blocked.error.code,'UNAVAILABLE');
  assert.equal(calls,0);
  state='supported';
  const tooLarge=await read.execute({sessionId:'s'},{});
  assert.equal(tooLarge.error.code,'LIMIT');
  assert.equal(calls,1);
});

test('mutating thread tools require the trusted policy adapter before invoking native handlers',async()=>{
  const calls=[];
  const capabilities={membership:{state:'supported'},history:{state:'supported'},fork:{state:'supported'},writer:{state:'supported'}};
  const handler=()=>{calls.push('handler');return{ok:true,value:{created:false}};};
  const args={sessionId:'s',anchor:{sessionId:'s',seq:2,kind:'message'},requestId:'r',expectedRevision:0};
  const tool=threadTools({capabilities,handlers:{branch:handler}}).find(item=>item.name==='sina_thread_branch');
  const unavailable=await tool.execute(args,{});
  assert.equal(unavailable.error.code,'UNAVAILABLE');
  const deniedTool=threadTools({capabilities,handlers:{branch:handler},authorize:async()=>({ok:false,error:{code:'CONFIRMATION_REQUIRED',message:'Review required.',details:{}}})})
    .find(item=>item.name==='sina_thread_branch');
  const denied=await deniedTool.execute(args,{});
  assert.equal(denied.error.code,'CONFIRMATION_REQUIRED');
  assert.deepEqual(calls,[]);
  const allowedTool=threadTools({capabilities,handlers:{branch:handler},authorize:async()=>({ok:true})}).find(item=>item.name==='sina_thread_branch');
  assert.deepEqual(await allowedTool.execute(args,{}),{ok:true,value:{created:false}});
  assert.deepEqual(calls,['handler']);
});
