import { readFileSync } from 'node:fs';

const catalog = JSON.parse(readFileSync(new URL('./approved/chart-catalog.json', import.meta.url), 'utf8'));
export const chartCatalog = Object.freeze(catalog);

const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function encodedField(value) {
  return typeof value === 'string' ? value : plain(value) && typeof value.field === 'string' ? value.field : undefined;
}

/** Validate the persisted chart contract against the pinned upstream chart catalog. */
export function validateChartSpec(spec, schema) {
  if (!plain(spec) || typeof spec.chart_type !== 'string') throw new Error('Chart spec requires a chart_type from the approved chart catalog.');
  if (Object.keys(spec).some(key => !['chart_type', 'encodings', 'config', 'theme'].includes(key))) throw new Error('Chart spec contains unsupported top-level properties.');
  const definition = catalog.chart_types[spec.chart_type];
  if (!definition) throw new Error(`Unsupported Data Formulator chart type: ${spec.chart_type}.`);
  if (!plain(spec.encodings) || !Object.keys(spec.encodings).length) throw new Error('Chart spec requires at least one encoding.');
  const fields = new Set(schema.map(field => field.name));
  for (const [channel, value] of Object.entries(spec.encodings)) {
    if (!definition.channels.includes(channel)) throw new Error(`${channel} is not a supported channel for ${spec.chart_type}.`);
    const field = encodedField(value);
    if (!field || !fields.has(field)) throw new Error(`Chart encoding ${channel} must refer to a column in the dataset.`);
    if (plain(value) && (value.type !== undefined && !['quantitative', 'nominal', 'ordinal', 'temporal'].includes(value.type) ||
        value.aggregate !== undefined && !['count', 'sum', 'average', 'mean'].includes(value.aggregate) ||
        value.sortOrder !== undefined && !['ascending', 'descending'].includes(value.sortOrder) ||
        value.sortBy !== undefined && typeof value.sortBy !== 'string' || value.scheme !== undefined && typeof value.scheme !== 'string' ||
        Object.keys(value).some(key => !['field', 'type', 'aggregate', 'sortOrder', 'sortBy', 'scheme'].includes(key)))) {
      throw new Error(`Chart encoding ${channel} contains unsupported properties.`);
    }
  }
  const config = spec.config ?? {};
  if (!plain(config)) throw new Error('Chart config must be an object.');
  for (const [key, value] of Object.entries(config)) {
    const option = definition.options[key];
    if (!option) throw new Error(`Unsupported ${spec.chart_type} chart option: ${key}.`);
    if (option.type === 'binary' && typeof value !== 'boolean') throw new Error(`${key} must be true or false.`);
    if (option.type === 'continuous' && (typeof value !== 'number' || !Number.isFinite(value) ||
        (option.min !== undefined && value < option.min) || (option.max !== undefined && value > option.max))) throw new Error(`${key} is outside its supported numeric range.`);
    if (option.type === 'discrete' && !option.options.some(candidate => JSON.stringify(candidate) === JSON.stringify(value))) throw new Error(`${key} is not an available chart option.`);
  }
  if (spec.theme !== undefined && !catalog.themes.includes(spec.theme)) throw new Error(`Unknown Data Formulator chart theme: ${spec.theme}.`);
  const canonical = JSON.stringify(spec);
  if (Buffer.byteLength(canonical) > 64_000) throw new Error('Chart specification exceeds 64 KB.');
  const safe = JSON.parse(canonical);
  return { spec: safe, fields: Object.fromEntries(Object.entries(safe.encodings).map(([channel, value]) => [channel, encodedField(value)])) };
}
