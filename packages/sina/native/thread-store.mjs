import { createHash } from 'node:crypto';
import { lstat, mkdir, open as openFile, readFile, realpath } from 'node:fs/promises';
import { isAbsolute, join, relative } from 'node:path';
import { randomUUID } from 'node:crypto';
import { openThreadJournalOwner } from './operation-journal.mjs';
import { emptyThreadState, emptyThreadView, THREAD_STATE_ID, validateThreadState, validateThreadView } from './thread-contracts.mjs';
import { prepareThreadOperation, transitionThreadOperation } from './thread-operations.mjs';

const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const hash = value => createHash('sha256').update(value).digest('hex');
const recoveryByRoot = new Map();

/** Read-only identity map. It never guesses from titles or timestamps. */
export async function previewThreadMigration({ journal, workspaceId, sessionIds = [] }) {
  const read = id => journal.read ? journal.read(id) : journal.get(id);
  if (typeof read !== 'function' || typeof journal.listIds !== 'function') throw new TypeError('A host-selected journal reader is required.');
  const projectsRecord=await read('projects');
  const projects = projectsRecord ?? {items:[]};
  const projectItems = Array.isArray(projects.items) ? structuredClone(projects.items) : [];
  const keys = await journal.listIds('analysis');
  const analyses = [], issues = [], mapped = new Map();
  if(projectsRecord&&!Array.isArray(projectsRecord.items))issues.push({code:'INVALID_PROJECT_INDEX',keys:['projects'],sessionIds:[]});
  const authorized = new Set(sessionIds);
  const inputIds = new Set(['projects', ...keys]);
  const record = async key => {
    const value = await read(key);
    return value === undefined ? null : value;
  };
  const chatRows = [];
  const projectIds = new Set();
  const chatIds = new Set();
  for (const project of projectItems) {
    if (typeof project?.id !== 'string' || projectIds.has(project.id) || !Array.isArray(project.chats)) {
      issues.push({code:'INVALID_PROJECT_IDENTITY',keys:['projects'],sessionIds:[]});
      continue;
    }
    projectIds.add(project.id);
    for (const chat of project.chats) {
      if (typeof chat?.id !== 'string' || chatIds.has(chat.id)) {
        issues.push({code:'INVALID_CHAT_IDENTITY',keys:['projects'],sessionIds:[]});
        continue;
      }
      chatIds.add(chat.id);
      chatRows.push({project, chat, key:`analysis-${chat.id}`});
    }
  }
  const normalizeGraph = (legacy, key) => {
    if (!Array.isArray(legacy?.threads)) {
      issues.push({code:'INVALID_LEGACY_GRAPH',keys:[key],sessionIds:[]});
      return [];
    }
    const bySession = new Map(), output=[];
    for (const row of legacy.threads) {
      if (!row || typeof row.sessionId !== 'string' || !authorized.has(row.sessionId) || typeof row.title !== 'string') {
        issues.push({code:'UNAUTHORIZED_OR_INVALID_SESSION',keys:[key],sessionIds:[row?.sessionId].filter(id=>typeof id==='string')});
        continue;
      }
      const thread={sessionId:row.sessionId,title:row.title,parentSessionId:row.parentSessionId??null,
        anchor:Number.isSafeInteger(row.atSeq)?{sessionId:row.parentSessionId??row.sessionId,seq:row.atSeq,kind:'legacy-boundary',forkEligibility:'unverified'}:null,archived:false};
      if(thread.parentSessionId&&!thread.anchor)issues.push({code:'MISSING_FORK_BOUNDARY',keys:[key],sessionIds:[thread.sessionId,thread.parentSessionId]});
      const previous=bySession.get(thread.sessionId);
      if (previous) {
        if (JSON.stringify(previous)!==JSON.stringify(thread)) issues.push({code:'CONFLICTING_THREAD_IDENTITY',keys:[key],sessionIds:[thread.sessionId]});
        continue;
      }
      bySession.set(thread.sessionId,thread); output.push(thread);
    }
    for (const thread of output) if (thread.parentSessionId && !authorized.has(thread.parentSessionId)) {
      issues.push({code:'UNAUTHORIZED_PARENT',keys:[key],sessionIds:[thread.sessionId,thread.parentSessionId]});
    }
    return output;
  };
  const makeAnalysis=(analysisId,projectId,chatId,key,threads)=>({analysisId,projectId,chatId,
    aliases:{legacyKeys:[key],approvedViewIds:[]},threads,references:[],synthesis:[]});
  const addAnalysis=analysis=>{
    analyses.push(analysis);
    for (const thread of analysis.threads) mapped.set(thread.sessionId,[...(mapped.get(thread.sessionId)||[]),analysis]);
  };
  for (const {project,chat,key} of chatRows) {
    const legacy = await record(key);
    inputIds.add(key);
    if (!legacy) continue;
    const threads = normalizeGraph(legacy,key);
    const analysisId=`a-${hash(`${workspaceId}\0chat\0${chat.id}`)}`;
    if (threads.length) addAnalysis(makeAnalysis(analysisId,project.id,chat.id,key,threads));
  }
  for (const key of keys.filter(key => key === 'analysis' || key.startsWith('analysis-'))) {
    if (key === 'analysis-' || chatRows.some(row=>row.key===key)) continue;
    const legacy = await record(key);
    if (!legacy || !Array.isArray(legacy.threads)) continue;
    if(key.startsWith('analysis-')){
      const chatId=key.slice('analysis-'.length);
      if(!chatIds.has(chatId))issues.push({code:'MISSING_PROJECT_OR_CHAT',keys:[key,'projects'],sessionIds:legacy.threads.map(row=>row?.sessionId).filter(id=>typeof id==='string')});
    }
    const threads=normalizeGraph(legacy,key);
    if (!threads.length) continue;
    const containing=analyses.filter(candidate=>candidate.chatId && threads.every(thread=>{
      const match=candidate.threads.find(row=>row.sessionId===thread.sessionId);
      return match && JSON.stringify(match)===JSON.stringify(thread);
    }));
    const overlaps=threads.filter(thread=>mapped.has(thread.sessionId));
    if (containing.length===1 && containing[0].threads.every(thread=>threads.some(row=>row.sessionId===thread.sessionId&&JSON.stringify(row)===JSON.stringify(thread)))) {
      containing[0].aliases.legacyKeys.push(key);
      continue;
    }
    const analysisId=key==='analysis' ? `a-${hash(`${workspaceId}\0legacy`)}` : `a-${hash(`${workspaceId}\0legacy-key\0${key}`)}`;
    if (overlaps.length) issues.push({code:'OVERLAPPING_LEGACY_GRAPH',keys:[key,...overlaps.flatMap(thread=>(mapped.get(thread.sessionId)||[]).flatMap(item=>item.aliases.legacyKeys))],sessionIds:overlaps.map(row=>row.sessionId)});
    addAnalysis(makeAnalysis(analysisId,null,null,key,threads));
  }
  for(const analysis of analyses)for(const thread of analysis.threads)if(thread.parentSessionId&&!analysis.threads.some(parent=>parent.sessionId===thread.parentSessionId)){
    issues.push({code:'MISSING_OR_CROSS_SCOPE_PARENT',keys:analysis.aliases.legacyKeys,sessionIds:[thread.sessionId,thread.parentSessionId]});
  }
  const approvedViewIds=[];
  for (const key of await journal.listIds('approved-view-')) {
    inputIds.add(key);
    const view=await record(key);
    if (view?.viewId && key === `approved-view-${hash(view.viewId)}`) approvedViewIds.push(view.viewId);
    else issues.push({code:'INVALID_APPROVED_VIEW_IDENTITY',keys:[key],sessionIds:[]});
  }
  const viewBindings=[];
  for (const viewId of approvedViewIds) {
    const receiptKey=`request-approved-${viewId}`;
    inputIds.add(receiptKey);
    const receipt=await record(receiptKey);
    const sessionId=receipt?.operation?.sessionId ?? receipt?.sessionId;
    const candidates=analyses.filter(row=>row.threads.some(thread=>thread.sessionId===sessionId));
    const view=await read(`approved-view-${hash(viewId)}`);
    const standaloneId=`a-${hash(`${workspaceId}\0view\0${viewId}`)}`;
    if (view?.deletedAt) {
      viewBindings.push({viewId,sessionId:null,analysisId:null,sourceKeys:[`approved-view-${hash(viewId)}`],status:'deleted'});
    } else if (!receipt) {
      analyses.push({analysisId:standaloneId,projectId:null,chatId:null,aliases:{legacyKeys:[],approvedViewIds:[viewId]},threads:[],references:[],synthesis:[]});
      viewBindings.push({viewId,sessionId:null,analysisId:standaloneId,sourceKeys:[`approved-view-${hash(viewId)}`],status:'unbound'});
    } else if (typeof sessionId==='string' && authorized.has(sessionId) && candidates.length===1) {
      candidates[0].aliases.approvedViewIds.push(viewId);
      viewBindings.push({viewId,sessionId,analysisId:candidates[0].analysisId,sourceKeys:[`approved-view-${hash(viewId)}`,receiptKey],status:'bound'});
    } else {
      issues.push({code:'UNMAPPED_APPROVED_VIEW',keys:[`approved-view-${hash(viewId)}`,receiptKey],sessionIds:sessionId?[sessionId]:[]});
      analyses.push({analysisId:standaloneId,projectId:null,chatId:null,aliases:{legacyKeys:[],approvedViewIds:[viewId]},threads:[],references:[],synthesis:[]});
      viewBindings.push({viewId,sessionId:null,analysisId:standaloneId,sourceKeys:[`approved-view-${hash(viewId)}`,receiptKey],status:'review_required'});
    }
  }
  const inputs=[];
  for (const key of [...inputIds].sort()) inputs.push({key,digest:digest(await record(key))});
  const candidate=emptyThreadState(workspaceId);
  candidate.projects.items=projectItems;
  candidate.analyses=analyses;
  candidate.viewBindings=viewBindings;
  candidate.migration={state:issues.length?'review_required':'complete',inputs,issues,legacyMode:true};
  return {state:issues.length?'review_required':'preview_ready',workspaceId,analyses,projects:projectItems,viewBindings,issues,inputs,candidate};
}

