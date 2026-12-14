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
  assert.deepEqual(result.turns.map(({prompt,answer,running})=>({prompt,answer,running})),
    [{prompt:'',answer:'',running:true}]);
  const finished=projectDshThreads([...records,{seq:4,type:'turn/end',data:{turn:1}}], {sessionId:'session-1'});
  assert.deepEqual(finished.turns, []);
  assert.deepEqual(result.charts, []);
  assert.deepEqual(finished.threads, []);
});

test('a native fork projects the original chart from its inherited prefix only', () => {
  const artifact = { id: 'original', kind: 'line', origin: { sessionId: 'parent' }, dataset: { version: 'pinned' } };
  const result = (seq, chart) => ({ seq, type: 'tool/result', data: { turn: 1, message: { content: [{ type: 'text', text: JSON.stringify({ artifact: chart }) }] } } });
  const projection = projectDshThreads([
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    result(2, artifact),
    { seq: 3, type: 'session/end-seed', data: { inherited: true } },
    result(4, { ...artifact, id: 'unrelated' }),
  ], { sessionId: 'child' });
  assert.equal(projection.charts.length, 1);
  assert.deepEqual(projection.charts[0].artifact, artifact);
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

test('replay is deduplicated and conflicting sequence is rejected', () => {
  const event = { seq: 1, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Once' }] } };
  assert.equal(projectDshThreads([event, event], { sessionId: 's', strict: true }).turns[0].prompt, 'Once');
  assert.throws(() => projectDshThreads([event, { ...event, type: 'assistant/message' }], { sessionId: 's', strict: true }), /Conflicting event/);
});

test('parents are projected first and unresolved boundaries are not guessed', () => {
  const parent = [{ seq: 1, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Root' }] } }, { seq: 2, type: 'turn/end', data: {} }];
  const child = [...parent, { seq: 3, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Child' }] } }];
  const result = projectDshConversationTree([{ sessionId: 'child', parentSessionId: 'parent', atSeq: 2, records: child }, { sessionId: 'parent', records: parent }], { strict: true });
  assert.equal(result.turns[0].prompt, 'Root');
  assert.equal(result.turns[1].parentNodeId, undefined);
  assert.ok(result.warnings.some(w => w.code === 'UNRESOLVED_ANCHOR'));
  assert.throws(() => projectDshConversationTree([{ sessionId: 'a', parentSessionId: 'b', records: [] }, { sessionId: 'b', parentSessionId: 'a', records: [] }], { strict: true }), /Cycle/);
});

test('unverified inherited history is not silently discarded', () => {
  const parent = [{ seq: 1, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Original' }] } }];
  const child = [{ seq: 1, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Different' }] } }];
  const result = projectDshConversationTree([{ sessionId: 'p', records: parent }, { sessionId: 'c', parentSessionId: 'p', atSeq: 1, records: child }], { strict: true });
  assert.ok(result.warnings.some(w => w.code === 'INCOMPLETE_PREFIX'));
  assert.equal(result.turns.find(t => t.id.startsWith('c:')).prompt, 'Different');
});

test('report result is an exact branch anchor even when sessions arrive out of order', () => {
  const parent = [
    { seq: 1, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Report' }] } },
    { seq: 2, type: 'tool/result', data: { message: { content: [{ type: 'text', text: JSON.stringify({ report: { id: 'r', origin: { sessionId: 'p' }, content: 'Result' } }) }] } } },
  ];
  const child = [...parent, { seq: 3, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Continue' }] } }];
  const result = projectDshConversationTree([{ sessionId: 'c', parentSessionId: 'p', atSeq: 2, records: child }, { sessionId: 'p', records: parent }], { strict: true });
  assert.equal(result.turns.find(t => t.id.startsWith('c:')).parentNodeId, 'p:report:r');
  assert.deepEqual(result.warnings, []);
});

test('an early message keeps an exact branch boundary inside its visual turn card', () => {
  const parent = [{ seq: 1, type: 'turn/start', data: { turn: 1 } }, { seq: 2, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Question' }] } }, { seq: 3, type: 'assistant/message', data: { turn: 1, message: { content: [{ type: 'text', text: 'Later answer' }] } } }];
  const child = [...parent.slice(0, 2), { seq: 3, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Branch' }] } }];
  const result = projectDshConversationTree([{ sessionId: 'p', records: parent }, { sessionId: 'c', parentSessionId: 'p', atSeq: 2, records: child }], { strict: true });
  assert.deepEqual(result.warnings, []);
  assert.equal(result.branchAnchors[0].source.seq, 2);
  assert.equal(result.branchAnchors[0].source.kind, 'message');
  assert.equal(result.turns.find(t => t.id.startsWith('c:')).parentNodeId, 'p:turn:1');
});

test('strict projection stays opt-in for existing approved views', () => {
  const event = { seq: 1, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Legacy' }] } };
  const legacy = projectDshThreads([event, event], { sessionId: 's' });
  assert.equal(legacy.turns[0].prompt, 'Legacy');
  assert.equal('anchors' in legacy, false);
  assert.equal(projectDshThreads([event, event], { sessionId: 's', strict: true }).turns[0].prompt, 'Legacy');
});

test('distinct native anchors share a visual turn without asserting fork eligibility', () => {
  const parent = [
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    { seq: 2, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Question' }] } },
    { seq: 3, type: 'assistant/message', data: { turn: 1, message: { content: [{ type: 'text', text: 'First' }] } } },
    { seq: 4, type: 'assistant/message', data: { turn: 1, message: { content: [{ type: 'text', text: 'Second' }] } } },
  ];
  const child = [...parent.slice(0, 3), { seq: 4, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Branch' }] } }];
  const result = projectDshConversationTree([{ sessionId: 'p', records: parent }, { sessionId: 'c', parentSessionId: 'p', atSeq: 3, records: child }], { strict: true });
  const messages = result.eventAnchors.filter(a => a.sessionId === 'p');
  assert.deepEqual(messages.map(a => a.seq), [2, 3, 4]);
  assert.equal(new Set(messages.map(a => a.nodeId)).size, 1);
  assert.ok(messages.every(a => a.forkEligibility === 'unverified'));
  assert.equal(result.branchAnchors[0].source.seq, 3);
  assert.equal(result.turns.find(t => t.id.startsWith('c:')).parentNodeId, 'p:turn:1');
});

test('artifact result and later messages keep separate anchors without inherited replay copies', () => {
  const parent = [
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    { seq: 2, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Chart' }] } },
    { seq: 3, type: 'tool/result', data: { turn: 1, message: { content: [{ type: 'text', text: JSON.stringify({ artifact: { id: 'chart', kind: 'line', origin: { sessionId: 'p' } }, preview: { rows: [] } }) }] } } },
    { seq: 4, type: 'assistant/message', data: { turn: 1, message: { content: [{ type: 'text', text: 'Explanation' }] } } },
  ];
  const child = [...parent.slice(0, 3), { seq: 4, type: 'turn/start', data: { turn: 2 } }, { seq: 5, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Compare' }] } }];
  const result = projectDshConversationTree([{ sessionId: 'c', parentSessionId: 'p', atSeq: 3, records: child }, { sessionId: 'p', records: [...parent, parent[2]] }], { strict: true });
  assert.equal(result.charts.length, 1);
  assert.equal(result.branchAnchors[0].source.seq, 3);
  assert.equal(result.branchAnchors[0].source.artifactId, 'chart');
  assert.equal(result.branchAnchors[0].source.forkEligibility, 'unverified');
  assert.equal(result.eventAnchors.filter(a => a.sessionId === 'c').length, 1);
});
