import { createHash } from 'node:crypto';
import { validateChartSpec } from './chart-catalog.mjs';

/** Small deterministic first slice; file parsing/large-data execution are separate adapters. */
export function stableTableId(workspaceId, name) {
  if (!workspaceId || !name) throw new Error('Dataset workspace and name are required.');
  return `sina_${createHash('sha256').update(`${workspaceId}\0${name}`).digest('hex').slice(0, 32)}`;
}

function normalizeFieldMetadata(fieldMetadata, columns) {
  if (fieldMetadata === undefined) return {};
  if (!fieldMetadata || typeof fieldMetadata !== 'object' || Array.isArray(fieldMetadata)) throw new Error('Field metadata must be an object keyed by column name.');
  const normalized = {};
  for (const [name, annotation] of Object.entries(fieldMetadata)) {
    if (!columns.includes(name) || !(typeof annotation === 'string' || (annotation && typeof annotation === 'object' && !Array.isArray(annotation)))) {
      throw new Error(`Invalid semantic metadata for column ${name}.`);
    }
    const encoded = JSON.stringify(annotation);
    if (encoded.length > 20_000) throw new Error(`Semantic metadata for ${name} is too large.`);
    normalized[name] = JSON.parse(encoded);
  }
  return normalized;
}

export function createDataset({ workspaceId, name, columns, rows, fieldMetadata, format = 2 }) {
  if (!workspaceId || !name) throw new Error('Dataset workspace and name are required.');
  if (!Array.isArray(columns) || !columns.length || columns.length > 200 ||
      columns.some(column => typeof column !== 'string' || !column) || new Set(columns).size !== columns.length) {
    throw new Error('Provide unique named columns (maximum 200).');
  }
  if (!Array.isArray(rows) || rows.length > 100000) throw new Error('This in-memory adapter supports up to 100,000 rows.');
  const normalized = rows.map(row => {
    if (!Array.isArray(row) || row.length !== columns.length) throw new Error('Row width differs from the schema.');
    return row.map(value => {
      if (value === null || typeof value === 'boolean' || typeof value === 'string') return value;
      if (typeof value === 'number' && Number.isFinite(value) && (!Number.isInteger(value) || Number.isSafeInteger(value))) return value;
      throw new Error('Cells must contain JSON-safe scalars; encode dates, decimals and large integers as strings.');
    });
  });
  if (![1, 2].includes(format)) throw new Error('Unsupported dataset format.');
  const normalizedMetadata = normalizeFieldMetadata(fieldMetadata, columns);
  const tableId = stableTableId(workspaceId, name);
  const schema = columns.map((name, index) => {
    const kinds = [...new Set(normalized.map(row => row[index]).filter(value => value !== null).map(value => typeof value))];
    return { name, type: kinds.length === 1 ? kinds[0] : kinds.length ? 'mixed' : 'unknown',
      nullCount: normalized.filter(row => row[index] === null).length,
      ...(normalizedMetadata[name] === undefined ? {} : { metadata: normalizedMetadata[name] }) };
  });
  const hashInput = format === 1 ? { format: 1, columns, rows: normalized }
    : { format: 2, workspaceId, name, tableId, columns, rows: normalized, fieldMetadata: normalizedMetadata };
  const version = createHash('sha256').update(JSON.stringify(hashInput)).digest('hex');
  const dataset = { format, workspaceId, name, tableId, version, schema, fieldMetadata: normalizedMetadata, rowCount: normalized.length, rows: normalized };
  for (const row of dataset.rows) Object.freeze(row);
  for (const field of schema) Object.freeze(field);
  for (const value of Object.values(normalizedMetadata)) if (value && typeof value === 'object') Object.freeze(value);
  Object.freeze(normalizedMetadata); Object.freeze(schema); Object.freeze(dataset.rows);
  return Object.freeze(dataset);
}

export function previewDataset(dataset, { offset = 0, limit = 50 } = {}) {
  if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(limit) || limit < 1 || limit > 200) throw new Error('Invalid bounded page.');
  return { version: dataset.version, tableId: dataset.tableId, name: dataset.name, schema: dataset.schema, rowCount: dataset.rowCount,
    offset, rows: dataset.rows.slice(offset, offset + limit) };
}

