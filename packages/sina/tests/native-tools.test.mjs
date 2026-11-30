import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { analyticsTools } from '../native/tools.mjs';
import { createDatasetStore } from '../native/dataset-store.mjs';
import { projectDshThreads } from '../native/dsh-thread-projection.mjs';
import { toFormulatorProjection } from '../native/dsh-formulator-projection.mjs';

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'sina-tools-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const workspacePath = join(root, 'workspace'); await mkdir(workspacePath);
  const original = JSON.stringify({ columns: ['region', 'revenue'], rows: [['North', 10], ['South', 4], ['North', 20]] });
  await writeFile(join(workspacePath, 'source.json'), original);
  const registry = { list: () => [{ id: 'workspace-1', path: workspacePath, sessionIds: ['session-1'] }] };
  const tools = Object.fromEntries(analyticsTools(registry).map(tool => [tool.name, tool]));
  const exec = { agent: { session: { id: 'session-1' } } };
  return { root, workspacePath, original, tools, exec, registry };
}

test('native tool chain imports, inspects and aggregates with restart recovery', async t => {
  const f = await fixture(t);
  const imported = await f.tools.sina_import_dataset.execute({ sourcePath: 'source.json', name: 'Revenue' }, f.exec);
  assert.equal(imported.rowCount, 3);
  const grouped = await f.tools.sina_aggregate_dataset.execute({ version: imported.version, groupBy: 'region', value: 'revenue', operation: 'sum' }, f.exec);
  assert.deepEqual(grouped.rows, [['North', 30], ['South', 4]]);
  assert.notEqual(grouped.version, imported.version);
  const reopened = createDatasetStore({ workspaceId: 'workspace-1', workspacePath: f.workspacePath });
  assert.deepEqual((await reopened.inspect(grouped.version)).rows, grouped.rows);
  assert.equal(await readFile(join(f.workspacePath, 'source.json'), 'utf8'), f.original);
  const stored = JSON.parse(await readFile(join(f.workspacePath, '.sina', 'datasets', `${grouped.version}.json`), 'utf8'));
  assert.equal(stored.provenance.inputVersion, imported.version);
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(grouped)));
});

test('the DSH agent discovers data imported through Connected data', async t => {
  const f = await fixture(t);
  const connectedData = createDatasetStore({ workspaceId: 'workspace-1', workspacePath: f.workspacePath });
  const imported = await connectedData.importCsv({ name: 'sample.csv', text: 'month,revenue\nJanuary,120\nFebruary,160' });
  const listed = await f.tools.sina_list_datasets.execute({}, f.exec);
  assert.deepEqual(listed.map(item => item.version), [imported.version]);
  assert.equal(listed[0].name, 'sample.csv');
  const inspected = await f.tools.sina_inspect_dataset.execute({ version: listed[0].version }, f.exec);
  assert.deepEqual(inspected.rows[0], ['January', 120]);
});

test('workspace inventory, bounded reading and CSV import use the same DSH workspace', async t => {
  const f = await fixture(t);
  await writeFile(join(f.workspacePath, 'sales.csv'), 'month,revenue\nJanuary,120\nFebruary,160');
  const listed = await f.tools.sina_list_files.execute({}, f.exec);
  assert.ok(listed.items.some(item => item.path === 'sales.csv'));
  const read = await f.tools.sina_read_file.execute({ path: 'sales.csv', limit: 2 }, f.exec);
  assert.deepEqual(read.lines, ['month,revenue', 'January,120']);
  const found = await f.tools.sina_search.execute({ query: 'February' }, f.exec);
  assert.equal(found.matches[0].path, 'sales.csv');
  const imported = await f.tools.sina_import_dataset.execute({ sourcePath: 'sales.csv', name: 'Sales' }, f.exec);
  assert.deepEqual((await f.tools.sina_inspect_dataset.execute({ version: imported.version }, f.exec)).rows[1], ['February', 160]);
});

