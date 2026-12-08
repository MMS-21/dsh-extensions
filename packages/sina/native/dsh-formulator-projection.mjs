// Adapts DSH's persisted conversation nodes to Microsoft Data Formulator's
// existing TextTurn, DictTable, and Chart state. No second agent run occurs.
import { projectDshConversationTree } from './dsh-thread-projection.mjs';

/** Stable DOM/selection identity for one native event, separate from its visual card. */
export function nativeEventAnchorId(anchor) {
  if (!anchor || typeof anchor.sessionId !== 'string' || !anchor.sessionId || !Number.isSafeInteger(anchor.seq))
    throw new TypeError('A native event anchor requires a session ID and safe event sequence.');
  return `${anchor.sessionId}:${anchor.seq}`;
}

/** Resolve an exact native source anchor to the existing Data Formulator focus target. */
export function resolveNativeAnchorFocus(anchor, { tableId, nodeIds = [], chartIds = [], tableIds = [] } = {}) {
  const nodeId = anchor?.viewNodeId;
  if (typeof nodeId !== 'string' || !nodeId) return null;
  if ((nodeId.endsWith(':prompt') || nodeId.endsWith(':answer')) && typeof tableId === 'string' && tableId)
    return { type: 'conversation', tableId, nodeIds: [...nodeIds], anchorId: nodeId };
  if (anchor.kind === 'app' && /^app-[a-f0-9]{64}$/.test(anchor.artifactId || ''))
    return { type: 'file', fileName: `sina-app/${anchor.artifactId}` };
  if (nodeId.endsWith(':report')) return { type: 'report', reportId: nodeId };
  if (nodeId.endsWith(':table')) {
    const chartId = nodeId.replace(/:table$/u, ':chart');
    if (chartIds.includes(chartId)) return { type: 'chart', chartId };
    if (tableIds.includes(nodeId)) return { type: 'table', tableId: nodeId };
  }
  return null;
}

export function projectConversationForView(sessions, sessionId, { v2 = false, exposeBranchEvents = false, historyWarnings = [] } = {}) {
  const native = projectDshConversationTree(sessions, { strict: v2, exposeBranchEvents });
  const view = toFormulatorProjection(native, sessionId);
  if (v2 || exposeBranchEvents) {
    const viewNodeId = anchor => anchor.kind === 'message'
      ? `dsh:${anchor.nodeId}:${anchor.role === 'user' ? 'prompt' : 'answer'}`
      : anchor.kind === 'report' ? `dsh:${anchor.nodeId}:report` : anchor.kind === 'app' ? `dsh:${anchor.nodeId}` : `dsh:${anchor.nodeId}:table`;
    view.eventAnchors = native.eventAnchors.map(anchor => ({ ...anchor, viewNodeId: viewNodeId(anchor) }));
    view.branchAnchors = (native.branchAnchors || []).map(branch => ({ ...branch, source: { ...branch.source, viewNodeId: viewNodeId(branch.source) } }));
    for (const turn of view.textTurns) {
      const anchors = view.eventAnchors.filter(anchor => anchor.viewNodeId === turn.id);
      if (anchors.length) turn.nativeEventAnchors = anchors;
    }
    for(const node of [...view.tables,...view.reports,...view.apps]){
      const anchors=view.eventAnchors.filter(anchor=>anchor.viewNodeId===node.id);
      if(anchors.length)node.nativeEventAnchors=anchors;
    }
    for(const chart of view.charts||[]){
      const anchors=view.eventAnchors.filter(anchor=>anchor.viewNodeId===chart.tableRef);
      if(anchors.length)chart.nativeEventAnchors=anchors;
    }
    for (const branch of view.branchAnchors) {
      const first = native.turns.find(turn => turn.sessionId === branch.sessionId);
      const destination = first && view.textTurns.find(turn => turn.id === `dsh:${first.id}:${first.prompt ? 'prompt' : 'answer'}`);
      const boundary = { sessionId: branch.sessionId, seq: branch.source.seq, kind: branch.source.kind,
        sourceSessionId:branch.source.sessionId,nodeId: branch.source.nodeId, artifactId: branch.source.artifactId,
        referenceEligibility:branch.source.referenceEligibility,forkEligibility:branch.source.forkEligibility };
      if (destination) destination.nativeBranchSource = branch.source;
      const sourceNode = [ ...view.textTurns, ...view.tables, ...view.reports, ...view.apps ].find(node => node.id === branch.source.viewNodeId);
      if (sourceNode) sourceNode.nativeBranchTargets = [...(sourceNode.nativeBranchTargets || []), boundary];
      for(const chart of view.charts||[])if(chart.tableRef===branch.source.viewNodeId)
        chart.nativeBranchTargets=[...(chart.nativeBranchTargets||[]),boundary];
    }
    for (const warning of native.warnings || []) {
      const first = native.turns.find(turn => turn.sessionId === warning.sessionId);
      const target = first && view.textTurns.find(turn => turn.id === `dsh:${first.id}:${first.prompt ? 'prompt' : 'answer'}`);
      if (target) target.nativeHistoryWarnings = [...(target.nativeHistoryWarnings || []), warning];
    }
  }
  if (v2) for (const warning of historyWarnings) {
    const prefix = `dsh:${warning.sessionId}:turn:`;
    const target = view.textTurns.find(turn => turn.id.startsWith(prefix));
    if (target) target.nativeHistoryWarnings = [...(target.nativeHistoryWarnings || []), warning];
  }
  return { native, view,
    warning: v2 && native.warnings?.length ? 'Some thread history or branch links could not be verified.' : null };
}