export function aggregateDataset(dataset, { groupBy, value, operation = 'sum' }) {
  if (!['sum', 'mean', 'count'].includes(operation)) throw new Error('Unsupported aggregation.');
  const groupIndex = dataset.schema.findIndex(field => field.name === groupBy);
  const valueIndex = dataset.schema.findIndex(field => field.name === value);
  if (groupIndex < 0 || (operation !== 'count' && (valueIndex < 0 || dataset.schema[valueIndex].type !== 'number'))) throw new Error('Choose valid grouping and numeric value fields.');
  const groups = new Map();
  for (const row of dataset.rows) {
    const key = JSON.stringify(row[groupIndex]);
    if (!groups.has(key)) {
      if (groups.size >= 200) throw new Error('Aggregation exceeds 200 groups; filter the source first.');
      groups.set(key, { key: row[groupIndex], total: 0, count: 0, rows: 0 });
    }
    const group = groups.get(key); group.rows++;
    if (operation !== 'count' && row[valueIndex] !== null) { group.total += row[valueIndex]; group.count++; }
    if (!Number.isFinite(group.total)) throw new Error('Aggregation overflow.');
  }
  return createDataset({ workspaceId: dataset.workspaceId, name: `${dataset.name} · ${operation}`,
    columns: [groupBy, `${operation}(${operation === 'count' ? '*' : value})`],
    rows: [...groups.values()].map(group => [group.key, operation === 'count' ? group.rows :
      group.count === 0 ? null : operation === 'mean' ? group.total / group.count : group.total]) });
}

export function createChartDocument({ id, dataset, kind, x, y, title, subtitle, chartSpec, fieldDisplayNames, origin }) {
  if (!id || !title) throw new Error('Invalid chart identity or title.');
  const legacyTypes = { line: 'Line Chart', bar: 'Bar Chart', scatter: 'Scatter Plot' };
  const rawSpec = chartSpec ?? { chart_type: legacyTypes[kind], encodings: { x, y }, config: {} };
  const { spec, fields } = validateChartSpec(rawSpec, dataset.schema);
  if (!chartSpec) {
    if (!legacyTypes[kind] || !dataset.schema.some(field => field.name === x) || !dataset.schema.some(field => field.name === y && field.type === 'number')) throw new Error('Chart fields do not match the dataset.');
    if (kind === 'scatter' && !dataset.schema.some(field => field.name === x && field.type === 'number')) throw new Error('Scatter charts require a numeric X field.');
  }
  const encoding = { ...fields };
  if (fieldDisplayNames !== undefined && (!fieldDisplayNames || typeof fieldDisplayNames !== 'object' || Array.isArray(fieldDisplayNames) ||
      Object.entries(fieldDisplayNames).some(([field, label]) => !dataset.schema.some(item => item.name === field) || typeof label !== 'string' || label.length > 120))) {
    throw new Error('Field display names must map dataset columns to short text labels.');
  }
  if ((!origin?.sessionId || (!origin?.toolCallId && !origin?.operationId)) &&
      !(origin?.kind === 'manual' && origin.workspaceId === dataset.workspaceId && origin.operationId)) throw new Error('Chart requires native session/tool or manual operation provenance.');
  return { format: 2, id, revision: 1, title, ...(subtitle ? { subtitle } : {}), kind: kind ?? ({ 'Line Chart': 'line', 'Bar Chart': 'bar', 'Scatter Plot': 'scatter' }[spec.chart_type] ?? spec.chart_type), chartSpec: spec, fieldDisplayNames: fieldDisplayNames ?? {},
    dataset: { workspaceId: dataset.workspaceId, version: dataset.version },
    encoding, origin: origin.kind === 'manual' ? { kind: 'manual', workspaceId: origin.workspaceId, operationId: origin.operationId } : { sessionId: origin.sessionId,
      ...(origin.toolCallId ? { toolCallId: origin.toolCallId } : { operationId: origin.operationId }) } };
}
