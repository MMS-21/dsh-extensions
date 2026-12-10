import { randomUUID } from 'node:crypto';
import { listPostgresTables, previewPostgresTable, postgresColumnValues, importPostgresTable } from './postgres-connector.mjs';

const id = 'connected-data-registry';
const drivers = new Map([['postgresql', {
  definition: { type: 'postgresql', label: 'PostgreSQL', icon: 'database', category: 'Database',
    auth: 'Locally configured libpq service',
    fields: [{ name: 'service', label: 'PostgreSQL service name', required: true, pattern: '^[a-zA-Z0-9_-]{1,64}$' }],
    capabilities: ['catalog', 'preview', 'import', 'columnValues', 'filters'] },
  list: config => listPostgresTables(config.service),
  preview: (config, source, options) => previewPostgresTable(config.service, source.schema, source.name, options),
  values: (config, source, column) => postgresColumnValues(config.service, source.schema, source.name, column),
  load: (store, config, source, options) => importPostgresTable(store, config.service, source.schema, source.name, options),
}]]);

export function createConnectorRegistry({ store, journal }) {
  const read = async () => (await journal.get(id))?.connections || [];
  let pendingUpdate = Promise.resolve();
  const update = fn => {
    const apply = current => ({ id, connections: fn(current?.connections || []) });
    if (typeof journal.update === 'function') return journal.update(id, apply);
    // Older DSH installs keep one adapter per workspace and expose only get and put.
    const next = pendingUpdate.then(async () => journal.put(apply(await journal.get(id))));
    pendingUpdate = next.catch(() => {});
    return next;
  };
  const summary = ({ id, name, type, enabled, syncedAt }) => ({ id, name, type, enabled, syncedAt });
  const nameOf = value => {
    if (typeof value !== 'string' || !value.trim() || value.trim().length > 80) throw new Error('Enter a connection name of up to 80 characters.');
    return value.trim();
  };
  return async function dispatch(action, body = {}) {
    if (action === 'list') return { types: Array.from(drivers.values(), driver => driver.definition), connections: (await read()).map(summary) };
    if (action === 'add') {
      const driver = drivers.get(body.type);
      if (!driver) throw new Error('Choose an available connector type.');
      const name = nameOf(body.name);
      const config = {};
      for (const field of driver.definition.fields) {
        const value = body.config?.[field.name];
        if (typeof value !== 'string' || !new RegExp(field.pattern).test(value)) throw new Error('Enter a valid ' + field.label + '.');
        config[field.name] = value;
      }
      const catalog = await driver.list(config);
      const connection = { id: randomUUID(), name, type: body.type, config, enabled: true, catalog, syncedAt: new Date().toISOString() };
      await update(rows => {
        if (rows.length >= 40) throw new Error('This workspace already has 40 connections.');
        return [...rows, connection];
      });
      return summary(connection);
    }
    const connection = (await read()).find(row => row.id === body.id);
    if (!connection) throw new Error('Connection is unavailable in this workspace.');
    const driver = drivers.get(connection.type);
    const amend = fn => update(rows => {
      const current = rows.find(row => row.id === connection.id);
      if (!current) throw new Error('Connection was deleted.');
      return rows.flatMap(row => row === current ? fn(current) : [row]);
    });
    if (action === 'delete') return amend(() => []).then(() => ({ deleted: true }));
    if (action === 'rename') return amend(row => [{ ...row, name: nameOf(body.name) }]).then(() => ({ updated: true }));
    if (action === 'disconnect') return amend(row => [{ ...row, enabled: false }]).then(() => ({ updated: true }));
    if (action === 'sync' || action === 'reconnect') {
      const catalog = await driver.list(connection.config);
      await amend(row => {
        if (action === 'sync' && !row.enabled) throw new Error('Reconnect this source before syncing it.');
        return [{ ...row, enabled: true, catalog, syncedAt: new Date().toISOString() }];
      });
      return { catalog };
    }
    if (!connection.enabled) throw new Error('Reconnect this source first.');
    if (action === 'catalog') return { catalog: connection.catalog };
    if (!['preview', 'import', 'values'].includes(action)) throw new Error('Unknown connector action.');
    const source = connection.catalog.find(row => row.schema === body.schema && row.name === body.table);
    if (!source) throw new Error('Select a table from the saved catalog.');
    if (action === 'values') return { values: await driver.values(connection.config, source, body.column) };
    const options = { columns: body.columns, filter: body.filter };
    if (action === 'preview') return driver.preview(connection.config, source, options);
    const result = await driver.load(store, connection.config, source, options);
    await journal.put({
      id: 'refresh-source-' + result.version,
      source: { id: connection.id, schema: source.schema, table: source.name,
        ...(options.columns === undefined ? {} : { columns: options.columns }),
        ...(options.filter === undefined ? {} : { filter: options.filter }) },
    });
    return result;
  };
}
