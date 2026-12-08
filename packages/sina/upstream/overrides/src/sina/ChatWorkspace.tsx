// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.
// Native DSH placement of the upstream analytical panels. DSH owns the
// composer, session header, navigation, and connected-data shelf.
import React from 'react';
import { Box, Button } from '@mui/material';
import { maxThreadColumnsForWidth, threadPaneWidthFor } from '../app/layout';
import { useLayout } from '../app/LayoutProvider';
import { useSelector } from 'react-redux';
import { useDispatch } from 'react-redux';
import { dfSelectors } from '../app/dfSlice';
import { canvasTabKey, dfActions } from '../app/dfSlice';
import { DataThread, NativeChatContext, NativeOpenChatContext, NativeThreadControlsContext } from '../views/DataThread';
import { DataUsed } from './DatasetProvenance';
import { SinaDatasetApp, sinaAppId } from './SinaDatasetApp';
import { VisualizationViewFC } from '../views/VisualizationView';
import { SinaReportCanvas } from './SinaReportCanvas';
import { CanvasTabs } from '../views/CanvasTabs';
import { CanvasChromeContext } from '../views/CanvasHeader';
import { ChartRenderService } from '../views/ChartRenderService';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';

export const NativeChatActionsContext = React.createContext<{branchFromChart?: (chartId:string)=>Promise<void>; openThreadChat?: (nodeIds:string[])=>void} | null>(null);

