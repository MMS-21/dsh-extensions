import React from 'react';
import { Alert, Box, Button, Table, TableBody, TableCell, TableHead, TableRow, TableSortLabel, TextField, Typography } from '@mui/material';
import { DataUsed } from './DatasetProvenance';
import { ReactAppPreview } from '../views/ReactAppPreview';
import { NativeThreadControlsContext } from '../views/DataThread';
import { ThemeProvider } from '@mui/material/styles';
import { createDfTheme } from '../app/theme';
import captureScript from '../../node_modules/html-to-image/dist/html-to-image.js?raw';
import { apiRequest } from '../app/apiClient';

type Cell = string | number | boolean | null;
export type DatasetApp = { app: { title: string; columns: string[] }; rowCount: number; rows: Cell[][] };

export function sinaAppId(path: string) {
    return /^sina-app\/(app-[a-f0-9]{64})$/.exec(path)?.[1];
}

export function SinaDatasetApp({ id }: { id: string }) {
    const [data, setData] = React.useState<DatasetApp | { app: { title: string; datasetVersion?: string }; source: string }>();
    const [error, setError] = React.useState('');
    React.useEffect(() => {
        const controller = new AbortController();
        apiRequest<DatasetApp | { app: { title: string; datasetVersion?: string }; source: string }>('/api/sina-native/dataset-app', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id }), signal: controller.signal,
        }).then(({ data }) => {
            if (!controller.signal.aborted) setData(data);
        }).catch((cause: unknown) => {
            if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : String(cause));
        });
        return () => controller.abort();
    }, [id]);

    if (error) return <Alert severity="error">{error}</Alert>;
    if (!data) return <Typography role="status" sx={{ p: 2 }}>Opening app…</Typography>;
    return 'source' in data
        ? <SavedAppPreview key={id} id={id} source={data.source} title={data.app.title} version={data.app.datasetVersion} />
        : <DatasetTable data={data} />;
}


const previewThemes = {
    light: createDfTheme('', 'sharp'),
    dark: createDfTheme('', 'dark'),
};

function SavedAppPreview({ id, source, title, version }: { id: string; source: string; title: string; version?: string }) {
    const repairApp = React.useContext(NativeThreadControlsContext)?.repairApp;
    const [repairError, setRepairError] = React.useState('');
    const askFix = repairApp && (async (errors: string[]) => {
        setRepairError('');
        try { await repairApp(id, errors); }
        catch (error) { setRepairError(error instanceof Error ? error.message : String(error)); throw error; }
    });
    const [mode, setMode] = React.useState<'light' | 'dark'>('light');
    const [requestId, setRequestId] = React.useState(0);
    const [busy, setBusy] = React.useState(false);
    const [imageError, setImageError] = React.useState('');
    const capture = {
        script: captureScript,
        requestId,
        onImage(image: string) {
            const link = document.createElement('a');
            link.href = image;
            link.download = title.replace(/[^a-z0-9 _-]/gi, '_') + '.png';
            link.click();
            setBusy(false);
        },
        onError(message: string) {
            setImageError(message);
            setBusy(false);
        },
    };
    return <Box sx={{ height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, px: 1, py: 0.5 }}>
            {version && <DataUsed version={version} />}
            <Button size="small" disabled={busy} onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}>
                {mode === 'dark' ? 'Light mode' : 'Dark mode'}
            </Button>
            <Button size="small" disabled={busy} onClick={() => {
                setImageError('');
                setBusy(true);
                setRequestId(value => value + 1);
            }}>{busy ? 'Capturing image…' : 'Share as image'}</Button>
        </Box>
        {repairError && <Alert severity="error">{repairError}</Alert>}
        {imageError && <Alert severity="error">{imageError}</Alert>}
        <Box sx={{ flex: 1, minHeight: 0 }}>
            <ThemeProvider theme={previewThemes[mode]}>
                <ReactAppPreview source={source} title={title} sinaAppId={id} capture={capture} onAskFix={askFix} />
            </ThemeProvider>
        </Box>
    </Box>;
}

export function DatasetTable({data}: { data: DatasetApp }) {
    const [query, setQuery] = React.useState('');
    const [sort, setSort] = React.useState<{ index: number; direction: 'asc' | 'desc' }>();
    const needle = query.trim().toLowerCase();
    const rows = data.rows.map((cells, index) => ({ cells, index }))
        .filter(({ cells }) => !needle || cells.some(cell => String(cell ?? '').toLowerCase().includes(needle)));
    if (sort) rows.sort((a, b) => {
        const x = a.cells[sort.index], y = b.cells[sort.index];
        const order = typeof x === 'number' && typeof y === 'number' ? x - y
            : String(x ?? '').localeCompare(String(y ?? ''), undefined, { numeric: true });
        return sort.direction === 'asc' ? order : -order;
    });

    return <Box component="section" aria-label={data.app.title} sx={{ p: 2, height: '100%', overflow: 'auto' }}>
        <Typography component="h2" variant="h6">{data.app.title}</Typography>
        <TextField size="small" label="Search rows" value={query} onChange={event => setQuery(event.target.value)} sx={{ my: 1 }} />
        <Typography role="status" variant="body2">{rows.length} matching rows · {data.rows.length} loaded of {data.rowCount}</Typography>
        <Table size="small" aria-label="Dataset rows">
            <TableHead><TableRow>{data.app.columns.map((name, index) => (
                <TableCell key={name} sortDirection={sort?.index === index ? sort.direction : false}>
                    <TableSortLabel active={sort?.index === index} direction={sort?.index === index ? sort.direction : 'asc'}
                        onClick={() => setSort(current => ({ index, direction: current?.index === index && current.direction === 'asc' ? 'desc' : 'asc' }))}>
                        {name}
                    </TableSortLabel>
                </TableCell>
            ))}</TableRow></TableHead>
            <TableBody>{rows.map(({ cells, index }) => <TableRow key={index}>
                {cells.map((cell, column) => <TableCell key={column}>{cell === null ? '' : String(cell)}</TableCell>)}
            </TableRow>)}</TableBody>
        </Table>
    </Box>;
}
