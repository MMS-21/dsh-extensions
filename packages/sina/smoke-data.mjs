import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
const url = new URL(process.argv[2]);
if (url.hostname !== '127.0.0.1') throw new Error('Smoke test requires a local Sina service.');
const workspace = `sina-smoke-${randomUUID()}`;
async function request(path, options = {}) {
  const response = await fetch(new URL(path, url), { ...options, headers: { 'X-Workspace-Id': workspace, ...options.headers }, signal: AbortSignal.timeout(15000) });
  const body = await response.json();
  assert.equal(response.ok, true, JSON.stringify(body));
  assert.equal(body.status, 'success', JSON.stringify(body)); return body.data;
}
const json = value => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) });
await request('/api/sessions/create', json({ id: workspace }));
try {
  const form = new FormData();
  form.set('table_name', 'sina_sales_fixture');
  form.set('file', new Blob(['month,sales\nJan,10\nFeb,20\nMar,30\n'], { type: 'text/csv' }), 'sales.csv');
  const created = await request('/api/tables/create-table', { method: 'POST', body: form });
  assert.equal(created.row_count, 3);
  const table = await request(`/api/tables/get-table?table_name=${created.table_name}`);
  assert.ok(JSON.stringify(table).includes('Jan'));
  console.log('PASS: real Sina backend created an isolated workspace, imported a CSV, and read its persisted table.');
} finally { await request('/api/sessions/delete', json({ id: workspace })); }
