import {test} from 'node:test';
import assert from 'node:assert/strict';
import {draftFollowUp, answerSources, answerFollowUps} from '../src/client.js';
test('follow-ups append to the correct session draft and focus without submitting', () => {
  const calls=[];
  const scope={get:key=>{assert.equal(key,'conversation');return {input:{requestDraftInitialization:(binding,args)=>{calls.push(args);assert.equal(binding.ctx,scope);return 'applied';},for:value=>{assert.equal(value,scope);return {focus:()=>calls.push('focus')};}}};}};
  draftFollowUp({sessions:{binding:id=>{assert.equal(id,'session-1');return {ctx:scope};}}},'session-1','Explain this');
  assert.deepEqual(calls,[{prompt:'Explain this',whenDraftExists:'append'},'focus']);
});
test('busy or missing composers report a recoverable error',()=>{
  assert.throws(()=>draftFollowUp({sessions:{binding:()=>undefined}},'missing','Explain'),/composer is busy/);
  assert.throws(()=>draftFollowUp({sessions:{binding:()=>({ctx:{get:()=>({input:{requestDraftInitialization:()=> 'busy'}})}})}},'busy','Explain'),/composer is busy/);
});
test('sources exclude code, image assets and credentials, deduplicate URLs, and preserve URL parentheses',()=>{
  const text='[Guide](https://example.org/a_(b)) https://example.org/a_(b)\n`https://code.invalid`\n```js\nhttps://fenced.invalid\n```\n![image](https://image.invalid/a.png) https://user:pass@private.invalid https://example.com/end.';
  assert.deepEqual(answerSources(text).map(s=>s.href),['https://example.org/a_(b)','https://example.com/end']);
  assert.deepEqual(answerSources('A response without links.'),[]);
  assert.equal(answerSources('[Scoop Data](https://scoopdata.io)')[0].name,'Scoop Data');
});

test('follow-ups use named artifacts and omit generic prompts without context',()=>{
  assert.deepEqual(answerFollowUps('Saved Electric Vehicle Population.pbip with ev-p1-final.png and ev-p2-final.png'),[
    'Compare Electric Vehicle Population.pbip and ev-p1-final.png',
    'What should I check in Electric Vehicle Population.pbip?'
  ]);
  assert.deepEqual(answerFollowUps('Done.'),[]);
});
