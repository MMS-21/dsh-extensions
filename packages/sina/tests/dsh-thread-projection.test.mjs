import { test } from 'node:test';
import assert from 'node:assert/strict';
import { projectDshThreads, projectDshConversationTree } from '../native/dsh-thread-projection.mjs';
import { toFormulatorProjection } from '../native/dsh-formulator-projection.mjs';

test('native bot running state follows DSH turn lifecycle', () => {
  const start = [
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    { seq: 2, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Analyze a synthetic table' }] } },
  ];
  const during = toFormulatorProjection(projectDshThreads(start, { sessionId: 's' }), 's');
  assert.equal(during.textTurns.find(turn => turn.id.endsWith(':answer')).nativeRunning, true);
  assert.equal(during.textTurns.find(turn => turn.id.endsWith(':answer')).content, 'Working…');
  const completed = toFormulatorProjection(projectDshThreads([...start,
    { seq: 3, type: 'assistant/message', data: { turn: 1, message: { content: [{ type: 'text', text: 'The values rise.' }] } } },
    { seq: 4, type: 'turn/end', data: { turn: 1 } },
  ], { sessionId: 's' }), 's');
  assert.equal(completed.textTurns.find(turn => turn.id.endsWith(':answer')).nativeRunning, false);
  assert.equal(completed.textTurns.find(turn => turn.id.endsWith(':answer')).content, 'The values rise.');
});

test('native DSH turns and a real chart tool result use Data Formulator thread lineage', () => {
  const chart = { artifact: { id: 'revenue', kind: 'bar', origin: { sessionId: 'session-1' }, title: 'Revenue' }, preview: { rows: [['Jan', 12]] } };
  const records = [
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    { seq: 2, type: 'user/message', data: { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Plot revenue' }] } },
    { seq: 3, type: 'system/message', data: { turn: 1, message: { content: [{ type: 'text', text: 'Private context' }] } } },
    { seq: 4, type: 'assistant/message', data: { turn: 1, message: { content: [{ type: 'thinking', text: 'Private reasoning' }, { type: 'text', text: 'Here is the chart.' }] } } },
    { seq: 5, type: 'tool/result', data: { turn: 1, message: { content: [{ type: 'text', text: JSON.stringify(chart) }] } } },
    { seq: 6, type: 'turn/start', data: { turn: 2 } },
    { seq: 7, type: 'user/message', data: { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Compare February' }] } },
    { seq: 8, type: 'assistant/message', data: { turn: 2, message: { content: [{ type: 'text', text: 'February is higher.' }] } } },
  ];
  const result = projectDshThreads(records.map(event => ({ event })), { sessionId: 'session-1' });
  assert.equal(result.threads.length, 1);
  assert.deepEqual(result.threads[0].nodeIds, ['session-1:turn:1', 'session-1:chart:revenue', 'session-1:turn:2']);
  assert.equal(result.turns[0].prompt, 'Plot revenue');
  assert.equal(result.turns[0].answer, 'Here is the chart.');
  assert.equal(result.turns[1].parentNodeId, 'session-1:chart:revenue');
  assert.equal(result.charts[0].preview.rows[0][1], 12);
  assert.equal(JSON.stringify(result).includes('Private'), false);
});

test('turnless DSH message entries still produce a native analytical thread', () => {
  const records = [
    { seq: 1, event: { type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Plot synthetic revenue' }] } } },
    { seq: 2, event: { type: 'assistant/message', data: { message: { content: [{ type: 'text', text: 'Revenue rose.' }] } } } },
    { seq: 3, event: { type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Explain the change' }] } } },
    { seq: 4, event: { type: 'assistant/message', data: { message: { content: [{ type: 'text', text: 'It doubled.' }] } } } },
  ];
  const result = projectDshThreads(records, { sessionId: 'synthetic-session' });
  assert.deepEqual(result.turns.map(turn => [turn.prompt, turn.answer]),
    [['Plot synthetic revenue', 'Revenue rose.'], ['Explain the change', 'It doubled.']]);
  assert.equal(result.threads.length, 1);
});

test('unrelated chart output and internal messages do not enter the thread', () => {
  const records = [
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    { seq: 2, type: 'user/message', data: { source: { kind: 'runtime-context' }, content: [{ type: 'text', text: 'internal' }] } },
    { seq: 3, type: 'tool/result', data: { turn: 1, message: { content: [{ type: 'text', text: JSON.stringify({ artifact: { id: 'other', kind: 'line', origin: { sessionId: 'another-session' } } }) }] } } },
  ];
  const result = projectDshThreads(records, { sessionId: 'session-1' });
  assert.deepEqual(result.turns, []);
  assert.deepEqual(result.charts, []);
  assert.deepEqual(result.threads, []);
});

test('DSH-injected system reminder is excluded from the visible prompt', () => {
  const records = [
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    { seq: 2, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Plot sales<system-reminder>Private workspace instructions</system-reminder>' }] } },
  ];
  const result = projectDshThreads(records, { sessionId: 's' });
  assert.equal(result.turns[0].prompt, 'Plot sales');
  assert.equal(JSON.stringify(result).includes('Private workspace'), false);
});

test('native session forks become branches of the same analytical thread graph', () => {
  const turn = (seq, prompt) => [
    { seq, type: 'turn/start', data: { turn: 1 } },
    { seq: seq + 1, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: prompt }] } },
  ];
  const result = projectDshConversationTree([
    { sessionId: 'parent', records: turn(1, 'Inspect sales') },
    { sessionId: 'fork-a', branchFromId: 'parent:turn:1', records: turn(10, 'Compare regions') },
    { sessionId: 'fork-b', branchFromId: 'parent:turn:1', records: turn(20, 'Plot trend') },
  ]);
  assert.deepEqual(result.threads.map(thread => thread.nodeIds),
    [['parent:turn:1', 'fork-a:turn:1'], ['fork-b:turn:1']]);
  assert.equal(result.threads[1].branchFromId, 'parent:turn:1');
});

test('persisted fork boundary joins child turns without repeating inherited DSH events', () => {
  const parent = [
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    { seq: 2, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Plot sales' }] } },
    { seq: 3, type: 'tool/result', data: { turn: 1, message: { content: [{ type: 'text', text: JSON.stringify({ artifact: { id: 'c', kind: 'line', origin: { sessionId: 'parent' } }, preview: { rows: [] } }) }] } } },
  ];
  const child = [...parent,
    { seq: 4, type: 'turn/start', data: { turn: 2 } },
    { seq: 5, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Compare regions' }] } },
  ];
  const result = projectDshConversationTree([
    { sessionId: 'parent', records: parent },
    { sessionId: 'child', parentSessionId: 'parent', atSeq: 3, records: child },
  ]);
  assert.equal(result.turns.length, 2);
  assert.equal(result.charts.length, 1);
  assert.equal(result.turns[1].parentNodeId, 'parent:chart:c');
  assert.deepEqual(result.threads[0].nodeIds, ['parent:turn:1', 'parent:chart:c', 'child:turn:2']);
});
