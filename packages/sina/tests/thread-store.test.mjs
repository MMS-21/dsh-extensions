import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createOperationJournal } from '../native/operation-journal.mjs';
import { emptyThreadState, validateThreadState } from '../native/thread-contracts.mjs';

test('canonical thread state is workspace-scoped and validates native anchors', () => {
  const state = emptyThreadState('workspace');
  state.analyses.push({analysisId:'analysis',projectId:null,chatId:null,aliases:{legacyKeys:[],approvedViewIds:[]},threads:[{sessionId:'session',title:'A',parentSessionId:null,archived:false,anchor:{sessionId:'session',seq:4,kind:'message'}}], references:[],synthesis:[]});
  assert.equal(validateThreadState(state,'workspace'),state);
  assert.throws(()=>validateThreadState(state,'other'),{code:'INVALID_STATE'});
  state.analyses[0].threads[0].anchor.seq=-1;
  assert.throws(()=>validateThreadState(state,'workspace'),{code:'INVALID_STATE'});
});

test('thread store stays read-only until migration is complete', async t => {
  const { openThreadStore } = await import('../native/thread-store.mjs');
  const root = await mkdtemp(join(tmpdir(), 'sina-thread-store-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const store = await openThreadStore({root,workspaceId:'workspace'});
  const state = await store.read();
  assert.equal(state.migration.state,'review_required');
  await assert.rejects(store.update({expectedRevision:0,requestId:'request',principal:'user',action:'rename',input:{}}, x => x),{code:'UPGRADE_REQUIRED'});
  await store.dispose();
});

test('migration commit backs up source records and cannot activate without separate compatibility proof', async t => {
  const { openThreadStore, previewThreadMigration } = await import('../native/thread-store.mjs');
  const root = await mkdtemp(join(tmpdir(), 'sina-thread-migration-commit-'));
  t.after(() => rm(root, { recursive:true, force:true }));
  const journal=createOperationJournal(root,'workspace');
  await journal.put({id:'projects',format:1,items:[]});
  const preview=await previewThreadMigration({journal,workspaceId:'workspace',sessionIds:[]});
  assert.equal(preview.state,'preview_ready');
  const ungated=await openThreadStore({root,workspaceId:'workspace'});
  await assert.rejects(ungated.commitMigration(preview,{requestId:'migration-no-gate',principal:'user'}),{code:'UNAVAILABLE'});
  await ungated.dispose();
  const store=await openThreadStore({root,workspaceId:'workspace',assertLegacyWritersQuiesced:async()=>true,getAuthorizedSessionIds:async()=>[]});
  const state=await store.commitMigration({requestId:'migration-commit',principal:'user'});
  assert.equal(state.migration.state,'complete');
  assert.equal(state.migration.legacyMode,true);
  assert.equal((await store.read()).revision,1);
  const backupRoot=join(root,'thread-migration-v2-backup');
  const [backupDir]=await readdir(backupRoot);
  assert.deepEqual(JSON.parse(await readFile(join(backupRoot,backupDir,'projects.json'),'utf8')),await journal.get('projects'));
  const manifest=JSON.parse(await readFile(join(backupRoot,backupDir,'manifest.json'),'utf8'));
  const backedUpBytes=await readFile(join(backupRoot,backupDir,'projects.json'));
  assert.equal(manifest.inputs.find(row=>row.key==='projects').sha256,createHash('sha256').update(backedUpBytes).digest('hex'));
  await assert.rejects(store.activate({requestId:'activate-no-proof',principal:'user'}),{code:'UNAVAILABLE'});
  await store.dispose();
  const activated=await (await openThreadStore({root,workspaceId:'workspace',assertLegacyWritersQuiesced:async()=>true,assertCompatibleClient:async()=>true}));
  const active=await activated.activate({requestId:'activate-qualified',principal:'user'});
  assert.equal(active.migration.legacyMode,false);
  await activated.dispose();
});

test('writer quiescence and updated-client compatibility are independent activation gates', async t => {
  const { openThreadStore } = await import('../native/thread-store.mjs');
  const root = await mkdtemp(join(tmpdir(), 'sina-thread-independent-gates-'));
  t.after(() => rm(root, { recursive:true, force:true }));
  const journal = createOperationJournal(root, 'workspace');
  const legacyProjects = { id:'projects', format:1, items:[] };
  await journal.put(legacyProjects);

  const unfenced = await openThreadStore({ root, workspaceId:'workspace',
    assertLegacyWritersQuiesced:async()=>false,
    assertCompatibleClient:async()=>true,
    getAuthorizedSessionIds:async()=>[],
  });
  await assert.rejects(unfenced.commitMigration({ requestId:'migration-with-live-writer', principal:'host' }), { code:'UNAVAILABLE' });
  assert.equal((await unfenced.read()).migration.state, 'review_required');
  assert.deepEqual(await journal.get('projects'), legacyProjects);
  await unfenced.dispose();

  const incompatible = await openThreadStore({ root, workspaceId:'workspace',
    assertLegacyWritersQuiesced:async()=>true,
    assertCompatibleClient:async()=>false,
    getAuthorizedSessionIds:async()=>[],
  });
  const migrated = await incompatible.commitMigration({ requestId:'migration-with-compatible-writer-fence', principal:'host' });
  assert.equal(migrated.migration.legacyMode, true);
  await assert.rejects(incompatible.activate({ requestId:'activation-with-stale-client', principal:'host' }), { code:'UNAVAILABLE' });
  assert.equal((await incompatible.read()).migration.legacyMode, true);
  assert.deepEqual(await journal.get('projects'), legacyProjects);
  await incompatible.dispose();
});

test('migration rollback is limited to pre-activation state and preserves every legacy record', async t => {
  const {openThreadStore}=await import('../native/thread-store.mjs');
  const root=await mkdtemp(join(tmpdir(),'sina-thread-rollback-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const journal=createOperationJournal(root,'w');
  const projects={id:'projects',format:1,items:[{id:'p',title:'Project',datasetVersions:[],chats:[{id:'c',title:'Chat'}]}]};
  const analysis={id:'analysis-c',threads:[{sessionId:'s',title:'Native session'}]};
  await journal.put(projects);await journal.put(analysis);
  const options={root,workspaceId:'w',assertLegacyWritersQuiesced:async()=>true,getAuthorizedSessionIds:async()=>['s']};
  const store=await openThreadStore(options);
  const committed=await store.commitMigration({requestId:'migration-1',principal:'host'});
  assert.equal(committed.revision,1);assert.equal(committed.migration.legacyMode,true);
  const rolledBack=await store.rollbackMigration({expectedRevision:1,requestId:'rollback-1',principal:'host'});
  assert.equal(rolledBack.revision,2);assert.equal(rolledBack.migration.state,'rolled_back');
  assert.deepEqual(await journal.get('projects'),projects);assert.deepEqual(await journal.get('analysis-c'),analysis);
  await assert.rejects(store.activate({requestId:'activate-after-rollback',principal:'host'}),{code:'UPGRADE_REQUIRED'});
  await store.dispose();
  const repeated=await openThreadStore({...options,assertCompatibleClient:async()=>true});
  const recommitted=await repeated.commitMigration({requestId:'migration-2',principal:'host'});
  assert.equal(recommitted.migration.state,'complete');assert.equal(recommitted.migration.legacyMode,true);
  await repeated.dispose();
});

test('migration rollback refuses an activated canonical graph', async t => {
  const {openThreadStore}=await import('../native/thread-store.mjs');
  const root=await mkdtemp(join(tmpdir(),'sina-thread-rollback-active-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const journal=createOperationJournal(root,'w');await journal.put({id:'projects',format:1,items:[]});
  const store=await openThreadStore({root,workspaceId:'w',assertLegacyWritersQuiesced:async()=>true,
    assertCompatibleClient:async()=>true,getAuthorizedSessionIds:async()=>[]});
  await store.commitMigration({requestId:'migration',principal:'host'});
  await store.activate({requestId:'activate',principal:'host'});
  await assert.rejects(store.rollbackMigration({expectedRevision:2,requestId:'rollback',principal:'host'}),{code:'UNAVAILABLE'});
  assert.equal((await store.read()).migration.legacyMode,false);
  await store.dispose();
});

test('thread operation transitions persist atomically and lost dispatch acknowledgements never replay',async t=>{
  const {openThreadStore}=await import('../native/thread-store.mjs');
  const root=await mkdtemp(join(tmpdir(),'sina-thread-operation-store-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const journal=createOperationJournal(root,'w');await journal.put({id:'projects',format:1,items:[]});
  const options={root,workspaceId:'workspace',assertLegacyWritersQuiesced:async()=>true,
    assertCompatibleClient:async()=>true,getAuthorizedSessionIds:async()=>[]};
  let store=await openThreadStore(options);
  await store.commitMigration({requestId:'migration',principal:'user'});
  await store.activate({requestId:'activation',principal:'user'});
  await store.update({expectedRevision:2,requestId:'analysis',principal:'user',action:'create-analysis',input:{}},state=>({...state,
    analyses:[{analysisId:'analysis',projectId:null,chatId:null,aliases:{legacyKeys:[],approvedViewIds:[]},threads:[],references:[],synthesis:[]}]}));
  await assert.rejects(store.update({expectedRevision:3,requestId:'async-patch',principal:'user',action:'patch',input:{}},async state=>state),/must be synchronous/);
  assert.equal((await store.read()).revision,3);
  await store.prepareOperation({expectedRevision:3,requestId:'operation-1',principal:'user',analysisId:'analysis',action:'branch',inputDigest:'branch-digest',candidateSessionId:'child'});
  await store.transitionOperation({expectedRevision:4,requestId:'operation-1-claim',principal:'user',targetRequestId:'operation-1',transition:{type:'claim'}});
  const unknown=await store.transitionOperation({expectedRevision:5,requestId:'operation-1-lost',principal:'user',targetRequestId:'operation-1',transition:{type:'lost_ack'}});
  assert.equal(unknown.operations[0].phase,'unknown');
  await store.dispose();
  store=await openThreadStore(options);
  assert.equal((await store.read()).operations[0].phase,'unknown');
  const duplicate=await store.transitionOperation({expectedRevision:5,requestId:'operation-1-lost',principal:'user',targetRequestId:'operation-1',transition:{type:'lost_ack'}});
  assert.equal(duplicate.operations[0].phase,'unknown');
  await assert.rejects(store.transitionOperation({expectedRevision:6,requestId:'operation-1-retry',principal:'user',targetRequestId:'operation-1',transition:{type:'claim'}}),{code:'CONFLICT'});
  await store.dispose();
});

test('process restart converts in-flight native work to unknown without replaying it',async t=>{
  const {spawnSync}=await import('node:child_process');
  const {fileURLToPath}=await import('node:url');
  const {openThreadStore}=await import('../native/thread-store.mjs');
  const root=await mkdtemp(join(tmpdir(),'sina-thread-recovery-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const worker=fileURLToPath(new URL('./thread-writer-worker.mjs',import.meta.url));
  const seeded=spawnSync(process.execPath,[worker,'--leave-dispatching',root],{encoding:'utf8'});
  assert.equal(seeded.status,0,seeded.stderr||seeded.stdout);
  const store=await openThreadStore({root,workspaceId:'workspace'});
  const recovered=await store.read();
  assert.equal(recovered.operations[0].phase,'unknown');
  assert.equal(recovered.operations[0].error.reason,'restart_during_dispatch');
  assert.equal(recovered.revision,6);
  await assert.rejects(store.transitionOperation({expectedRevision:6,requestId:'retry',principal:'fixture',targetRequestId:'branch',transition:{type:'claim'}}),{code:'CONFLICT'});
  const sameProcessLease=await openThreadStore({root,workspaceId:'workspace'});
  assert.equal((await sameProcessLease.read()).operations[0].phase,'unknown');
  await sameProcessLease.dispose();await store.dispose();
});

test('personal spatial view state is principal-scoped, revisioned, and cannot store a composer destination',async t=>{
  const {openThreadStore}=await import('../native/thread-store.mjs');
  const root=await mkdtemp(join(tmpdir(),'sina-thread-view-store-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const journal=createOperationJournal(root,'workspace');await journal.put({id:'projects',format:1,items:[]});
  const store=await openThreadStore({root,workspaceId:'workspace',assertLegacyWritersQuiesced:async()=>true,
    assertCompatibleClient:async()=>true,getAuthorizedSessionIds:async()=>[]});
  await store.commitMigration({requestId:'migration',principal:'user'});
  await store.activate({requestId:'activation',principal:'user'});
  await store.update({expectedRevision:2,requestId:'analysis',principal:'user',action:'create-analysis',input:{}},state=>({...state,
    analyses:[{analysisId:'analysis',projectId:null,chatId:null,aliases:{legacyKeys:[],approvedViewIds:[]},threads:[{sessionId:'session',title:'Thread',parentSessionId:null,anchor:null,archived:false}],references:[],synthesis:[]}]}));
  assert.equal((await store.readView({analysisId:'analysis',principal:'user'})).mode,'columns');
  const changed=await store.updateView({analysisId:'analysis',principal:'user',expectedRevision:0,requestId:'layout',patch:{mode:'spatial',positions:{session:{x:80,y:120}}}});
  assert.equal(changed.revision,1);
  assert.equal((await store.readView({analysisId:'analysis',principal:'user'})).positions.session.x,80);
  assert.equal((await store.readView({analysisId:'analysis',principal:'another-user'})).positions.session,undefined);
  await assert.rejects(store.updateView({analysisId:'analysis',principal:'user',expectedRevision:0,requestId:'stale-layout',patch:{follow:true}}),{code:'CONFLICT'});
  await assert.rejects(store.updateView({analysisId:'analysis',principal:'user',expectedRevision:1,requestId:'bad-layout',patch:{composerTarget:'session'}}),TypeError);
  await assert.rejects(store.updateView({analysisId:'analysis',principal:'user',expectedRevision:1,requestId:'out-of-bounds-layout',patch:{positions:{session:{x:1_000_001,y:0}}}}),{code:'INVALID_STATE'});
  await assert.rejects(store.updateView({analysisId:'analysis',principal:'user',expectedRevision:1,requestId:'oversized-layout-key',patch:{positions:{['s'.repeat(201)]:{x:0,y:0}}}}),{code:'INVALID_STATE'});
  assert.equal((await store.readView({analysisId:'analysis',principal:'user'})).revision,1);
  await store.dispose();
});

test('migration preview preserves project/chat and native session identities without mutating inputs', async t => {
  const root = await mkdtemp(join(tmpdir(), 'sina-thread-migration-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const journal=createOperationJournal(root), viewId='view-1';
  const viewKey=`approved-view-${createHash('sha256').update(viewId).digest('hex')}`;
  await journal.put({id:'projects',items:[{id:'project-1',title:'Project',datasetVersions:['dataset'],chats:[{id:'chat-1',title:'Chat'}]}]});
  await journal.put({id:'analysis-chat-1',threads:[{sessionId:'parent',title:'Parent'},{sessionId:'child',title:'Child',parentSessionId:'parent',atSeq:4}]});
  await journal.put({id:viewKey,viewId,title:'Saved view'});
  await journal.put({id:`request-approved-${viewId}`,operation:{sessionId:'child'}});
  const {previewThreadMigration}=await import('../native/thread-store.mjs');
  const preview=await previewThreadMigration({journal,workspaceId:'workspace',sessionIds:['parent','child']});
  assert.equal(preview.state,'preview_ready');
  assert.deepEqual(preview.analyses[0].threads.map(row=>row.sessionId),['parent','child']);
  assert.equal(preview.analyses[0].threads[1].anchor.seq,4);
  assert.equal(preview.viewBindings[0].analysisId,preview.analyses[0].analysisId);
  assert.equal(preview.inputs.every(row=>typeof row.digest==='string'),true);
  assert.deepEqual((await journal.get('analysis-chat-1')).threads[1],{sessionId:'child',title:'Child',parentSessionId:'parent',atSeq:4});
});

test('migration preview reports unauthorized sessions and ambiguous approved-view links', async t => {
  const root = await mkdtemp(join(tmpdir(), 'sina-thread-migration-issues-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const journal=createOperationJournal(root), viewId='view-2';
  const viewKey=`approved-view-${createHash('sha256').update(viewId).digest('hex')}`;
  await journal.put({id:'analysis',threads:[{sessionId:'secret',title:'Private'}]});
  await journal.put({id:viewKey,viewId,title:'Saved view'});
  await journal.put({id:`request-approved-${viewId}`,operation:{sessionId:'secret'}});
  const {previewThreadMigration}=await import('../native/thread-store.mjs');
  const preview=await previewThreadMigration({journal,workspaceId:'workspace',sessionIds:[]});
  assert.equal(preview.state,'review_required');
  assert.ok(preview.issues.some(issue=>issue.code==='UNAUTHORIZED_OR_INVALID_SESSION'));
  assert.ok(preview.issues.some(issue=>issue.code==='UNMAPPED_APPROVED_VIEW'));
  assert.equal(preview.analyses.length,1);
  assert.equal(preview.analyses[0].threads.length,0);
  assert.equal(preview.viewBindings[0].status,'review_required');
});
