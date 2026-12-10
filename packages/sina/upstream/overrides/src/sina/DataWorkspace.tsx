// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.
// The upstream connected-data shelf and table canvas inside DSH's data page.
import React from 'react';
import { Alert, Box, Button, List, ListItemButton, ListItemText, Tab, Tabs, TextField, Typography } from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import { dfActions, dfSelectors } from '../app/dfSlice';
import { ResizeHandle } from '../components/ResizeHandle';
import { DataSourceSidebar } from '../views/DataSourceSidebar';
import { VisualizationViewFC } from '../views/VisualizationView';
import { UnifiedDataUploadDialog } from '../views/UnifiedDataUploadDialog';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { ConnectorManager, type ConnectorRequest } from './ConnectorManager';
import { buildDictTableFromWorkspace } from '../app/tableThunks';
import { DatasetProvenance, type DatasetLineage, type DatasetPreview } from './DatasetProvenance';
import type { AppDispatch } from '../app/store';

type SavedDataset = { name: string; version: string; rowCount: number; columnCount: number; calculated?: boolean; sourceFile?: string; sourcePath?: string };
export type ConnectedDatasetSource = {
    workspaceName: string;
    workspacePath?: string;
    connector: ConnectorRequest;
    list: () => Promise<{ datasets: SavedDataset[] }>;
    preview: (version: string) => Promise<DatasetPreview>;
};
export const ConnectedDatasetContext = React.createContext<ConnectedDatasetSource | undefined>(undefined);

