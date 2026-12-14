import { ThreadGraph, buildThreads } from './approved/thread-graph.mjs';

function eventIdentity(value) {
  if (Array.isArray(value)) return `[${value.map(eventIdentity).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${eventIdentity(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}

// Data Formulator's MIT-licensed graph supplies the branching rules. This
// adapter only translates DSH's native session events into that graph's input.
export function projectDshThreads(records, { sessionId, branchFromId, strict = false, exposeBranchEvents = false } = {}) {
  if (typeof sessionId !== 'string' || !sessionId) throw new Error('A DSH session ID is required.');
  const ordered = records.map(record => record.event ? { ...record.event, seq: record.event.seq ?? record.seq } : record)
    .filter(event => event && Number.isSafeInteger(event.seq))
    .sort((a, b) => a.seq - b.seq);
  const events = [];
  for (const event of ordered) {
    const previous = events.at(-1);
    if (previous?.seq === event.seq) {
      if (eventIdentity(previous) === eventIdentity(event)) continue;
      if (strict) throw new Error(`Conflicting event at sequence ${event.seq}`);
    }
    events.push(event);
  }
  // Native DSH forks retain source event data, including the original artifact owner.
  const inheritedUntil = events.findLast(event => event.type === 'session/end-seed' && event.data?.inherited === true)?.seq ?? -1;
  const turns = new Map();
  const charts = new Map();
  const reports = new Map();
  const datasets = new Map();
  const apps = new Map();
  const toolNames = new Map();
  const anchors = new Map();
  const eventAnchors = new Map();
  const anchorTurns = new Map(), lastTurnContent = new Map();
  let currentTurn, pendingPrompt, lifecycleTurn = false, parentNodeId = branchFromId;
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
      if (event.data?.turn != null) {
        currentTurn = event.data.turn;
        lifecycleTurn = true;
        // A native prompt can arrive before the lifecycle supplies its turn number.
        const key = String(currentTurn);
        if (!turns.has(key) && pendingPrompt !== undefined) {
          turns.set(key, turns.get(pendingPrompt));
          turns.delete(pendingPrompt);
        }
        pendingPrompt = undefined;
        if (event.type === 'turn/start') {
          const started = turnFor(currentTurn, event.seq);
          started.running = true;
          started.startedAt = event.time;
        }
      }
    }
    if (event.type === 'turn/end') {
      const ended = turns.get(String(event.data?.turn ?? currentTurn));
      if (ended) {
        ended.running = false;
        if (Number.isFinite(ended.startedAt) && Number.isFinite(event.time) && event.time >= ended.startedAt)
          ended.durationMs = event.time - ended.startedAt;
        for (const step of ended.steps || []) if (step.status === 'running') step.status = 'interrupted';
        const reason = event.data?.reason;
        if (reason?.kind === 'error') {
          ended.error = reason.error?.message || 'The analysis failed.';
          ended.answerSequence = event.seq;
        }
      }
      currentTurn = undefined;
      lifecycleTurn = false;
    }
    if (!['user/message', 'assistant/message', 'tool/result'].includes(event.type)) continue;
    const isUser = event.type === 'user/message' && (event.data?.source ? event.data.source.kind === 'user' : event.data?.role === 'user');
    if (event.type === 'user/message' && !isUser) continue;
    const explicitTurn = event.data?.turn;
    if (isUser && explicitTurn == null && !lifecycleTurn) currentTurn = `message-${event.seq}`;
    const turn = turnFor(explicitTurn ?? currentTurn, event.seq);
    if (!turn) continue;
    pendingPrompt = isUser && explicitTurn == null && !lifecycleTurn ? currentTurn : undefined;
    if (isUser || event.type === 'assistant/message' || event.type === 'tool/result') lastTurnContent.set(turn.id, event.seq);
    if (isUser) {
      const blocks = event.data?.content || event.data?.message?.content || [];
      const text = blocks.filter(block => block.type === 'text').map(block => block.text.split(/<system-reminder>/i, 1)[0]).filter(Boolean).join('\n').trimEnd();
      const start = turn.prompt.length;
      turn.prompt += text;
      if (text) {
        turn.promptSequence ??= event.seq;
        turn.promptTime ??= event.time;
        anchors.set(event.seq, turn.id); anchorTurns.set(event.seq, turn.id);
        eventAnchors.set(event.seq, { sessionId, seq: event.seq, kind: 'message', nodeId: turn.id, role: 'user', start, end: start + text.length, referenceEligibility: 'unverified', forkEligibility: 'unverified' });
      }
    }
    if (event.type === 'assistant/message') {
      const blocks = event.data?.message?.content || [];
      for (const block of blocks) {
        if (block.type !== 'tool-call' || typeof block.id !== 'string' || typeof block.name !== 'string') continue;
        toolNames.set(block.id, block.name);
        const kind = {ask_user_question:'clarification',sina_ask_user:'clarification',sina_review_data_plan:'plan',sina_review_worker_plan:'plan',sina_start_workflow_run:'plan',subagent:'delegation',subagent_fork:'delegation'}[block.name];
        if (kind && (turn.interactions?.length ?? 0) < 24) {
          let args;
          try { args = typeof block.arguments === 'string' ? JSON.parse(block.arguments) : block.arguments; } catch {}
          const interaction = { id: block.id, kind, status: 'pending' };
          if (kind === 'clarification') interaction.lines = (Array.isArray(args?.questions) ? args.questions : typeof args?.question === 'string' ? [args] : [])
            .slice(0, 8).map(question => String(question?.question ?? '').slice(0, 2500));
          if (kind === 'plan') {
            interaction.title = String(args?.title ?? '').slice(0, 160);
            interaction.lines = (Array.isArray(args?.steps) ? args.steps : []).slice(0, 8).map(step => String(step).slice(0, 240));
          }
          if (kind === 'delegation') interaction.title = String(args?.description ?? args?.task ?? args?.prompt ?? '').slice(0, 500);
          (turn.interactions ??= []).push(interaction);
        }
        const steps = turn.steps ??= [];
        if (steps.length < 24 && !steps.some(step => step.id === block.id)) {
          steps.push({ id: block.id, kind: 'tool', label: block.name, status: 'running' });
        }
      }
      const text = blocks.filter(block => block.type === 'text').map(block => block.text).filter(Boolean).join('\n');
      const start = turn.answer.length;
      turn.answer += text;
      if (text) {
        turn.answerSequence = event.seq;
        turn.answerTime = event.time;
        anchors.set(event.seq, turn.id); anchorTurns.set(event.seq, turn.id);
        eventAnchors.set(event.seq, { sessionId, seq: event.seq, kind: 'message', nodeId: turn.id, role: 'assistant', start, end: start + text.length, referenceEligibility: 'unverified', forkEligibility: 'unverified' });
      }
    }
    if (event.type === 'tool/result') {
      const message = event.data?.message;
      const step = turn.steps?.find(step => step.id === (message?.toolCallId ?? message?.source?.callId));
      if (step) step.status = message.isError ? 'failed' : 'completed';
      const interaction = turn.interactions?.find(item => item.id === (message?.toolCallId ?? message?.source?.callId));
      if (interaction) interaction.status = message.isError ? 'failed' : 'completed';
    }
    if (event.type === 'tool/result' && !event.data?.message?.isError) {
      const blocks = event.data?.message?.content || [];
      const text = blocks.filter(block => block.type === 'text').map(block => block.text).join('\n');
      let result; try { result = JSON.parse(text); } catch { continue; }
      const callId = event.data?.message?.toolCallId ?? event.data?.message?.source?.callId;
      const operation = toolNames.get(callId);
      const interaction = turn.interactions?.find(item => item.id === callId);
      if (interaction?.kind === 'clarification' && Array.isArray(result?.answers)) {
        interaction.answers = result.answers.slice(0, 8).map(answer =>
          [...(Array.isArray(answer?.selected) ? answer.selected : []), answer?.custom]
            .filter(value => typeof value === 'string' && value).join(', ').slice(0, 1000));
      }
      if (interaction?.kind === 'plan' && typeof result?.approved === 'boolean')
        interaction.status = result.approved ? 'approved' : 'not approved';
      if (operation === 'sina_start_workflow_run' && interaction && typeof result?.plan?.title === 'string' &&
          Array.isArray(result.plan.steps)) {
        interaction.title = result.plan.title;
        interaction.lines = result.plan.steps;
      }
      if (operation === 'sina_record_interaction' && ['explanation', 'join'].includes(result?.kind)
          && Array.isArray(result.lines) && (turn.interactions?.length ?? 0) < 24)
        (turn.interactions ??= []).push({ id: callId, kind: result.kind, title: result.title,
          lines: result.lines, inputs: result.inputs ?? [], status: 'completed' });
      if (operation === 'sina_propose_connection' && /^connection-proposal-[a-f0-9]{64}$/.test(result?.connectorProposal?.id ?? '')) {
        turn.nativeConnectorProposals ??= [];
        if (!turn.nativeConnectorProposals.some(item => item.id === result.connectorProposal.id))
          turn.nativeConnectorProposals.push({ id: result.connectorProposal.id, sessionId });
        continue;
      }
      if (operation === 'sina_propose_rate_plan' && /^rate-plan-[a-f0-9]{64}$/.test(result?.ratePlan?.id ?? '')) {
        turn.nativeRatePlans ??= [];
        if (!turn.nativeRatePlans.some(plan => plan.id === result.ratePlan.id))
          turn.nativeRatePlans.push({ id: result.ratePlan.id, sessionId });
        continue;
      }
      if (operation === 'sina_propose_load_plan' && /^load-plan-[a-f0-9]{64}$/.test(result?.loadPlan?.id ?? '')) {
        turn.nativeLoadPlans ??= [];
        if (!turn.nativeLoadPlans.some(plan => plan.id === result.loadPlan.id))
          turn.nativeLoadPlans.push({ id: result.loadPlan.id, sessionId });
        continue;
      }
      if (['sina_review_data_plan','sina_review_worker_plan'].includes(operation) && typeof result?.plan?.title === 'string' &&
          Array.isArray(result.plan.steps) && result.plan.steps.every(step => typeof step === 'string')) {
        const activity = turn.steps?.find(step => step.id === callId);
        if (activity) activity.label = [result.plan.title, ...result.plan.steps.map((step, i) => `${i + 1}. ${step}`),
          result.approved === true ? 'Approved' : 'Changes requested'].join(' · ');
        continue;
      }

      const linked = operation === 'sina_link_result';
      if (['sina_import_dataset', 'sina_create_data', 'sina_update_data', 'sina_aggregate_dataset', 'sina_link_result'].includes(operation) &&
          /^[a-f0-9]{64}$/.test(result?.version ?? '') && Array.isArray(result.schema) && Array.isArray(result.rows)) {
        const id = `${sessionId}:dataset:${event.seq}`;
        datasets.set(id, { id, parentNodeId: turn.id, createdAt: event.seq, preview: result,
          source: linked ? 'Linked table' : operation === 'sina_import_dataset' ? 'Source table' : 'Derived table' });
        anchors.set(event.seq, id);
        anchorTurns.set(event.seq, turn.id);
        eventAnchors.set(event.seq, { sessionId, seq: event.seq, kind: 'table', nodeId: id, artifactId: result.version, referenceEligibility: 'unverified', forkEligibility: 'unverified' });
        parentNodeId = id;
        continue;
      }
      const app = result?.app;
      if (app && ['sina_write_app','sina_build_app','sina_link_result'].includes(operation) && (linked || app.origin?.sessionId === sessionId) &&
          ['dataset-explorer','react-app'].includes(app.kind) && /^app-[a-f0-9]{64}$/.test(app.id) && typeof app.title === 'string') {
        const id = `${sessionId}:app:${linked ? 'link-' + event.seq + ':' : ''}${app.id}`;
        apps.set(id, { id, parentNodeId: turn.id, createdAt: event.seq, app });
        anchors.set(event.seq, id);
        anchorTurns.set(event.seq, turn.id);
        eventAnchors.set(event.seq, { sessionId, seq: event.seq, kind: 'app', nodeId: id, artifactId: app.id, referenceEligibility: 'unverified', forkEligibility: 'unverified' });
        parentNodeId = id;
        continue;
      }
      const artifact = result?.artifact;
      const report = result?.report;
      if (report?.id && (linked || report.origin?.sessionId === sessionId) && typeof report.content === 'string') {
        const id = `${sessionId}:report:${linked ? 'link-' + event.seq + ':' : ''}${report.id}`;
        reports.set(id, { id, parentNodeId: turn.id, createdAt: event.seq, report });
        anchors.set(event.seq, id);
        eventAnchors.set(event.seq, { sessionId, seq: event.seq, kind: 'report', nodeId: id, artifactId: report.id, referenceEligibility: 'unverified', forkEligibility: 'unverified' });
        anchorTurns.set(event.seq, turn.id);
        turn.reportIds.push(id);
        parentNodeId = id;
        continue;
      }
      if (!artifact?.id || (!linked && artifact.origin?.sessionId !== sessionId && !(artifact.origin?.sessionId && event.seq < inheritedUntil)) ||
          !(typeof artifact.chartSpec?.chart_type === 'string' || ['bar', 'line', 'scatter'].includes(artifact.kind))) continue;
      const id = `${sessionId}:chart:${linked ? 'link-' + event.seq + ':' : ''}${artifact.id}`;
      charts.set(id, { id, parentNodeId: turn.id, createdAt: event.seq, artifact, preview: result.preview });
      anchors.set(event.seq, id);
      eventAnchors.set(event.seq, { sessionId, seq: event.seq, kind: 'chart', nodeId: id, artifactId: artifact.id, referenceEligibility: 'unverified', forkEligibility: 'unverified' });
      anchorTurns.set(event.seq, turn.id);
      turn.chartIds.push(id);
      parentNodeId = id;
    }
  }
  // Legacy mode only exposes a turn-level graph endpoint, so an earlier event
  // must not be mistaken for that endpoint. Strict v2 retains the exact
  // event-to-card mapping: the card is a visual grouping, while eventAnchors
  // continues to carry the native sequence boundary independently.
  if (!strict) for (const [seq, turnId] of anchorTurns) if (lastTurnContent.get(turnId) > seq) anchors.delete(seq);
  const visibleTurns = [...turns.values()].filter(turn => turn.prompt || turn.answer || turn.error || turn.steps?.length || turn.running || turn.chartIds.length || turn.reportIds.length);
  const hiddenParents = new Map([...turns.values()].filter(turn => !turn.prompt && !turn.answer && !turn.error && !turn.steps?.length && !turn.running).map(turn => [turn.id, turn.parentNodeId]));
  for (const node of [...visibleTurns, ...charts.values(), ...datasets.values(), ...apps.values(), ...reports.values()]) {
    while (hiddenParents.has(node.parentNodeId)) node.parentNodeId = hiddenParents.get(node.parentNodeId);
  }
  if (strict) for (const turn of visibleTurns) turn.sessionId = sessionId;
  const graph = new ThreadGraph({
    turns: visibleTurns.map(({ id, parentNodeId, createdAt }) => ({ id, parentNodeId, createdAt })),
    tables: [...charts.values(), ...datasets.values()].map(({ id, parentNodeId, createdAt }) => ({ id, parentNodeId, createdAt })),
    fileNodes: [...apps.values()].map(({ id, parentNodeId, createdAt }) => ({ id, parentNodeId, createdAt })),
    reports: [...reports.values()].map(({ id, parentNodeId, createdAt }) => ({ id, parentNodeId, createdAt })),
  });
  return { graph, threads: buildThreads(graph), turns: visibleTurns, charts: [...charts.values()], datasets: [...datasets.values()], apps: [...apps.values()], reports: [...reports.values()], ...(strict ? { anchors } : {}), ...(strict || exposeBranchEvents ? { eventAnchors } : {}) };
}

/** Merge a DSH session and its forks into one Data Formulator thread graph. */
export function projectDshConversationTree(sessions, { strict = false, exposeBranchEvents = false } = {}) {
  if (!strict) {
    const projected = new Map();
    const projections = sessions.map(({ sessionId, records, branchFromId, parentSessionId, atSeq }) => {
      const parent = projected.get(parentSessionId);
      if (!branchFromId && parent && Number.isSafeInteger(atSeq)) {
        const chart = [...parent.charts, ...parent.datasets, ...parent.apps].find(item => item.createdAt === atSeq);
        const turn = parent.turns.filter(item => item.createdAt <= atSeq).at(-1);
        branchFromId = chart?.id ?? turn?.id;
      }
      const visible = parentSessionId && Number.isSafeInteger(atSeq)
        ? records.filter(record => (record.event || record)?.seq > atSeq) : records;
      const projection = projectDshThreads(visible, { sessionId, branchFromId, exposeBranchEvents });
      projected.set(sessionId, projection);
      return projection;
    });
    const turns = projections.flatMap(item => item.turns);
    const charts = projections.flatMap(item => item.charts);
    const reports = projections.flatMap(item => item.reports);
    const datasets = projections.flatMap(item => item.datasets);
    const apps = projections.flatMap(item => item.apps);
    const graph = new ThreadGraph({
      turns: turns.map(({ id, parentNodeId, createdAt }) => ({ id, parentNodeId, createdAt })),
      tables: [...charts, ...datasets].map(({ id, parentNodeId, createdAt }) => ({ id, parentNodeId, createdAt })),
      fileNodes: apps.map(({ id, parentNodeId, createdAt }) => ({ id, parentNodeId, createdAt })),
      reports: reports.map(({ id, parentNodeId, createdAt }) => ({ id, parentNodeId, createdAt })),
    });
    return { graph, threads: buildThreads(graph), turns, charts, datasets, apps, reports,
      ...(exposeBranchEvents ? { eventAnchors: projections.flatMap(item => [...item.eventAnchors.values()]) } : {}) };
  }
  const projected = new Map();
  const byId = new Map(sessions.map(session => [session.sessionId, session]));
  if (byId.size !== sessions.length) throw new Error('Duplicate session identity');
  const ordered = [], visiting = new Set(), visited = new Set(), warnings = [], branchAnchors = [];
  function visit(session) {
    if (visiting.has(session.sessionId)) throw new Error('Cycle in session ancestry');
    if (visited.has(session.sessionId)) return;
    visiting.add(session.sessionId);
    const parent = byId.get(session.parentSessionId);
    if (parent) visit(parent);
    else if (session.parentSessionId) warnings.push({ code: 'MISSING_PARENT', sessionId: session.sessionId });
    visiting.delete(session.sessionId); visited.add(session.sessionId); ordered.push(session);
  }
  sessions.forEach(visit);
  const projections = ordered.map(({ sessionId, records, branchFromId, parentSessionId, atSeq }) => {
    const parent = projected.get(parentSessionId);
    // A client-provided visual node is not proof of native ancestry.
    if (parentSessionId) branchFromId = undefined;
    const normalize = record => record.event ? { ...record.event, seq: record.event.seq ?? record.seq } : record;
    const parentEvents = parent && [...new Map(byId.get(parentSessionId).records.map(normalize).filter(event => event.seq <= atSeq).map(event => [event.seq, event])).values()].sort((a, b) => a.seq - b.seq);
    const childEvents = records.map(normalize);
    const childBySeq = new Map();
    for (const event of childEvents) {
      if (!Number.isSafeInteger(event?.seq)) continue;
      if (childBySeq.has(event.seq) && eventIdentity(childBySeq.get(event.seq)) !== eventIdentity(event)) throw new Error(`Conflicting event at sequence ${event.seq}`);
      childBySeq.set(event.seq, event);
    }
    const contiguous = parentEvents?.length && [0, 1].includes(parentEvents[0].seq) && parentEvents.every((event, index) => !index || event.seq === parentEvents[index - 1].seq + 1);
    const prefixVerified = contiguous && parentEvents.at(-1).seq === atSeq && parentEvents.every(event =>
      childBySeq.has(event.seq) && eventIdentity(childBySeq.get(event.seq)) === eventIdentity(event));
    if (parentSessionId && Number.isSafeInteger(atSeq) && !prefixVerified) warnings.push({ code: 'INCOMPLETE_PREFIX', sessionId, atSeq });
    if (prefixVerified && parent?.eventAnchors.has(atSeq)) branchAnchors.push({ sessionId, source: parent.eventAnchors.get(atSeq) });
    if (!branchFromId && parent && Number.isSafeInteger(atSeq) && prefixVerified) {
      branchFromId = parent.anchors.get(atSeq);
      if (!branchFromId) warnings.push({ code: 'UNRESOLVED_ANCHOR', sessionId, atSeq });
    }
    const visible = prefixVerified ? records.filter(record => normalize(record).seq > atSeq) : records;
    const projection = projectDshThreads(visible, { sessionId, branchFromId, strict: true });
    projected.set(sessionId, projection);
    return projection;
  });
  const turns = projections.flatMap(item => item.turns);
  const charts = projections.flatMap(item => item.charts);
  const reports = projections.flatMap(item => item.reports);
  const datasets = projections.flatMap(item => item.datasets);
  const apps = projections.flatMap(item => item.apps);
  const graph = new ThreadGraph({
    turns: turns.map(({ id, parentNodeId, createdAt }) => ({ id, parentNodeId, createdAt })),
    tables: [...charts, ...datasets].map(({ id, parentNodeId, createdAt }) => ({ id, parentNodeId, createdAt })),
    fileNodes: apps.map(({ id, parentNodeId, createdAt }) => ({ id, parentNodeId, createdAt })),
    reports: reports.map(({ id, parentNodeId, createdAt }) => ({ id, parentNodeId, createdAt })),
  });
  return { graph, threads: buildThreads(graph), turns, charts, datasets, apps, reports, warnings, branchAnchors,
    eventAnchors: projections.flatMap(item => [...item.eventAnchors.values()]) };
}
