import { prepareAppRows } from './app-query.mjs';
import { runAppSql } from './app-sql.mjs';
import { readFile, mkdir, writeFile, link, rm, realpath, stat, readdir, rename } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, resolve, relative, isAbsolute } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createDataset, previewDataset, aggregateDataset, createChartDocument } from './dataset.mjs';
import { parseCsv } from './csv.mjs';
import { createOperationJournal } from './operation-journal.mjs';
import { createWorkspaceFolder, listWorkspaceFiles, resolveWorkspaceItem } from './workspace-files.mjs';

const MAX_BYTES = 32 * 1024 * 1024;
const validVersion = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const within = (root, path) => { const suffix = relative(root, path); return suffix === '' || (!suffix.startsWith('..') && !isAbsolute(suffix)); };

/** Host-only store, rooted by authoritative native workspace metadata. */
export function createDatasetStore({ workspaceId, workspacePath, ownsLegacyReportSession = () => false }) {
  if (!workspaceId || !isAbsolute(workspacePath)) throw new Error('An absolute native workspace is required.');
  const tableIndexQueues=new Map();
  const ownsReport = report => report?.format === 1 && !!report.origin?.sessionId &&
    (report.workspaceId === undefined ? ownsLegacyReportSession(report.origin.sessionId) : report.workspaceId === workspaceId);
  async function directory() {
    const root = await realpath(workspacePath);
    const target = join(root, '.sina', 'datasets');
    // Check each existing component before creating below it; reject directory junction escapes.
    for (const segment of [join(root, '.sina'), target]) {
      try { if (!within(root, await realpath(segment))) throw new Error('Sina data directory escapes the workspace.'); }
      catch (error) { if (error.code !== 'ENOENT') throw error; await mkdir(segment).catch(error => { if (error.code !== 'EEXIST') throw error; }); }
    }
    if (!within(root, await realpath(target))) throw new Error('Sina data directory escapes the workspace.');
    return target;
  }
  async function currentTable(tableId) {
    if (typeof tableId !== 'string' || !/^sina_[a-f0-9]{32}$/.test(tableId)) throw new Error('Invalid Sina table identity.');
    const root = await directory(), path = join(root, `table-${tableId}.json`);
    try {
      const resolved = await realpath(path);
      if (!within(root, resolved)) throw new Error('Sina table index escapes the workspace.');
      const alias = JSON.parse(await readFile(resolved, 'utf8'));
      if (alias.tableId !== tableId || alias.workspaceId !== workspaceId) throw new Error('Sina table identity mismatch.');
      const dataset = await read(alias.version);
      if (dataset.tableId !== tableId || dataset.name !== alias.name) throw new Error('Sina table index points to a different dataset.');
      return dataset;
    } catch (error) { if (error.code === 'ENOENT') return undefined; throw error; }
  }
  async function setCurrentTable(dataset) {
    const previous=tableIndexQueues.get(dataset.tableId)||Promise.resolve();
    const pending=previous.catch(()=>{}).then(async()=>{
      const root = await directory(), path = join(root, `table-${dataset.tableId}.json`), temporary = join(root, `${randomUUID()}.tmp`);
      const next={format:1,workspaceId,tableId:dataset.tableId,name:dataset.name,version:dataset.version};
      try{
        try{
          const current=JSON.parse(await readFile(path,'utf8'));
          if(current.workspaceId===next.workspaceId&&current.tableId===next.tableId&&current.name===next.name&&current.version===next.version)return;
        }catch(error){if(error.code!=='ENOENT')throw error;}
        await writeFile(temporary, JSON.stringify(next), { flag: 'wx' });
        await rename(temporary, path);
      }catch(error){
        // Different store instances may race the same immutable import. Accept only the exact
        // committed alias; never hide a competing table version or malformed index.
        if(['EPERM','EEXIST'].includes(error.code)){
          try{const current=JSON.parse(await readFile(path,'utf8'));
            if(current.workspaceId===next.workspaceId&&current.tableId===next.tableId&&current.name===next.name&&current.version===next.version)return;
          }catch{}
        }
        throw error;
      }finally{await rm(temporary,{force:true});}
    });
    tableIndexQueues.set(dataset.tableId,pending);
    try{await pending;}finally{if(tableIndexQueues.get(dataset.tableId)===pending)tableIndexQueues.delete(dataset.tableId);}
  }
  async function read(version, includeSource = false) {
    if (!validVersion(version)) throw new Error('Invalid dataset version.');
    const root = await directory(), path = await realpath(join(root, `${version}.json`));
    if (!within(root, path)) throw new Error('Dataset file escapes the store.');
    if ((await stat(path)).size > MAX_BYTES) throw new Error('Dataset exceeds this adapter’s size limit.');
    const stored = JSON.parse(await readFile(path, 'utf8'));
    const dataset = createDataset(stored);
    if (dataset.workspaceId !== workspaceId)
      throw Object.assign(new Error('Dataset identity or content hash mismatch.'), { code: 'SINA_WORKSPACE_MISMATCH' });
    if (dataset.version !== version || (stored.format === 2 && stored.tableId !== dataset.tableId))
      throw new Error('Dataset identity or content hash mismatch.');
    if (includeSource) {
      const provenance = stored.provenance;
      const source = provenance?.source;
      return { ...dataset,
        lineage: {
          kind: provenance?.kind ?? 'unknown',
          ...(provenance?.transformation ? { transformation: provenance.transformation } : {}),
          inputs: [...new Set([...(Array.isArray(provenance?.inputVersions) ? provenance.inputVersions : []),
            provenance?.inputVersion, provenance?.revisionOf])].filter(value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)).slice(0, 20),
          ...(provenance?.kind === 'aggregate' ? {
            calculation: [provenance.operation, provenance.value, provenance.groupBy && 'grouped by ' + provenance.groupBy].filter(Boolean).join(' · '),
          } : {}),
          ...(typeof provenance?.acquisition?.source === 'string' ? { connection: provenance.acquisition.source } : {}),
        },
        ...(['agent-created', 'aggregate'].includes(provenance?.kind) ? { calculated: true } : {}),
        ...(typeof source === 'string' && source ? { sourceFile: source,
          ...(provenance.kind === 'import' ? { sourcePath: source } : {}) } : {}) };
    }
    return dataset;
  }
  async function commit(dataset, provenance) {
    const root = await directory(), destination = join(root, `${dataset.version}.json`);
    const content = JSON.stringify({ ...dataset, columns: dataset.schema.map(field => field.name), provenance });
    if (Buffer.byteLength(content) > MAX_BYTES) throw new Error('Dataset exceeds this adapter’s size limit.');
    const temporary = join(root, `${randomUUID()}.tmp`);
    try {
      await writeFile(temporary, content, { flag: 'wx' });
      // Content addressed versions must not overwrite an existing file or follow a symlink.
      try { await link(temporary, destination); }
      catch (error) { if (error.code !== 'EEXIST') throw error; await read(dataset.version); }
    } finally { await rm(temporary, { force: true }); }
    await setCurrentTable(dataset);
    return previewDataset(dataset, { limit: 10 });
  }
  return {
    readDataset: read,
    listFiles: path => listWorkspaceFiles(workspacePath, path),
    createFolder: (parent, name) => createWorkspaceFolder(workspacePath, parent, name),
    readTable: async tableId => {
      const dataset = await currentTable(tableId);
      if (!dataset) throw new Error('No current dataset version exists for that Sina table identity.');
      return dataset;
    },
    importRows: async ({name,columns,rows,fieldMetadata,sourceFile,connection,loadSql})=>commit(createDataset({workspaceId,name,columns,rows,fieldMetadata}),{kind:'native-approved-import',...(sourceFile ? {source: sourceFile} : {}),...(connection ? {acquisition:{source:connection}} : {}),...(loadSql ? {transformation:{language:'sql',code:loadSql}} : {})}),
    async createData({ tableName, rows, inputVersions = [], fieldMetadata, acquisition, displayName, pythonCode }) {
      if (typeof tableName !== 'string' || !/^[A-Za-z][A-Za-z0-9_]{0,79}$/.test(tableName)) throw new Error('Use a unique table name of letters, digits, and underscores.');
      if (!Array.isArray(rows) || !rows.length || rows.some(row => !row || typeof row !== 'object' || Array.isArray(row))) throw new Error('Provide non-empty object rows.');
      if (!Array.isArray(inputVersions) || inputVersions.length > 20) throw new Error('Invalid input dataset references.');
      if (acquisition !== undefined && (!acquisition || typeof acquisition !== 'object' ||
          typeof acquisition.source !== 'string' || !acquisition.source.trim() || acquisition.source.length > 8000 ||
          typeof acquisition.scope !== 'string' || !acquisition.scope.trim() || acquisition.scope.length > 8000 ||
          Object.entries(acquisition).some(([key,value]) => !['source','scope','query','limitations'].includes(key) || typeof value !== 'string' || value.length > 8000))) {
        throw new Error('Acquisition metadata requires a non-secret source and scope; optional query and limitations must be text.');
      }
      if (displayName !== undefined && (typeof displayName !== 'string' || !displayName.trim() || displayName.length > 80)) throw new Error('Display name must be non-empty and at most 80 characters.');
      if ((await this.list()).some(item => item.name === tableName)) throw new Error('A dataset with that name already exists.');
      const columns = Object.keys(rows[0]);
      if (rows.some(row => Object.keys(row).length !== columns.length || columns.some(column => !(column in row)))) throw new Error('All rows must have the same columns.');
      for (const version of inputVersions) await read(version);
      const dataset = createDataset({ workspaceId, name: tableName, columns, rows: rows.map(row => columns.map(column => row[column])), fieldMetadata });
      return { ...(await commit(dataset, { kind: 'agent-created', inputVersions, ...(pythonCode ? { transformation: { language: 'python', code: pythonCode } } : {}), ...(acquisition ? { acquisition: { ...acquisition, acquiredAt: Date.now() } } : {}), ...(displayName ? { displayName: displayName.trim() } : {}) })), name: tableName, tableId: dataset.tableId, ...(displayName ? { displayName: displayName.trim() } : {}), inputVersions };
    },
    async updateData({ version, rows, inputVersions = [], fieldMetadata, pythonCode }) {
      const current = await read(version);
      const root = await directory();
      const stored = JSON.parse(await readFile(join(root, `${version}.json`), 'utf8'));
      if (stored.provenance?.kind !== 'agent-created') {
        throw new Error('Only Sina-created datasets can be revised; imported workspace files are read-only.');
      }
      if (!Array.isArray(rows) || !rows.length || rows.some(row => !row || typeof row !== 'object' || Array.isArray(row))) {
        throw new Error('Provide non-empty object rows.');
      }
      if (!Array.isArray(inputVersions) || inputVersions.length > 20) throw new Error('Invalid input dataset references.');
      const columns = Object.keys(rows[0]);
      if (!columns.length || rows.some(row => Object.keys(row).length !== columns.length || columns.some(column => !(column in row)))) {
        throw new Error('All rows must have the same columns.');
      }
      for (const inputVersion of inputVersions) await read(inputVersion);
      const revised = createDataset({ workspaceId, name: current.name, columns, rows: rows.map(row => columns.map(column => row[column])), fieldMetadata: fieldMetadata ?? stored.fieldMetadata });
      return { ...(await commit(revised, { kind: 'agent-created', revisionOf: version, inputVersions, ...(pythonCode ? { transformation: { language: 'python', code: pythonCode } } : {}) })), name: revised.name, tableId: revised.tableId };
    },
    journalRoot: directory,
    journal: async () => createOperationJournal(await directory(), workspaceId),
    async list() {
      const root = await directory(); const datasets = [];
      for (const file of (await readdir(root)).filter(name => /^[a-f0-9]{64}\.json$/.test(name)).slice(0, 200)) {
        let data;
        try { data = await read(file.slice(0, -5), true); }
        catch (error) {
          if (error.code === 'SINA_WORKSPACE_MISMATCH') continue;
          throw error;
        }
        const current = await currentTable(data.tableId);
        datasets.push({ id: data.tableId, tableId: data.tableId, version: data.version, current: current?.version === data.version, name: data.name, rowCount: data.rowCount, schema: data.schema,
          ...(data.calculated ? { calculated: true } : {}),
          ...(data.sourceFile ? { sourceFile: data.sourceFile } : {}),
          ...(data.sourcePath ? { sourcePath: data.sourcePath } : {}) });
      }
      return datasets;
    },
    async charts() {
      const root = await directory(), journal = createOperationJournal(root, workspaceId), results = [];
      for (const name of (await readdir(root)).filter(name => /^chart-[a-f0-9]{64}\.json$/.test(name)).slice(0, 20)) {
        const artifact = await journal.get(name.slice(0, -5));
        if (artifact.dataset?.workspaceId !== workspaceId) throw new Error('Chart workspace mismatch.');
        results.push({ artifact, preview: previewDataset(await read(artifact.dataset.version), { limit: 200 }) });
      }
      return results;
    },
    async readChart(id, limit = 50) {
      if (typeof id !== 'string' || !/^chart-[a-f0-9]{64}$/.test(id)) throw new Error('Invalid chart identity.');
      const artifact = await createOperationJournal(await directory(), workspaceId).get(id);
      if (artifact?.dataset?.workspaceId !== workspaceId) throw new Error('Chart was not found in this workspace.');
      return { artifact, preview: previewDataset(await read(artifact.dataset.version), { limit }) };
    },
    async saveWorkflow({ title, steps }) {
      if (typeof title !== 'string' || !title.trim() || title.length > 100 ||
          !Array.isArray(steps) || !steps.length || steps.length > 8 ||
          steps.some(step => typeof step !== 'string' || !step.trim() || step.length > 240)) {
        throw new Error('Provide a workflow title and one to eight short steps.');
      }
      const plan = { title: title.trim(), steps: steps.map(step => step.trim()) };
      const id = 'workflow-' + createHash('sha256').update(JSON.stringify([workspaceId, plan])).digest('hex');
      const journal = createOperationJournal(await directory(), workspaceId);
      const workflow = await journal.get(id) ?? { id, workspaceId, ...plan };
      await journal.put(workflow);
      return workflow;
    },
    async listWorkflows() {
      const journal = createOperationJournal(await directory(), workspaceId);
      const items = await Promise.all((await journal.listIds('workflow-')).slice(0, 100).map(id => journal.get(id)));
      return items.filter(item => item?.workspaceId === workspaceId).map(({ id, title }) => ({ id, title }));
    },
    async readWorkflow(id) {
      if (typeof id !== 'string' || !/^workflow-[a-f0-9]{64}$/.test(id)) throw new Error('Invalid workflow identity.');
      const workflow = await createOperationJournal(await directory(), workspaceId).get(id);
      if (workflow?.workspaceId !== workspaceId) throw new Error('Workflow was not found in this workspace.');
      return workflow;
    },
    async listWorkflowRuns(id) {
      await this.readWorkflow(id);
      const journal = createOperationJournal(await directory(), workspaceId);
      const ids = await journal.listIds('run-workflow-' + id.slice('workflow-'.length) + '-');
      const runs = (await Promise.all(ids.map(key => journal.get(key)))).filter(run => run?.workflowId === id);
      return runs.sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 50);
    },
    async writeApp({ sessionId, title, datasetVersion, columns }) {
      if (!sessionId || typeof title !== 'string' || !title.trim() || title.length > 160 ||
          (columns !== undefined && (!Array.isArray(columns) || !columns.length || columns.length > 12 ||
            columns.some(name => typeof name !== 'string') || new Set(columns).size !== columns.length))) {
        throw new Error('Provide a title and up to 12 distinct dataset columns.');
      }
      const dataset = await read(datasetVersion);
      const names = dataset.schema.map(field => field.name);
      const selected = columns ?? names.slice(0, 12);
      if (selected.some(name => !names.includes(name))) throw new Error('An app column is not in the dataset.');
      const id = 'app-' + createHash('sha256').update(JSON.stringify([sessionId, title.trim(), datasetVersion, selected])).digest('hex');
      const app = { id, format: 1, kind: 'dataset-explorer', workspaceId, title: title.trim(), datasetVersion, columns: selected,
        origin: { sessionId }, createdAt: Date.now() };
      await createOperationJournal(await directory(), workspaceId).put(app);
      return { app };
    },
    async writeReactApp({ sessionId, title, datasetVersion, source, table = 'data' }) {
      if (!sessionId || typeof title !== 'string' || !title.trim() || title.length > 160 ||
          typeof table !== 'string' || !/^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(table) ||
          typeof source !== 'string' || !source.trim() || Buffer.byteLength(source) > 200000)
        throw new Error('Provide a title and a React app source file under 200 KB.');
      await read(datasetVersion);
      const id = 'app-' + createHash('sha256').update(JSON.stringify([sessionId, title.trim(), datasetVersion, source, table])).digest('hex');
      const app = { id, format: 1, kind: 'react-app', workspaceId, title: title.trim(), datasetVersion, table,
        origin: { sessionId }, createdAt: Date.now() };
      await createOperationJournal(await directory(), workspaceId).put({ ...app, source });
      return { app };
    },
    async queryReactApp(id, query = {}) {
      if (typeof id !== 'string' || !/^app-[a-f0-9]{64}$/.test(id)) throw new Error('Invalid app identity.');
      const app = await createOperationJournal(await directory(), workspaceId).get(id);
      if (app?.kind !== 'react-app' || app.workspaceId !== workspaceId) throw new Error('App was not found in this workspace.');
      const table = app.table ?? 'data';
      if (typeof query.sql === 'string') {
        const limit = query.limit ?? 500;
        if (!Number.isSafeInteger(limit) || limit < 1 || limit > 5000) throw new Error('Use an app SQL limit from 1 to 5000.');
        const data = await read(app.datasetVersion);
        if (data.rows.length > 50000) throw new Error('App SQL supports at most 50,000 source rows.');
        return runAppSql({ table, sql: query.sql, params: query.params, limit, columns: data.schema, rows: data.rows });
      }
      if (query.table !== table) throw new Error('Query the dataset declared in this app.');
      const { rows: sourceRows, names } = prepareAppRows(await read(app.datasetVersion), query);
      const columns = query.aggregate_fields_and_functions?.length ? names :
        query.select_fields?.length ? query.select_fields : names;
      const size = query.size ?? 200, offset = query.offset ?? 0;
      if (!Array.isArray(columns) || columns.length > names.length || columns.some(name => !names.includes(name)) ||
          !Number.isSafeInteger(size) || size < 1 || size > 5000 || !Number.isSafeInteger(offset) || offset < 0)
        throw new Error('Invalid app query columns or page bounds.');
      const indices = columns.map(name => names.indexOf(name));
      const rows = [];
      let bytes = 0;
      const fields = query.order_by_fields ?? [];
      if (!Array.isArray(fields) || fields.length > 12 || fields.some(field => !names.includes(field))) throw new Error('Invalid app sort columns.');
      const sortIndices = fields.map(field => names.indexOf(field));
      const ordered = sortIndices.length ? [...sourceRows].sort((left, right) => {
        for (const i of sortIndices) {
          const a = left[i], b = right[i];
          if (a === b) continue;
          if (a == null) return 1;
          if (b == null) return -1;
          const cmp = a < b ? -1 : 1;
          return query.method === 'bottom' ? -cmp : cmp;
        }
        return 0;
      }) : sourceRows;
      for (const row of ordered.slice(offset, offset + size)) {
        const item = Object.fromEntries(columns.map((name, index) => [name, row[indices[index]]]));
        bytes += Buffer.byteLength(JSON.stringify(item));
        if (bytes > 2000000) break;
        rows.push(item);
      }
      return { rows, total_row_count: sourceRows.length, truncated: offset + rows.length < sourceRows.length };
    },
    async readApp(id) {
      if (typeof id !== 'string' || !/^app-[a-f0-9]{64}$/.test(id)) throw new Error('Invalid app identity.');
      const app = await createOperationJournal(await directory(), workspaceId).get(id);
      if (app?.format === 1 && app.kind === 'react-app' && app.workspaceId === workspaceId) {
        const { source, ...metadata } = app;
        return { app: metadata, source: '// @df-app ' + JSON.stringify({version:2,title:app.title,tables:[app.table ?? 'data']}) + '\n' + source };
      }
      if (app?.format !== 1 || app.kind !== 'dataset-explorer' || app.workspaceId !== workspaceId) throw new Error('App was not found in this workspace.');
      const data = await read(app.datasetVersion);
      const indices = app.columns.map(name => data.schema.findIndex(field => field.name === name));
      const rows = data.rows.slice(0, 200).map(row => indices.map(index => {
        const value = row[index];
        return typeof value === 'string' && value.length > 512 ? value.slice(0, 511) + '…' : value;
      }));
      return { app, rowCount: data.rowCount, rows };
    },
    async writeReport({ sessionId, title, content, chartIds = [], revises }) {
      if (!sessionId || typeof title !== 'string' || !title.trim() || title.length > 160 ||
          typeof content !== 'string' || !content.trim() || Buffer.byteLength(content) > 500000 ||
          !Array.isArray(chartIds) || chartIds.length > 30) throw new Error('Invalid report title, content, or chart references.');
      const journal = createOperationJournal(await directory(), workspaceId);
      for (const chartId of chartIds) {
        if (typeof chartId !== 'string' || !/^chart-[a-f0-9]{64}$/.test(chartId)) throw new Error('Invalid report chart reference.');
        const chart = await journal.get(chartId);
        if (chart?.dataset?.workspaceId !== workspaceId) throw new Error('Report chart does not belong to this workspace.');
      }
      if (revises !== undefined) {
        if (typeof revises !== 'string' || !/^report-[a-f0-9]{64}$/.test(revises) || !ownsReport(await journal.get(revises)))
          throw new Error('The original report was not found in this workspace.');
      }
      const identity = [sessionId, title, content, chartIds];
      if (revises) identity.push(revises);
      const id = 'report-' + createHash('sha256').update(JSON.stringify(identity)).digest('hex');
      const report = { format: 1, id, workspaceId, title, content, chartIds, ...(revises ? { revises } : {}), origin: { sessionId }, createdAt: Date.now() };
      await journal.put(report);
      return { report };
    },
    async listReports() {
      const journal = createOperationJournal(await directory(), workspaceId);
      const reports = [];
      for (const id of (await journal.listIds('report-')).slice(0, 100)) {
        const report = await journal.get(id);
        if (ownsReport(report)) reports.push({ id, title: report.title, createdAt: report.createdAt, chartIds: report.chartIds });
      }
      return reports;
    },
    async readReport(id) {
      if (typeof id !== 'string' || !/^report-[a-f0-9]{64}$/.test(id)) throw new Error('Invalid report identity.');
      const journal = createOperationJournal(await directory(), workspaceId);
      const report = await journal.get(id);
      if (!ownsReport(report)) throw new Error('Report was not found in this workspace.');
      const edit = await journal.get('rich-' + id);
      return typeof edit?.content === 'string' ? { ...report, content: edit.content, contentFormat: 'html' } : report;
    },
    async importCsv({ text, name }) {
      if (typeof text !== 'string' || Buffer.byteLength(text) > MAX_BYTES) throw new Error('CSV exceeds the in-memory adapter size limit: 32 MiB.');
      return commit(createDataset({ workspaceId, name, ...parseCsv(text) }), { kind: 'csv-upload', name });
    },
    async chart({ version, kind, x, y, title, subtitle, chartSpec, fieldDisplayNames, sessionId }) {
      const dataset = await read(version);
      if (dataset.rowCount > 200) throw new Error('Aggregate or filter to at most 200 rows before charting in this MVP.');
      const id = 'chart-' + createHash('sha256').update(JSON.stringify([sessionId, version, kind, x, y, title, subtitle, chartSpec, fieldDisplayNames])).digest('hex');
      const chart = createChartDocument({ id, dataset, kind, x, y, title, subtitle, chartSpec, fieldDisplayNames,
        origin: sessionId ? { sessionId, operationId: id } : { kind: 'manual', workspaceId, operationId: id } });
      const journal = createOperationJournal(await directory(), workspaceId);
      await journal.put(chart);
      return { artifact: chart, preview: previewDataset(dataset, { limit: 200 }) };
    },
    async importJson({ sourcePath, name }) {
      const item = await resolveWorkspaceItem(workspacePath, sourcePath, { file: true });
      if (item.info.size > MAX_BYTES) throw new Error('Import exceeds this adapter’s size limit.');
      const text = await readFile(item.path, 'utf8');
      const extension = item.path.toLowerCase().split('.').at(-1);
      let input;
      if (extension === 'csv' || extension === 'tsv') input = parseCsv(text, { delimiter: extension === 'tsv' ? '\t' : ',' });
      else if (extension === 'json') {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          const columns = Object.keys(parsed[0] || {});
          input = { columns, rows: parsed.map(record => columns.map(column => record[column] ?? null)) };
        } else input = parsed;
      } else throw new Error('Import supports workspace CSV, TSV, or JSON files.');
      const dataset = createDataset({ workspaceId, name: name || item.relativePath, columns: input.columns, rows: input.rows });
      return commit(dataset, { kind: 'import', source: item.relativePath });
    },
    inspect: async (version, page) => previewDataset(await read(version), page),
    async aggregate(version, options) {
      const dataset = aggregateDataset(await read(version), options);
      return commit(dataset, { kind: 'aggregate', inputVersion: version, ...options });
    },
  };
}
