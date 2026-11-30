import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseCsv } from '../native/csv.mjs';
import { createDatasetStore } from '../native/dataset-store.mjs';

test('CSV parses escaped quotes, newlines, nulls and safe numbers without changing identifiers', () => {
  assert.deepEqual(parseCsv('\uFEFFname,value,id\r\n"North, \"\"A\"\"",12.5,001\r\n"Two\nlines",,9007199254740993\r\n'), {
    columns: ['name','value','id'], rows: [['North, "A"',12.5,'001'], ['Two\nlines',null,'9007199254740993']] });
  assert.throws(() => parseCsv('x\n"broken'), /unclosed/);
  assert.throws(() => parseCsv('x\n"a"b'), /Malformed/);
});
test('CSV produces persistent dataset and editable chart with honest operation provenance', async t => {
  const root = await mkdtemp(join(tmpdir(), 'sina-chart-')); t.after(() => rm(root,{recursive:true,force:true}));
  const store = createDatasetStore({ workspaceId:'workspace-1',workspacePath:root });
  const imported = await store.importCsv({ name:'sample.csv',text:'month,revenue\nJan,10\nFeb,20\n' });
  const chart = await store.chart({ version:imported.version,kind:'bar',x:'month',y:'revenue',title:'Revenue by month',sessionId:'session-1' });
  assert.equal(chart.artifact.dataset.version,imported.version);
  assert.equal(chart.artifact.origin.sessionId,'session-1');
  assert.ok(chart.artifact.origin.operationId); assert.equal(chart.artifact.origin.toolCallId,undefined);
  assert.equal((await store.list()).length,1);
  assert.deepEqual((await (await store.journal()).get(chart.artifact.id)),chart.artifact);
  await assert.rejects(store.chart({version:imported.version,kind:'bar',x:'month',y:'missing',title:'Wrong',sessionId:'session-1'}),/column in the dataset/);
});