export function toFormulatorProjection({ turns = [], charts = [], datasets = [], apps = [], reports = [] }, sessionId) {
  const rootId = `conversation-root:${sessionId}`;
  const answerId = id => `dsh:${id}:answer`;
  const tableId = id => `dsh:${id}:table`;
  const turnById = new Map(turns.map(turn => [turn.id, turn]));
  const nodeId = id => (id?.includes(':chart:') || id?.includes(':dataset:')) ? tableId(id) : id?.includes(':report:') ? `dsh:${id}:report` : id?.includes(':app:') ? `dsh:${id}` : id ? (turnById.get(id)?.answer || turnById.get(id)?.error || turnById.get(id)?.steps?.length || turnById.get(id)?.running ? answerId(id) : `dsh:${id}:prompt`) : rootId;
  const textTurns = [];
  for (const turn of turns) {
    const promptId = `dsh:${turn.id}:prompt`;
    if (turn.prompt) textTurns.push({ kind: 'text', id: promptId, displayId: promptId,
      textKind: 'explain', prompt: turn.prompt, content: '',
      parentNodeId: nodeId(turn.parentNodeId), createdAt: turn.promptSequence ?? turn.createdAt,
      ...(turn.promptTime != null ? { nativeMessageTime: turn.promptTime } : {}) });
    if (turn.answer || turn.error || turn.steps?.length || turn.running) textTurns.push({ kind: 'text', id: answerId(turn.id), displayId: answerId(turn.id),
      textKind: 'explain', ...(turn.answer || turn.error ? { presentation: 'long_response' } : {}), content: turn.error ? [turn.answer, turn.error].filter(Boolean).join('\n\n') : turn.answer || (turn.running ? 'Working…' : 'Processing steps'),
      ...(turn.nativeConnectorProposals?.length ? { nativeConnectorProposals: turn.nativeConnectorProposals } : {}),
      ...(turn.nativeRatePlans?.length ? { nativeRatePlans: turn.nativeRatePlans } : {}),
      ...(turn.nativeLoadPlans?.length ? { nativeLoadPlans: turn.nativeLoadPlans } : {}),
      ...(turn.interactions?.length ? { nativeInteractions: turn.interactions } : {}),
      ...(Number.isFinite(turn.durationMs) ? { nativeDurationMs: turn.durationMs } : {}),
      nativeRunning: !!turn.running, ...(turn.error ? { nativeError: true } : {}), ...(turn.steps?.length ? { progressSteps: turn.steps } : {}),
      parentNodeId: turn.prompt ? promptId : nodeId(turn.parentNodeId),
      createdAt: turn.answerSequence ?? Math.max(turn.createdAt, turn.promptSequence ?? turn.createdAt) + 0.1,
      ...(turn.answerTime != null ? { nativeMessageTime: turn.answerTime } : {}) });
  }
  const tables = [], chartDocuments = [];
  for (const item of [...charts, ...datasets]) {
    const { preview } = item;
    const artifact = item.artifact ?? (item.source && { id: item.id, title: preview?.name });
    if (!artifact || !Array.isArray(preview?.schema) || !Array.isArray(preview?.rows)) continue;
    const id = tableId(item.id), names = preview.schema.map(field => field.name);
    if (names.some(name => typeof name !== 'string' || !name)) continue;
    const rows = preview.rows.map(row => Object.fromEntries(names.map((name, index) => [name, row[index] ?? null])));
    const metadata = Object.fromEntries(preview.schema.map(field => [field.name, {
      type: field.type === 'number' || field.type === 'integer' ? field.type : 'string', levels: [],
    }]));
    const nativeTableName = `native_${String(artifact.id).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    tables.push({ kind: 'table', id, displayId: artifact.title || id, names, rows, metadata,
      virtual: { tableId: nativeTableName, rowCount: preview.rowCount ?? rows.length }, description: item.source || '', ...(item.source ? { nativeDatasetVersion: preview.version } : {}),
      nativeSourceVersion: artifact.dataset?.version ?? preview.version,
      parentNodeId: nodeId(item.parentNodeId), createdAt: item.createdAt });
    const chartSpec = artifact.chartSpec;
    const type = typeof chartSpec?.chart_type === 'string' ? chartSpec.chart_type : { bar: 'Bar Chart', line: 'Line Chart', scatter: 'Scatter Plot' }[artifact.kind];
    if (!type) continue;
    const encodingMap = {};
    for (const [channel, value] of Object.entries(chartSpec?.encodings ?? artifact.encoding ?? {})) {
      const encoding = typeof value === 'string' ? { field: value } : value;
      const name = encoding?.field;
      if (typeof name === 'string' && names.includes(name)) {
        const { field: _field, type: dtype, ...options } = encoding;
        encodingMap[channel] = { fieldID: `original--${id}--${name}`, ...(dtype ? { dtype } : {}), ...options };
      }
    }
    if (!Object.keys(encodingMap).length) continue;
    chartDocuments.push({ id: `dsh:${item.id}:chart`, chartType: type, encodingMap,
      tableRef: id, source: 'trigger', title: artifact.title || chartSpec?.title || undefined,
      subtitle: artifact.subtitle || chartSpec?.subtitle || undefined, config: chartSpec?.config,
      themeId: chartSpec?.theme });
  }
  const reportDocuments = reports.map(item => {
    const session = item.id.split(':report:')[0];
    const chartIds = new Map((item.report.chartIds || []).map(id => {
      const chart = charts.find(chart => chart.artifact.id === id && chart.id.startsWith(session + ':chart:'));
      return [id, `dsh:${chart?.id ?? `${session}:chart:${id}`}:chart`];
    }));
    const content = item.report.content.replace(/chart:\/\/(chart-[a-f0-9]{64})(?=\))/g,
      (reference, id) => chartIds.has(id) ? `chart://${chartIds.get(id)}` : reference);
    return { id: `dsh:${item.id}:report`, title: item.report.title, content, selectedChartIds: [...chartIds.values()],
      createdAt: item.createdAt, parentNodeId: nodeId(item.parentNodeId), status: 'completed' };
  });
  const appFiles = apps.map(item => ({
    kind: 'file', id: `dsh:${item.id}`, path: `sina-app/${item.app.id}`, displayName: item.app.title,
    contentHash: item.app.id, notes: item.app.kind === 'react-app' ? 'Interactive app' : 'Dataset explorer', parentNodeId: nodeId(item.parentNodeId), createdAt: item.createdAt,
  }));
  return { rootId, textTurns, tables, charts: chartDocuments, reports: reportDocuments, apps: appFiles };
}