export function SinaChatWorkspace() {
    const { tokens } = useLayout();
    const workspaceRef = React.useRef<HTMLDivElement | null>(null);
    const dragStart = React.useRef<{ pointerId: number; x: number; width: number; columns: number } | null>(null);
    const [dragWidth, setDragWidth] = React.useState<number | null>(null);
    const [workspaceWidth, setWorkspaceWidth] = React.useState(0);
    const [preferredColumns, setPreferredColumns] = React.useState(1);
    const dividerWidth = 8;
    const availableWidth = workspaceWidth - dividerWidth;
    const narrow = availableWidth < threadPaneWidthFor(1, tokens) + tokens.canvas.min;
    const maxColumns = maxThreadColumnsForWidth(availableWidth, tokens);
    const columns = Math.min(preferredColumns, maxColumns);
    const minWidth = threadPaneWidthFor(1, tokens);
    const maxWidth = threadPaneWidthFor(maxColumns, tokens);
    const threadWidth = dragWidth === null
        ? threadPaneWidthFor(columns, tokens)
        : Math.max(minWidth, Math.min(maxWidth, dragWidth));
    React.useLayoutEffect(() => {
        const workspace = workspaceRef.current;
        if (!workspace) return;
        const observer = new ResizeObserver(([entry]) => setWorkspaceWidth(entry.contentRect.width));
        observer.observe(workspace);
        return () => observer.disconnect();
    }, []);
    const finishDrag = (pointerId: number, clientX?: number) => {
        const start = dragStart.current;
        if (start?.pointerId !== pointerId) return;
        dragStart.current = null;
        setDragWidth(null);
        if (clientX === undefined) return;
        const delta = clientX - start.x;
        if (Math.abs(delta) < 24) return;
        const columnStep = tokens.thread.cardWidth + tokens.thread.cardGap;
        const steps = Math.max(1, Math.round(Math.abs(delta) / columnStep));
        setPreferredColumns(Math.max(1, Math.min(maxColumns, start.columns + Math.sign(delta) * steps)));
    };
    React.useEffect(() => {
        if (!narrow) return;
        dragStart.current = null;
        setDragWidth(null);
    }, [narrow]);
    const focused = useSelector(dfSelectors.selectCanvasTarget);
    const hasResults = useSelector((state:any) => state.charts.length > 0 || state.generatedReports.length > 0);
    const dispatch = useDispatch();
    const actions = React.useContext(NativeChatActionsContext);
    const threadControls = React.useContext(NativeThreadControlsContext);
    const replyTitle = threadControls?.title(threadControls.activeSessionId);
    const [canvasOnly, setCanvasOnly] = React.useState(false);
    React.useEffect(() => {
        if (focused?.type === 'conversation') setCanvasOnly(true);
    }, [focused]);
    const [threadListOpen, setThreadListOpen] = React.useState(false);
    const [threadListHost, setThreadListHost] = React.useState<HTMLDivElement | null>(null);
    const threadListId = React.useId();
    const showThreads = !narrow || !canvasOnly;
    const showCanvas = !narrow || canvasOnly;
    const split = showThreads && showCanvas;
    const [branching, setBranching] = React.useState(false);
    const [branchError, setBranchError] = React.useState('');
    const appId = focused?.type === 'file' ? sinaAppId(focused.fileName) : undefined;
    const chartId = focused?.type === 'chart' ? focused.chartId : undefined;
    const chart = useSelector(dfSelectors.getAllCharts).find(item => item.id === chartId);
    const table = useSelector(dfSelectors.getAllTables).find(item => item.id === chart?.tableRef);
    const chartVersion = (table as (typeof table & { nativeSourceVersion?: string }))?.nativeSourceVersion;
    const openChartTable = () => {
        if (focused?.type !== 'chart' || !table) return;
        const target = { type: 'table' as const, tableId: table.id };
        dispatch(dfActions.syncCanvasTab(focused));
        dispatch(dfActions.pinCanvasTab(canvasTabKey(focused)));
        dispatch(dfActions.setFocused(target));
        dispatch(dfActions.syncCanvasTab(target));
        dispatch(dfActions.pinCanvasTab(canvasTabKey(target)));
    };
    const branch = async () => {
        if (!chartId || !actions?.branchFromChart || branching) return;
        setBranching(true); setBranchError('');
        try { await actions.branchFromChart(chartId); }
        catch (error) { setBranchError(String((error as Error)?.message || error)); }
        finally { setBranching(false); }
    };
    return <DndProvider backend={HTML5Backend}><Box ref={workspaceRef} data-sina-chat-workspace sx={{
        display: 'grid', position: 'relative',
        gridTemplateColumns: split ? `${threadWidth}px ${dividerWidth}px minmax(0, 1fr)` : 'minmax(0, 1fr)',
        transition: split && dragWidth === null ? 'grid-template-columns 140ms ease-out' : 'none',
        userSelect: dragWidth === null ? undefined : 'none',
        '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
        gridTemplateRows: 'auto minmax(0, 1fr)',
        width: '100%', height: '100%', minWidth: 0, minHeight: 0, overflow: 'hidden',
        bgcolor: 'transparent',
    }}>
        <ChartRenderService />
        <Box role="toolbar" aria-label="Sina workspace layout" sx={{ gridColumn: '1 / -1', display: 'flex',
            alignItems: 'center', flexWrap: 'wrap', gap: 0.5, mb: 0.5 }}>
            <Button size="small" aria-expanded={threadListOpen} aria-controls={threadListId}
                onClick={() => setThreadListOpen(open => !open)}>Threads</Button>
            {narrow && <Button size="small" onClick={() => setCanvasOnly(open => !open)}>
                {showCanvas ? 'Back to timeline' : 'Canvas'}
            </Button>}
        </Box>
        <Box ref={setThreadListHost} id={threadListId} component="nav" aria-label="Session threads"
            hidden={!threadListOpen} onKeyDown={event => { if (event.key === 'Escape') setThreadListOpen(false); }}
            sx={{ position: 'absolute', top: 40, left: 8, zIndex: 10, width: 'min(272px, calc(100% - 16px))',
                maxHeight: 'calc(100% - 48px)', overflow: 'auto', p: 0.75, borderRadius: '12px',
                bgcolor: 'rgba(31,37,45,.86)', backdropFilter: 'blur(20px)', boxShadow: '0 8px 28px #0004' }} />
        <Box data-sina-threads sx={{ minWidth: 0, minHeight: 0, overflow: 'hidden', display: showThreads ? 'flex' : 'none', flexDirection: 'column' }}>
            <NativeChatContext.Provider value={true}><NativeOpenChatContext.Provider value={actions?.openThreadChat ?? null}><DataThread threadListHost={threadListHost} onChooseThread={() => {
                setThreadListOpen(false);
                setCanvasOnly(false);
            }} centered={!focused} showComposer={false} sx={{
                display: 'flex', flexDirection: 'column', flex: '1 1 0', minHeight: 0, overflow: 'hidden',
            }} /></NativeOpenChatContext.Provider></NativeChatContext.Provider>
            {threadControls && <Box role="status" sx={{
                ml: 'var(--sina-reply-inset-start, 0px)', mr: 'var(--sina-reply-inset-end, 0px)',
                py: 0.5, flexShrink: 0, color: 'primary.main', fontSize: 11,
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                Replying in {replyTitle || 'this thread'}
            </Box>}
        </Box>
        {split && <Box role="separator" aria-label="Resize Sina threads and canvas" aria-orientation="vertical"
            aria-valuemin={1} aria-valuemax={maxColumns} aria-valuenow={columns}
            aria-valuetext={`${columns} timeline ${columns === 1 ? 'column' : 'columns'}`} tabIndex={0}
            onPointerDown={event => {
                if (event.button !== 0 || !event.isPrimary) return;
                const workspace = workspaceRef.current;
                if (!workspace) return;
                const width = parseFloat(getComputedStyle(workspace).gridTemplateColumns);
                dragStart.current = { pointerId: event.pointerId, x: event.clientX, width, columns };
                event.currentTarget.setPointerCapture(event.pointerId);
                setDragWidth(width);
            }}
            onPointerMove={event => {
                const start = dragStart.current;
                if (start?.pointerId === event.pointerId) setDragWidth(start.width + event.clientX - start.x);
            }}
            onPointerUp={event => finishDrag(event.pointerId, event.clientX)}
            onPointerCancel={event => finishDrag(event.pointerId)}
            onLostPointerCapture={event => finishDrag(event.pointerId)}
            onKeyDown={event => {
                if (dragStart.current) return;
                const next = { ArrowLeft: columns - 1, ArrowRight: columns + 1, Home: 1, End: maxColumns }[event.key];
                if (next === undefined) return;
                event.preventDefault();
                setPreferredColumns(Math.max(1, Math.min(maxColumns, next)));
            }}
            sx={{ cursor: 'col-resize', touchAction: 'none', position: 'relative', zIndex: 2,
                '&::after': { content: '""', position: 'absolute', top: 0, bottom: 0, left: 3, width: 2, bgcolor: 'transparent', transition: 'background-color .15s' },
                '&:hover::after, &:focus-visible::after, &:active::after': { bgcolor: 'rgba(220,235,230,.35)' },
            }} />}
        <Box data-sina-canvas sx={{
            minWidth: 0, minHeight: 0, overflow: 'hidden',
            display: showCanvas ? 'flex' : 'none', flexDirection:'column',
            borderRadius: '16px',
            p: 1, gap: 0.5,
            backgroundColor: 'rgba(22,28,27,0.20)',
            backdropFilter: 'blur(18px)',
            boxShadow: 'none',
        }}>
            {(hasResults || focused) && <CanvasTabs scrollable
                target={focused} viewMode={focused?.type === 'report' ? 'report' : 'editor'} onCloseCanvas={() => dispatch(dfActions.setFocused(undefined))} />}
            <Box data-canvas-pane sx={{flex:1,minWidth:0,minHeight:0,overflow:'hidden',bgcolor:'transparent',borderRadius:1.5,
                '& #vis-view-canvas': {backgroundColor:'transparent !important'}}}>
            {chartVersion && <DataUsed key={chartVersion} version={chartVersion} />}
            {chart && table && <Button size="small" onClick={openChartTable} sx={{m: 0.5}}>
                Data table
            </Button>}
            {chartId && actions?.branchFromChart && <Button size="small" disabled={branching} onClick={branch} sx={{m: 0.5}}>{branching ? 'Creating branch…' : 'Branch from this result'}</Button>}
            {branchError && <Box role="alert" sx={{px: 1, color: 'error.main'}}>{branchError}</Box>}
            {focused ? <CanvasChromeContext.Provider value={{tabbed:true}}>{appId ? <SinaDatasetApp key={appId} id={appId} /> : focused.type === 'report' ? <SinaReportCanvas key={focused.reportId} reportId={focused.reportId} /> : <VisualizationViewFC hideInlineChartData fillTablePreview />}</CanvasChromeContext.Provider>
                : <Box sx={{height:'100%',display:'flex',alignItems:'center',justifyContent:'center',px:3,color:'text.secondary',fontSize:13,textAlign:'center'}}>Charts, tables, and reports from this thread will open here.</Box>}
            </Box>
        </Box>
    </Box></DndProvider>;
}
