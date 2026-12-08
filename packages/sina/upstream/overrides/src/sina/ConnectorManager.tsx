// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.
// Adapted from Data Formulator's connector configuration and catalog flow.
import React from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem,
    Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';

type Definition = { type: string; label: string; category: string; auth: string;
    fields: { name: string; label: string; required: boolean; pattern: string }[] };
type Connection = { id: string; name: string; type: string; enabled: boolean; syncedAt: string };
type RemoteTable = { schema: string; name: string };
type Column = { name: string; type: string };
type Selection = { columns?: string[]; filter?: { column: string; operator: string; value: string } };
type SourceRequest = { id: string; schema: string; table: string };
type Preview = { columns: Column[]; availableColumns: Column[];
    estimatedRows: number | null; rows: Record<string, unknown>[] };
type PlannedImport = { key: string; source: RemoteTable; options: Selection; sampleRows: number;
    status?: 'Loading' | 'Imported' | 'Failed'; error?: string };
type Registry = { types: Definition[]; connections: Connection[] };
export type ConnectorRequest = {
    (action: 'list'): Promise<Registry>;
    (action: 'catalog' | 'sync' | 'reconnect', input: { id: string }): Promise<{ catalog: RemoteTable[] }>;
    (action: 'preview', input: SourceRequest & Selection): Promise<Preview>;
    (action: 'import', input: SourceRequest & Selection): Promise<{ version: string }>;
    (action: 'values', input: SourceRequest & { column: string }): Promise<{ values: string[] }>;
    (action: 'add' | 'rename' | 'delete' | 'disconnect', input: Record<string, unknown>): Promise<unknown>;
};

