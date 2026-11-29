// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.
// Native DSH placement of the upstream analytical panels. DSH owns the
// composer, session header, navigation, and connected-data shelf.
import React from 'react';
import { Box, Button, Dialog, DialogContent, DialogTitle, IconButton, useMediaQuery } from '@mui/material';
import { useSelector } from 'react-redux';
import { useDispatch } from 'react-redux';
import { dfSelectors } from '../app/dfSlice';
import { dfActions } from '../app/dfSlice';
import { DataThread, NativeChatContext, NativeOpenChatContext, NativeOpenAnswerContext } from '../views/DataThread';
import { TerminalMessageContent } from '../components/TerminalApprovalDialog';
import CloseIcon from '@mui/icons-material/Close';
import { VisualizationViewFC } from '../views/VisualizationView';
import { ReportView } from '../views/ReportView';
import { CanvasTabs } from '../views/CanvasTabs';
import { CanvasChromeContext } from '../views/CanvasHeader';
import { ChartRenderService } from '../views/ChartRenderService';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';

export const NativeChatActionsContext = React.createContext<{branchFromChart?: (chartId:string)=>Promise<void>; openThreadChat?: (nodeIds:string[])=>void} | null>(null);

export function SinaChatWorkspace() {
    const narrow = useMediaQuery('(max-width: 1050px)');
    const workspaceRef = React.useRef<HTMLDivElement | null>(null);
    const draggingRef = React.useRef(false);
    const [threadWidth, setThreadWidth] = React.useState(() => {
        const saved = Number(window.localStorage.getItem('sina-thread-width'));
        return Number.isFinite(saved) && saved >= 25 && saved <= 70 ? saved : 42;
    });
    const resizeTo = (clientX: number) => {
        const bounds = workspaceRef.current?.getBoundingClientRect();
        if (!bounds) return;
        const min = 280 / bounds.width * 100;
        const max = (bounds.width - 320) / bounds.width * 100;
        const next = Math.round(Math.max(min, Math.min(max, (clientX - bounds.left) / bounds.width * 100)) * 10) / 10;
        if (Number.isFinite(next)) setThreadWidth(next);
    };
    React.useEffect(() => { window.localStorage.setItem('sina-thread-width', String(threadWidth)); }, [threadWidth]);
    const focused = useSelector(dfSelectors.selectCanvasTarget);
    const hasResults = useSelector((state:any) => state.charts.length > 0 || state.generatedReports.length > 0);
    const dispatch = useDispatch();
    const actions = React.useContext(NativeChatActionsContext);
    const [showCanvas, setShowCanvas] = React.useState(false);
    const [branching, setBranching] = React.useState(false);
    const [branchError, setBranchError] = React.useState('');
    const [openAnswer, setOpenAnswer] = React.useState<string | null>(null);
    const chartId = focused?.type === 'chart' ? focused.chartId : undefined;
    const branch = async () => {
        if (!chartId || !actions?.branchFromChart || branching) return;
        setBranching(true); setBranchError('');
        try { await actions.branchFromChart(chartId); }
        catch (error) { setBranchError(String((error as Error)?.message || error)); }
        finally { setBranching(false); }
    };
    React.useEffect(() => {
        if (narrow && focused && focused.type !== 'text') setShowCanvas(true);
    }, [narrow, focused]);
    return <DndProvider backend={HTML5Backend}><Box ref={workspaceRef} data-sina-chat-workspace sx={{
        display: 'grid',
        gridTemplateColumns: narrow ? 'minmax(0, 1fr)' : `minmax(280px, ${threadWidth}%) 8px minmax(320px, 1fr)`,
        width: '100%', height: '100%', minWidth: 0, minHeight: 0, overflow: 'hidden',
        bgcolor: 'transparent',
    }}>
        <ChartRenderService />
        <Box data-sina-threads sx={{ minWidth: 0, minHeight: 0, overflow: 'hidden', display: narrow && showCanvas ? 'none' : 'block' }}>
            {narrow && focused && <Button size="small" onClick={() => setShowCanvas(true)}>Open chart</Button>}
            <NativeChatContext.Provider value={true}><NativeOpenChatContext.Provider value={actions?.openThreadChat ?? null}><NativeOpenAnswerContext.Provider value={setOpenAnswer}><DataThread centered={false} denseColumns={false} showComposer={false} sx={{
                display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden',
            }} /></NativeOpenAnswerContext.Provider></NativeOpenChatContext.Provider></NativeChatContext.Provider>
        </Box>
        {!narrow && <Box role="separator" aria-label="Resize Sina threads and canvas" aria-orientation="vertical"
            aria-valuenow={Math.round(threadWidth)} tabIndex={0}
            onPointerDown={event => { draggingRef.current = true; event.currentTarget.setPointerCapture(event.pointerId); resizeTo(event.clientX); }}
            onPointerMove={event => { if (draggingRef.current) resizeTo(event.clientX); }}
            onPointerUp={event => { draggingRef.current = false; event.currentTarget.releasePointerCapture(event.pointerId); }}
            onPointerCancel={() => { draggingRef.current = false; }}
            onKeyDown={event => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); setThreadWidth(width => Math.max(25, Math.min(70, width + (event.key === 'ArrowRight' ? 2 : -2)))); } }}
            sx={{ cursor: 'col-resize', touchAction: 'none', position: 'relative', zIndex: 2,
                '&::after': { content: '""', position: 'absolute', top: 0, bottom: 0, left: 3, width: 2, bgcolor: 'transparent', transition: 'background-color .15s' },
                '&:hover::after, &:focus-visible::after, &:active::after': { bgcolor: 'rgba(220,235,230,.35)' },
            }} />}
        <Box data-sina-canvas sx={{
            minWidth: 0, minHeight: 0, overflow: 'hidden',
            display: narrow && !showCanvas ? 'none' : 'flex', flexDirection:'column',
            borderRadius: '16px 0 0 16px',
            backgroundColor: 'rgba(22,28,27,0.20)',
            backdropFilter: 'blur(18px)',
            boxShadow: 'none',
        }}>
            {narrow && <Button size="small" onClick={() => setShowCanvas(false)}>Back to threads</Button>}
            {(hasResults || focused) && <CanvasTabs target={focused} viewMode={focused?.type === 'report' ? 'report' : 'editor'} onCloseCanvas={() => dispatch(dfActions.setFocused(undefined))} />}
            <Box data-canvas-pane sx={{flex:1,minHeight:0,overflow:'hidden',bgcolor:'transparent',borderRadius:1.5,
                '& #vis-view-canvas': {backgroundColor:'transparent !important'}}}>
            {chartId && actions?.branchFromChart && <Button size="small" disabled={branching} onClick={branch} sx={{m: 0.5}}>{branching ? 'Creating branch…' : 'Branch from this result'}</Button>}
            {branchError && <Box role="alert" sx={{px: 1, color: 'error.main'}}>{branchError}</Box>}
            {focused ? <CanvasChromeContext.Provider value={{tabbed:true}}>{focused.type === 'report' ? <ReportView /> : <VisualizationViewFC />}</CanvasChromeContext.Provider>
                : <Box sx={{height:'100%',display:'flex',alignItems:'center',justifyContent:'center',px:3,color:'text.secondary',fontSize:13,textAlign:'center'}}>Charts, tables, and reports from this thread will open here.</Box>}
            </Box>
        </Box>
    </Box><Dialog open={openAnswer !== null} onClose={() => setOpenAnswer(null)} fullWidth maxWidth="md" aria-labelledby="sina-full-answer-title">
        <DialogTitle id="sina-full-answer-title" sx={{display:'flex',alignItems:'center',justifyContent:'space-between',fontSize:15}}>
            Agent answer <IconButton size="small" aria-label="Close answer" onClick={() => setOpenAnswer(null)}><CloseIcon fontSize="small" /></IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{maxHeight:'min(70vh, 720px)',overflowY:'auto',fontSize:14}}>
            <TerminalMessageContent content={openAnswer ?? ''} variant="document" />
        </DialogContent>
    </Dialog></DndProvider>;
}
