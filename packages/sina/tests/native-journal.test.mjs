import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createOperationJournal } from '../native/operation-journal.mjs';

test('journal recovers latest operation from disk with a fresh instance', async t => {
  const root = await mkdtemp(join(tmpdir(), 'sina-native-journal-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const journal = createOperationJournal(root);
  await Promise.all([journal.put({ id: 'request-1', phase: 'prepared' }), journal.put({ id: 'request-1', phase: 'unknown', stage: 'prompt' })]);
  assert.deepEqual(await createOperationJournal(root).get('request-1'), { id: 'request-1', phase: 'unknown', stage: 'prompt' });
  assert.equal(await journal.get('missing'), undefined);
});

test('journal rejects unsafe paths, lossy values and corrupt existing records', async t => {
  const root = await mkdtemp(join(tmpdir(), 'sina-native-journal-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const journal = createOperationJournal(root);
  await assert.rejects(journal.get('../escape'), /identity/);
  assert.throws(() => journal.put({ id: 'valid', value: Infinity }), /lossless/);
  await writeFile(join(root, 'broken.json'), '{bad');
  await assert.rejects(journal.get('broken'), SyntaxError);
});

test('legacy journal facade cannot bypass canonical thread CAS records',async t=>{
  const root=await mkdtemp(join(tmpdir(),'sina-thread-cas-fence-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const journal=createOperationJournal(root,'workspace');
  assert.throws(()=>journal.put({id:'thread-state-v2',revision:900,analyses:[]}),{code:'UPGRADE_REQUIRED'});
  await assert.rejects(journal.update('thread-view-v2-analysis-user',()=>({id:'thread-view-v2-analysis-user',positions:{}})),{code:'UPGRADE_REQUIRED'});
  const owner=await (await import('../native/operation-journal.mjs')).openThreadJournalOwner(root,'workspace');
  await assert.rejects(owner.put({id:'thread-state-v2',revision:900}),{code:'UPGRADE_REQUIRED'});
  await owner.dispose();
});

test('owner-serialized metadata mutations reject asynchronous callbacks before writing',async t=>{
  const root=await mkdtemp(join(tmpdir(),'sina-journal-sync-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const journal=createOperationJournal(root,'workspace');
  await assert.rejects(journal.update('projects',async()=>({id:'projects',items:[{id:'should-not-write'}]})),/must be synchronous/);
  assert.equal(await journal.get('projects'),undefined);
});

test('thread owner shares one queue and holds the lock until all leases close', async t => {
  const { openThreadJournalOwner } = await import('../native/operation-journal.mjs');
  const root = await mkdtemp(join(tmpdir(), 'sina-thread-owner-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const [owner, second] = await Promise.all([openThreadJournalOwner(root, 'workspace'), openThreadJournalOwner(root, 'workspace')]);
  await assert.rejects(openThreadJournalOwner(root, 'another-workspace'), {code:'WRITER_BUSY'});
  const command = (expectedRevision, requestId) => ({expectedRevision, requestId, principal:'test', inputDigest:`digest-${requestId}`});
  const first = await owner.update('thread-state-v2', command(0,'one'), () => ({id:'thread-state-v2'}));
  const replay = await second.update('thread-state-v2', command(0,'one'), () => { throw new Error('must deduplicate'); });
  assert.equal(replay.revision, first.revision);
  await assert.rejects(second.update('thread-state-v2', command(0,'different'), () => ({id:'thread-state-v2'})), {code:'CONFLICT'});
  const secondWrite = await second.update('thread-state-v2', command(1,'two'), current => ({id:'thread-state-v2', value:1}));
  assert.equal(secondWrite.revision, 2);
  const concurrent = await Promise.allSettled([
    owner.update('thread-state-v2', command(2,'three-a'), current => ({...current, value:3})),
    second.update('thread-state-v2', command(2,'three-b'), current => ({...current, value:4})),
  ]);
  assert.equal(concurrent.filter(row => row.status === 'fulfilled').length, 1);
  assert.equal(concurrent.find(row => row.status === 'rejected').reason.code, 'CONFLICT');
  await owner.dispose();
  await assert.rejects(owner.update('thread-state-v2', x => x), /closed/);
  await second.dispose();
  const reopened = await openThreadJournalOwner(root, 'workspace');
  assert.equal((await reopened.update('thread-state-v2', command(3,'four'), current => ({...current, value:2}))).revision, 4);
  await reopened.dispose();
});

test('thread writer refuses another process while the lock is held', async t => {
  const { openThreadJournalOwner } = await import('../native/operation-journal.mjs');
  const { spawnSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const root = await mkdtemp(join(tmpdir(), 'sina-thread-lock-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const owner = await openThreadJournalOwner(root, 'workspace');
  const worker = fileURLToPath(new URL('./thread-writer-worker.mjs', import.meta.url));
  assert.equal(spawnSync(process.execPath, [worker, root]).status, 23);
  await owner.dispose();
  assert.equal(spawnSync(process.execPath, [worker, root]).status, 0);
});

test('orphaned writer lock is never automatically stolen', async t => {
  const { mkdir } = await import('node:fs/promises');
  const { openThreadJournalOwner } = await import('../native/operation-journal.mjs');
  const root = await mkdtemp(join(tmpdir(), 'sina-thread-stale-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'thread-writer-v2.lock'));
  await assert.rejects(openThreadJournalOwner(root, 'workspace'), {code:'WRITER_BUSY'});
});