export function ConnectorManager({ request, close, imported }: {
    request: ConnectorRequest; close: () => void; imported: (version: string) => void;
}) {
    const [registry, setRegistry] = React.useState<Registry>();
    const [id, setId] = React.useState('');
    const [type, setType] = React.useState('');
    const [name, setName] = React.useState('');
    const [config, setConfig] = React.useState<Record<string, string>>({});
    const [catalog, setCatalog] = React.useState<RemoteTable[]>([]);
    const [filter, setFilter] = React.useState('');
    const [preview, setPreview] = React.useState<{ source: RemoteTable; data: Preview }>();
    const [column, setColumn] = React.useState('');
    const [operator, setOperator] = React.useState('eq');
    const [value, setValue] = React.useState('');
    const [columns, setColumns] = React.useState<string[]>();
    const [values, setValues] = React.useState<string[]>();
    const [plan, setPlan] = React.useState<PlannedImport[]>([]);
    const [lastVersion, setLastVersion] = React.useState<string>();
    const stopPlan = React.useRef(false);
    const [reviewed, setReviewed] = React.useState('');
    const options: Selection = { columns, ...(column ? { filter: { column, operator, value } } : {}) };
    const selectionKey = JSON.stringify(options);
    const filterType = preview?.data.availableColumns.find(item => item.name === column)?.type || '';
    const numeric = /^(smallint|integer|bigint|numeric|decimal|real|double precision)(?:\(|$)/.test(filterType);
    const textual = /^(text|character varying|character)(?:\(|$)/.test(filterType);
    const filterReady = !column || operator === 'isNull' || !!value.trim();
    const [error, setError] = React.useState('');
    const [busy, setBusy] = React.useState(false);
    const [deleting, setDeleting] = React.useState(false);
    const lock = React.useRef(false);
    const active = registry?.connections.find(row => row.id === id);
    const driver = registry?.types.find(row => row.type === type);
    const refresh = React.useCallback(async () => setRegistry(await request('list')), [request]);
    const run = React.useCallback(async (work: () => Promise<void>) => {
        if (lock.current) return;
        lock.current = true;
        setBusy(true); setError('');
        try { await work(); }
        catch (failure) { setError(failure instanceof Error ? failure.message : String(failure)); }
        finally { lock.current = false; setBusy(false); }
    }, []);
    React.useEffect(() => { void run(refresh); }, [run, refresh]);
    const select = (value: string) => void run(async () => {
        setId(value); setCatalog([]); setPreview(undefined); setDeleting(false); setPlan([]); setLastVersion(undefined);
        const connection = registry?.connections.find(row => row.id === value);
        setName(connection?.name || '');
        if (connection?.enabled) setCatalog((await request('catalog', { id: value })).catalog);
    });
    const manage = (action: 'rename' | 'delete' | 'disconnect' | 'sync' | 'reconnect') => void run(async () => {
        if (action === 'sync' || action === 'reconnect') setCatalog((await request(action, { id })).catalog);
        else {
            await request(action, { id, name });
            if (action !== 'rename') { setCatalog([]); setPreview(undefined); setPlan([]); setLastVersion(undefined); }
            if (action === 'delete') { setId(''); setName(''); setDeleting(false); }
        }
        await refresh();
    });
    const sourceRequest = (source: RemoteTable) => ({ id, schema: source.schema, table: source.name });
    const probe = (source: RemoteTable, selection: Selection = {}) => void run(async () => {
        const data = await request('preview', { ...sourceRequest(source), ...selection });
        setPreview({ source, data });
        setReviewed(JSON.stringify(selection));
    });
    const selectTable = (source: RemoteTable) => {
        setColumns(undefined); setColumn(''); setValue(''); setValues(undefined); setOperator('eq'); setPreview(undefined);
        probe(source);
    };
    const addToPlan = () => {
        if (!preview || reviewed !== selectionKey || !preview.data.rows.length || plan.length >= 8) return;
        const key = JSON.stringify([preview.source.schema, preview.source.name, options]);
        if (plan.some(item => item.key === key)) return;
        setPlan([...plan, { key, source: preview.source, options, sampleRows: preview.data.rows.length }]);
    };
    const importPlan = () => void run(async () => {
        stopPlan.current = false;
        const change = (key: string, status: PlannedImport['status'], error?: string) =>
            setPlan(items => items.map(item => item.key === key ? { ...item, status, error } : item));
        for (const item of plan) {
            if (stopPlan.current) break;
            if (item.status === 'Imported') continue;
            change(item.key, 'Loading');
            try {
                const result = await request('import', { ...sourceRequest(item.source), ...item.options });
                setLastVersion(result.version);
                change(item.key, 'Imported');
            } catch (failure) {
                change(item.key, 'Failed', failure instanceof Error ? failure.message : String(failure));
            }
        }
    });
    const catalogMatches = catalog.filter(row => `${row.schema}.${row.name}`.toLowerCase().includes(filter.toLowerCase()));
    const schemas = new Map<string, RemoteTable[]>();
    for (const row of catalogMatches) {
        const tables = schemas.get(row.schema);
        if (tables) tables.push(row);
        else schemas.set(row.schema, [row]);
    }
    return <Dialog open onClose={busy ? undefined : close} fullWidth maxWidth="lg">
        <DialogTitle>Data connections</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 1.5 }}>
            <TextField select size="small" label="Saved connection" value={id} disabled={busy} onChange={event => select(event.target.value)}>
                <MenuItem value="">Add connection</MenuItem>
                {registry?.connections.map(row => <MenuItem key={row.id} value={row.id}>{row.name}</MenuItem>)}
            </TextField>
            {error && <Alert severity="error">{error}</Alert>}
            {busy && <Typography role="status">Working…</Typography>}
            <TextField size="small" label="Connection name" value={name} disabled={busy} onChange={event => setName(event.target.value)} />
            {!active ? <>
                <TextField select size="small" label="Connector type" value={type} disabled={busy}
                    onChange={event => { setType(event.target.value); setConfig({}); }}>
                    <MenuItem value="">Choose a connector</MenuItem>
                    {registry?.types.map(row => <MenuItem key={row.type} value={row.type}>{row.category} · {row.label}</MenuItem>)}
                </TextField>
                {driver && <Typography variant="body2" color="text.secondary">{driver.auth}</Typography>}
                {driver?.fields.map(field => <TextField key={field.name} size="small" label={field.label} required={field.required}
                    disabled={busy} value={config[field.name] || ''} onChange={event => setConfig({ ...config, [field.name]: event.target.value })}
                    slotProps={{ htmlInput: { pattern: field.pattern } }} />)}
                <Button disabled={busy || !driver || !name.trim() || driver.fields.some(field => !config[field.name])}
                    onClick={() => void run(async () => { await request('add', { type, name, config }); setConfig({}); setName(''); await refresh(); })}>
                    Validate and save
                </Button>
            </> : <>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                    <Box aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: active.enabled ? 'success.main' : 'text.disabled' }} />
                    <Typography variant="body2">{active.enabled ? 'Connected' : 'Disconnected'}</Typography>
                    <Button disabled={busy || !name.trim() || name.trim() === active.name} onClick={() => manage('rename')}>Rename</Button>
                    {active.enabled ? <>
                        <Button disabled={busy} onClick={() => manage('sync')}>Sync catalog</Button>
                        <Button disabled={busy} onClick={() => manage('disconnect')}>Disconnect</Button>
                    </> : <Button disabled={busy} onClick={() => manage('reconnect')}>Reconnect</Button>}
                    <Button color="error" disabled={busy} onClick={() => deleting ? manage('delete') : setDeleting(true)}>
                        {deleting ? 'Confirm delete connection' : 'Delete connection'}
                    </Button>
                </Box>
                {active.enabled && <>
                    <Typography variant="caption" color="text.secondary">Catalog synced {new Date(active.syncedAt).toLocaleString()}</Typography>
                    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(180px, 1fr) minmax(0, 3fr)' }, gap: 2 }}>
                        <Box component="nav" aria-label="Source catalog" sx={{ display: 'grid', alignContent: 'start', gap: 1, maxHeight: 360, overflow: 'auto' }}>
                            <TextField size="small" label="Search catalog" value={filter} onChange={event => setFilter(event.target.value)} />
                            {!schemas.size && <Typography variant="body2">No matching tables.</Typography>}
                            {[...schemas].map(([schema, rows]) => <details key={schema} open={filter ? true : undefined}>
                                <summary>{schema}</summary>
                                {rows.map(row => <Button key={row.name} size="small" disabled={busy}
                                    sx={{ display: 'block', textAlign: 'left' }} onClick={() => selectTable(row)}>{row.name}</Button>)}
                            </details>)}
                        </Box>
                        <Box sx={{ minWidth: 0 }}>
                            {preview ? <>
                                <Typography variant="subtitle1">{preview.source.schema}.{preview.source.name}</Typography>
                                <Typography variant="body2" color="text.secondary">{active.name} · {preview.data.estimatedRows == null
                                    ? 'Row count unavailable' : `About ${preview.data.estimatedRows.toLocaleString()} rows`} · {preview.data.rows.length} sample rows</Typography>
                                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, my: 1.5 }}>
                                    <TextField select size="small" label="Columns to import" value={columns ?? preview.data.availableColumns.map(item => item.name)}
                                        slotProps={{ select: { multiple: true } }} sx={{ minWidth: 170 }} disabled={busy}
                                        onChange={event => {
                                            const next = event.target.value as unknown as string[];
                                            setColumns(next.length === preview.data.availableColumns.length ? undefined : next);
                                        }}>
                                        {preview.data.availableColumns.map(item => <MenuItem key={item.name} value={item.name}>{item.name}</MenuItem>)}
                                    </TextField>
                                    <TextField select size="small" label="Filter column" value={column} sx={{ minWidth: 140 }} disabled={busy}
                                        onChange={event => {
                                            const next = event.target.value;
                                            const type = preview.data.availableColumns.find(item => item.name === next)?.type ?? '';
                                            setColumn(next); setValue(''); setValues(undefined);
                                            setOperator(/^(smallint|integer|bigint|numeric|decimal|real|double precision|text|character varying|character|boolean)(?:\(|$)/.test(type) ? 'eq' : 'isNull');
                                        }}>
                                        <MenuItem value="">No filter</MenuItem>
                                        {preview.data.availableColumns.map(item => <MenuItem key={item.name} value={item.name}>{item.name}</MenuItem>)}
                                    </TextField>
                                    {column && <>
                                        <TextField select size="small" label="Operator" value={operator} sx={{ minWidth: 120 }} disabled={busy}
                                            onChange={event => setOperator(event.target.value)}>
                                            {(numeric || textual || filterType === 'boolean') && <MenuItem value="eq">Equals</MenuItem>}
                                            {numeric && <MenuItem value="gt">Greater than</MenuItem>}
                                            {numeric && <MenuItem value="lt">Less than</MenuItem>}
                                            {textual && <MenuItem value="contains">Contains</MenuItem>}
                                            <MenuItem value="isNull">Is empty (NULL)</MenuItem>
                                        </TextField>
                                        {operator !== 'isNull' && <>
                                            <TextField size="small" label="Filter value" value={value} sx={{ minWidth: 120 }}
                                                disabled={busy} onChange={event => setValue(event.target.value)} />
                                            <Button disabled={busy} onClick={() => void run(async () =>
                                                setValues((await request('values', { ...sourceRequest(preview.source), column })).values))}>Find values</Button>
                                            {values && <TextField select size="small" label="Discovered values" value="" sx={{ minWidth: 150 }}
                                                disabled={busy || !values.length} onChange={event => setValue(event.target.value)}>
                                                {values.map(item => <MenuItem key={item} value={item}>{item}</MenuItem>)}
                                            </TextField>}
                                        </>}
                                    </>}
                                </Box>
                                <Box sx={{ overflow: 'auto', maxHeight: 300 }}>
                                    <Table size="small"><TableHead><TableRow>{preview.data.columns.map(column =>
                                        <TableCell key={column.name}>{column.name}<br />{column.type}</TableCell>)}</TableRow></TableHead>
                                        <TableBody>{preview.data.rows.map((row, index) => <TableRow key={index}>{preview.data.columns.map(column =>
                                            <TableCell key={column.name}>{row[column.name] == null ? '—' : typeof row[column.name] === 'object'
                                                ? JSON.stringify(row[column.name]) : String(row[column.name])}</TableCell>)}</TableRow>)}</TableBody>
                                    </Table>
                                </Box>
                                <Button disabled={busy || !filterReady || columns?.length === 0} onClick={() => probe(preview.source, options)}>
                                    {reviewed === selectionKey ? 'Refresh preview' : 'Apply to preview'}
                                </Button>
                                <Button disabled={busy || reviewed !== selectionKey || !preview.data.rows.length} variant="contained" onClick={() => void run(async () => {
                                    const result = await request('import', { ...sourceRequest(preview.source), ...options });
                                    imported(result.version);
                                })}>Import table</Button>
                                <Button disabled={busy || reviewed !== selectionKey || !preview.data.rows.length || plan.length >= 8 ||
                                    plan.some(item => item.key === JSON.stringify([preview.source.schema, preview.source.name, options]))}
                                    onClick={addToPlan}>Add to load plan</Button>
                            </> : <Typography color="text.secondary">Select a remote table to preview it.</Typography>}
                        </Box>
                    </Box>
                </>}
            </>}
            {plan.length > 0 && <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 1 }}>
                <Typography variant="subtitle1">Load plan</Typography>
                {plan.map(item => <Box key={item.key} sx={{ py: 0.5 }}>
                    <Typography variant="body2">{item.source.schema}.{item.source.name} · {item.status ?? 'Ready'}</Typography>
                    <Typography variant="caption" color="text.secondary">
                        {item.options.columns?.join(', ') || 'All columns'} · {item.options.filter
                            ? `${item.options.filter.column} ${({ eq: '=', gt: '>', lt: '<', contains: 'contains', isNull: 'is NULL' })[item.options.filter.operator as 'eq' | 'gt' | 'lt' | 'contains' | 'isNull']} ${item.options.filter.operator === 'isNull' ? '' : item.options.filter.value}`
                            : 'No filter'} · {item.sampleRows} sample rows
                    </Typography>
                    {item.error && <Alert severity="error">{item.error}</Alert>}
                    {item.status !== 'Imported' && <Button size="small" disabled={busy} onClick={() =>
                        setPlan(plan.filter(row => row.key !== item.key))}>Remove from plan</Button>}
                </Box>)}
                <Button variant="contained" disabled={busy || plan.every(item => item.status === 'Imported')}
                    onClick={importPlan}>Approve and load plan</Button>
                {busy && plan.some(item => item.status === 'Loading') && <Button onClick={() => { stopPlan.current = true; }}>Stop after current import</Button>}
                {lastVersion && <Button disabled={busy} onClick={() => imported(lastVersion)}>Open imported datasets</Button>}
            </Box>}
        </DialogContent>
        <DialogActions><Button disabled={busy} onClick={() => lastVersion ? imported(lastVersion) : close()}>Close</Button></DialogActions>
    </Dialog>;
}
