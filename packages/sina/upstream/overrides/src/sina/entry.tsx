// Native host entry: the approved application components, not a replacement UI.
import React from 'react';
import {createRoot} from 'react-dom/client';
import {Provider} from 'react-redux';
import createCache from '@emotion/cache';
import {CacheProvider} from '@emotion/react';
import '../i18n';
import {AppFC} from '../app/App';
import store, {createNativeChatStore} from '../app/store';
import {dfActions} from '../app/dfSlice';
import {projectDshConversationTree} from '@sina/dsh-thread-projection';
import {toFormulatorProjection} from '@sina/dsh-formulator-projection';
import {NativeChatActionsContext} from './ChatWorkspace';
import {setPageStore} from '../app/utils';
import {installSinaTransport, type SinaTransport} from '../app/sinaTransport';
import {setNativeLook} from '../app/look/preference';
import '../index.css';

type DshSessionBranch = {sessionId:string;records:unknown[];parentSessionId?:string;atSeq?:number};
function mountSinaSurface(container:HTMLElement,transport:SinaTransport,theme:{colorScheme:string},chatOnly:boolean,dataViewId?:string,onBranch?:(source:{sessionId:string;atSeq:number})=>Promise<void>,onError?:(message:string)=>void,onOpenChat?:(nodeIds:string[])=>void){
    (globalThis as any).__SINA_NATIVE_STYLE__=container.style;
    (globalThis as any).__SINA_NATIVE_CONTAINER__=container;
    const root=createRoot(container);
    const removeTransport=installSinaTransport(transport);
    const surfaceStore=chatOnly?createNativeChatStore():store;
    setPageStore(surfaceStore);
    if(dataViewId){
        surfaceStore.dispatch(dfActions.setActiveWorkspace({id:dataViewId,displayName:'Connected data'}));
        surfaceStore.dispatch(dfActions.setDataSourceSidebarOpen(true));
    }
    const applied=new Map<string,string>();
    const boundVersions=new Map<string,string>();
    const chartBoundaries=new Map<string,{sessionId:string;atSeq:number}>();
    let chartEdits:Record<string,any>={},editsLoaded=false,applying=false,saveTimer:ReturnType<typeof setTimeout>|undefined;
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
            const response=await transport('/api/sina-native/chart-edits',{method:'POST',headers:{'Content-Type':'application/json','X-Sina-View-Id':boundSessionId!},body:JSON.stringify({charts})});
            const result=await response.json();
            if(!response.ok||result.status!=='success')throw new Error(result.error?.message||'Could not save chart edits.');
        }).catch(error=>{savedFingerprint='';onError?.(String((error as Error)?.message||error));});
    };
    const unsubscribe=surfaceStore.subscribe(()=>{
        if(!chatOnly||applying||!editsLoaded)return;
        if(saveTimer)clearTimeout(saveTimer);
        saveTimer=setTimeout(saveChartEdits,300);
    });
    const applyDshConversation=async(sessionId:string,sessions:DshSessionBranch[])=>{
        if(!chatOnly)throw new Error('Only the DSH chat surface accepts native conversation events.');
        if(boundSessionId&&boundSessionId!==sessionId)throw new Error('A chat surface cannot switch DSH sessions.');
        if(!boundSessionId){
            boundSessionId=sessionId;
            const response=await transport('/api/sina-native/chart-edits',{headers:{'X-Sina-View-Id':sessionId}});
            const result=await response.json();
            if(!response.ok||result.status!=='success')throw new Error(result.error?.message||'Could not load chart edits.');
            chartEdits=result.data?.charts||{};
            editsLoaded=true;
            savedFingerprint=JSON.stringify(nativeCharts());
            applying=true;
            surfaceStore.dispatch(dfActions.setActiveWorkspace({id:sessionId,displayName:'Sina'}));
            applying=false;
        }
        const native=projectDshConversationTree(sessions);
        for(const chart of native.charts)chartBoundaries.set(`dsh:${chart.id}:chart`,{sessionId:chart.id.split(':chart:')[0],atSeq:chart.createdAt});
        const projection=toFormulatorProjection(native,sessionId);
        const apply=(key:string,value:unknown,action:()=>void)=>{
            const fingerprint=JSON.stringify(value);
            if(applied.get(key)===fingerprint)return;
            applied.set(key,fingerprint);action();
        };
        applying=true;
        try{
        for(const turn of projection.textTurns)apply(turn.id,turn,()=>surfaceStore.dispatch(dfActions.addTextTurn(turn)));
        for(const table of projection.tables){
            const source=native.charts.find((chart:{id:string})=>table.id===`dsh:${chart.id}:table`);
            const version=source?.artifact?.dataset?.version;
            if(version&&boundVersions.get(table.virtual.tableId)!==version){
                const response=await transport('/api/sina-native/bind-table',{
                    method:'POST',headers:{'Content-Type':'application/json','X-Sina-View-Id':sessionId},
                    body:JSON.stringify({name:table.virtual.tableId,version}),
                });
                const result=await response.json();
                if(!response.ok||result.status!=='success')throw new Error(result.error?.message||'Could not bind chart data.');
                boundVersions.set(table.virtual.tableId,version);
            }
            if(!version)table.virtual.rowCount=table.rows.length;
            apply(table.id,table,()=>surfaceStore.dispatch(dfActions.addTableToStore(table)));
        }
        for(const chart of projection.charts)if(!applied.has(chart.id))apply(chart.id,chart,()=>{surfaceStore.dispatch(dfActions.addAndFocusChart({...chart,...chartEdits[chart.id],id:chart.id,tableRef:chart.tableRef}));surfaceStore.dispatch(dfActions.syncCanvasTab({type:'chart',chartId:chart.id}));});
        for(const report of projection.reports)if(!applied.has(report.id))apply(report.id,report,()=>{surfaceStore.dispatch(dfActions.saveGeneratedReport(report));surfaceStore.dispatch(dfActions.setFocused({type:'report',reportId:report.id}));surfaceStore.dispatch(dfActions.syncCanvasTab({type:'report',reportId:report.id}));});
        }finally{applying=false;}
        if(saveTimer)clearTimeout(saveTimer);
        saveTimer=setTimeout(saveChartEdits,300);
        setPageStore(surfaceStore);
    };
    const syncDshConversation=(sessionId:string,sessions:DshSessionBranch[])=>{
        syncQueue=syncQueue.catch(()=>{}).then(()=>applyDshConversation(sessionId,sessions));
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
    root.render(<CacheProvider value={cache}><Provider store={surfaceStore}><NativeChatActionsContext.Provider value={{branchFromChart,openThreadChat:onOpenChat}}><AppFC chatOnly={chatOnly} dataOnly={!chatOnly} /></NativeChatActionsContext.Provider></Provider></CacheProvider>);
    return{setTheme,syncDshConversation,dispose(){if(saveTimer)clearTimeout(saveTimer);saveChartEdits();unsubscribe();root.unmount();removeTransport();cache.sheet.flush();}};
}

export function mountSina(container:HTMLElement,transport:SinaTransport,theme:{colorScheme:string},dataViewId:string){
    return mountSinaSurface(container,transport,theme,false,dataViewId);
}

export function mountSinaChat(container:HTMLElement,transport:SinaTransport,theme:{colorScheme:string},onBranch:(source:{sessionId:string;atSeq:number})=>Promise<void>,onError:(message:string)=>void,onOpenChat:(nodeIds:string[])=>void){
    return mountSinaSurface(container,transport,theme,true,undefined,onBranch,onError,onOpenChat);
}
