import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reduceThreadActivity, resolveLatestThread } from '../native/thread-activity.mjs';

test('activity keeps simultaneous native work separate from the latest completed thread', () => {
  const activity=reduceThreadActivity([
    {sessionId:'a',membershipVerified:true,historyVerified:true,status:'running',statusVerified:true,completeness:'complete',completenessVerified:true,events:[{seq:1,type:'user/message',globalOrder:10,globalOrderVerified:true}]},
    {sessionId:'b',membershipVerified:true,historyVerified:true,status:'queued',statusVerified:true,completeness:'incomplete',completenessVerified:true,events:[{seq:7,type:'assistant/message',globalOrder:11,globalOrderVerified:true}]},
    {sessionId:'c',membershipVerified:true,historyVerified:true,status:'completed',statusVerified:true,completeness:'complete',completenessVerified:true,events:[{seq:4,type:'user/message',globalOrder:2,globalOrderVerified:true},{seq:5,type:'turn/end',data:{reason:{kind:'completed'}},globalOrder:3,globalOrderVerified:true}]},
  ]);
  assert.deepEqual(activity.working.map(row=>row.sessionId),['a','b']);
  assert.equal(resolveLatestThread(activity,'working').status,'ambiguous');
  assert.equal(resolveLatestThread(activity,'latest_work').candidate.sessionId,'b');
  assert.equal(resolveLatestThread(activity,'latest_completed').candidate.sessionId,'c');
});

test('per-session event sequence and arrival order never rank cross-session work', () => {
  const activity=reduceThreadActivity([
    {sessionId:'z',membershipVerified:true,historyVerified:true,status:'unknown',statusVerified:true,events:[{seq:999,type:'assistant/message'}]},
    {sessionId:'a',membershipVerified:true,historyVerified:true,status:'unknown',statusVerified:true,events:[{seq:1,type:'user/message'}]},
  ]);
  assert.equal(resolveLatestThread(activity,'latest_work').status,'ambiguous');
  assert.equal(resolveLatestThread(activity,'latest_work').reason,'cross_session_order_unverified');
  assert.equal(resolveLatestThread(activity,'working').status,'ambiguous');
});

test('latest completed excludes failed and cancelled work and reports global-order ties', () => {
  const activity=reduceThreadActivity([
    {sessionId:'failed',membershipVerified:true,historyVerified:true,status:'failed',statusVerified:true,events:[{seq:1,type:'turn/end',data:{reason:{kind:'failed'}},globalOrder:30,globalOrderVerified:true}]},
    {sessionId:'cancelled',membershipVerified:true,historyVerified:true,status:'cancelled',statusVerified:true,events:[{seq:1,type:'turn/end',data:{reason:{kind:'cancelled'}},globalOrder:31,globalOrderVerified:true}]},
    {sessionId:'left',membershipVerified:true,historyVerified:true,events:[{seq:1,type:'user/message',globalOrder:5,globalOrderVerified:true},{seq:2,type:'turn/end',data:{reason:{kind:'completed'}},globalOrder:9,globalOrderVerified:true}]},
    {sessionId:'right',membershipVerified:true,historyVerified:true,events:[{seq:8,type:'user/message',globalOrder:6,globalOrderVerified:true},{seq:9,type:'turn/end',data:{reason:{kind:'completed'}},globalOrder:9,globalOrderVerified:true}]},
  ]);
  const completed=resolveLatestThread(activity,'latest_completed');
  assert.equal(completed.status,'ambiguous');
  assert.deepEqual(completed.candidates.map(row=>row.sessionId),['left','right']);
});

test('working falls back to latest work only with verified global order and labels the fallback', () => {
  const activity=reduceThreadActivity([{sessionId:'done',membershipVerified:true,historyVerified:true,status:'completed',statusVerified:true,events:[{seq:3,type:'assistant/message',globalOrder:12,globalOrderVerified:true}]}]);
  assert.equal(resolveLatestThread(activity,'working').reason,'no_verified_active_session_fallback_to_latest_work');
});

test('activity refuses unverified session membership before reading events', () => {
  assert.throws(()=>reduceThreadActivity([{sessionId:'untrusted',events:[{seq:1,type:'assistant/message'}]}]),{code:'UNAVAILABLE'});
});
