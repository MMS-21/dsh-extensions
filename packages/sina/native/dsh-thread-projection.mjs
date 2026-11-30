import { ThreadGraph, buildThreads } from './approved/thread-graph.mjs';

// Data Formulator's MIT-licensed graph supplies the branching rules. This
// adapter only translates DSH's native session events into that graph's input.
export function projectDshThreads(records, { sessionId, branchFromId } = {}) {
  if (typeof sessionId !== 'string' || !sessionId) throw new Error('A DSH session ID is required.');
  const events = records.map(record => record.event ? { ...record.event, seq: record.event.seq ?? record.seq } : record)
    .filter(event => event && Number.isSafeInteger(event.seq))
    .sort((a, b) => a.seq - b.seq);
  const turns = new Map();
  const charts = new Map();
  const reports = new Map();
  let currentTurn, lifecycleTurn = false, parentNodeId = branchFromId;
  const turnFor = (value, seq) => {
    if (value === undefined || value === null) return undefined;
    const key = String(value), id = `${sessionId}:turn:${key}`;
    if (!turns.has(key)) {
      turns.set(key, { id, parentNodeId, createdAt: seq, prompt: '', answer: '', running: false, chartIds: [], reportIds: [] });
      parentNodeId = id;
    }
    return turns.get(key);
  };
  for (const event of events) {
    if (event.type === 'turn/start' || event.type === 'step/start') {
      if (event.data?.turn != null) { currentTurn = event.data.turn; lifecycleTurn = true; if (event.type === 'turn/start') turnFor(currentTurn, event.seq).running = true; }
    }
    if (event.type === 'turn/end') { const ended = turns.get(String(event.data?.turn ?? currentTurn)); if (ended) ended.running = false; currentTurn = undefined; lifecycleTurn = false; }
    if (!['user/message', 'assistant/message', 'tool/result'].includes(event.type)) continue;
    const isUser = event.type === 'user/message' && (event.data?.role === 'user' || event.data?.source?.kind === 'user');
    const explicitTurn = event.data?.turn;
    if (isUser && explicitTurn == null && !lifecycleTurn) currentTurn = `message-${event.seq}`;
    const turn = turnFor(explicitTurn ?? currentTurn, event.seq);
    if (!turn) continue;
    if (isUser) {
      const blocks = event.data?.content || event.data?.message?.content || [];
      turn.prompt += blocks.filter(block => block.type === 'text').map(block => block.text.split(/<system-reminder>/i, 1)[0]).filter(Boolean).join('\n').trimEnd();
    }
    if (event.type === 'assistant/message') {
      const blocks = event.data?.message?.content || [];
      turn.answer += blocks.filter(block => block.type === 'text').map(block => block.text).filter(Boolean).join('\n');
    }
    if (event.type === 'tool/result' && !event.data?.message?.isError) {
      const blocks = event.data?.message?.content || [];
      const text = blocks.filter(block => block.type === 'text').map(block => block.text).join('\n');
      let result; try { result = JSON.parse(text); } catch { continue; }
      const artifact = result?.artifact;
      const report = result?.report;
      if (report?.id && report.origin?.sessionId === sessionId && typeof report.content === 'string') {
        const id = `${sessionId}:report:${report.id}`;
        reports.set(id, { id, parentNodeId: turn.id, createdAt: event.seq, report });
        turn.reportIds.push(id);
        parentNodeId = id;
        continue;
      }
      if (!artifact?.id || artifact.origin?.sessionId !== sessionId ||
          !(typeof artifact.chartSpec?.chart_type === 'string' || ['bar', 'line', 'scatter'].includes(artifact.kind))) continue;
      const id = `${sessionId}:chart:${artifact.id}`;
      charts.set(id, { id, parentNodeId: turn.id, createdAt: event.seq, artifact, preview: result.preview });
      turn.chartIds.push(id);
      parentNodeId = id;
    }
  }
  const visibleTurns = [...turns.values()].filter(turn => turn.prompt || turn.answer || turn.chartIds.length || turn.reportIds.length);
  const graph = new ThreadGraph({
    turns: visibleTurns.map(({ id, parentNodeId, createdAt }) => ({ id, parentNodeId, createdAt })),
    tables: [...charts.values()].map(({ id, parentNodeId, createdAt }) => ({ id, parentNodeId, createdAt })),
    reports: [...reports.values()].map(({ id, parentNodeId, createdAt }) => ({ id, parentNodeId, createdAt })),
  });
  return { graph, threads: buildThreads(graph), turns: visibleTurns, charts: [...charts.values()], reports: [...reports.values()] };
}

/** Merge a DSH session and its forks into one Data Formulator thread graph. */
export function projectDshConversationTree(sessions) {
  const projected = new Map();
  const projections = sessions.map(({ sessionId, records, branchFromId, parentSessionId, atSeq }) => {
    const parent = projected.get(parentSessionId);
    if (!branchFromId && parent && Number.isSafeInteger(atSeq)) {
      const chart = parent.charts.find(item => item.createdAt === atSeq);
      const turn = parent.turns.filter(item => item.createdAt <= atSeq).at(-1);
      branchFromId = chart?.id ?? turn?.id;
    }
    const visible = parentSessionId && Number.isSafeInteger(atSeq)
      ? records.filter(record => (record.event || record)?.seq > atSeq)
      : records;
    const projection = projectDshThreads(visible, { sessionId, branchFromId });
    projected.set(sessionId, projection);
    return projection;
  });
  const turns = projections.flatMap(item => item.turns);
  const charts = projections.flatMap(item => item.charts);
  const reports = projections.flatMap(item => item.reports);
  const graph = new ThreadGraph({
    turns: turns.map(({ id, parentNodeId, createdAt }) => ({ id, parentNodeId, createdAt })),
    tables: charts.map(({ id, parentNodeId, createdAt }) => ({ id, parentNodeId, createdAt })),
    reports: reports.map(({ id, parentNodeId, createdAt }) => ({ id, parentNodeId, createdAt })),
  });
  return { graph, threads: buildThreads(graph), turns, charts, reports };
}
