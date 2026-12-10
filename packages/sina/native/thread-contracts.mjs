export const THREAD_STATE_ID = 'thread-state-v2';
export const THREAD_STATE_LIMITS = Object.freeze({ analyses: 200, threads: 50, references: 100, receipts: 2000, bytes: 8 * 1024 * 1024 });
export const THREAD_VIEW_LIMITS = Object.freeze({ items:50, bytes:1024*1024, coordinate:1000000 });

export function emptyThreadState(workspaceId) {
  if (typeof workspaceId !== 'string' || !workspaceId) throw new TypeError('Trusted workspace identity is required.');
  return { id: THREAD_STATE_ID, schemaVersion: 2, workspaceId, revision: 0,
    migration: { state: 'review_required', inputs: [], issues: [], legacyMode: true },
    projects: { items: [] }, analyses: [], viewBindings: [], operations: [], receipts: [] };
}

export function validateThreadState(state, workspaceId) {
  const fail = message => { throw Object.assign(new Error(message), { code: 'INVALID_STATE' }); };
  if (!state || state.id !== THREAD_STATE_ID || state.schemaVersion !== 2 || state.workspaceId !== workspaceId ||
      !Number.isSafeInteger(state.revision) || state.revision < 0 || !Array.isArray(state.analyses) ||
      !Array.isArray(state.viewBindings) || !Array.isArray(state.operations) || !Array.isArray(state.receipts) ||
      !Array.isArray(state.projects?.items) || !state.migration || !['complete','review_required','rolled_back'].includes(state.migration.state) ||
      !Array.isArray(state.migration.inputs) || !Array.isArray(state.migration.issues) || typeof state.migration.legacyMode !== 'boolean') fail('Invalid thread state envelope.');
  if (state.analyses.length > THREAD_STATE_LIMITS.analyses || state.receipts.length > THREAD_STATE_LIMITS.receipts) fail('Thread state limit exceeded.');
  const analysisIds=new Set();
  for (const analysis of state.analyses) {
    if (!analysis || typeof analysis.analysisId !== 'string' || !analysis.analysisId || analysisIds.has(analysis.analysisId) ||
        !(analysis.projectId===null||typeof analysis.projectId==='string') || !(analysis.chatId===null||typeof analysis.chatId==='string') ||
        !Array.isArray(analysis.aliases?.legacyKeys) || !Array.isArray(analysis.aliases?.approvedViewIds) ||
        !Array.isArray(analysis.threads) || !Array.isArray(analysis.references) || !Array.isArray(analysis.synthesis) ||
        analysis.threads.length > THREAD_STATE_LIMITS.threads || analysis.references.length > THREAD_STATE_LIMITS.references) fail('Invalid analysis record.');
    analysisIds.add(analysis.analysisId);
    const ids = new Set();
    for (const thread of analysis.threads) {
      if (!thread || typeof thread.sessionId !== 'string' || !thread.sessionId || ids.has(thread.sessionId) || typeof thread.title !== 'string' || typeof thread.archived !== 'boolean' ||
          !(thread.parentSessionId===null||typeof thread.parentSessionId==='string')) fail('Invalid thread record.');
      ids.add(thread.sessionId);
      if (thread.anchor !== null && thread.anchor !== undefined) {
        const a = thread.anchor;
        if (!a || typeof a.sessionId !== 'string' || !Number.isSafeInteger(a.seq) || a.seq < 0 || typeof a.kind !== 'string') fail('Invalid native event anchor.');
      }
    }
  }
  for(const binding of state.viewBindings) if(!binding||typeof binding.viewId!=='string'||
      !(binding.sessionId===null||typeof binding.sessionId==='string')||!(binding.analysisId===null||analysisIds.has(binding.analysisId))||
      !Array.isArray(binding.sourceKeys)||!['bound','unbound','deleted','review_required'].includes(binding.status)) fail('Invalid view binding.');
  if(state.operations.length>THREAD_STATE_LIMITS.receipts)fail('Thread operation limit exceeded.');
  const operationKeys=new Set();
  for(const operation of state.operations){
    const key=`${operation?.principal}\0${operation?.requestId}`;
    if(!operation||typeof operation.requestId!=='string'||!operation.requestId||typeof operation.principal!=='string'||!operation.principal||
        typeof operation.analysisId!=='string'||!analysisIds.has(operation.analysisId)||typeof operation.action!=='string'||
        typeof operation.inputDigest!=='string'||!operation.inputDigest||operationKeys.has(key)||
        !['prepared','dispatching','accepted','succeeded','failed','unknown','cancelled'].includes(operation.phase)||
        !(operation.candidateSessionId===null||typeof operation.candidateSessionId==='string')||
        !(operation.nativeReceipt===null||typeof operation.nativeReceipt==='object')||
        !(operation.result===null||typeof operation.result==='object')||!(operation.error===null||typeof operation.error==='object'))fail('Invalid operation receipt.');
    operationKeys.add(key);
  }
  for(const project of state.projects.items)if(!project||typeof project.id!=='string'||!Array.isArray(project.chats)||!Array.isArray(project.datasetVersions))fail('Invalid project record.');
  const json = JSON.stringify(state);
  if (Buffer.byteLength(json, 'utf8') > THREAD_STATE_LIMITS.bytes) fail('Thread state size limit exceeded.');
  return state;
}