test('workspace file tools reject external paths and escaping links', async t => {
  const f = await fixture(t);
  await writeFile(join(f.workspacePath, '.env'), 'SECRET=hidden');
  await assert.rejects(f.tools.sina_list_files.execute({ path: '..' }, f.exec), /active workspace/);
  await assert.rejects(f.tools.sina_read_file.execute({ path: '../outside.json' }, f.exec), /active workspace/);
  await assert.rejects(f.tools.sina_read_file.execute({ path: '.env' }, f.exec), /Internal workspace/);
  assert.equal((await f.tools.sina_list_files.execute({}, f.exec)).items.some(item => item.path === '.env'), false);
});

test('native chart tool result reaches a Data Formulator chart and data table', async t => {
  const f = await fixture(t);
  const connectedData = createDatasetStore({ workspaceId: 'workspace-1', workspacePath: f.workspacePath });
  const imported = await connectedData.importCsv({ name: 'sample.csv', text: 'month,revenue\nJanuary,120\nFebruary,160' });
  const result = await f.tools.sina_visualize.execute({ version: imported.version, kind: 'line', x: 'month', y: 'revenue', title: 'Monthly revenue' }, f.exec);
  assert.equal((await f.tools.sina_list_charts.execute({}, f.exec))[0].artifact.id, result.artifact.id);
  assert.equal((await f.tools.sina_read_chart.execute({ id: result.artifact.id }, f.exec)).preview.rows[1][1], 160);
  const records = [
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    { seq: 2, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Plot revenue by month' }] } },
    { seq: 3, type: 'tool/result', data: { turn: 1, message: { content: [{ type: 'text', text: JSON.stringify(result) }] } } },
  ];
  const projection = toFormulatorProjection(projectDshThreads(records, { sessionId: 'session-1' }), 'session-1');
  assert.equal(projection.charts.length, 1);
  assert.equal(projection.charts[0].chartType, 'Line Chart');
  assert.equal(projection.tables[0].rows[1].revenue, 160);
  assert.equal(projection.tables[0].virtual.tableId, `native_${result.artifact.id}`);
});

test('native report tool persists a report and projects it into the analytical thread', async t => {
  const f = await fixture(t);
  const result = await f.tools.sina_write_report.execute({ title: 'Findings', content: '# Findings\nRevenue rose.' }, f.exec);
  const records = [
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    { seq: 2, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Write a report' }] } },
    { seq: 3, type: 'tool/result', data: { turn: 1, message: { content: [{ type: 'text', text: JSON.stringify(result) }] } } },
  ];
  const native = projectDshThreads(records, { sessionId: 'session-1' });
  assert.equal(native.reports.length, 1);
  const projected = toFormulatorProjection(native, 'session-1');
  assert.equal(projected.reports[0].title, 'Findings');
  assert.equal(projected.reports[0].content, '# Findings\nRevenue rose.');
  assert.deepEqual(native.threads[0].nodeIds, ['session-1:turn:1', `session-1:report:${result.report.id}`]);
  const journal = await createDatasetStore({ workspaceId: 'workspace-1', workspacePath: f.workspacePath }).journal();
  assert.equal((await journal.get(result.report.id)).content, '# Findings\nRevenue rose.');
  assert.equal((await f.tools.sina_list_reports.execute({}, f.exec))[0].id, result.report.id);
  assert.equal((await f.tools.sina_read_report.execute({ id: result.report.id }, f.exec)).content, '# Findings\nRevenue rose.');
});

test('derived table creation records input versions and rejects duplicate names', async t => {
  const f = await fixture(t);
  const imported = await f.tools.sina_import_dataset.execute({ sourcePath: 'source.json', name: 'Revenue' }, f.exec);
  const created = await f.tools.sina_create_data.execute({ tableName: 'RegionalTotals', displayName: 'Regional Totals', rows: [{ region: 'North', total: 30 }], inputVersions: [imported.version], fieldMetadata: { total: { semantic_type: 'Amount', unit: 'USD' } }, acquisition: { source: 'synthetic fixture', scope: 'one row' } }, f.exec);
  assert.deepEqual(created.rows, [['North', 30]]);
  assert.equal(created.tableId, (await f.tools.sina_list_datasets.execute({}, f.exec)).find(item => item.version === created.version).tableId);
  assert.equal(created.displayName, 'Regional Totals');
  const stored = JSON.parse(await readFile(join(f.workspacePath, '.sina', 'datasets', `${created.version}.json`), 'utf8'));
  assert.deepEqual(stored.provenance.inputVersions, [imported.version]);
  assert.equal(stored.provenance.acquisition.source, 'synthetic fixture');
  assert.ok(stored.provenance.acquisition.acquiredAt);
  assert.deepEqual(stored.schema.find(field => field.name === 'total').metadata, { semantic_type: 'Amount', unit: 'USD' });
  await assert.rejects(f.tools.sina_create_data.execute({ tableName: 'RegionalTotals', rows: [{ region: 'South', total: 4 }] }, f.exec), /already exists/);
});

test('derived table updates create immutable revisions and imported datasets remain read-only', async t => {
  const f = await fixture(t);
  const imported = await f.tools.sina_import_dataset.execute({ sourcePath: 'source.json', name: 'Revenue' }, f.exec);
  const derived = await f.tools.sina_create_data.execute({ tableName: 'RegionalTotals', rows: [{ region: 'North', total: 30 }], inputVersions: [imported.version], fieldMetadata: { total: { semantic_type: 'Number' } } }, f.exec);
  const revised = await f.tools.sina_update_data.execute({ version: derived.version, rows: [{ region: 'North', total: 35 }, { region: 'South', total: 4 }], inputVersions: [imported.version] }, f.exec);
  assert.notEqual(revised.version, derived.version);
  assert.equal(revised.tableId, derived.tableId);
  assert.equal((await f.tools.sina_list_datasets.execute({}, f.exec)).find(item => item.version === revised.version).name, 'RegionalTotals');
  assert.deepEqual((await f.tools.sina_inspect_dataset.execute({ version: revised.version }, f.exec)).rows, [['North', 35], ['South', 4]]);
  const stored = JSON.parse(await readFile(join(f.workspacePath, '.sina', 'datasets', `${revised.version}.json`), 'utf8'));
  assert.equal(stored.provenance.revisionOf, derived.version);
  assert.deepEqual(stored.schema.find(field => field.name === 'total').metadata, { semantic_type: 'Number' });
  await assert.rejects(f.tools.sina_update_data.execute({ version: imported.version, rows: [{ region: 'x', revenue: 1 }] }, f.exec), /read-only/);
});

test('session Python executor result persists as a dataset and projects chart and table into the same session', async t => {
  const f = await fixture(t);
  const source = await f.tools.sina_import_dataset.execute({ sourcePath: 'source.json', name: 'Revenue' }, f.exec);
  const controller = new AbortController();
  const calls = [];
  const sessionTools = {
    get: (name, agent) => {
      assert.equal(agent, f.exec.agent);
      return name === 'execute_python_script' ? { parameters: { type: 'object' } } : undefined;
    },
    async execute(input) {
      calls.push(input);
      const request = input.calls[0];
      assert.equal(request.name, 'execute_python_script');
      const forwarded = JSON.parse(request.arguments);
      assert.match(forwarded.code, /base64\.b64decode/);
      assert.match(forwarded.code, /sina_inputs/);
      assert.ok(forwarded.code.includes(Buffer.from("df = sina_inputs[next(iter(sina_inputs))][['region', 'revenue']].rename(columns={'revenue': 'total'})").toString('base64')));
      const encodedInputs = /json\.loads\(__import__\('base64'\)\.b64decode\('([^']+)'\)/.exec(forwarded.code)?.[1];
      assert.ok(encodedInputs);
      const inputSnapshot = JSON.parse(JSON.parse(Buffer.from(encodedInputs, 'base64').toString('utf8')));
      assert.deepEqual(Object.keys(inputSnapshot), [source.version]);
      assert.deepEqual(inputSnapshot[source.version].rows, [['North', 10], ['South', 4], ['North', 20]]);
      const payload = { columns: ['region', 'total'], rows: [['North', 30], ['South', 4]], stdout: 'transformed synthetic input' };
      return { results: [{ callId: request.id, result: { content: [{ type: 'text', text: `__SINA_RESULT_JSON__${JSON.stringify(payload)}` }] } }], additionalContexts: [], concluded: false };
    },
  };
  const tools = Object.fromEntries(analyticsTools(f.registry, sessionTools).map(tool => [tool.name, tool]));
  const exec = { ...f.exec, signal: controller.signal };
  const chart = await tools.sina_visualize.execute({
    tableName: 'PythonRevenue', code: "df = sina_inputs[next(iter(sina_inputs))][['region', 'revenue']].rename(columns={'revenue': 'total'})",
    inputVersions: [source.version], outputVariable: 'df', title: 'Revenue by region',
    chartSpec: { chart_type: 'Bar Chart', encodings: { x: { field: 'region', type: 'nominal' }, y: { field: 'total', type: 'quantitative' } }, config: { cornerRadius: 2 } },
  }, exec);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].agent, f.exec.agent);
  assert.equal(calls[0].signal, controller.signal);
  assert.equal(chart.derivedDataset.name, 'PythonRevenue');
  assert.deepEqual((await tools.sina_inspect_dataset.execute({ version: chart.derivedDataset.version }, exec)).rows, [['North', 30], ['South', 4]]);
  const records = [
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    { seq: 2, type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Transform and chart synthetic revenue' }] } },
    { seq: 3, type: 'tool/result', data: { turn: 1, message: { content: [{ type: 'text', text: JSON.stringify(chart) }] } } },
  ];
  const projected = toFormulatorProjection(projectDshThreads(records, { sessionId: 'session-1' }), 'session-1');
  assert.equal(projected.charts[0].chartType, 'Bar Chart');
  assert.deepEqual(projected.tables[0].rows, [{ region: 'North', total: 30 }, { region: 'South', total: 4 }]);
});

test('catalog chart specifications persist and project complete encodings into the native session', async t => {
  const f = await fixture(t);
  const tools = Object.fromEntries(analyticsTools(f.registry).map(tool => [tool.name, tool]));
  const input = await tools.sina_import_dataset.execute({ sourcePath: 'source.json', name: 'SyntheticChart' }, f.exec);
  assert.ok((await tools.sina_list_themes.execute({}, f.exec)).themes.includes('material'));
  const chartSpec = { chart_type: 'Grouped Bar Chart', encodings: {
    x: { field: 'region', type: 'nominal', sortOrder: 'ascending' },
    y: { field: 'revenue', type: 'quantitative', aggregate: 'sum' },
    color: { field: 'region', type: 'nominal', scheme: 'tableau10' },
  }, config: { dodge: 'global' }, theme: 'material' };
  const result = await tools.sina_visualize.execute({ version: input.version, title: 'Synthetic sales', subtitle: 'By region and segment', chartSpec }, f.exec);
  assert.deepEqual(result.artifact.chartSpec, chartSpec);
  assert.equal(result.artifact.subtitle, 'By region and segment');
  const reopened = await tools.sina_read_chart.execute({ id: result.artifact.id }, f.exec);
  assert.deepEqual(reopened.artifact.chartSpec, chartSpec);
  const records = [{ seq: 1, type: 'turn/start', data: { turn: 'chart-turn' } }, { seq: 2, type: 'tool/result', data: { turn: 'chart-turn', message: { content: [{ type: 'text', text: JSON.stringify(result) }] } } }];
  const projected = toFormulatorProjection(projectDshThreads(records, { sessionId: 'session-1' }), 'session-1');
  assert.equal(projected.charts[0].chartType, 'Grouped Bar Chart');
  assert.equal(projected.charts[0].encodingMap.color.scheme, 'tableau10');
  assert.equal(projected.charts[0].encodingMap.y.aggregate, 'sum');
  assert.equal(projected.charts[0].config.dodge, 'global');
  assert.equal(projected.charts[0].themeId, 'material');
  assert.equal(projected.tables[0].virtual.rowCount, result.preview.rowCount);
});

test('Python file inputs are workspace confined, versioned, and recorded as provenance', async t => {
  const f = await fixture(t);
  const sessionTools = {
    get: name => name === 'execute_python_script' ? { parameters: { type: 'object' } } : undefined,
    async execute(input) {
      const forwarded = JSON.parse(input.calls[0].arguments);
      const encodedInputs = /json\.loads\(__import__\('base64'\)\.b64decode\('([^']+)'\)/.exec(forwarded.code)?.[1];
      const snapshots = JSON.parse(JSON.parse(Buffer.from(encodedInputs, 'base64').toString('utf8')));
      assert.ok(snapshots['source.json']);
      assert.deepEqual(snapshots['source.json'].rows[0], ['North', 10]);
      const payload = { columns: ['region', 'revenue'], rows: snapshots['source.json'].rows, stdout: '' };
      return { results: [{ result: { content: [{ type: 'text', text: `__SINA_RESULT_JSON__${JSON.stringify(payload)}` }] } }] };
    },
  };
  const tools = Object.fromEntries(analyticsTools(f.registry, sessionTools).map(tool => [tool.name, tool]));
  const result = await tools.sina_create_data.execute({
    tableName: 'FileDerived', code: "df = sina_inputs['source.json']", inputSources: [{ id: 'source.json', kind: 'file' }],
  }, { ...f.exec, signal: new AbortController().signal });
  assert.equal(result.inputVersions.length, 1);
  const version = result.inputVersions[0];
  assert.equal((await tools.sina_list_datasets.execute({}, f.exec)).find(item => item.version === version).current, true);
  const stored = JSON.parse(await readFile(join(f.workspacePath, '.sina', 'datasets', `${result.version}.json`), 'utf8'));
  assert.deepEqual(stored.provenance.inputVersions, [version]);
  await assert.rejects(tools.sina_create_data.execute({ tableName: 'Unsafe', code: "df = None", inputSources: [{ id: '../outside.csv', kind: 'file' }] }, { ...f.exec, signal: new AbortController().signal }), /active workspace/);
});

test('Python and terminal bridges require the live DSH session executor and honor cancellation', async t => {
  const f = await fixture(t);
  const tools = Object.fromEntries(analyticsTools(f.registry, { get: () => undefined, execute: async () => { throw new Error('must not execute'); } }).map(tool => [tool.name, tool]));
  await assert.rejects(tools.sina_execute_python_script.execute({ purpose: 'synthetic check', code: 'print(1)' }, { ...f.exec, signal: new AbortController().signal }), /does not expose the approved execute_python_script/);
  await assert.rejects(tools.sina_run_terminal.execute({ argv: ['echo', 'synthetic'], purpose: 'synthetic check' }, { ...f.exec, signal: AbortSignal.abort() }), /cancelled/);
});

test('Python errors, active cancellation, and bounded transfers propagate through the DSH executor contract', async t => {
  const f = await fixture(t);
  const source = await f.tools.sina_import_dataset.execute({ sourcePath: 'source.json', name: 'BoundedSource' }, f.exec);
  let executorStarted;
  const started = new Promise(resolve => { executorStarted = resolve; });
  const sessionTools = {
    get: name => name === 'execute_python_script' ? { parameters: { type: 'object' } } : undefined,
    execute: async ({ signal }) => new Promise((resolve, reject) => {
      executorStarted();
      if (signal.aborted) return reject(new Error('cancelled by DSH executor'));
      signal.addEventListener('abort', () => reject(new Error('cancelled by DSH executor')), { once: true });
    }),
  };
  const tools = Object.fromEntries(analyticsTools(f.registry, sessionTools).map(tool => [tool.name, tool]));
  const controller = new AbortController();
  const pending = tools.sina_execute_python_script.execute({ purpose: 'synthetic cancellation', code: 'print(1)', inputVersions: [source.version] }, { ...f.exec, signal: controller.signal });
  await started;
  controller.abort();
  await assert.rejects(pending, /cancelled by DSH executor/);

  const errorTools = Object.fromEntries(analyticsTools(f.registry, {
    get: () => ({ parameters: { type: 'object' } }),
    execute: async () => ({ results: [{ result: { isError: true, error: { message: 'synthetic Python failure' } } }] }),
  }).map(tool => [tool.name, tool]));
  await assert.rejects(errorTools.sina_execute_python_script.execute({ purpose: 'synthetic error', code: 'raise ValueError()' }, { ...f.exec, signal: new AbortController().signal }), /synthetic Python failure/);

  const oversized = 'x'.repeat(1_000_001);
  const oversizedTools = Object.fromEntries(analyticsTools(f.registry, {
    get: () => ({ parameters: { type: 'object' } }),
    execute: async () => ({ results: [{ result: { content: [{ type: 'text', text: oversized }] } }] }),
  }).map(tool => [tool.name, tool]));
  await assert.rejects(oversizedTools.sina_execute_python_script.execute({ purpose: 'synthetic output bound', code: 'print(1)' }, { ...f.exec, signal: new AbortController().signal }), /1 MB/);

  const large = createDatasetStore({ workspaceId: 'workspace-1', workspacePath: f.workspacePath });
  const big = await large.importRows({ name: 'LargeSynthetic', columns: ['payload'], rows: Array.from({ length: 900 }, () => ['z'.repeat(600)]) });
  await assert.rejects(tools.sina_execute_python_script.execute({ purpose: 'synthetic input bound', code: 'print(1)', inputVersions: [big.version] }, { ...f.exec, signal: new AbortController().signal }), /500 KB/);
});

test('terminal adapters forward through the DSH executor without bypassing session scope', async t => {
  const f = await fixture(t);
  const forwarded = [];
  const terminalTools = new Set(['run_terminal', 'start_task', 'wait_tasks', 'stop_task']);
  const sessionTools = {
    get: (name, agent) => agent === f.exec.agent && terminalTools.has(name) ? { parameters: { type: 'object' } } : undefined,
    async execute(input) {
      forwarded.push(input);
      return { results: [{ result: { value: { accepted: input.calls[0].name } } }], additionalContexts: [], concluded: false };
    },
  };
  const tools = Object.fromEntries(analyticsTools(f.registry, sessionTools).map(tool => [tool.name, tool]));
  const exec = { ...f.exec, signal: new AbortController().signal };
  assert.deepEqual(await tools.sina_run_terminal.execute({ argv: ['echo', 'synthetic'], purpose: 'Synthetic check' }, exec), { accepted: 'run_terminal' });
  assert.deepEqual(await tools.sina_start_task.execute({ argv: ['python', '-c', 'print(1)'], purpose: 'Synthetic check' }, exec), { accepted: 'start_task' });
  assert.deepEqual(await tools.sina_wait_tasks.execute({ task_ids: ['task-synthetic'], timeout_seconds: 2 }, exec), { accepted: 'wait_tasks' });
  assert.deepEqual(await tools.sina_stop_task.execute({ task_id: 'task-synthetic' }, exec), { accepted: 'stop_task' });
  assert.deepEqual(forwarded.map(call => call.calls[0].name), [...terminalTools]);
  assert.ok(forwarded.every(call => call.agent === f.exec.agent && call.signal === exec.signal));
});

test('tools cannot target another workspace, traverse paths or accept an unknown session', async t => {
  const f = await fixture(t);
  await writeFile(join(f.root, 'outside.json'), f.original);
  await assert.rejects(f.tools.sina_import_dataset.execute({ sourcePath: '../outside.json', name: 'Outside' }, f.exec), /active workspace/);
  assert.throws(() => f.tools.sina_inspect_dataset.execute({ version: 'a'.repeat(64) }, { agent: { id: 'other-session' } }), /exactly one/);
  await assert.rejects(f.tools.sina_inspect_dataset.execute({ version: '../escape' }, f.exec), /version/);
});

test('concurrent imports converge without changing source or creating duplicate versions', async t => {
  const f = await fixture(t);
  const results = await Promise.all(Array.from({ length: 3 }, () => f.tools.sina_import_dataset.execute({ sourcePath: 'source.json', name: 'Revenue' }, f.exec)));
  assert.equal(new Set(results.map(result => result.version)).size, 1);
});

test('corrupt dataset content fails verification instead of being used in analysis', async t => {
  const f = await fixture(t);
  const imported = await f.tools.sina_import_dataset.execute({ sourcePath: 'source.json', name: 'Revenue' }, f.exec);
  const path = join(f.workspacePath, '.sina', 'datasets', `${imported.version}.json`);
  const stored = JSON.parse(await readFile(path, 'utf8')); stored.rows[0][1] = 999;
  await writeFile(path, JSON.stringify(stored));
  await assert.rejects(f.tools.sina_inspect_dataset.execute({ version: imported.version }, f.exec), /hash mismatch/);
});
