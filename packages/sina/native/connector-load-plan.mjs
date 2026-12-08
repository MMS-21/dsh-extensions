import { createHash } from 'node:crypto';
import { createConnectorRegistry } from './connector-registry.mjs';

const validId = /^load-plan-[a-f0-9]{64}$/;

export function createConnectorLoadPlans({ store, journal }) {
  const connector = createConnectorRegistry({ store, journal });
  const importing = new Map();

  async function read(id, sessionId) {
    if (!validId.test(id || '') || !sessionId) throw new Error('Invalid load plan reference.');
    const plan = await journal.get(id);
    if (!plan || plan.sessionId !== sessionId) throw new Error('This load plan belongs to another Sina chat.');
    return plan;
  }

  function rowRequest(item) {
    return { id: item.connectionId, schema: item.schema, table: item.table,
      columns: item.columns, filter: item.filter };
  }

  return {
    async propose(sessionId, title, tables) {
      if (!sessionId || typeof title !== 'string' || !title.trim() || title.length > 120 ||
          !Array.isArray(tables) || !tables.length || tables.length > 8)
        throw new Error('Specify a title and one to eight catalog tables.');
      const items = [];
      for (const table of tables) {
        if (!table || typeof table.connectionId !== 'string' || typeof table.schema !== 'string' ||
            typeof table.table !== 'string') throw new Error('Use exact connection, schema and table names from Sina’s catalog.');
        const { catalog } = await connector('catalog', { id: table.connectionId });
        if (!catalog.some(row => row.schema === table.schema && row.name === table.table))
          throw new Error('A proposed table was not found in the saved catalog.');
        const item = { connectionId: table.connectionId, schema: table.schema, table: table.table };
        if (table.columns !== undefined) {
          if (!Array.isArray(table.columns) || !table.columns.length || table.columns.length > 200 ||
              new Set(table.columns).size !== table.columns.length ||
              table.columns.some(name => typeof name !== 'string' || !name || name.length > 63))
            throw new Error('Select valid source columns.');
          item.columns = table.columns;
        }
        if (table.filter !== undefined) {
          const { column, operator, value } = table.filter || {};
          if (typeof column !== 'string' || !column || column.length > 63 ||
              !['eq', 'gt', 'lt', 'contains', 'isNull'].includes(operator) ||
              (operator !== 'isNull' && (typeof value !== 'string' || !value || value.length > 256)))
            throw new Error('Select a supported source filter.');
          item.filter = { column, operator, ...(operator !== 'isNull' ? { value } : {}) };
        }
        if (items.some(row => JSON.stringify(row) === JSON.stringify(item))) throw new Error('The same import appears twice in this plan.');
        items.push(item);
      }
      const label = title.trim();
      const id = 'load-plan-' + createHash('sha256').update(JSON.stringify([sessionId, label, items])).digest('hex');
      if (!(await journal.get(id))) await journal.put({ id, sessionId, title: label, items });
      return { loadPlan: { id, title: label, rowCount: items.length } };
    },
    async dispatch(sessionId, { action, id, index } = {}) {
      const plan = await read(id, sessionId);
      const receiptId = 'execution-' + id;
      const receipts = async () => (await journal.get(receiptId))?.items || {};
      if (action === 'read') return { title: plan.title, items: plan.items, receipts: await receipts() };
      if (!Number.isInteger(index) || index < 0 || index >= plan.items.length) throw new Error('Select a table from this plan.');
      if (action === 'preview') return connector('preview', rowRequest(plan.items[index]));
      if (action !== 'approve-import') throw new Error('Unknown load plan action.');
      const previous = importing.get(id) || Promise.resolve();
      const pending = previous.catch(() => {}).then(async () => {
        const current = await receipts();
        if (current[index]?.version) return current[index];
        const result = await connector('import', rowRequest(plan.items[index]));
        const receipt = { version: result.version, rowCount: result.rowCount };
        await journal.put({ id: receiptId, items: { ...current, [index]: receipt } });
        return receipt;
      });
      importing.set(id, pending);
      try { return await pending; }
      finally { if (importing.get(id) === pending) importing.delete(id); }
    },
  };
}
