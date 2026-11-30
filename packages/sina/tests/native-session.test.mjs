import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSessionAdapter } from '../native/session-adapter.mjs';

function fixture(overrides = {}) {
  const records = new Map(), calls = [];
  const ok = value => ({ ok: true, value });
  const service = {
    create: async args => { calls.push(['create', args]); return ok({ sessionId: args.sessionId }); },
    selectModel: async args => { calls.push(['model', args]); return ok({ selected: args }); },
    prompt: async args => { calls.push(['prompt', args]); return ok({ accepted: true }); },
    ...overrides,
  };
  const journal = { get: async id => structuredClone(records.get(id)),
    put: async value => records.set(value.id, structuredClone(value)) };
  let sequence = 0;
  return { records, calls, service, journal,
    adapter: createSessionAdapter({ service, journal, uuid: () => `id-${++sequence}` }) };
}
const input = () => ({ requestId: 'request-1', workspaceId: 'workspace-1',
  model: { provider: 'native-provider', model: 'native-model', reasoningEffort: 'medium' },
  content: [{ type: 'text', text: 'Analyze my dataset' }] });

test('captures destination and content, and deduplicates concurrent submission', async () => {
  const f = fixture(), request = input();
  const first = f.adapter.submit(request), second = f.adapter.submit(request);
  assert.equal(first, second);
  request.workspaceId = 'other'; request.content[0].text = 'changed';
  assert.equal((await first).phase, 'accepted');
  assert.deepEqual(f.calls.map(call => call[0]), ['create', 'model', 'prompt']);
  assert.equal(f.calls[0][1].workspaceId, 'workspace-1');
  assert.equal(f.calls[0][1].agentPreset, 'sina-analytics');
  assert.equal(f.calls[2][1].content[0].text, 'Analyze my dataset');
  await f.adapter.submit(input());
  assert.equal(f.calls.length, 3);
});

test('lost prompt receipt reuses original request and content after adapter restart', async () => {
  let attempts = 0;
  const received = [];
  const f = fixture({ prompt: async args => {
    received.push(args); if (++attempts === 1) throw new Error('connection lost');
    return { ok: true, value: { accepted: true } };
  } });
  assert.equal((await f.adapter.submit(input())).phase, 'unknown');
  const resumed = createSessionAdapter({ service: f.service, journal: f.journal });
  const changed = input(); changed.content[0].text = 'different';
  assert.equal((await resumed.submit(changed)).phase, 'accepted');
  assert.deepEqual(received[0], received[1]);
  assert.equal(f.calls.filter(call => call[0] === 'create').length, 1);
});

test('unknown session creation is not automatically repeated', async () => {
  let attempts = 0;
  const f = fixture({ create: async () => { attempts++; throw new Error('timeout'); } });
  const result = await f.adapter.submit(input());
  assert.equal(result.phase, 'unknown'); assert.equal(result.stage, 'create');
  await assert.rejects(f.adapter.submit(input()), /Reconcile/);
  assert.equal(attempts, 1);
});

test('explicit rejection is failed and never submitted to the model', async () => {
  const f = fixture({ selectModel: async () => ({ ok: false, error: { message: 'Unavailable model' } }) });
  const result = await f.adapter.submit(input());
  assert.equal(result.phase, 'failed'); assert.match(result.error, /Unavailable/);
  assert.equal(f.calls.some(call => call[0] === 'prompt'), false);
});

test('a journal failure prevents any model submission', async () => {
  let called = false;
  const adapter = createSessionAdapter({ service: { prompt: () => { called = true; } },
    journal: { get: async () => null, put: async () => { throw new Error('disk full'); } }, uuid: () => 'id' });
  await assert.rejects(adapter.submit(input()), /disk full/);
  assert.equal(called, false);
});

test('a request cannot be replayed into another workspace', async () => {
  const f = fixture(); await f.adapter.submit(input());
  await assert.rejects(f.adapter.submit({ ...input(), workspaceId: 'other' }), /another workspace/);
});
