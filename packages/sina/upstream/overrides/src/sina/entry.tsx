// Native host entry: the approved application components, not a replacement UI.
import React from 'react';
import {createRoot} from 'react-dom/client';
import {Provider} from 'react-redux';
import createCache from '@emotion/cache';
import {CacheProvider} from '@emotion/react';
import {ThemeProvider} from '@mui/material/styles';
import {createDfTheme} from '../app/theme';
import {defaultPaletteKey} from '../app/tokens';
import {ClarificationPanel} from '../views/AgentPausePanel';
import type {ClarificationQuestion, ClarificationResponse} from '../components/ComponentType';
import '../i18n';
import {AppFC} from '../app/App';
import store, {createNativeChatStore} from '../app/store';
import {dfActions,dfSelectors, type FocusedId} from '../app/dfSlice';
import {projectConversationForView} from '@sina/dsh-formulator-projection';
import {ConnectedDatasetContext, type ConnectedDatasetSource} from './DataWorkspace';
import {NativeChatActionsContext} from './ChatWorkspace';
import {NativeEventForkContext, NativeThreadMetadataContext, NativeThreadControlsContext, type NativeThreadControls, type NativeThreadNodeMetadata} from '../views/DataThread';
import {setPageStore} from '../app/utils';
import {installSinaTransport, type SinaTransport} from '../app/sinaTransport';
import {setNativeLook} from '../app/look/preference';
import '../index.css';

export function SinaClarification({container, mode, questions, onSubmit, onClose}: {
    container: ShadowRoot;
    mode: 'light' | 'dark';
    questions: ClarificationQuestion[];
    onSubmit: (answers: ClarificationResponse[]) => void;
    onClose: () => void;
}) {
    const cache = React.useMemo(() => createCache({key:'sina-clarification',container}), [container]);
    const theme = React.useMemo(() => createDfTheme(defaultPaletteKey,mode==='dark'?'dark':'soft'), [mode]);
    React.useEffect(() => () => cache.sheet.flush(), [cache]);
    return <CacheProvider value={cache}><ThemeProvider theme={theme}>
        <ClarificationPanel questions={questions} onSubmit={onSubmit} onClose={onClose} />
    </ThemeProvider></CacheProvider>;
}

