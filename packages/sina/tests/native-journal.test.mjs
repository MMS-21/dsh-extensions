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
