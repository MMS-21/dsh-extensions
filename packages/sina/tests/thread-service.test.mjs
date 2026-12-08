import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createThreadService } from '../native/thread-service.mjs';

const scope = () => ({ workspaceId: 'workspace-test', analysisId: 'analysis-test', principal: 'user-test', sessionIds: ['session-test'] });
const qualified = { membership: { state: 'supported' }, history: { state: 'supported' } };

test('thread service gates each call on the current capability state before native access', async () => {
  let state = 'supported', calls = 0;
  const service = createThreadService({
    capabilities: () => ({ membership: { state: 'supported' }, history: { state: 'supported' } }),
    resolveScope: scope,
    adapter: {
      getCapabilities: async () => ({ membership: { state }, history: { state } }),
      readPublic: async () => { calls++; return { events: [] }; },
    },
  });
  assert.deepEqual(await service.readPublic(scope(), 'session-test', { limit: 10 }), { ok: true, value: { events: [] } });
  state = 'unavailable';
  const blocked = await service.readPublic(scope(), 'session-test', { limit: 10 });
  assert.equal(blocked.error.code, 'UNAVAILABLE');
  assert.deepEqual(blocked.error.details.capabilities, ['membership', 'history']);
  assert.equal(calls, 1);
});

test('thread service requires a host-resolved scope and never trusts scope fields from tool arguments', async () => {
  let calls = 0;
  const hostCapabilities = { ...qualified, status: { state: 'supported' } };
  const service = createThreadService({
    capabilities: { membership: { state: 'supported' }, status: { state: 'supported' } },
    adapter: { getCapabilities: async () => hostCapabilities, tools: { list: async () => { calls++; return []; } } },
  });
  const result = await service.handlers.list({ workspaceId: 'attacker', analysisId: 'attacker' }, {});
  assert.equal(result.error.code, 'UNAVAILABLE');
  assert.deepEqual(result.error.details.capabilities, ['authorization']);
  assert.equal(calls, 0);
});

test('thread service passes an immutable captured scope and cancellation signal to its adapter', async () => {
  const controller = new AbortController();
  let observed;
  const service = createThreadService({
    capabilities: qualified,
    adapter: {
      getCapabilities: async () => qualified,
      readPublic: async (captured, sessionId, options, signal) => {
        observed = { captured, sessionId, options, signal };
        return { sessionId: 'session-test', events: [] };
      },
    },
  });
  const result = await service.readPublic(scope(), 'session-test', { limit: 10 }, controller.signal);
  assert.deepEqual(result, { ok: true, value: { sessionId: 'session-test', events: [] } });
  assert.equal(Object.isFrozen(observed.captured), true);
  assert.equal(Object.isFrozen(observed.captured.sessionIds), true);
  assert.equal(observed.signal, controller.signal);
  assert.equal(observed.sessionId, 'session-test');
  assert.deepEqual(observed.options, { limit: 10 });
});

test('thread tool bridge uses the host-resolved scope and strips workspace overrides from list arguments', async () => {
  const hostCapabilities = { membership: { state: 'supported' }, status: { state: 'supported' } };
  let observed;
  const service = createThreadService({
    capabilities: hostCapabilities,
    resolveScope: async () => scope(),
    adapter: {
      getCapabilities: async () => hostCapabilities,
      listAuthorized: async (captured, query) => { observed = { captured, query }; return { threads: [] }; },
    },
  });
  const result = await service.handlers.list({ query: 'sales', limit: 10, workspaceId: 'attacker' }, {});
  assert.deepEqual(result, { ok: true, value: { threads: [] } });
  assert.equal(observed.captured.workspaceId, 'workspace-test');
  assert.deepEqual(observed.query, { query: 'sales', limit: 10 });
});

test('thread service rejects session IDs outside the trusted analysis membership before adapter dispatch', async () => {
  const hostCapabilities={membership:{state:'supported'},history:{state:'supported'}};
  let calls=0;
  const service=createThreadService({capabilities:hostCapabilities,adapter:{
    getCapabilities:async()=>hostCapabilities,
    readPublic:async()=>{calls++;return {events:[]};},
  }});
  const result=await service.readPublic(scope(),'foreign-session',{limit:10});
  assert.equal(result.error.code,'NOT_FOUND_OR_FORBIDDEN');
  assert.equal(calls,0);
});

test('a nominal capability without a host adapter remains unavailable', async () => {
  const service = createThreadService({ capabilities: qualified, adapter: { getCapabilities: async () => qualified } });
  const result = await service.readPublic(scope(), 'session-test', { limit: 10 });
  assert.equal(result.error.code, 'UNAVAILABLE');
  assert.deepEqual(result.error.details.capabilities, ['readPublic']);
});

test('capability-manifest failures return typed unavailable without reaching the adapter', async () => {
  let calls=0;
  const service=createThreadService({
    capabilities:async()=>{throw new Error('manifest unavailable');},
    adapter:{readPublic:async()=>{calls++;return {events:[]};}},
  });
  const result=await service.readPublic(scope(),'session-test',{limit:10});
  assert.equal(result.error.code,'UNAVAILABLE');
  assert.equal(calls,0);
});