type ConversationOptions = {activeSessionId?:string;v2?:boolean;historyWarnings?:{code:string;sessionId:string}[]};
type DshSessionBranch = {sessionId:string;records:unknown[];parentSessionId?:string;atSeq?:number;loadOlder?:()=>Promise<void>};
function mountSinaSurface(container:HTMLElement,transport:SinaTransport,theme:{colorScheme:string},chatOnly:boolean,dataViewId?:string,onBranch?:(source:{sessionId:string;atSeq:number})=>Promise<void>,onError?:(message:string)=>void,onOpenChat?:(nodeIds:string[])=>void,connected?:ConnectedDatasetSource,threadControls?:NativeThreadControls){
    (globalThis as any).__SINA_NATIVE_STYLE__=container.style;
    (globalThis as any).__SINA_NATIVE_CONTAINER__=container;
    const root=createRoot(container);
    const removeTransport=installSinaTransport(transport);
    const surfaceStore=chatOnly?createNativeChatStore():store;
    const nativeThreadMetadata=new Map<string,NativeThreadNodeMetadata>();
    setPageStore(surfaceStore);
    if(dataViewId){
        surfaceStore.dispatch(dfActions.setActiveWorkspace({id:dataViewId,displayName:'Connected data'}));
        surfaceStore.dispatch(dfActions.setDataSourceSidebarOpen(true));
    }
    const applied=new Map<string,string>();
    const boundVersions=new Map<string,string>();
    const chartBoundaries=new Map<string,{sessionId:string;atSeq:number}>();
    let chartEdits:Record<string,any>={},chartEditRevision=0,editsLoaded=false,applying=false,saveTimer:ReturnType<typeof setTimeout>|undefined;
    let savedFingerprint='',writeQueue=Promise.resolve();
    let boundSessionId:string|undefined;
    let syncQueue=Promise.resolve();
    const nativeCharts=()=>Object.fromEntries((surfaceStore.getState().charts||[]).filter((chart:any)=>chart.id?.startsWith('dsh:')).map((chart:any)=>[chart.id,chart]));
    const saveChartEdits=()=>{
        if(!chatOnly||!boundSessionId||!editsLoaded)return;
        const charts=nativeCharts(),fingerprint=JSON.stringify(charts);
        if(fingerprint===savedFingerprint)return;
        savedFingerprint=fingerprint;
        writeQueue=writeQueue.catch(()=>{}).then(async()=>{
            const response=await transport('/api/sina-native/chart-edits',{method:'POST',headers:{'Content-Type':'application/json','X-Sina-View-Id':boundSessionId!},body:JSON.stringify({charts,base_revision:chartEditRevision})});
            const result=await response.json();
            if(!response.ok||result.status!=='success')throw new Error(result.error?.message||'Could not save chart edits.');
            if(Number.isSafeInteger(result.data?.revision))chartEditRevision=result.data.revision;
        }).catch(error=>{savedFingerprint='';onError?.(String((error as Error)?.message||error));});
    };
    const unsubscribe=surfaceStore.subscribe(()=>{
        if(!chatOnly||applying||!editsLoaded)return;
        if(saveTimer)clearTimeout(saveTimer);
        saveTimer=setTimeout(saveChartEdits,300);
    });
    const applyDshConversation=async(sessionId:string,sessions:DshSessionBranch[],options:ConversationOptions={})=>{
        if(!chatOnly)throw new Error('Only the DSH chat surface accepts native conversation events.');
        if(boundSessionId&&boundSessionId!==sessionId)throw new Error('A chat surface cannot switch DSH sessions.');
        if(!boundSessionId){
            boundSessionId=sessionId;
            applying=true;
            try {
                surfaceStore.dispatch(dfActions.setActiveWorkspace({id:sessionId,displayName:'Sina'}));
            } finally {
                applying=false;
            }
            try {
                const response=await transport('/api/sina-native/chart-edits',{headers:{'X-Sina-View-Id':sessionId}});
                const result=await response.json();
                if(!response.ok||result.status!=='success')throw new Error(result.error?.message||'Could not load chart edits.');
                chartEdits=result.data?.charts||{};
                chartEditRevision=Number.isSafeInteger(result.data?.revision)?result.data.revision:0;
                editsLoaded=true;
                savedFingerprint=JSON.stringify(nativeCharts());
            } catch(error) {
                // Render the thread with generated chart defaults. Disable writes
                // for this mount so unread edits cannot be overwritten.
                onError?.(String((error as Error)?.message||error));
            }
        }
        const {native,view:projection}=projectConversationForView(sessions,sessionId,{...options,exposeBranchEvents: !!onBranch});
        nativeThreadMetadata.clear();
        for(const anchor of projection.eventAnchors||[]){
            const node=nativeThreadMetadata.get(anchor.viewNodeId)||{};
            node.eventAnchors=[...(node.eventAnchors||[]),anchor];nativeThreadMetadata.set(anchor.viewNodeId,node);
        }
        for(const branch of projection.branchAnchors||[]){
            const id=branch.source.viewNodeId,node=nativeThreadMetadata.get(id)||{};
            const target={sessionId:branch.sessionId,sourceSessionId:branch.source.sessionId,seq:branch.source.seq,kind:branch.source.kind,
                artifactId:branch.source.artifactId,referenceEligibility:branch.source.referenceEligibility,forkEligibility:branch.source.forkEligibility};
            node.branchTargets=[...(node.branchTargets||[]),target];nativeThreadMetadata.set(id,node);
        }
        for (const session of sessions) {
            if (!session.loadOlder) continue;
            const target = projection.textTurns.find(turn => turn.prompt && turn.id.startsWith(`dsh:${session.sessionId}:turn:`));
            if (!target) continue;
            const node = nativeThreadMetadata.get(target.id) || {};
            node.loadOlder = session.loadOlder;
            nativeThreadMetadata.set(target.id, node);
        }
        for(const chart of native.charts)chartBoundaries.set(`dsh:${chart.id}:chart`,{sessionId:chart.id.split(':chart:')[0],atSeq:chart.createdAt});
        const apply=(key:string,value:unknown,action:()=>void)=>{
            const fingerprint=JSON.stringify(value);
            if(applied.get(key)===fingerprint)return;
            action();
            applied.set(key,fingerprint);
        };
        let newest: { seq: number; target: NonNullable<FocusedId> } | undefined;
        const reveal = (seq: number, target: NonNullable<FocusedId>, sourceId?: string) => {
            const active = options.activeSessionId ?? sessionId;
            const identity = target.type === 'chart' ? target.chartId : target.type === 'table' ? target.tableId
                : target.type === 'report' ? target.reportId : target.type === 'file' ? target.fileName : '';
            if (!(sourceId ?? identity).startsWith(`dsh:${active}:`)) return;
            if (!newest || seq >= newest.seq) newest = {seq, target};
        };
        applying=true;
        try{
        for(const turn of projection.textTurns)if(!localStorage.getItem('sina:hidden-reply:'+turn.id))apply(turn.id,turn,()=>surfaceStore.dispatch(dfActions.addTextTurn(turn)));
        for(const table of projection.tables){
            const source=native.charts.find((chart:{id:string})=>table.id===`dsh:${chart.id}:table`);
            const version=table.nativeDatasetVersion??source?.artifact?.dataset?.version;
            if(version&&boundVersions.get(table.virtual.tableId)!==version){
                try {
                    const response=await transport('/api/sina-native/bind-table',{
                        method:'POST',headers:{'Content-Type':'application/json','X-Sina-View-Id':sessionId},
                        body:JSON.stringify({name:table.virtual.tableId,version}),
                    });
                    const result=await response.json();
                    if(!response.ok||result.status!=='success')throw new Error(result.error?.message||'Could not bind chart data.');
                    if(Number.isSafeInteger(result.data?.revision))chartEditRevision=result.data.revision;
                    boundVersions.set(table.virtual.tableId,version);
                } catch(error) {
                    onError?.(String((error as Error)?.message||error));
                    continue;
                }
            }
            if(!version)table.virtual.rowCount=table.rows.length;
            apply(table.id,table,()=>{
                surfaceStore.dispatch(dfActions.addTableToStore(table));
                if(table.nativeDatasetVersion) reveal(table.createdAt ?? 0, {type:'table',tableId:table.id});
            });
        }
        for(const chart of projection.charts)if(applied.has(chart.tableRef)&&!applied.has(chart.id))apply(chart.id,chart,()=>{
            surfaceStore.dispatch(dfActions.addChart({...chart,...chartEdits[chart.id],id:chart.id,tableRef:chart.tableRef}));
            reveal(chartBoundaries.get(chart.id)?.atSeq ?? 0, {type:'chart',chartId:chart.id});
        });
        for(const app of projection.apps)apply(app.id,app,()=>{
            surfaceStore.dispatch(dfActions.upsertFileNode(app));
            reveal(app.createdAt, {type:'file',fileName:app.path}, app.id);
        });
        for(const report of projection.reports)if(!applied.has(report.id))apply(report.id,report,()=>{
            surfaceStore.dispatch(dfActions.saveGeneratedReport(report));
            reveal(report.createdAt, {type:'report',reportId:report.id});
        });
        if(newest && !dfSelectors.selectCanvasTarget(surfaceStore.getState())){
            surfaceStore.dispatch(dfActions.setFocused(newest.target));
            surfaceStore.dispatch(dfActions.syncCanvasTab(newest.target));
        }
        }finally{applying=false;}
        if(saveTimer)clearTimeout(saveTimer);
        saveTimer=setTimeout(saveChartEdits,300);
        setPageStore(surfaceStore);
    };
    const syncDshConversation=(sessionId:string,sessions:DshSessionBranch[],options:ConversationOptions={})=>{
        syncQueue=syncQueue.catch(()=>{}).then(()=>applyDshConversation(sessionId,sessions,options));
        return syncQueue;
    };
    const branchFromChart=onBranch?async(chartId:string)=>{
        const source=chartBoundaries.get(chartId);
        if(!source||!Number.isSafeInteger(source.atSeq))throw new Error('This result has no native DSH branch point.');
        await onBranch(source);
    }:undefined;
    const cache=createCache({key:'sina-approved',container:container.getRootNode() as ShadowRoot});
    const setTheme=(value:{colorScheme:string;palette?:Record<string,string>;fontFamily?:string})=>{
        (globalThis as any).__SINA_NATIVE_THEME__=value;
        setNativeLook(chatOnly?'dark':value.colorScheme==='dark'?'dark':'soft');
        window.dispatchEvent(new Event('sina-native-theme'));
    };
    setTheme(theme);
    root.render(<CacheProvider value={cache}><Provider store={surfaceStore}><NativeEventForkContext.Provider value={onBranch ? async source => {
        try { await onBranch(source); }
        catch (error) { onError?.(String((error as Error)?.message || error)); }
    } : undefined}><NativeThreadControlsContext.Provider value={threadControls}><NativeThreadMetadataContext.Provider value={nativeThreadMetadata}><NativeChatActionsContext.Provider value={{branchFromChart,openThreadChat:onOpenChat}}><ConnectedDatasetContext.Provider value={connected}><AppFC chatOnly={chatOnly} dataOnly={!chatOnly} /></ConnectedDatasetContext.Provider></NativeChatActionsContext.Provider></NativeThreadMetadataContext.Provider></NativeThreadControlsContext.Provider></NativeEventForkContext.Provider></Provider></CacheProvider>);
    return{setTheme,syncDshConversation,dispose(){if(saveTimer)clearTimeout(saveTimer);saveChartEdits();unsubscribe();root.unmount();removeTransport();cache.sheet.flush();}};
}

export function mountSina(container:HTMLElement,transport:SinaTransport,theme:{colorScheme:string},dataViewId:string,connected?:ConnectedDatasetSource){
    return mountSinaSurface(container,transport,theme,false,dataViewId,undefined,undefined,undefined,connected);
}

export function mountSinaChat(container:HTMLElement,transport:SinaTransport,theme:{colorScheme:string},onBranch:(source:{sessionId:string;atSeq:number})=>Promise<void>,onError:(message:string)=>void,onOpenChat:(nodeIds:string[])=>void,threadControls?:NativeThreadControls){
    return mountSinaSurface(container,transport,theme,true,undefined,onBranch,onError,onOpenChat,undefined,threadControls);
}
