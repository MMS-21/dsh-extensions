import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareThreadOperation, transitionThreadOperation } from '../native/thread-operations.mjs';

const start=()=>prepareThreadOperation({requestId:'request',principal:'user',analysisId:'analysis',action:'branch',inputDigest:'digest',candidateSessionId:'candidate'});
const step=(operation,type,extra={})=>transitionThreadOperation(operation,{type,requestId:operation.requestId,principal:operation.principal,...extra});

test('operation receipt commits dispatch intent before native acceptance and then graph linkage',()=>{
  const prepared=start();
  const dispatching=step(prepared,'claim');
  assert.throws(()=>step(dispatching,'accepted',{sessionId:'candidate',receipt:{nativeId:'unverified'}}),{code:'UNKNOWN_OUTCOME'});
  const accepted=step(dispatching,'accepted',{sessionId:'candidate',receipt:{nativeId:'receipt'},evidenceVerified:true});
  assert.equal(accepted.phase,'accepted');
  assert.throws(()=>step(accepted,'succeeded',{linked:true,result:{threadId:'candidate'}}),{code:'CONFLICT'});
  assert.equal(step(accepted,'succeeded',{linkVerified:true,result:{threadId:'candidate'}}).phase,'succeeded');
  assert.throws(()=>step(dispatching,'succeeded',{linked:true,result:{}}),{code:'CONFLICT'});
});

test('restart and lost acknowledgement become unknown and are never automatically dispatched again',()=>{
  const unknown=step(step(start(),'claim'),'restart');
  assert.equal(unknown.phase,'unknown');
  assert.equal(step(unknown,'reconcile',{match:'none'}).phase,'unknown');
  assert.throws(()=>step(unknown,'claim'),{code:'CONFLICT'});
});

test('unique native reconciliation accepts an existing session without replaying create or fork',()=>{
  const unknown=step(step(start(),'claim'),'lost_ack');
  assert.equal(step(unknown,'reconcile',{match:'unique',sessionId:'candidate',receipt:{nativeId:'unverified'}}).phase,'unknown');
  const accepted=step(unknown,'reconcile',{match:'unique',sessionId:'candidate',receipt:{nativeId:'found'},evidenceVerified:true});
  assert.equal(accepted.phase,'accepted');
  assert.equal(accepted.nativeReceipt.nativeId,'found');
  assert.equal(step(accepted,'reconcile',{linkVerified:true,result:{threadId:'candidate'}}).phase,'succeeded');
});

test('ambiguous evidence, mismatched principals and non-definitive rejection fail closed',()=>{
  const unknown=step(step(start(),'claim'),'lost_ack');
  assert.equal(step(unknown,'reconcile',{match:'ambiguous'}).phase,'unknown');
  assert.throws(()=>transitionThreadOperation(start(),{type:'claim',requestId:'request',principal:'other'}),{code:'NOT_FOUND_OR_FORBIDDEN'});
  assert.throws(()=>step(step(start(),'claim'),'failed',{error:{reason:'timeout'},definitive:false}),{code:'UNKNOWN_OUTCOME'});
});

test('prepared work can be cancelled before dispatch but accepted work cannot be cancelled',()=>{
  assert.equal(step(start(),'cancelled').phase,'cancelled');
  const accepted=step(step(start(),'claim'),'accepted',{sessionId:'candidate',receipt:{id:'r'},evidenceVerified:true});
  assert.throws(()=>step(accepted,'cancelled'),{code:'CONFLICT'});
});
