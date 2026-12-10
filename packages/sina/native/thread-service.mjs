import { THREAD_TOOL_REQUIREMENTS } from './thread-tools.mjs';

const METHOD_CAPABILITIES = Object.freeze({
  listAuthorized: ['membership'],
  readPublic: ['membership', 'history'],
  getStatus: ['membership', 'status'],
  resolveAnchor: ['membership', 'history'],
  forkNative: ['membership', 'history', 'fork', 'writer'],
  createNative: ['membership', 'create', 'writer'],
  submitNative: ['membership', 'prompt', 'writer'],
  lookupOperation: ['membership', 'writer'],
  deliverViewIntent: ['membership', 'viewIntent'],
});

const unavailable = (message, capabilities = []) => ({ ok: false, error: { code: 'UNAVAILABLE', message, details: { capabilities } } });
const fail = (code, message) => ({ ok: false, error: { code, message, details: {} } });

function validScope(scope) {
  return scope && typeof scope === 'object' && typeof scope.workspaceId === 'string' && !!scope.workspaceId &&
    typeof scope.analysisId === 'string' && !!scope.analysisId && typeof scope.principal === 'string' && !!scope.principal &&
    Array.isArray(scope.sessionIds) && scope.sessionIds.every(id => typeof id === 'string' && !!id) &&
    new Set(scope.sessionIds).size === scope.sessionIds.length;
}

function requestedSession(method, input) {
  switch (method) {
    case 'readPublic': case 'getStatus': return input[0];
    case 'resolveAnchor': case 'forkNative': return input[0]?.sessionId;
    case 'submitNative': return input[0]?.sessionId;
    case 'deliverViewIntent': return input[0]?.action === 'clear' ? undefined : input[0]?.sessionId;
    case 'lookupOperation': return typeof input[0] === 'object' ? input[0]?.sessionId : undefined;
    default: return undefined;
  }
}

function requiresSession(method,input) {
  return ['readPublic','getStatus','resolveAnchor','forkNative','submitNative'].includes(method) ||
    (method==='deliverViewIntent'&&input[0]?.action!=='clear');
}

function immutableScope(scope) {
  const copy = structuredClone(scope);
  const freeze = value => {
    if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
    for (const child of Object.values(value)) freeze(child);
    return Object.freeze(value);
  };
  return freeze(copy);
}

function envelope(value) {
  return value && typeof value === 'object' && typeof value.ok === 'boolean' ? value : { ok: true, value };
}

/**
 * Narrow boundary for a host-provided, already-authorized native thread adapter.
 * It never receives a raw DSH controller and never derives scope from tool args.
 */
