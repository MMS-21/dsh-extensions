// Adapts DSH's persisted conversation nodes to Microsoft Data Formulator's
// existing TextTurn, DictTable, and Chart state. No second agent run occurs.
export function toFormulatorProjection({ turns = [], charts = [], reports = [] }, sessionId) {
  const rootId = `conversation-root:${sessionId}`;
  const answerId = id => `dsh:${id}:answer`;
  const tableId = id => `dsh:${id}:table`;
  const nodeId = id => id?.includes(':chart:') ? tableId(id) : id?.includes(':report:') ? `dsh:${id}:report` : id ? answerId(id) : rootId;
  const textTurns = [];
  for (const turn of turns) {
    const promptId = `dsh:${turn.id}:prompt`;
    if (turn.prompt) textTurns.push({ kind: 'text', id: promptId, displayId: promptId,
      textKind: 'explain', prompt: turn.prompt, content: '',
      parentNodeId: nodeId(turn.parentNodeId), createdAt: turn.createdAt });
    if (turn.answer || turn.running) textTurns.push({ kind: 'text', id: answerId(turn.id), displayId: answerId(turn.id),
      textKind: 'explain', content: turn.answer || 'Working…', nativeRunning: !!turn.running,
      parentNodeId: turn.prompt ? promptId : nodeId(turn.parentNodeId), createdAt: turn.createdAt + 0.1 });
  }
  const tables = [], chartDocuments = [];
  for (const item of charts) {
    const { artifact, preview } = item;
    if (!artifact || !Array.isArray(preview?.schema) || !Array.isArray(preview?.rows)) continue;
    const id = tableId(item.id), names = preview.schema.map(field => field.name);
    if (names.some(name => typeof name !== 'string' || !name)) continue;
    const rows = preview.rows.map(row => Object.fromEntries(names.map((name, index) => [name, row[index] ?? null])));
    const metadata = Object.fromEntries(preview.schema.map(field => [field.name, {
      type: field.type === 'number' || field.type === 'integer' ? field.type : 'string', levels: [],
    }]));
    const nativeTableName = `native_${String(artifact.id).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    tables.push({ kind: 'table', id, displayId: artifact.title || id, names, rows, metadata,
      virtual: { tableId: nativeTableName, rowCount: preview.rowCount ?? rows.length }, description: '',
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
  const reportDocuments = reports.map(item => ({ id: `dsh:${item.id}:report`, title: item.report.title,
    content: item.report.content, selectedChartIds: (item.report.chartIds || []).map(id => `dsh:${item.id.split(':report:')[0]}:chart:${id}:chart`),
    createdAt: item.createdAt, parentNodeId: nodeId(item.parentNodeId), status: 'completed' }));
  return { rootId, textTurns, tables, charts: chartDocuments, reports: reportDocuments };
}