export function emptyThreadView(id,analysisId){
  if(typeof id!=='string'||!id.startsWith('thread-view-v2-')||typeof analysisId!=='string'||!analysisId)throw new TypeError('Scoped analysis view identity is required.');
  return {id,schemaVersion:2,analysisId,revision:0,mode:'columns',positions:{},collapsed:[],viewport:{x:0,y:0,zoom:0.72},
    focusedSessionId:null,selectedIds:[],follow:false,pinnedHighlight:null,receipts:[]};
}

export function validateThreadView(view,id,analysisId){
  const fail=message=>{throw Object.assign(new Error(message),{code:'INVALID_STATE'});};
  const uniqueIds=values=>Array.isArray(values)&&values.length<=THREAD_VIEW_LIMITS.items&&values.every(value=>typeof value==='string'&&value)&&new Set(values).size===values.length;
  if(!view||view.id!==id||view.schemaVersion!==2||view.analysisId!==analysisId||!Number.isSafeInteger(view.revision)||view.revision<0||
      !['columns','spatial'].includes(view.mode)||!view.positions||typeof view.positions!=='object'||Array.isArray(view.positions)||
      Object.keys(view.positions).length>THREAD_VIEW_LIMITS.items||!uniqueIds(view.collapsed)||!uniqueIds(view.selectedIds)||
      !view.viewport||![view.viewport.x,view.viewport.y,view.viewport.zoom].every(Number.isFinite)||
      Math.abs(view.viewport.x)>THREAD_VIEW_LIMITS.coordinate||Math.abs(view.viewport.y)>THREAD_VIEW_LIMITS.coordinate||view.viewport.zoom<0.25||view.viewport.zoom>1.6||
      !(view.focusedSessionId===null||typeof view.focusedSessionId==='string')||typeof view.follow!=='boolean'||
      !(view.pinnedHighlight===null||typeof view.pinnedHighlight==='string')||!Array.isArray(view.receipts)||view.receipts.length>THREAD_STATE_LIMITS.receipts)fail('Invalid thread view state.');
  for(const [key,point]of Object.entries(view.positions))if(!key||key.length>200||!point||typeof point!=='object'||Array.isArray(point)||
      Object.keys(point).length!==2||!Object.hasOwn(point,'x')||!Object.hasOwn(point,'y')||!Number.isFinite(point.x)||!Number.isFinite(point.y)||
      Math.abs(point.x)>THREAD_VIEW_LIMITS.coordinate||Math.abs(point.y)>THREAD_VIEW_LIMITS.coordinate)fail('Invalid thread position.');
  if(Buffer.byteLength(JSON.stringify(view),'utf8')>THREAD_VIEW_LIMITS.bytes)fail('Thread view size limit exceeded.');
  return view;
}
