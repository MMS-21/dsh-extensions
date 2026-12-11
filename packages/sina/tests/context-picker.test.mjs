import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const script=await readFile(new URL('../native/approved-client-source.js',import.meta.url),'utf8');
const helpers=script.slice(script.indexOf('  function synthesisExcerpt('),script.indexOf('  function SynthesisHeaderButton('));
const read=vm.runInNewContext(helpers+`\n(ctx,ids,signal)=>readContext(ctx,'w','here',ids,signal,synthesisExcerpt)`,{AbortSignal});
function fixture(){
 const state={items:[{workspaceId:'w',sessionIds:['here','there']}],archivedSessionIds:[]};
 const sina={projectionValues:{agentPreset:'sina-analytics'}};
 const ctx={workspaces:{list:{getSnapshot:()=>state}},sessions:{list:{getSnapshot:()=>({byId:{here:sina,there:sina}})}},remote:{session:{}}};
 return {ctx,state};
}
const answer=seq=>({seq,type:'assistant/message',data:{message:{content:[{type:'thinking',text:'secret'},{type:'text',text:'visible'}]}}});
test('review reads bounded native events and includes only attributed recent public text',async()=>{
 const {ctx}=fixture();
 ctx.remote.session.events=async request=>{
  assert.equal(request.address.sessionId,'there');assert.equal(request.maxMessages,12);
  return {ok:true,value:{records:[1,2,3,4].map(answer).concat([{...answer(5),hidden:true},{...answer(6),type:'system/message'}])}};
 };
 const pack=JSON.parse(await read(ctx,['there'],new AbortController().signal));
 assert.deepEqual(pack,[{sessionId:'there',messages:[2,3,4].map(seq=>({seq,role:'Assistant',text:'visible'}))}]);
});
test('reject unavailable, duplicate, self, archived and cancelled sources before access',async()=>{
 const {ctx,state}=fixture();let calls=0;
 ctx.remote.session.events=async()=>{calls++};
 for(const ids of [[],['other'],['there','there'],['here']])await assert.rejects(read(ctx,ids,new AbortController().signal));
 await assert.rejects(read(ctx,['there'],AbortSignal.abort()));
 state.archivedSessionIds.push('there');await assert.rejects(read(ctx,['there'],new AbortController().signal));assert.equal(calls,0);
});
test('remote denial and membership changes during read invalidate the preview',async()=>{
 const {ctx,state}=fixture();const signal=new AbortController().signal;
 ctx.remote.session.events=async()=>({ok:false});await assert.rejects(read(ctx,['there'],signal),/authorize/);
 ctx.remote.session.events=async()=>{state.items[0].sessionIds.pop();return {ok:true,value:{records:[answer(1)]}}};
 await assert.rejects(read(ctx,['there'],signal),/available/);
});
