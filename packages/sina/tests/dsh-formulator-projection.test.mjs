import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toFormulatorProjection } from '../native/dsh-formulator-projection.mjs';

test('DSH prompts, answers and chart previews become native Data Formulator nodes', () => {
  const projection = toFormulatorProjection({
    turns: [
      { id: 's:turn:1', createdAt: 1, prompt: 'Plot sales', answer: 'Sales rose.' },
      { id: 's:turn:2', createdAt: 4, parentNodeId: 's:chart:c1', prompt: 'Why?', answer: 'Demand grew.' },
    ],
    charts: [{ id: 's:chart:c1', createdAt: 3, parentNodeId: 's:turn:1',
      artifact: { title: 'Sales', kind: 'line', encoding: { x: 'month', y: 'sales' } },
      preview: { schema: [{ name: 'month', type: 'string' }, { name: 'sales', type: 'number' }], rows: [['Jan', 12]] } }],
  }, 's');
  assert.equal(projection.textTurns.length, 4);
  assert.equal(projection.textTurns[0].parentNodeId, 'conversation-root:s');
  assert.equal(projection.textTurns[2].parentNodeId, 'dsh:s:chart:c1:table');
  assert.equal(projection.tables[0].parentNodeId, 'dsh:s:turn:1:answer');
  assert.deepEqual(projection.tables[0].rows, [{ month: 'Jan', sales: 12 }]);
  assert.equal(projection.charts[0].encodingMap.y.fieldID, 'original--dsh:s:chart:c1:table--sales');
});

test('a chart without tabular preview cannot create a misleading canvas result', () => {
  const projection = toFormulatorProjection({ charts: [{ id: 's:chart:bad', artifact: { kind: 'bar' } }] }, 's');
  assert.deepEqual(projection.tables, []);
  assert.deepEqual(projection.charts, []);
});
