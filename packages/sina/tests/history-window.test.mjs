import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import vm from 'node:vm';

const script=await readFile(new URL('../native/approved-client-source.js',import.meta.url),'utf8');
const load=vm.runInNewContext(script.slice(script.indexOf('  function windowSinaHistory('),script.indexOf('  function eligibleContext('))+'\nwindowSinaHistory');
const seqs=page=>Array.from(page.records,row=>row.event?.seq??row.seq);

test('each older page prepends ordered events and preserves the recent page',()=>{
 const recent=[{seq:10},{seq:8},{seq:9}];
 const first=load(recent,3,1);
 const older=[{event:{seq:6}},{seq:7},{seq:5},{seq:NaN}];
 const expanded=load([...recent,...older],3,2);
 assert.deepEqual(seqs(first),[8,9,10]);
 assert.deepEqual(seqs(expanded),[5,6,7,8,9,10]);
 assert.deepEqual(seqs(expanded).slice(-3),seqs(first));
 assert.equal(expanded.start,0);
});

test('expansion also preserves the latest prompts when bounded by turns',()=>{
 const entries=Array.from({length:45},(_,seq)=>({seq,type:'user/message',data:{source:{kind:'user'}}}));
 const first=load(entries,200,1);
 const expanded=load(entries,200,2);
 assert.equal(first.records.length,20);
 assert.equal(expanded.records.length,40);
 assert.deepEqual(seqs(expanded).slice(-20),seqs(first));
 assert.equal(load(entries,0,1).records.length,0);
});