async function requireQuiescence(assertLegacyWritersQuiesced) {
  if (typeof assertLegacyWritersQuiesced !== 'function' || await assertLegacyWritersQuiesced() !== true)
    throw Object.assign(new Error('Legacy metadata writers must be demonstrably quiesced.'), { code:'UNAVAILABLE' });
}

/** Canonical thread state over the existing host-selected workspace journal. */
export async function openThreadStore({ root, workspaceId, assertLegacyWritersQuiesced, assertCompatibleClient, getAuthorizedSessionIds }) {
  const owner = await openThreadJournalOwner(root, workspaceId);
  const journalRoot=await realpath(root);
  const recoveryKey=`${journalRoot}\0${workspaceId}`;
  let recovering=recoveryByRoot.get(recoveryKey);
  if(!recovering){
    recovering=(async()=>{
      const current=validateThreadState(await owner.read(THREAD_STATE_ID)??emptyThreadState(workspaceId),workspaceId);
      const pending=current.operations.filter(operation=>operation.phase==='dispatching');
      if(!pending.length)return;
      // Only the first store opened after process start performs this transition.
      // A second same-process lease must not mistake live native work for a crash.
      const receipt=digest({workspaceId,revision:current.revision,operations:pending.map(row=>[row.principal,row.requestId,row.inputDigest])});
      await owner.update(THREAD_STATE_ID,{expectedRevision:current.revision,requestId:`recovery-${receipt}`,principal:'dsh-thread-recovery',inputDigest:receipt},state=>{
        const valid=validateThreadState(state,workspaceId);
        if(valid.migration.legacyMode||valid.migration.state!=='complete')throw Object.assign(new Error('Interrupted operations cannot be recovered before migration activation.'),{code:'UPGRADE_REQUIRED'});
        const operations=valid.operations.map(operation=>operation.phase==='dispatching'
          ?transitionThreadOperation(operation,{type:'restart',requestId:operation.requestId,principal:operation.principal})
          :operation);
        return {...valid,operations};
      });
    })();
    recoveryByRoot.set(recoveryKey,recovering);
    recovering.catch(()=>{if(recoveryByRoot.get(recoveryKey)===recovering)recoveryByRoot.delete(recoveryKey);});
  }
  try{await recovering;}catch(error){await owner.dispose();throw error;}
  let disposed = false;
  async function read() {
    if (disposed) throw new Error('Thread store is closed.');
    // A missing record is a read-only migration preview; opening never activates v2.
    const state = await owner.read(THREAD_STATE_ID) ?? emptyThreadState(workspaceId);
    return validateThreadState(state, workspaceId);
  }
  const viewIdFor=(analysisId,principal)=>`thread-view-v2-${hash(`${analysisId}\0${principal}`)}`;
  async function readView({analysisId,principal}){
    if(disposed)throw new Error('Thread store is closed.');
    if(typeof principal!=='string'||!principal)throw Object.assign(new Error('An authenticated view principal is required.'),{code:'UNAVAILABLE'});
    const state=await read();
    if(state.migration.state!=='complete'||state.migration.legacyMode)throw Object.assign(new Error('Persistent thread views are not activated.'),{code:'UPGRADE_REQUIRED'});
    if(!state.analyses.some(row=>row.analysisId===analysisId))throw Object.assign(new Error('Analysis is outside the current workspace.'),{code:'NOT_FOUND_OR_FORBIDDEN'});
    const id=viewIdFor(analysisId,principal);
    return validateThreadView(await owner.read(id)??emptyThreadView(id,analysisId),id,analysisId);
  }
  async function update({ expectedRevision, requestId, principal, action, input }, apply) {
    if (disposed) throw new Error('Thread store is closed.');
    const before = await read();
    if (before.migration.state !== 'complete' || before.migration.legacyMode) throw Object.assign(new Error('Thread state requires migration review.'), { code: 'UPGRADE_REQUIRED' });
    if (typeof action !== 'string' || !action || typeof apply !== 'function') throw new TypeError('A typed action is required.');
    const inputDigest = digest({ workspaceId, action, input });
    return owner.update(THREAD_STATE_ID, { expectedRevision, requestId, principal, inputDigest }, async current => {
      const state = validateThreadState(current, workspaceId);
      if (state.migration.state !== 'complete' || state.migration.legacyMode) throw Object.assign(new Error('Thread state requires migration review.'), { code: 'UPGRADE_REQUIRED' });
      const next = apply(structuredClone(state));
      if(next&&typeof next.then==='function'){Promise.resolve(next).catch(()=>{});throw new TypeError('Thread state patches must be synchronous; perform native calls before entering the writer queue.');}
      return validateThreadState(next, workspaceId);
    });
  }
  return {
    read,
    /** Commit an unchanged, issue-free preview. The canonical graph remains disabled until the
     * host separately proves that all clients use the revisioned compatibility path. */
    async commitMigration({ requestId, principal }) {
      if (disposed) throw new Error('Thread store is closed.');
      await requireQuiescence(assertLegacyWritersQuiesced);
      if (typeof getAuthorizedSessionIds !== 'function') throw Object.assign(new Error('Authorized native session membership is required for migration.'), { code:'UNAVAILABLE' });
      const sessionIds=await getAuthorizedSessionIds();
      if(!Array.isArray(sessionIds)||sessionIds.some(id=>typeof id!=='string'||!id))throw Object.assign(new Error('Trusted authorized session membership is invalid.'),{code:'UNAVAILABLE'});
      const preview=await previewThreadMigration({journal:owner,workspaceId,sessionIds});
      if (preview.state !== 'preview_ready' || preview.issues.length) throw Object.assign(new Error('Only a clean migration preview can be committed.'), { code:'UPGRADE_REQUIRED',details:{issues:preview.issues} });
      const current = await read();
      if (current.migration.state === 'complete') return current;
      if (!['review_required','rolled_back'].includes(current.migration.state) || current.migration.legacyMode !== true) throw Object.assign(new Error('Migration source state changed.'), { code:'CONFLICT' });
      const digestInput = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
      for (const input of preview.inputs) {
        const actual = digestInput((await owner.read(input.key)) ?? null);
        if (actual !== input.digest) throw Object.assign(new Error(`Migration input changed: ${input.key}`), { code:'CONFLICT' });
      }
      const backupRoot = join(journalRoot, 'thread-migration-v2-backup');
      try{await mkdir(backupRoot);}catch(error){if(error.code!=='EEXIST')throw error;}
      const backupStat=await lstat(backupRoot),backupCanonical=await realpath(backupRoot),backupRelative=relative(journalRoot,backupCanonical);
      if(!backupStat.isDirectory()||backupStat.isSymbolicLink()||backupRelative==='..'||backupRelative.startsWith(`..${process.platform==='win32'?'\\':'/'}`)||isAbsolute(backupRelative))
        throw new Error('Migration backup directory must remain inside the host-selected journal root.');
      const backupDir = join(backupRoot, `migration-${randomUUID()}`);
      await mkdir(backupDir);
      const manifest = [];
      for (const {key,digest:expected} of preview.inputs) {
        if (!/^[a-zA-Z0-9_-]{1,128}$/.test(key)) throw new Error('Unsafe migration input identity.');
        const value = await owner.read(key);
        if (value === undefined) { manifest.push({key,digest:expected,missing:true}); continue; }
        const sourcePath=join(journalRoot,`${key}.json`),sourceStat=await lstat(sourcePath),sourceReal=await realpath(sourcePath),sourceRelative=relative(journalRoot,sourceReal);
        if(sourceStat.isSymbolicLink()||sourceRelative==='..'||sourceRelative.startsWith(`..${process.platform==='win32'?'\\':'/'}`)||isAbsolute(sourceRelative))
          throw new Error(`Migration source record escapes the host-selected journal root: ${key}`);
        const bytes = await readFile(sourcePath);
        if (digestInput(JSON.parse(bytes.toString('utf8'))) !== expected) throw Object.assign(new Error(`Migration input changed during backup: ${key}`), { code:'CONFLICT' });
        const handle = await openFile(join(backupDir, `${key}.json`), 'wx');
        try { await handle.writeFile(bytes); await handle.sync(); } finally { await handle.close(); }
        manifest.push({key,digest:expected,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length});
      }
      const manifestHandle = await openFile(join(backupDir, 'manifest.json'), 'wx');
      try { await manifestHandle.writeFile(JSON.stringify({format:1,workspaceId,inputs:manifest})); await manifestHandle.sync(); }
      finally { await manifestHandle.close(); }
      const candidate = validateThreadState({ ...structuredClone(preview.candidate), revision:0,
        migration:{ ...preview.candidate.migration, state:'complete', legacyMode:true, issues:[] } }, workspaceId);
      const inputDigest = digestInput({workspaceId,inputs:preview.inputs});
      return owner.update(THREAD_STATE_ID,{expectedRevision:current.revision,requestId,principal,inputDigest},async currentState=>{
        if (currentState && (!['review_required','rolled_back'].includes(currentState.migration?.state) || currentState.migration?.legacyMode !== true)) throw Object.assign(new Error('Thread migration was concurrently committed.'),{code:'CONFLICT'});
        for(const input of preview.inputs){
          let actual=digestInput(null);
          try{actual=digestInput(JSON.parse(await readFile(join(journalRoot,`${input.key}.json`),'utf8')));}
          catch(error){if(error.code!=='ENOENT')throw error;}
          if(actual!==input.digest)throw Object.assign(new Error(`Migration input changed before commit: ${input.key}`),{code:'CONFLICT'});
        }
        return candidate;
      });
    },
    /** Disable a committed migration only before activation. Legacy records were never removed
     * or rewritten, so rollback changes only the canonical marker and preserves the backup. */
    async rollbackMigration({expectedRevision,requestId,principal}) {
      if (disposed) throw new Error('Thread store is closed.');
      await requireQuiescence(assertLegacyWritersQuiesced);
      const current=await read();
      if(current.migration.state==='rolled_back')return current;
      if(current.migration.state!=='complete'||current.migration.legacyMode!==true)
        throw Object.assign(new Error('Only a committed but inactive migration can be rolled back.'),{code:'UNAVAILABLE'});
      if(current.revision!==expectedRevision||current.revision!==1||current.operations.length)
        throw Object.assign(new Error('Migration changed or contains v2 operations; rollback requires a fresh review.'),{code:'CONFLICT'});
      const inputDigest=digest({workspaceId,action:'migration:rollback',expectedRevision});
      return owner.update(THREAD_STATE_ID,{expectedRevision,requestId,principal,inputDigest},async state=>{
        if(!state||state.revision!==expectedRevision||state.migration.state!=='complete'||state.migration.legacyMode!==true||state.operations.length)
          throw Object.assign(new Error('Migration changed before rollback.'),{code:'CONFLICT'});
        return {...state,migration:{...state.migration,state:'rolled_back',legacyMode:true,
          issues:[{code:'MIGRATION_ROLLED_BACK',keys:[],sessionIds:[]}]}};
      });
    },
    /** A clean migration never activates itself; compatibility and writer fencing are separate gates. */
    async activate({ requestId, principal }) {
      if (disposed) throw new Error('Thread store is closed.');
      await requireQuiescence(assertLegacyWritersQuiesced);
      const before = await read();
      if (before.migration.state !== 'complete' || !before.migration.legacyMode)
        throw Object.assign(new Error('A committed migration is required before activation.'), { code:'UPGRADE_REQUIRED' });
      if (typeof assertCompatibleClient !== 'function' || await assertCompatibleClient() !== true)
        throw Object.assign(new Error('Revisioned compatibility clients are not qualified.'), { code:'UNAVAILABLE' });
      const inputDigest = createHash('sha256').update(JSON.stringify({workspaceId,action:'activate'})).digest('hex');
      return owner.update(THREAD_STATE_ID,{expectedRevision:before.revision,requestId,principal,inputDigest},async currentState=>{
        const state=validateThreadState(currentState,workspaceId);
        if(state.migration.state!=='complete'||!state.migration.legacyMode)throw Object.assign(new Error('Thread activation state changed.'),{code:'CONFLICT'});
        return {...state,migration:{...state.migration,legacyMode:false}};
      });
    },
    update,
    async prepareOperation({expectedRevision,requestId,principal,analysisId,action,inputDigest,candidateSessionId=null,nativeReceipt=null}) {
      const operation=prepareThreadOperation({requestId,principal,analysisId,action,inputDigest,candidateSessionId,nativeReceipt});
      return update({expectedRevision,requestId,principal,action:'operation:prepare',input:{analysisId,action,inputDigest,candidateSessionId,nativeReceipt}},state=>{
        if(!state.analyses.some(row=>row.analysisId===analysisId))throw Object.assign(new Error('Analysis is outside the current workspace.'),{code:'NOT_FOUND_OR_FORBIDDEN'});
        if(state.operations.some(row=>row.requestId===requestId&&row.principal===principal))throw Object.assign(new Error('Operation request already exists.'),{code:'CONFLICT'});
        return {...state,operations:[...state.operations,operation]};
      });
    },
    async transitionOperation({expectedRevision,requestId,principal,targetRequestId,transition}) {
      return update({expectedRevision,requestId,principal,action:'operation:transition',input:{targetRequestId,transition}},state=>{
        const index=state.operations.findIndex(row=>row.requestId===targetRequestId&&row.principal===principal);
        if(index<0)throw Object.assign(new Error('Operation receipt was not found.'),{code:'NOT_FOUND_OR_FORBIDDEN'});
        const operations=[...state.operations];
        operations[index]=transitionThreadOperation(operations[index],{...structuredClone(transition),requestId:targetRequestId,principal});
        return {...state,operations};
      });
    },
    readView,
    async updateView({analysisId,principal,expectedRevision,requestId,patch}){
      if(disposed)throw new Error('Thread store is closed.');
      if(typeof principal!=='string'||!principal)throw Object.assign(new Error('An authenticated view principal is required.'),{code:'UNAVAILABLE'});
      const before=await read();
      if(before.migration.state!=='complete'||before.migration.legacyMode)throw Object.assign(new Error('Persistent thread views are not activated.'),{code:'UPGRADE_REQUIRED'});
      if(!before.analyses.some(row=>row.analysisId===analysisId))throw Object.assign(new Error('Analysis is outside the current workspace.'),{code:'NOT_FOUND_OR_FORBIDDEN'});
      const allowed=new Set(['mode','positions','collapsed','viewport','focusedSessionId','selectedIds','follow','pinnedHighlight']);
      if(!patch||typeof patch!=='object'||Array.isArray(patch)||Object.keys(patch).some(key=>!allowed.has(key)))throw new TypeError('Only personal thread-view fields may be changed.');
      const id=viewIdFor(analysisId,principal),inputDigest=digest({workspaceId,analysisId,patch});
      return owner.update(id,{expectedRevision,requestId,principal,inputDigest},async currentView=>{
        const current=validateThreadView(currentView??emptyThreadView(id,analysisId),id,analysisId);
        const next=validateThreadView({...current,...structuredClone(patch)},id,analysisId);
        return next;
      });
    },
    async dispose() { if (!disposed) { disposed = true; await owner.dispose(); } }
  };
}
