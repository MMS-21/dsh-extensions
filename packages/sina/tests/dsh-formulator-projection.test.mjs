import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { toFormulatorProjection, projectConversationForView } from '../native/dsh-formulator-projection.mjs';
import { ThreadGraph, buildThreads } from '../native/approved/thread-graph.mjs';

test('pre-start prompts, hidden turns and ordinary replies stay in one visual thread', () => {
  const message = (seq, text) => ({seq,type:'user/message',data:{role:'user',content:[{type:'text',text}]}});
  const lifecycle = (seq, phase, turn) => ({seq,type:`turn/${phase}`,data:{turn}});
  const records = [
    message(1,'Question'), message(1,'Question'), lifecycle(2,'start',1),
    {seq:3,type:'assistant/message',data:{turn:1,message:{content:[{type:'text',text:'Answer'}]}}},
    lifecycle(4,'end',1), lifecycle(5,'start',2), lifecycle(6,'end',2), message(7,'Follow-up'),
    {seq:8,type:'user/message',data:{role:'user',source:{kind:'runtime-context'},content:[{type:'text',text:'Internal context'}]}},
  ];
  for (const v2 of [false,true]) {
    const {native,view} = projectConversationForView([{sessionId:'s',records}],'s',{v2});
    assert.deepEqual(native.turns.map(({prompt,answer})=>[prompt,answer]),[['Question','Answer'],['Follow-up','']]);
    assert.equal(buildThreads(new ThreadGraph({turns:view.textTurns,tables:[]})).length,1);
    if(v2) assert.deepEqual(view.eventAnchors.map(anchor=>anchor.seq),[1,3,7]);
    else {
      const legacy = projectConversationForView([{sessionId:'s',records}],'s',{exposeBranchEvents:true});
      assert.deepEqual(legacy.view.eventAnchors.map(anchor=>anchor.seq),[1,3,7]);
    }
  }
});

test('a prompt-only turn remains connected to the following turn', () => {
  const {textTurns} = toFormulatorProjection({turns:[
    {id:'s:turn:1',createdAt:1,prompt:'Question',answer:''},
    {id:'s:turn:2',createdAt:2,parentNodeId:'s:turn:1',prompt:'Follow up',answer:'Answer'},
  ]},'s');
  assert.equal(textTurns[1].parentNodeId,'dsh:s:turn:1:prompt');
  assert.equal(buildThreads(new ThreadGraph({turns:textTurns,tables:[]})).length,1);
});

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

