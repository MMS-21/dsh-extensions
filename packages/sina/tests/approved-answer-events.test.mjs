import{test}from'node:test';import assert from'node:assert/strict';
import{projectApprovedAnswerEvent}from'../native/approved-answer-events.mjs';
test('native system, developer, tool and reasoning content never becomes user-visible answer text',()=>{
  for(const type of ['system/message','developer/message','tool/result','request/header','user/message'])assert.deepEqual(projectApprovedAnswerEvent({type,data:{message:{content:[{type:'text',text:'internal context'}]}}}),[]);
  const result=projectApprovedAnswerEvent({type:'assistant/message',data:{message:{content:[{type:'thinking',text:'private reasoning'},{type:'tool-call',name:'inspect'},{type:'text',text:'Public result'}]}}});
  assert.deepEqual(result,[{type:'text_delta',channel:'answer',content:'Public result'}]);
});
test('only successful native turns produce completion events',()=>{
  assert.equal(projectApprovedAnswerEvent({type:'turn/end',data:{reason:{kind:'completed'}}})[0].type,'completion');
  assert.equal(projectApprovedAnswerEvent({type:'turn/end',data:{reason:{kind:'cancelled'}}})[0].type,'error');
});