export function SinaDataWorkspace() {
    const dispatch = useDispatch<AppDispatch>();
    const selected = useSelector(dfSelectors.selectCanvasTarget);
    const [upload, setUpload] = React.useState(false);
    const [initialTab, setInitialTab] = React.useState('menu');
    const [initialPath, setInitialPath] = React.useState<string[] | undefined>();
    const [refreshKey, refresh] = React.useReducer((value: number) => value + 1, 0);
    const connected = React.useContext(ConnectedDatasetContext);
    const [datasets, setDatasets] = React.useState<SavedDataset[]>([]);
    const [version, setVersion] = React.useState<string>();
    const [preview, setPreview] = React.useState<string>();
    const [lineage, setLineage] = React.useState<DatasetLineage>();
    const [listError, setListError] = React.useState('');
    const [previewError, setPreviewError] = React.useState('');
    const [loading, setLoading] = React.useState(false);
    const [tab, setTab] = React.useState<'datasets' | 'calculated' | 'files'>('datasets');
    const [postgres, setPostgres] = React.useState(false);
    const split = React.useRef<HTMLDivElement>(null);
    const [sidebarWidth, setSidebarWidth] = React.useState(292);
    const resize = (delta: number) => {
        const width = split.current?.clientWidth;
        if (!width) return;
        setSidebarWidth(current => {
            const max = Math.max(144, Math.min(500, Math.floor(width * 0.55)));
            const min = Math.min(224, max);
            const visible = Math.min(max, Math.max(min, current));
            return Math.min(max, Math.max(min, visible + delta));
        });
    };
    const rowStyle = {
        minHeight: 43, minWidth: 0, px: 1, py: 0.5, mx: 0.5, mb: 0.25, borderRadius: '8px',
        '&.Mui-selected': { bgcolor: 'action.selected' },
    };
    const titleStyle = { fontSize: 13, fontWeight: 550, lineHeight: 1.35 };
    const detailStyle = { fontSize: 11, lineHeight: 1.35 };
    const [filter, setFilter] = React.useState('');
    const query = filter.trim().toLowerCase();
    const matchingDatasets = datasets.filter(row =>
        !!row.calculated === (tab === 'calculated') && `${row.name} ${row.sourceFile ?? ''}`.toLowerCase().includes(query));
    const sources = datasets.filter(row => (row.sourcePath || row.sourceFile || '').toLowerCase().includes(query)
        && (row.sourcePath || row.sourceFile));

    React.useEffect(() => {
        if (!connected) return;
        let active = true;
        setLoading(true);
        setListError('');
        connected.list().then(({datasets}) => {
            if (active) setDatasets(datasets);
        }).catch((error: Error) => {
            if (active) setListError(error.message);
        }).finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [connected, refreshKey]);
    React.useEffect(() => {
        if (!connected || !version) return;
        let active = true;
        setPreview(undefined);
        setLineage(undefined);
        setPreviewError('');
        connected.preview(version).then(({ table, lineage }) => {
            if (!active) return;
            const data = buildDictTableFromWorkspace(table, undefined);
            dispatch(dfActions.addTableToStore({ ...data, displayId: table.original_name || data.displayId }));
            setLineage(lineage ?? { version, source: table.source_filename });
            setPreview(version);
        })
            .catch((error: Error) => { if (active) setPreviewError(error.message); });
        return () => { active = false; };
    }, [connected, dispatch, version]);
    const openUpload = (tab = 'menu', path?: string[]) => {
        setInitialTab(tab); setInitialPath(path); setUpload(true);
    };
    const tableCanvas = <Box sx={{
        display: 'flex', flex: '1 1 0', minHeight: 0, minWidth: 0,
        '& > #vis-view-canvas': { flex: 1, minHeight: 0 },
    }}><VisualizationViewFC fillTablePreview /></Box>;
    return <DndProvider backend={HTML5Backend}><Box data-sina-connected-data sx={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', minHeight: 0, overflow: 'hidden', bgcolor: 'background.default' }}>
        <Box component="header" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, py: 1.5, gap: 1, borderBottom: 1, borderColor: 'divider' }}>
            <Box sx={{ minWidth: 0 }}>
                <Typography component="h1" variant="subtitle1" fontWeight={600}>Connected data</Typography>
                {connected && <Typography variant="body2" color="text.secondary" noWrap title={connected.workspacePath}>
                    Workspace: {connected.workspaceName}{connected.workspacePath ? ` · ${connected.workspacePath}` : ''}
                </Typography>}
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
            {connected && <Button size="small" onClick={() => setPostgres(true)}>Connections</Button>}
            <Button size="small" variant="contained" onClick={() => openUpload()} sx={{ flexShrink: 0 }}>Add data</Button>
            </Box>
        </Box>
        <Box ref={split} sx={{ display: 'grid', gridTemplateColumns: connected
            ? `clamp(144px, ${sidebarWidth}px, 55%) 12px minmax(0, 1fr)`
            : 'auto minmax(0, 1fr)', flex: 1, minHeight: 0, overflow: 'hidden', p: connected ? 1 : 0 }}>
            {connected ? <Box component="aside" id="sina-data-browser" aria-label="Workspace data browser" sx={{ overflow: 'auto', minWidth: 0 }}>
                <Tabs value={tab} onChange={(_, value) => { setTab(value); setFilter(''); }} aria-label="Workspace data"
                    variant="scrollable" scrollButtons="auto" sx={{
                        minHeight: 32, mx: 0.5, my: 0.5,
                        '& .MuiTabs-indicator': { display: 'none' },
                        '& .MuiTabs-list, & .MuiTabs-flexContainer': { gap: 0.5 },
                        '& .MuiTabs-scrollButtons': { width: 16 },
                        '& .MuiTab-root': { minWidth: 0, minHeight: 28, px: 0.75, py: 0.25,
                            borderRadius: '8px', fontSize: 11, textTransform: 'none', whiteSpace: 'nowrap' },
                        '& .MuiTab-root.Mui-selected': { bgcolor: 'action.selected' },
                        '& .MuiTab-root.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
                    }}>
                    <Tab value="datasets" label="Datasets" />
                    <Tab value="calculated" label="Calculated tables" />
                    <Tab value="files" label="Source files" />
                </Tabs>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, px: 0.5, py: 1 }}>
                    <TextField fullWidth size="small" label={tab === 'files' ? 'Find a source file' : tab === 'calculated' ? 'Find a calculated table' : 'Find a dataset'} value={filter} onChange={event => setFilter(event.target.value)} />
                    <Button size="small" onClick={refresh} disabled={loading}>Refresh</Button>
                </Box>
                {tab !== 'files' ? <>
                    {listError ? <Alert severity="error">{listError}</Alert> : loading && !datasets.length
                        ? <Typography role="status" sx={{ px: 1.5 }}>Loading datasets…</Typography>
                        : !matchingDatasets.length && <Typography sx={{ px: 1.5 }} color="text.secondary">
                            {query ? 'No matching tables.' : tab === 'calculated' ? 'No calculated tables in this workspace.' : 'No saved datasets in this workspace.'}
                        </Typography>}
                    <List dense>{matchingDatasets.map(row => (
                        <ListItemButton key={row.version} title={row.name} selected={row.version === version}
                            sx={rowStyle} onClick={() => setVersion(row.version)}>
                            <ListItemText sx={{ my: 0, minWidth: 0 }} primary={row.name}
                                secondary={`${row.rowCount.toLocaleString()} rows · ${row.columnCount} columns${row.sourcePath || row.sourceFile ? ' · ' + (row.sourcePath || row.sourceFile) : ''}`}
                                slotProps={{ primary: { noWrap: true, sx: titleStyle }, secondary: { noWrap: true, sx: detailStyle } }} />
                        </ListItemButton>
                    ))}</List>
                </> : <>
                    {!loading && !sources.length && <Typography sx={{ px: 1.5 }} color="text.secondary">
                        {filter.trim() ? 'No matching source files.' : 'No source files recorded for these datasets.'}
                    </Typography>}
                    <List dense>{sources.map(row => <ListItemButton key={row.version} selected={row.version === version}
                        title={row.sourcePath || row.sourceFile} sx={rowStyle} onClick={() => setVersion(row.version)}>
                        <ListItemText sx={{ my: 0, minWidth: 0 }} primary={row.sourcePath || row.sourceFile} secondary={row.name}
                            slotProps={{ primary: { noWrap: true, sx: titleStyle }, secondary: { noWrap: true, sx: detailStyle } }} />
                    </ListItemButton>)}</List>
                </>}
            </Box> : <DataSourceSidebar onOpenUploadDialog={openUpload} connectorRefreshKey={refreshKey} onConnectorsChanged={refresh} />}
            {connected && <Box role="separator" tabIndex={0} aria-label="Resize table preview" aria-orientation="vertical"
                aria-controls="sina-data-browser"
                onKeyDown={event => {
                    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                        event.preventDefault();
                        resize(event.key === 'ArrowLeft' ? -24 : 24);
                    }
                }} sx={{ position: 'relative', touchAction: 'none', borderRadius: '8px',
                    '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
                    '&::after': { content: '""', position: 'absolute', pointerEvents: 'none',
                        top: 'calc(50% - 16px)', left: 'calc(50% - 1px)', width: 2, height: 32, borderRadius: '2px', bgcolor: 'divider' } }}>
                <ResizeHandle direction="horizontal" thickness={12} onResize={resize} />
            </Box>}
            <Box sx={{ minWidth: 0, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', position: 'relative',
                ...(connected && { borderRadius: '16px', border: '1px solid', borderColor: 'divider', bgcolor: 'action.hover' }) }}>
                {lineage && preview === version && <DatasetProvenance lineage={lineage} open={setVersion}
                    label={input => datasets.find(row => row.version === input)?.name || input.slice(0, 12)} />}
                {version ? (previewError ? <Alert severity="error">{previewError}</Alert>
                    : preview === version ? tableCanvas : <Typography role="status" sx={{ p: 2 }}>Loading preview…</Typography>)
                    : selected ? tableCanvas
                    : <Typography sx={{ p: 2 }} color="text.secondary">Select a dataset to preview its rows.</Typography>}
            </Box>
        </Box>
        {connected && postgres && <ConnectorManager request={connected.connector} close={() => setPostgres(false)}
            imported={datasetVersion => { setPostgres(false); setVersion(datasetVersion); setTab('datasets'); refresh(); }} />}
        <UnifiedDataUploadDialog open={upload} onClose={() => { setUpload(false); refresh(); }} initialTab={initialTab as any}
            initialTablePath={initialPath} onConnectorsChanged={refresh} />
    </Box></DndProvider>;
}
