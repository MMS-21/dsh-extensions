import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDataset, previewDataset, aggregateDataset, createChartDocument } from '../native/dataset.mjs';
const source = () => ({ workspaceId: 'workspace-1', name: 'Revenue', columns: ['region', 'revenue'],
  rows: [['North', 10], ['South', 4], ['North', 20], ['South', null]] });

test('version follows content and dataset cannot change beneath a chart', () => {
  const input = source(), dataset = createDataset(input);
  input.rows[0][1] = 999;
  assert.equal(dataset.rows[0][1], 10);
  assert.equal(dataset.version, createDataset(source()).version);
  assert.notEqual(dataset.version, createDataset(input).version);
  assert.throws(() => { dataset.rows[0][1] = 999; });
});
test('schema and bounded preview retain null information', () => {
  const dataset = createDataset(source());
  assert.equal(dataset.schema[1].nullCount, 1);
  assert.deepEqual(previewDataset(dataset, { offset: 1, limit: 1 }).rows, [['South', 4]]);
  assert.throws(() => previewDataset(dataset, { limit: 10000 }), /bounded/);
});
test('sum, mean and count handle nulls without treating them as zero measurements', () => {
  const dataset = createDataset(source());
  assert.deepEqual(aggregateDataset(dataset, { groupBy: 'region', value: 'revenue' }).rows, [['North', 30], ['South', 4]]);
  assert.deepEqual(aggregateDataset(dataset, { groupBy: 'region', value: 'revenue', operation: 'mean' }).rows, [['North', 15], ['South', 4]]);
  assert.deepEqual(aggregateDataset(dataset, { groupBy: 'region', operation: 'count' }).rows, [['North', 2], ['South', 2]]);
});
test('invalid cells, mismatched rows and ambiguous columns are rejected', () => {
  for (const value of [NaN, Infinity, undefined, 10n, new Date(), Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => createDataset({ ...source(), rows: [['North', value]] }), /JSON-safe/);
  }
  assert.throws(() => createDataset({ ...source(), rows: [['North']] }), /width/);
  assert.throws(() => createDataset({ ...source(), columns: ['same', 'same'] }), /unique/);
});
test('chart uses editable encodings and exact data/provenance identities', () => {
  const dataset = createDataset(source());
  const chart = createChartDocument({ id: 'chart-1', dataset, title: 'Revenue', kind: 'bar',
    x: 'region', y: 'revenue', origin: { sessionId: 'session-1', toolCallId: 'tool-1' } });
  assert.equal(chart.dataset.version, dataset.version);
  assert.deepEqual(chart.encoding, { x: 'region', y: 'revenue' });
  assert.equal(JSON.parse(JSON.stringify(chart)).origin.toolCallId, 'tool-1');
  assert.throws(() => createChartDocument({ ...chart, dataset, chartSpec: { ...chart.chartSpec, encodings: { x: 'region', y: 'missing' } } }), /column in the dataset/);
});
