import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRuntime } from '../runtime.mjs';

async function fixture(t, overrides = {}) {
  const dataDir = await mkdtemp(join(tmpdir(), 'sina-runtime-'));
  let launches = 0, kills = 0, options;
  const runtime = createRuntime({ python: process.execPath, dataDir, timeoutMs: 50,
    allocatePort: async () => 5568,
    spawnProcess: (_executable, args, opts) => {
      launches++; options = { args, ...opts };
      const child = new EventEmitter(); child.kill = () => { kills++; child.emit('exit', null); };
      return child;
    }, probe: async () => ({ ok: true }), ...overrides });
  t.after(async () => { await runtime.stop(); await rm(dataDir, { recursive: true, force: true }); });
  return { runtime, counts: () => ({ launches, kills }), options: () => options };
}

test('concurrent starts and mode re-entry reuse one runtime', async t => {
  const f = await fixture(t);
  const [a, b] = await Promise.all([f.runtime.start(), f.runtime.start()]);
  assert.equal(a.url, 'http://127.0.0.1:5568'); assert.deepEqual(a, b);
  await f.runtime.start(); assert.equal(f.counts().launches, 1);
  assert.equal(f.options().shell, false); assert.equal(f.options().windowsHide, true);
  assert.ok(f.options().args.includes('127.0.0.1'));
  await f.runtime.stop(); assert.equal(f.runtime.status().phase, 'stopped');
});

test('readiness timeout stops owned process and permits retry', async t => {
  let ready = false;
  const f = await fixture(t, { probe: async () => ({ ok: ready }) });
  await assert.rejects(f.runtime.start(), /timed out/);
  assert.equal(f.runtime.status().phase, 'failed'); assert.equal(f.counts().kills, 1);
  ready = true; await f.runtime.start(); assert.equal(f.counts().launches, 2);
});

test('missing interpreter yields an actionable error', async t => {
  const f = await fixture(t, { spawnProcess: () => {
    const child = new EventEmitter(); child.kill = () => {};
    queueMicrotask(() => child.emit('error', new Error('ENOENT'))); return child;
  }, probe: async () => { await new Promise(resolve => setTimeout(resolve, 1)); return { ok: false }; } });
  await assert.rejects(f.runtime.start(), /Verify its installation/);
  assert.equal(f.runtime.status().phase, 'failed');
});

test('relative runtime paths are rejected', () => {
  assert.throws(() => createRuntime({ python: 'python', dataDir: './data' }), /absolute/);
});

test('shutdown cancels startup before its readiness deadline', async t => {
  let entered, release;
  const reachedProbe = new Promise(resolve => { entered = resolve; });
  const blockedProbe = new Promise(resolve => { release = resolve; });
  const f = await fixture(t, { timeoutMs: 60000, probe: async () => { entered(); await blockedProbe; return { ok: true }; } });
  const start = f.runtime.start();
  const rejected = assert.rejects(start, /cancelled/);
  await reachedProbe;
  const stopping = f.runtime.stop();
  assert.equal(f.counts().kills, 1);
  release(); await stopping; await rejected;
  assert.equal(f.runtime.status().phase, 'stopped');
});
