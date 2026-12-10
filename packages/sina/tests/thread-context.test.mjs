import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { packThreadContext } from '../native/thread-context.mjs';

const make=(id,seq,content,extra={})=>({id,authorized:true,public:true,version:'v1',digest:createHash('sha256').update(content).digest('hex'),
  anchor:{sessionId:'session',seq,kind:'message',messageId:id},content,complete:true,...extra});

test('context pack preserves explicit source order and attribution, deduplicating exact versioned anchors',()=>{
  const a=make('a',1,'first'),duplicate={...a,id:'a-copy'},b=make('b',2,'second');
  const result=packThreadContext([a,duplicate,b]);
  assert.equal(result.included.length,2);
  assert.match(result.content,/session @1 · message · v1/);
  assert.ok(result.content.indexOf('first')<result.content.indexOf('second'));
  assert.equal(result.excluded[0].reason,'duplicate_exact_source');
  assert.equal(result.complete,false);
});

test('context pack rejects unauthorized, hidden, unsupported, and digest-mismatched evidence',()=>{
  const hidden=make('hidden',1,'private',{public:false});
  const unauthorized=make('unauthorized',2,'no',{authorized:false});
  const reasoning=make('reasoning',3,'secret',{anchor:{sessionId:'session',seq:3,kind:'reasoning'}});
  const corrupt={...make('corrupt',4,'claimed'),content:'tampered'};
  const result=packThreadContext([hidden,unauthorized,reasoning,corrupt]);
  assert.equal(result.included.length,0);
  assert.deepEqual(result.excluded.map(row=>row.reason),[
    'not_authorized_public_evidence','not_authorized_public_evidence','unsupported_or_unverified_evidence','unsupported_or_unverified_evidence']);
  assert.equal(result.complete,false);
});

test('context pack caps each excerpt and the complete prompt by Unicode code points',()=>{
  const result=packThreadContext([make('a',1,'😀'.repeat(20)),make('b',2,'second')],{maxSources:2,perSourceChars:10,totalChars:90});
  assert.ok(result.chars<=90);
  assert.ok(result.included[0].excerptChars<=10);
  assert.ok(result.included[0].truncated);
  assert.ok(result.excluded.some(row=>row.reason==='excerpt_truncated'));
});

test('context pack fails closed on malformed event boundaries and unsafe limits',()=>{
  const invalid=make('bad',1,'x',{anchor:{sessionId:'session',seq:-1,kind:'message'}});
  assert.equal(packThreadContext([invalid]).excluded[0].reason,'invalid_anchor');
  assert.throws(()=>packThreadContext([],{totalChars:12001}),RangeError);
});