export function createThreadService({ capabilities = {}, resolveScope, adapter, authorize } = {}) {
  const declared = typeof capabilities === 'function' ? capabilities : () => capabilities;

  async function getCapabilities() {
    let manifest;
    try { manifest = await declared(); }
    catch { return {}; }
    const rows = manifest?.capabilities || manifest || {};
    let runtime;
    try { runtime = await adapter?.getCapabilities?.(); }
    catch { runtime = null; }
    const current = {};
    for (const [name, row] of Object.entries(rows)) {
      const hostState = runtime?.[name]?.state;
      const state = hostState === 'unavailable' ? 'unavailable'
        : row?.state === 'supported' && hostState !== 'supported' ? 'unverified' : row?.state;
      current[name] = { ...row, state };
    }
    return current;
  }

  async function invoke(method, scope, input, signal) {
    const current = await getCapabilities();
    const missing = METHOD_CAPABILITIES[method].filter(name => current[name]?.state !== 'supported');
    if (missing.length) return unavailable('Required native Sina thread capability is not qualified.', missing);
    if (!validScope(scope)) return unavailable('A trusted workspace, analysis, and principal scope is required.', ['authorization']);
    const sessionId=requestedSession(method,input);
    if(requiresSession(method,input)&&typeof sessionId!=='string')return fail('INVALID_ARGUMENT','A native session ID is required for this operation.');
    if(sessionId!==undefined&&!scope.sessionIds.includes(sessionId))return fail('NOT_FOUND_OR_FORBIDDEN','The requested session is outside the authorized analysis scope.');
    if (signal?.aborted) return fail('CANCELLED', 'The native thread request was cancelled before dispatch.');
    const operation = adapter?.[method];
    if (typeof operation !== 'function') return unavailable('No qualified native thread service adapter is installed.', [method]);
    try {
      return envelope(await operation(immutableScope(scope), ...structuredClone(input), signal));
    } catch (error) {
      return fail(typeof error?.code === 'string' ? error.code : 'UNAVAILABLE', String(error?.message || 'Native thread service failed.'));
    }
  }

  const methods = {
    listAuthorized: (scope, query = {}, signal) => invoke('listAuthorized', scope, [query], signal),
    readPublic: (scope, sessionId, options = {}, signal) => invoke('readPublic', scope, [sessionId, options], signal),
    getStatus: (scope, sessionId, signal) => invoke('getStatus', scope, [sessionId], signal),
    resolveAnchor: (scope, anchor, signal) => invoke('resolveAnchor', scope, [anchor], signal),
    forkNative: (scope, anchor, signal) => invoke('forkNative', scope, [anchor], signal),
    createNative: (scope, preset, model, signal) => invoke('createNative', scope, [preset, model], signal),
    submitNative: (scope, capturedRequest, signal) => invoke('submitNative', scope, [capturedRequest], signal),
    lookupOperation: (scope, receipt, signal) => invoke('lookupOperation', scope, [receipt], signal),
    deliverViewIntent: (scope, intent, signal) => invoke('deliverViewIntent', scope, [intent], signal),
  };

  const directTools = {
    list: (scope, args, signal) => methods.listAuthorized(scope, {
      ...(args.query !== undefined ? { query: args.query } : {}), ...(args.status !== undefined ? { status: args.status } : {}),
      ...(args.limit !== undefined ? { limit: args.limit } : {}), ...(args.cursor !== undefined ? { cursor: args.cursor } : {}),
    }, signal),
    read: (scope, args, signal) => methods.readPublic(scope, args.sessionId, {
      ...(args.atSeq !== undefined ? { beforeSeq: args.atSeq } : {}), ...(args.limit !== undefined ? { limit: args.limit } : {}),
      ...(args.cursor !== undefined ? { cursor: args.cursor } : {}),
    }, signal),
    focus: (scope, args, signal) => methods.deliverViewIntent(scope, args, signal),
    operation: (scope, args, signal) => methods.lookupOperation(scope, args.operationId, signal),
  };

  async function executeTool(name, args, exec) {
    const requirements = THREAD_TOOL_REQUIREMENTS[name] || [];
    const current = await getCapabilities();
    const missing = requirements.filter(capability => current[capability]?.state !== 'supported');
    if (missing.length) return unavailable('Required native Sina thread capability is not qualified.', missing);
    if (typeof resolveScope !== 'function') return unavailable('The host does not provide trusted Agent invocation scope.', ['authorization']);
    let scope;
    try { scope = await resolveScope(exec); }
    catch { return unavailable('The host could not resolve trusted Agent invocation scope.', ['authorization']); }
    if (!validScope(scope)) return unavailable('A trusted workspace, analysis, and principal scope is required.', ['authorization']);
    if (exec?.signal?.aborted) return fail('CANCELLED', 'The native thread request was cancelled before dispatch.');
    const toolAdapter = directTools[name] || adapter?.tools?.[name];
    if (typeof toolAdapter !== 'function') return unavailable('No qualified native thread operation adapter is installed.', requirements);
    try {
      return directTools[name]
        ? await toolAdapter(immutableScope(scope), structuredClone(args), exec?.signal)
        : envelope(await toolAdapter(immutableScope(scope), structuredClone(args), exec?.signal));
    }
    catch (error) { return fail(typeof error?.code === 'string' ? error.code : 'UNAVAILABLE', String(error?.message || 'Native thread operation failed.')); }
  }

  const handlers = Object.fromEntries(Object.keys(THREAD_TOOL_REQUIREMENTS).map(name => [name, (args, exec) => executeTool(name, args, exec)]));
  return Object.freeze({ getCapabilities, handlers, ...(typeof authorize === 'function' ? { authorize } : {}), ...methods });
}
