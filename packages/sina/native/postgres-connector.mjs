import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const maxRows = 10000;

function identifier(value) {
  if (typeof value !== 'string' || !value || value.includes('\0') || Buffer.byteLength(value) > 63) {
    throw new Error('Invalid PostgreSQL schema or table name.');
  }
  return '"' + value.replaceAll('"', '""') + '"';
}

async function query(service, sql) {
  if (typeof service !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(service)) {
    throw new Error('Enter a PostgreSQL service name.');
  }
  try {
    const { stdout } = await execute('psql', [
      '--no-psqlrc', '--no-password', '--tuples-only', '--no-align', '--quiet',
      '--set=ON_ERROR_STOP=1',
      '--command=BEGIN READ ONLY; SET LOCAL statement_timeout = 10000;',
      '--command=' + sql,
      '--command=ROLLBACK;',
    ], {
      env: { ...process.env, PGSERVICE: service, PGCONNECT_TIMEOUT: '5', PGCLIENTENCODING: 'UTF8' },
      timeout: 15000,
      maxBuffer: 24 * 1024 * 1024,
      windowsHide: true,
    });
    return JSON.parse(stdout);
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error('PostgreSQL client psql is unavailable to the DSH process.');
    throw new Error('PostgreSQL could not read this service or table. Check its configuration and read permissions.');
  }
}

export async function listPostgresTables(service) {
  return query(service, `SELECT coalesce(json_agg(t), '[]'::json) FROM (
    SELECT table_schema AS schema, table_name AS name
    FROM information_schema.tables
    WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
    AND has_table_privilege(format('%I.%I', table_schema, table_name), 'SELECT')
    ORDER BY table_schema, table_name LIMIT 500
  ) t`);
}

const textLiteral = value => `convert_from(decode('${Buffer.from(value).toString('hex')}', 'hex'), 'UTF8')`;
const numeric = /^(smallint|integer|bigint|numeric|decimal|real|double precision)(?:\(|$)/;
const textual = /^(text|character varying|character)(?:\(|$)/;

async function describe(service, table) {
  return query(service, `SELECT json_build_object(
    'columns', (SELECT coalesce(json_agg(json_build_object('name', a.attname, 'type', format_type(a.atttypid,a.atttypmod)) ORDER BY a.attnum),'[]'::json)
      FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped),
    'estimatedRows', CASE WHEN c.reltuples >= 0 THEN c.reltuples::bigint ELSE NULL END)
    FROM pg_class c WHERE c.oid = to_regclass(convert_from(decode('${Buffer.from(table).toString('hex')}', 'hex'), 'UTF8'))`);
}

function selection(metadata, options) {
  if (!metadata?.columns?.length) throw new Error('The selected table is unavailable.');
  const available = new Map(metadata.columns.map(column => [column.name, column]));
  const requested = options.columns ?? [...available.keys()];
  if (!Array.isArray(requested) || !requested.length || requested.length > available.size ||
    new Set(requested).size !== requested.length || requested.some(name => !available.has(name)))
    throw new Error('Select valid, distinct source columns.');
  const columns = requested.map(name => available.get(name));
  const filter = options.filter;
  let where = '';
  if (filter != null) {
    const { column, operator, value } = filter;
    const type = available.get(column)?.type;
    if (!type) throw new Error('Select a valid filter column.');
    const field = identifier(column);
    if (operator === 'isNull') where = ` WHERE ${field} IS NULL`;
    else {
      if (typeof value !== 'string' || !value || value.length > 256 || value.includes('\0'))
        throw new Error('Enter a filter value of up to 256 characters.');
      if (numeric.test(type)) {
        const sql = new Map([['eq', '='], ['gt', '>'], ['lt', '<']]).get(operator);
        if (!sql || !/^[+-]?(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)$/.test(value))
          throw new Error('Enter a number and choose a supported numeric operator.');
        where = ` WHERE ${field} ${sql} ${textLiteral(value)}::numeric`;
      } else if (textual.test(type) && operator === 'contains') {
        where = ` WHERE strpos(${field}::text, ${textLiteral(value)}) > 0`;
      } else if ((textual.test(type) || type === 'boolean') && operator === 'eq') {
        if (type === 'boolean' && !['true', 'false'].includes(value))
          throw new Error('Enter true or false.');
        where = ` WHERE ${field}::text = ${textLiteral(value)}`;
      } else throw new Error('This operator is unavailable for the selected column type.');
    }
  }
  return { columns, sql: columns.map(column => identifier(column.name)).join(', '), where };
}

async function readSelection(service, schema, name, options, limit) {
  const table = identifier(schema) + '.' + identifier(name);
  const metadata = await describe(service, table);
  const selected = selection(metadata, options);
  const sql = `SELECT ${selected.sql} FROM ${table}${selected.where} LIMIT ${limit}`;
  const rows = await query(service, `SELECT coalesce(json_agg(t), '[]'::json)
    FROM (${sql}) t`);
  return { columns: selected.columns, availableColumns: metadata.columns, rows, sql,
    estimatedRows: selected.where ? null : metadata.estimatedRows };
}

export async function importPostgresTable(store, service, schema, name, options = {}) {
  const result = await readSelection(service, schema, name, options, maxRows + 1);
  if (!result.rows.length) throw new Error('There are no matching rows to import.');
  if (result.rows.length > maxRows) throw new Error(`This table exceeds the ${maxRows.toLocaleString()}-row import limit.`);
  const columns = result.columns.map(column => column.name);
  const baseName = `${service}/${schema}.${name}`;
  const variant = options.columns || options.filter
    ? ` (${createHash('sha256').update(JSON.stringify([options.columns ?? null, options.filter ?? null])).digest('hex').slice(0, 12)})` : '';
  return store.importRows({ name: baseName + variant, columns, connection: baseName, loadSql: result.sql,
    rows: result.rows.map(row => columns.map(column => {
      const value = row[column];
      return value !== null && typeof value === 'object' ? JSON.stringify(value) : value;
    })) });
}

export function previewPostgresTable(service, schema, name, options = {}) {
  return readSelection(service, schema, name, options, 12);
}

export async function postgresColumnValues(service, schema, name, column) {
  const table = identifier(schema) + '.' + identifier(name);
  const metadata = await describe(service, table);
  if (!metadata?.columns.some(item => item.name === column)) throw new Error('Select a valid source column.');
  const field = identifier(column);
  return query(service, `SELECT coalesce(json_agg(t.value), '[]'::json) FROM (
    SELECT DISTINCT left(${field}::text, 256) AS value FROM ${table}
    WHERE ${field} IS NOT NULL ORDER BY value LIMIT 25
  ) t`);
}
