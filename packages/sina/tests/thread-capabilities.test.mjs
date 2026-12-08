import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('thread capability manifest records qualification for each seam', async () => {
  const manifest = JSON.parse(await readFile(new URL('../native/thread-capabilities.json', import.meta.url), 'utf8'));
  assert.equal(manifest.format, 1);
  for (const name of ['membership', 'history', 'status', 'viewIntent', 'fork', 'create', 'prompt', 'referenceRead', 'contextSubmit', 'writer']) {
    const capability = manifest.capabilities[name];
    assert.ok(capability, name);
    assert.ok(['unverified', 'unavailable', 'supported'].includes(capability.state), name);
    assert.ok(['host', 'browser', 'agent'].includes(capability.scope), name);
    assert.ok(Array.isArray(capability.evidence), name);
    assert.ok(capability.reason, name);
    if (capability.state === 'supported') assert.ok(capability.evidence.length, name);
  }
});

