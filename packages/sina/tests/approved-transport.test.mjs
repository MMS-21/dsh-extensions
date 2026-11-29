import{test}from'node:test';import assert from'node:assert/strict';
import{createApprovedTransport}from'../native/approved-transport.mjs';
test('real native message DTO without turn is correlated with lifecycle and delivers the answer',async()=>{
 const saved=new Map(),states=[];
 const service={selectModel:async()=>({ok:true,value:{}}),prompt:async()=>({ok:true,value:{accepted:true}}),
  async*follow(){
   yield{type:'snapshot',cursor:3,records:[]};
   for(const event of[
    {seq:5,type:'turn/start',data:{turn:1}},
    {seq:7,type:'step/start',data:{turn:1,step:1}},
    {seq:8,type:'system/message',data:{turn:1,message:{content:[{type:'text',text:'private context'}]}}},
    {seq:9,type:'user/message',data:{role:'user',id:'message-id',source:{kind:'user',rpcId:'real-request'},content:[{type:'text',text:'Hello'}]}},
    {seq:10,type:'user/message',data:{role:'user',source:{kind:'runtime-context'},content:[]}},
    {seq:16,type:'assistant/message',data:{turn:1,step:1,message:{role:'assistant',content:[{type:'text',text:'Hello from the native model.'}]}}},
    {seq:18,type:'turn/end',data:{turn:1,reason:{kind:'completed'}}},
   ])yield{type:'event',event};
  }};
 const transport=createApprovedTransport({service,journal:{get:async id=>saved.get(id),put:async value=>saved.set(value.id,value)},onState:value=>states.push(value),captureContext:async()=>({workspaceId:'workspace',sessionId:'session',requestId:'real-request',model:{provider:'openai-codex',model:'selected-model'}})});
 const response=await transport('/api/agent/analyst-streaming',{body:JSON.stringify({user_question:'Hello'})});
 const result=(await response.text()).trim().split('\n').map(JSON.parse);
 assert.deepEqual(result,[{type:'text_delta',channel:'answer',content:'Hello from the native model.'},{type:'completion',content:{summary:'Hello from the native model.'}}]);
 assert.equal(states.at(-1).phase,'ready');
});
test('upload enrichment does not fail the import or claim unperformed semantic inference',async()=>{
 const transport=createApprovedTransport({service:{},journal:{},captureContext:async()=>{throw new Error('Should not create an analytical session');}});
 const response=await transport('/api/agent/process-data-on-load',{body:'{}'});const result=await response.json();
 assert.equal(response.status,200);assert.deepEqual(result.data.result,[]);assert.equal(result.data.inference.status,'not_run');
});

test('approved UI request uses native model and request identity; skips replay and internal events',async()=>{
  const stored=new Map(),calls=[];
  const service={selectModel:async value=>{calls.push(value);return{ok:true,value:{}};},prompt:async value=>{calls.push(value);return{ok:true,value:{accepted:true}};},
    async *follow(){yield{type:'snapshot',cursor:10,records:[]};
      yield{type:'event',event:{seq:10,type:'assistant/message',data:{turn:0,message:{content:[{type:'text',text:'old answer'}]}}}};
      yield{type:'event',event:{seq:11,type:'user/message',data:{turn:1,source:{rpcId:'request-1'}}}};
      yield{type:'event',event:{seq:12,type:'system/message',data:{turn:1,message:{content:[{type:'text',text:'internal reminder'}]}}}};
      yield{type:'event',event:{seq:13,type:'assistant/message',data:{turn:1,message:{content:[{type:'thinking',text:'hidden'},{type:'text',text:'Computed result'}]}}}};
      yield{type:'event',event:{seq:14,type:'turn/end',data:{turn:1,reason:{kind:'completed'}}}};
    }};
  const transport=createApprovedTransport({service,journal:{get:async id=>stored.get(id),put:async value=>stored.set(value.id,value)},captureContext:async()=>({workspaceId:'workspace-1',sessionId:'session-1',requestId:'request-1',model:{provider:'native',model:'selected'}})});
  const response=await transport('/api/agent/analyst-streaming',{body:JSON.stringify({user_question:'Analyze revenue',model:{api_key:'not-authoritative'}})});
  const result=(await response.text()).trim().split('\n').map(JSON.parse);
  assert.deepEqual(result,[{type:'text_delta',channel:'answer',content:'Computed result'},{type:'completion',content:{summary:'Computed result'}}]);
  assert.equal(calls[0].provider,'native');assert.equal(calls[1].requestId,'request-1');assert.equal(calls[1].content[0].text,'Analyze revenue');
  assert.equal(JSON.stringify(calls).includes('api_key'),false);
});
test('missing adapters fail explicitly instead of falling back to the standalone app',async()=>{
  const transport=createApprovedTransport({service:{},journal:{},captureContext:async()=>({})});
  const result=await transport('/api/tables/list-tables');assert.equal(result.status,409);
  assert.equal((await result.json()).error.code,'SINA_ADAPTER_NOT_CONNECTED');
});
