// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.
// The upstream connected-data shelf and table canvas inside DSH's data page.
import React from 'react';
import { Box, Button } from '@mui/material';
import { useSelector } from 'react-redux';
import { dfSelectors } from '../app/dfSlice';
import { DataSourceSidebar } from '../views/DataSourceSidebar';
import { VisualizationViewFC } from '../views/VisualizationView';
import { UnifiedDataUploadDialog } from '../views/UnifiedDataUploadDialog';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';

export function SinaDataWorkspace() {
    const selected = useSelector(dfSelectors.selectCanvasTarget);
    const [upload, setUpload] = React.useState(false);
    const [initialTab, setInitialTab] = React.useState('menu');
    const [initialPath, setInitialPath] = React.useState<string[] | undefined>();
    const [refreshKey, refresh] = React.useReducer((value: number) => value + 1, 0);
    const openUpload = (tab = 'menu', path?: string[]) => {
        setInitialTab(tab); setInitialPath(path); setUpload(true);
    };
    return <DndProvider backend={HTML5Backend}><Box data-sina-connected-data sx={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', minHeight: 0, overflow: 'hidden', bgcolor: 'background.default' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, py: 1, borderBottom: 1, borderColor: 'divider' }}>
            <strong>Connected data</strong>
            <Button size="small" variant="contained" onClick={() => openUpload()}>Add data</Button>
        </Box>
        <Box sx={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
            <DataSourceSidebar onOpenUploadDialog={openUpload} connectorRefreshKey={refreshKey} onConnectorsChanged={refresh} />
            <Box sx={{ flex: 1, minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
                {selected ? <VisualizationViewFC /> : <Box sx={{ display: 'grid', placeItems: 'center', height: '100%', color: 'text.secondary' }}>Select a dataset to preview its rows.</Box>}
            </Box>
        </Box>
        <UnifiedDataUploadDialog open={upload} onClose={() => setUpload(false)} initialTab={initialTab as any}
            initialTablePath={initialPath} onConnectorsChanged={refresh} />
    </Box></DndProvider>;
}
