import { test } from 'node:test';
import assert from 'node:assert/strict';
import { threadTools } from '../native/thread-tools.mjs';

test('focus without qualified view intent returns unavailable and never retargets a session', async () => {
  let called=0;
  const tool=threadTools({capabilities:{membership:{state:'supported'},viewIntent:{state:'unverified'}},handlers:{focus:()=>{called++;return{ok:true,value:{status:'applied'}};}}})
    .find(item=>item.name==='sina_thread_focus');
  const reply=await tool.execute({sessionId:'target',action:'reveal',requestId:'request'},{});
  assert.equal(reply.ok,false);
  assert.equal(reply.error.code,'UNAVAILABLE');
  assert.deepEqual(reply.error.details.capabilities,['viewIntent']);
  assert.equal(called,0);
});
