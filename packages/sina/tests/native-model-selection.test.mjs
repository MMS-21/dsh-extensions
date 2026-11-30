import{test}from'node:test';import assert from'node:assert/strict';
import{createNativeModelSelection}from'../native/model-selection.mjs';
import{createApprovedTransport}from'../native/approved-transport.mjs';
const catalog={groups:[{id:'chatgpt',name:'ChatGPT subscription',models:[{id:'model-a',name:'Model A'},{id:'model-b',name:'Model B'}]}],default:{provider:'chatgpt',model:'model-a'}};
test('picker reflects the native catalog, preserves user choice on refresh and captures an immutable route',async()=>{
 const picker=createNativeModelSelection({modelCatalog:async()=>({ok:true,value:catalog})});
 await picker.refresh();assert.deepEqual(picker.capture(),catalog.default);
 assert.match(picker.getSnapshot().models[1].label,/ChatGPT subscription.*Model B/);
 picker.select(JSON.stringify(['chatgpt','model-b']));const captured=picker.capture();
 await picker.refresh();assert.deepEqual(picker.capture(),{provider:'chatgpt',model:'model-b'});
 picker.operation({phase:'running'});assert.throws(()=>picker.select(JSON.stringify(['chatgpt','model-a'])),/current analysis/);
 assert.deepEqual(captured,{provider:'chatgpt',model:'model-b'});
});
test('missing native connection is visible and prevents submission',async()=>{
 const picker=createNativeModelSelection({modelCatalog:async()=>({ok:false,error:{message:'Provider connection unavailable'}})});
 await picker.refresh();assert.equal(picker.getSnapshot().phase,'unavailable');assert.throws(()=>picker.capture(),/Provider connection unavailable/);
});
test('the selected model reaches native selectModel and prompt, rather than the hidden upstream/default choice',async()=>{
 const calls=[],saved=new Map();
 const service={modelCatalog:async()=>({ok:true,value:catalog}),selectModel:async value=>{calls.push(value);return{ok:true,value:{}};},prompt:async value=>{calls.push(value);return{ok:true,value:{accepted:true}};},
 async*follow(){yield{type:'snapshot',cursor:0};yield{type:'event',event:{seq:1,type:'user/message',data:{turn:1,source:{rpcId:'chosen-model'}}}};yield{type:'event',event:{seq:2,type:'turn/end',data:{turn:1,reason:{kind:'completed'}}}};}};
 const picker=createNativeModelSelection(service);await picker.refresh();picker.select(JSON.stringify(['chatgpt','model-b']));
 const transport=createApprovedTransport({service,onState:picker.operation,journal:{get:async id=>saved.get(id),put:async value=>saved.set(value.id,value)},captureContext:async()=>({workspaceId:'workspace',sessionId:'session',requestId:'chosen-model',model:picker.capture()})});
 const response=await transport('/api/agent/analyst-streaming',{body:JSON.stringify({user_question:'Analyze the CSV',model:{model:'model-a'}})});await response.text();
 assert.equal(calls[0].model,'model-b');assert.equal(calls[0].provider,'chatgpt');assert.equal(calls[1].requestId,'chosen-model');assert.equal(picker.getSnapshot().phase,'ready');
});