test('view projection defaults to legacy and reports unverified history only in v2', async () => {
  const { projectConversationForView } = await import('../native/dsh-formulator-projection.mjs');
  const parent = [{ seq: 1, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Parent' }] } }];
  const child = [{ seq: 1, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Different' }] } }];
  const sessions = [{ sessionId: 'p', records: parent }, { sessionId: 'c', parentSessionId: 'p', atSeq: 1, records: child }];
  const legacy = projectConversationForView(sessions, 'p');
  assert.equal(legacy.warning, null);
  assert.equal(legacy.native.turns.length, 1);
  const strict = projectConversationForView(sessions, 'p', { v2: true });
  assert.match(strict.warning, /could not be verified/);
  assert.equal(strict.native.turns.length, 2);
});

test('bounded host history warnings are v2-only and attach only to the affected existing conversation card', async () => {
  const { projectConversationForView } = await import('../native/dsh-formulator-projection.mjs');
  const records = sessionId => [{seq:1,type:'user/message',data:{role:'user',content:[{type:'text',text:`Question ${sessionId}`}]}}];
  const sessions = [
    {sessionId:'one',records:records('one')},
    {sessionId:'two',records:records('two')},
  ];
  const warning={code:'EVENT_HISTORY_CAP',sessionId:'two'};
  const legacy=projectConversationForView(sessions,'one',{historyWarnings:[warning]});
  assert.equal(legacy.view.textTurns.some(turn=>turn.nativeHistoryWarnings),false);
  const v2=projectConversationForView(sessions,'one',{v2:true,historyWarnings:[warning]});
  assert.equal(v2.view.textTurns.find(turn=>turn.id.startsWith('dsh:two:')).nativeHistoryWarnings[0].code,'EVENT_HISTORY_CAP');
  assert.equal(v2.view.textTurns.find(turn=>turn.id.startsWith('dsh:one:')).nativeHistoryWarnings,undefined);
});

test('v2 preserves message ranges and exact branch source in the existing rendered card', async () => {
  const { projectConversationForView } = await import('../native/dsh-formulator-projection.mjs');
  const parent = [
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    { seq: 2, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Question' }] } },
    { seq: 3, type: 'assistant/message', data: { turn: 1, message: { content: [{ type: 'text', text: 'First' }] } } },
    { seq: 4, type: 'assistant/message', data: { turn: 1, message: { content: [{ type: 'text', text: 'Second' }] } } },
  ];
  const child = [...parent.slice(0, 3), { seq: 4, type: 'turn/start', data: { turn: 2 } }, { seq: 5, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Branch' }] } }];
  const {view} = projectConversationForView([{ sessionId: 'p', records: parent }, { sessionId: 'c', parentSessionId: 'p', atSeq: 3, records: child }], 'p', {v2:true});
  const source = view.branchAnchors[0].source;
  const card = view.textTurns.find(t => t.id === source.viewNodeId);
  assert.equal(card.content.slice(source.start, source.end), 'First');
  assert.equal(card.content, 'FirstSecond');
  assert.equal(source.seq, 3);
  assert.equal(source.forkEligibility, 'unverified');
  assert.equal(view.textTurns.filter(t => t.id === card.id).length, 1);
  const destination = view.textTurns.find(t => t.nativeBranchSource);
  assert.equal(destination.nativeBranchSource.seq, 3);
  assert.equal(destination.nativeBranchSource.viewNodeId, card.id);
  assert.equal(destination.parentNodeId, card.id);
  assert.ok(card.nativeBranchTargets.some(target => target.sessionId === 'c' && target.seq === 3));
  assert.equal(card.nativeBranchTargets[0].forkEligibility,'unverified');
  assert.deepEqual(card.nativeEventAnchors.map(anchor => [anchor.seq,anchor.start,anchor.end]), [[3,0,5],[4,5,11]]);
});

test('v2 artifact branch links identify the artifact event and keep warnings on the affected child', async () => {
  const { projectConversationForView } = await import('../native/dsh-formulator-projection.mjs');
  const parent = [
    {seq:0,type:'turn/start',data:{turn:1}},
    {seq:1,type:'user/message',data:{role:'user',content:[{type:'text',text:'Plot'}]}},
    {seq:2,type:'assistant/message',data:{turn:1,message:{content:[{type:'text',text:'Done'}]}}},
    {seq:3,type:'tool/result',data:{turn:1,message:{content:[{type:'text',text:JSON.stringify({artifact:{id:'chart-1',origin:{sessionId:'p'},kind:'bar',chartSpec:{chart_type:'Bar Chart',encodings:{x:{field:'x'}}}},preview:{schema:[{name:'x',type:'string'}],rows:[['a']]}})}]}}},
  ];
  const validChild=[...parent,{seq:4,type:'user/message',data:{role:'user',content:[{type:'text',text:'Continue from chart'}]}}];
  const incomplete=[{seq:0,type:'user/message',data:{role:'user',content:[{type:'text',text:'New question'}]}}];
  const result=projectConversationForView([
    {sessionId:'p',records:parent},
    {sessionId:'c-valid',parentSessionId:'p',atSeq:3,records:validChild},
    {sessionId:'c',parentSessionId:'p',atSeq:3,records:incomplete},
  ],'p',{v2:true});
  const source=result.view.tables[0];
  assert.equal(source.nativeBranchTargets[0].seq,3);
  assert.equal(source.nativeBranchTargets[0].sessionId,'c-valid');
  assert.equal(source.nativeBranchTargets[0].artifactId,'chart-1');
  assert.equal(source.nativeBranchTargets[0].referenceEligibility,'unverified');
  assert.equal(source.nativeBranchTargets[0].forkEligibility,'unverified');
  assert.equal(source.nativeEventAnchors[0].seq,3);
  assert.equal(result.view.charts[0].nativeBranchTargets[0].sourceSessionId,'p');
  assert.equal(result.view.charts[0].nativeEventAnchors[0].seq,3);
  const child=result.view.textTurns.find(turn=>turn.id.startsWith('dsh:c:')&&turn.nativeHistoryWarnings);
  assert.ok(child);
  assert.equal(child.nativeHistoryWarnings[0].code,'INCOMPLETE_PREFIX');
  assert.equal(result.view.textTurns.filter(turn=>turn.id===child.id).length,1);
});

test('report anchors and exact child boundaries stay attached to the existing report card',async()=>{
  const {projectConversationForView}=await import('../native/dsh-formulator-projection.mjs');
  const parent=[
    {seq:1,type:'user/message',data:{role:'user',content:[{type:'text',text:'Write a report'}]}},
    {seq:2,type:'tool/result',data:{message:{content:[{type:'text',text:JSON.stringify({report:{id:'report-1',origin:{sessionId:'parent'},title:'Summary',content:'Findings',chartIds:[]}})}]}}},
  ];
  const child=[...parent,{seq:3,type:'user/message',data:{role:'user',content:[{type:'text',text:'Continue'}]}}];
  const result=projectConversationForView([{sessionId:'parent',records:parent},{sessionId:'child',parentSessionId:'parent',atSeq:2,records:child}],'parent',{v2:true});
  const report=result.view.reports[0];
  assert.equal(report.nativeEventAnchors[0].seq,2);
  assert.equal(report.nativeBranchTargets[0].sourceSessionId,'parent');
  assert.equal(report.nativeBranchTargets[0].sessionId,'child');
  assert.equal(result.view.textTurns.find(turn=>turn.nativeBranchSource).nativeBranchSource.seq,2);
});

test('renderer exposes multiple native anchors as independent keyboard controls on the selected existing card', async () => {
  const source=await readFile(new URL('../upstream/overrides/src/views/DataThread.tsx',import.meta.url),'utf8');
  const entry=await readFile(new URL('../upstream/overrides/src/sina/entry.tsx',import.meta.url),'utf8');
  assert.match(source,/data-native-anchor-id=\{anchorId\}/);
  assert.match(source,/aria-pressed=\{selectedNativeAnchor===anchorId\}/);
  assert.match(source,/setSelectedNativeAnchor\(anchorId\)/);
  assert.match(source,/data-native-anchor-link=\{nativeEventAnchorId\(source\)\}/);
  assert.match(source,/onClick=\{event=>\{event\.stopPropagation\(\);focusNativeAnchor\(source\);\}\}/);
  assert.match(source,/resolveNativeAnchorFocus\(anchor/);
  assert.match(source,/const boundaryDetails = isFocused/);
  assert.match(source,/NativeThreadMetadataContext/);
  assert.match(source,/nativeThreadMetadata\.get\(tableId\)/);
  assert.match(source,/nativeThreadMetadata\.get\(report\.id\)/);
  assert.match(source,/nativeAnchorDetails\(nativeAnchors\)/);
  assert.match(source,/nativeAnchorDetails\(anchors\)/);
  assert.match(source,/Branch boundary · source session \{target\.sourceSessionId\}/);
  assert.match(entry,/nativeThreadMetadata\.clear\(\)/);
  assert.match(entry,/NativeThreadMetadataContext\.Provider/);
  assert.match(source,/Branch source \{source\.kind\}/);
  assert.match(source,/viewNodeId\?:string/);
  assert.match(source,/nativeHistoryWarnings \|\| \[\]/);
  assert.match(source,/data-load-older-history/);
  assert.match(source,/aria-label="Show older messages" data-load-older-history/);
  assert.match(source,/threadMetadata\?\.loadOlder/);
  assert.match(entry,/node\.loadOlder = session\.loadOlder/);
});

test('native branch source focus resolves to the exact existing message or artifact card',async()=>{
  const {nativeEventAnchorId,resolveNativeAnchorFocus}=await import('../native/dsh-formulator-projection.mjs');
  assert.equal(nativeEventAnchorId({sessionId:'parent',seq:17}),'parent:17');
  assert.deepEqual(resolveNativeAnchorFocus({viewNodeId:'dsh:parent:turn:1:prompt'},{
    tableId:'conversation-root:parent',nodeIds:['dsh:parent:turn:1'],
  }),{type:'conversation',tableId:'conversation-root:parent',nodeIds:['dsh:parent:turn:1'],anchorId:'dsh:parent:turn:1:prompt'});
  assert.deepEqual(resolveNativeAnchorFocus({viewNodeId:'dsh:parent:chart:1:table'},{
    chartIds:['dsh:parent:chart:1:chart'],tableIds:['dsh:parent:chart:1:table'],
  }),{type:'chart',chartId:'dsh:parent:chart:1:chart'});
  assert.deepEqual(resolveNativeAnchorFocus({viewNodeId:'dsh:parent:chart:1:table'},{
    chartIds:[],tableIds:['dsh:parent:chart:1:table'],
  }),{type:'table',tableId:'dsh:parent:chart:1:table'});
  assert.deepEqual(resolveNativeAnchorFocus({viewNodeId:'dsh:parent:report:1:report'}),{
    type:'report',reportId:'dsh:parent:report:1:report',
  });
  assert.equal(resolveNativeAnchorFocus({viewNodeId:'unknown'}),null);
  assert.throws(()=>nativeEventAnchorId({sessionId:'parent',seq:1.1}),/safe event sequence/);
});

test('approved host history reads have explicit session, page and event caps',async()=>{
  const client=await readFile(new URL('../native/approved-client-source.js',import.meta.url),'utf8');
  assert.match(client,/rows\.length>50/);
  assert.match(client,/slice\(0,50\)/);
  assert.match(client,/slice\(0,6\)/);
  assert.match(client,/Math\.min\(rowIndex===0\?200:backgroundAllowance,600-totalEvents\(\)\)/);
  assert.match(client,/Math\.min\(100,Math\.floor\(400\/Math\.max\(1,activeRows\.length-1\)\)\)/);
  assert.match(client,/pages<2/);
  assert.match(client,/totalEvents\(\)<600/);
  assert.match(client,/historyWarnings/);
  assert.doesNotMatch(client,/while\(!abort\.signal\.aborted&&session\.getSnapshot\(\)\.hasMore\)/);
});

test('a DSH model failure appears in a reopenable answer card even without agent text', () => {
  const records = [
    { seq: 1, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Summarize the data' }] } },
    { seq: 2, type: 'turn/start', data: { turn: 1 } },
    { seq: 3, type: 'turn/end', data: { turn: 1, reason: { kind: 'error', error: { message: 'The model is unavailable.' } } } },
  ];
  const { view } = projectConversationForView([{ sessionId: 'session-1', records }], 'session-1');
  const [prompt, response] = view.textTurns;
  assert.equal(response.parentNodeId, prompt.id);
  assert.equal(response.content, 'The model is unavailable.');
  assert.equal(response.nativeError, true);
  assert.equal(response.nativeRunning, false);
});

test('processing steps show the outcome of each DSH tool call', () => {
  const calls = ['success', 'failure', 'unsettled'].map(id => ({ type: 'tool-call', id, name: 'sina_inspect_dataset' }));
  const records = [
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    { seq: 2, type: 'assistant/message', data: { turn: 1, message: { content: calls } } },
    { seq: 3, type: 'tool/result', data: { turn: 1, message: { toolCallId: 'success', content: [] } } },
    { seq: 4, type: 'tool/result', data: { turn: 1, message: { toolCallId: 'failure', isError: true } } },
    { seq: 5, type: 'turn/end', data: { turn: 1 } },
  ];
  const { view } = projectConversationForView([{ sessionId: 'session-1', records }], 'session-1');
  assert.deepEqual(view.textTurns[0].progressSteps.map(step => step.status), ['completed', 'failed', 'interrupted']);
});

test('standalone dataset results retain exact versions and ignore dataset-shaped reads', () => {
  const records = [{ seq: 1, type: 'turn/start', data: { turn: 1 } }];
  for (const [index, name] of ['sina_import_dataset', 'sina_create_data', 'sina_inspect_dataset'].entries()) {
    const id = String(index);
    const version = id.repeat(64);
    records.push({ seq: index * 2 + 2, type: 'assistant/message', data: { turn: 1, message: {
      content: [{ type: 'tool-call', id, name }]
    } } }, { seq: index * 2 + 3, type: 'tool/result', data: { turn: 1, message: {
      toolCallId: id, content: [{ type: 'text', text: JSON.stringify({
        name, version, schema: [{ name: 'revenue', type: 'number' }], rows: [[42]], rowCount: 12,
      }) }],
    } } });
  }
  const { view } = projectConversationForView([{ sessionId: 'session-1', records }], 'session-1');
  assert.deepEqual(view.tables.map(table => [table.description, table.nativeDatasetVersion, table.virtual.rowCount]),
    [['Source table', '0'.repeat(64), 12], ['Derived table', '1'.repeat(64), 12]]);
  assert.deepEqual(view.charts, []);
});

test('message timestamps come from the source events and ordering follows sequence', () => {
  const promptTime = Date.UTC(2026, 11, 5, 10, 0);
  const replyTime = promptTime - 1000; // A clock adjustment must not reorder the timeline.
  const records = [
    { seq: 8, time: replyTime, type: 'assistant/message', data: { turn: 1, message: { content: [{ type: 'text', text: 'Answer' }] } } },
    { seq: 4, type: 'turn/start', data: { turn: 1 } },
    { seq: 5, time: promptTime, type: 'user/message', data: { turn: 1, role: 'user', content: [{ type: 'text', text: 'Question' }] } },
  ];
  const { view } = projectConversationForView([{ sessionId: 's', records }], 's');
  assert.deepEqual(view.textTurns.map(turn => [turn.createdAt, turn.nativeMessageTime]), [[5, promptTime], [8, replyTime]]);
});

test('Sina projects recorded clarification, plan, delegation, explanation, join, and duration', () => {
  const calls = [
    ['q', 'ask_user_question', { questions: [{ question: 'Which cohort?' }] }, { answers: [{ selected: ['Known only'] }] }],
    ['p', 'sina_review_data_plan', { title: 'Compare churn', steps: ['Check denominator'] }, { approved: true }],
    ['d', 'subagent', { prompt: 'Validate denominators' }, {}],
    ['e', 'sina_record_interaction', {}, { kind: 'explanation', title: 'Denominator', lines: ['Exclude missing status.'] }],
    ['j', 'sina_record_interaction', {}, { kind: 'join', title: 'Left join', lines: ['Join on customer_id'], inputs: ['a', 'b'] }],
  ];
  const records = [{ seq: 0, time: 1000, type: 'turn/start', data: { turn: 1 } }];
  for (const [id, name, args, result] of calls) {
    records.push({ seq: records.length, type: 'assistant/message', data: { turn: 1,
      message: { content: [{ type: 'tool-call', id, name, arguments: JSON.stringify(args) }] } } });
    records.push({ seq: records.length, type: 'tool/result', data: { turn: 1,
      message: { toolCallId: id, content: [{ type: 'text', text: JSON.stringify(result) }] } } });
  }
  records.push({ seq: records.length, time: 4800, type: 'turn/end', data: { turn: 1 } });
  const { view } = projectConversationForView([{ sessionId: 's', records }], 's');
  const answer = view.textTurns[0];
  assert.deepEqual(answer.nativeInteractions.map(item => item.kind), ['clarification', 'plan', 'delegation', 'explanation', 'join']);
  assert.deepEqual(answer.nativeInteractions[0].answers, ['Known only']);
  assert.equal(answer.nativeInteractions[1].status, 'approved');
  assert.equal(answer.nativeInteractions[2].title, 'Validate denominators');
  assert.deepEqual(answer.nativeInteractions[4].inputs, ['a', 'b']);
  assert.equal(answer.nativeDurationMs, 3800);
});
