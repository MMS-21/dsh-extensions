import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createOperationJournal, openThreadJournalOwner } from '../native/operation-journal.mjs';
import { previewThreadMigration } from '../native/thread-store.mjs';
import { validateThreadState } from '../native/thread-contracts.mjs';

test('migration aliases a fully contained legacy graph without duplicate sessions', async t => {
  const root=await mkdtemp(join(tmpdir(),'sina-migration-alias-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const journal=createOperationJournal(root);
  const row={sessionId:'session-1',title:'Sales',parentSessionId:null,atSeq:3};
  await journal.put({id:'projects',items:[{id:'p',title:'P',datasetVersions:[],chats:[{id:'c',title:'C'}]}]});
  await journal.put({id:'analysis-c',threads:[row]});
  await journal.put({id:'analysis',threads:[row]});
  const preview=await previewThreadMigration({journal,workspaceId:'w',sessionIds:['session-1']});
  assert.equal(preview.analyses.length,1);
  assert.deepEqual(preview.analyses[0].aliases.legacyKeys.sort(),['analysis','analysis-c']);
  assert.equal(preview.candidate.analyses[0].threads.length,1);
  assert.equal(validateThreadState(preview.candidate,'w'),preview.candidate);
});

test('migration preserves overlapping legacy graph and requires review instead of guessing membership', async t => {
  const root=await mkdtemp(join(tmpdir(),'sina-migration-overlap-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const journal=createOperationJournal(root);
  const common={sessionId:'shared',title:'Shared',parentSessionId:null,atSeq:1};
  await journal.put({id:'projects',items:[{id:'p',title:'P',datasetVersions:[],chats:[{id:'c',title:'C'}]}]});
  await journal.put({id:'analysis-c',threads:[common]});
  await journal.put({id:'analysis',threads:[common,{sessionId:'extra',title:'Extra',parentSessionId:null}]});
  const preview=await previewThreadMigration({journal,workspaceId:'w',sessionIds:['shared','extra']});
  assert.equal(preview.state,'review_required');
  assert.ok(preview.issues.some(issue=>issue.code==='OVERLAPPING_LEGACY_GRAPH'));
  assert.equal(preview.analyses.length,2);
  assert.equal(preview.analyses.find(row=>row.chatId===null).threads.length,2);
});

test('migration flags orphan chat keys and parent links without dropping their native identities', async t => {
  const root=await mkdtemp(join(tmpdir(),'sina-migration-orphan-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const journal=createOperationJournal(root);
  await journal.put({id:'projects',items:[]});
  await journal.put({id:'analysis-missing-chat',threads:[{sessionId:'child',title:'Child',parentSessionId:'gone',atSeq:2}]});
  const preview=await previewThreadMigration({journal,workspaceId:'w',sessionIds:['child','gone']});
  assert.equal(preview.state,'review_required');
  assert.ok(preview.issues.some(issue=>issue.code==='MISSING_PROJECT_OR_CHAT'));
  assert.ok(preview.issues.some(issue=>issue.code==='MISSING_OR_CROSS_SCOPE_PARENT'));
  assert.deepEqual(preview.analyses[0].threads.map(row=>row.sessionId),['child']);
});

test('unstarted approved view remains unbound and owner reads existing identities', async t => {
  const root=await mkdtemp(join(tmpdir(),'sina-migration-view-'));
  let owner;
  t.after(async()=>{await owner?.dispose();await rm(root,{recursive:true,force:true});});
  const journal=createOperationJournal(root),viewId='demo-view';
  const key=`approved-view-${createHash('sha256').update(viewId).digest('hex')}`;
  await journal.put({id:key,viewId,title:'Demo',revision:4,aliases:{table:'version'},state:{chart:'saved'}});
  owner=await openThreadJournalOwner(root,'w');
  const preview=await previewThreadMigration({journal:owner,workspaceId:'w'});
  assert.equal(preview.state,'preview_ready');
  assert.equal(preview.viewBindings[0].status,'unbound');
  assert.equal(preview.viewBindings[0].sessionId,null);
  assert.equal(preview.candidate.analyses[0].threads.length,0);
  assert.deepEqual(await owner.read(key),{id:key,viewId,title:'Demo',revision:4,aliases:{table:'version'},state:{chart:'saved'}});
});
