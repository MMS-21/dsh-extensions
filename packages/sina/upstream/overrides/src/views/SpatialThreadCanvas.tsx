import React from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Menu, MenuItem, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import CenterFocusStrongIcon from '@mui/icons-material/CenterFocusStrong';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import { arrangeSpatialThreads, clampSpatialZoom, semanticZoomLevel } from '@sina/spatial-thread-layout';
import './spatial-thread-canvas.scss';

type BranchOrigin={id:string;viewNodeId:string;kind:string;seq:number};
export type SpatialThreadItem={id:string;parentId?:string;nodeIds:string[];source?:BranchOrigin;title:string;summary:string;content:React.ReactNode;initiallyOpen?:boolean;onSelect?:()=>void};
const CARD_WIDTH=360;
const CARD_HEIGHT=280;
const MAX_THREADS=50;
const WALKTHROUGH_STEPS=[
    {title:'Branch at an exact boundary',body:'A qualified native branch can inherit one verified message or artifact event. A visual card can contain later events, so its source label identifies the exact boundary. Branch controls remain absent until the host can authorize and recover the native operation.'},
    {title:'Pin exact references',body:'With qualified reference support, a pin identifies an exact native event or versioned artifact. Reference mutation is currently unavailable; a metadata pin would never silently add evidence to a future prompt.'},
    {title:'Synthesize independently',body:'A qualified synthesis uses selected sources in a separate native session; it is not a multi-parent branch. The guide creates no session, and native creation or execution remains gated on host support.'},
    {title:'Check latest work',body:'Latest work requires authoritative native activity ordering. Its control remains omitted while that service is unverified. Incomplete histories or tied candidates stay ambiguous; selection and canvas navigation do not change the result.'},
    {title:'Inspect without rerouting',body:'Select a card and open its details to inspect the existing Data Formulator content. Revealing a card never changes the native composer destination or starts work.'},
];

export function SpatialThreadCanvas({items}:{items:SpatialThreadItem[]}){
    const visible=items.slice(0,MAX_THREADS);
    const origins=[...new Map(visible.flatMap(item=>item.source?[[item.source.id,item.source] as const]:[])).values()];
    const initial=React.useMemo(()=>arrangeSpatialThreads(visible),[visible.map(item=>`${item.id}:${item.parentId||''}`).join('|')]);
    const [positions,setPositions]=React.useState<Record<string,{x:number;y:number}>>(initial);
    const [zoom,setZoom]=React.useState(1);
    const [pan,setPan]=React.useState({x:0,y:0});
    const [selected,setSelected]=React.useState<string[]>(()=>items.filter(item=>item.initiallyOpen).map(item=>item.id));
    const [inspectorId,setInspectorId]=React.useState<string>();
    const [moveMode,setMoveMode]=React.useState(false);
    const [viewport,setViewport]=React.useState({width:0,height:0});
    const [optionsAnchor,setOptionsAnchor]=React.useState<HTMLElement|null>(null);
    const [walkthroughStep,setWalkthroughStep]=React.useState<number|null>(null);
    const viewportRef=React.useRef<HTMLDivElement>(null);
    const layerRef=React.useRef<HTMLDivElement>(null);
    const [anchorPaths,setAnchorPaths]=React.useState<string[]>([]);
    const panStart=React.useRef<{x:number;y:number;panX:number;panY:number}>();
    const dragStart=React.useRef<{ids:string[];x:number;y:number;positions:Record<string,{x:number;y:number}>}>();
    const pendingPointer=React.useRef<{x:number;y:number}>();
    const frame=React.useRef<number>();
    const level=semanticZoomLevel(zoom);
    const inspector=visible.find(item=>item.id===inspectorId);
    const maxX=Math.max(0,...Object.values(positions).map(point=>point.x))+CARD_WIDTH;
    const maxY=Math.max(0,...Object.values(positions).map(point=>point.y))+CARD_HEIGHT;

    React.useEffect(()=>setPositions(current=>{
        const next={...current};
        for(const [id,point]of Object.entries(initial))if(!next[id])next[id]=point;
        for(const id of Object.keys(next))if(!visible.some(item=>item.id===id))delete next[id];
        return next;
    }),[initial,visible.map(item=>item.id).join('|')]);
    React.useEffect(()=>{
        const element=viewportRef.current;if(!element)return;
        const observer=new ResizeObserver(entries=>{const rect=entries[0]?.contentRect;if(rect)setViewport({width:rect.width,height:rect.height});});
        observer.observe(element);return()=>observer.disconnect();
    },[]);
    React.useEffect(()=>()=>{if(frame.current!==undefined)cancelAnimationFrame(frame.current);},[]);

    React.useLayoutEffect(()=>{
        const layer=layerRef.current;
        if(!layer)return;
        const measure=()=>{
            const bounds=layer.getBoundingClientRect();
            const paths:string[]=[];
            const anchors=new Map(Array.from(layer.querySelectorAll<HTMLElement>('[data-spatial-origin]'))
                .map(element=>[element.dataset.spatialOrigin,element]));
            for(const target of layer.querySelectorAll<HTMLElement>('[data-spatial-origin-link]')){
                const source=anchors.get(target.dataset.spatialOriginLink);
                if(!source||!source.getClientRects().length||!target.getClientRects().length)continue;
                const a=source.getBoundingClientRect(),b=target.getBoundingClientRect();
                const x=(a.right-bounds.left)/zoom,y=(a.top+a.height/2-bounds.top)/zoom;
                const endX=(b.left-bounds.left)/zoom,endY=(b.top+b.height/2-bounds.top)/zoom;
                paths.push(`M ${x} ${y} C ${x+40} ${y}, ${endX-40} ${endY}, ${endX} ${endY}`);
            }
            setAnchorPaths(previous=>previous.join('|')===paths.join('|')?previous:paths);
        };
        measure();
        const observer=new MutationObserver(records=>{
            if(records.some(record=>!(record.target instanceof Element&&record.target.closest('.sina-spatial-edges'))))measure();
        });
        observer.observe(layer,{subtree:true,childList:true,attributes:true});
        layer.addEventListener('scroll',measure,true);
        window.addEventListener('resize',measure);
        return ()=>{observer.disconnect();layer.removeEventListener('scroll',measure,true);window.removeEventListener('resize',measure);};
    },[positions,zoom,selected,inspectorId,items]);

    const fit=()=>{
        if(!viewport.width||!viewport.height)return;
        const scale=clampSpatialZoom(Math.min((viewport.width-48)/Math.max(maxX,1),(viewport.height-86)/Math.max(maxY,1)));
        setZoom(scale);setPan({x:(viewport.width-maxX*scale)/2,y:62+(viewport.height-86-maxY*scale)/2});
    };
    const reset=()=>{setPositions(initial);setPan({x:0,y:0});setZoom(1);setMoveMode(false);};
    const move=(ids:string[],dx:number,dy:number)=>setPositions(current=>{
        const next={...current};for(const id of ids)next[id]={x:Math.max(24,(current[id]?.x||0)+dx),y:Math.max(24,(current[id]?.y||0)+dy)};return next;
    });
    const selectThread=(id:string,additive=false)=>{
        setSelected(current=>additive?(current.includes(id)?current:[...current,id]):[id]);
        visible.find(item=>item.id===id)?.onSelect?.();
    };
    const onKeyDown=(event:React.KeyboardEvent)=>{
        if(event.target instanceof HTMLElement&&(/^(INPUT|TEXTAREA)$/.test(event.target.tagName)||event.target.isContentEditable))return;
        if(event.key==='Escape'){if(inspectorId)setInspectorId(undefined);else{setSelected([]);setMoveMode(false);}event.preventDefault();return;}
        if(event.key==='+'||event.key==='='){setZoom(value=>clampSpatialZoom(value+0.1));event.preventDefault();}
        else if(event.key==='-'){setZoom(value=>clampSpatialZoom(value-0.1));event.preventDefault();}
        else if(event.key==='0'){fit();event.preventDefault();}
        else if(moveMode&&selected.length&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){
            const step=event.shiftKey?32:8;const dx=event.key==='ArrowLeft'?-step:event.key==='ArrowRight'?step:0;const dy=event.key==='ArrowUp'?-step:event.key==='ArrowDown'?step:0;
            move(selected,dx,dy);event.preventDefault();
        }
    };
    const applyPointer=(point:{x:number;y:number})=>{
        if(panStart.current){setPan({x:panStart.current.panX+point.x-panStart.current.x,y:panStart.current.panY+point.y-panStart.current.y});return;}
        const drag=dragStart.current;if(drag)setPositions(current=>{
            const next={...current},dx=point.x-drag.x,dy=point.y-drag.y;
            for(const id of drag.ids){const start=drag.positions[id]||{x:24,y:24};next[id]={x:Math.max(24,start.x+dx),y:Math.max(24,start.y+dy)};}
            return next;
        });
    };
    const onPointerMove=(event:React.PointerEvent)=>{
        pendingPointer.current={x:event.clientX,y:event.clientY};
        if(frame.current===undefined)frame.current=requestAnimationFrame(()=>{frame.current=undefined;const point=pendingPointer.current;if(point)applyPointer(point);});
    };
    const onPointerUp=(event:React.PointerEvent)=>{
        pendingPointer.current={x:event.clientX,y:event.clientY};
        if(frame.current!==undefined){cancelAnimationFrame(frame.current);frame.current=undefined;}
        if(pendingPointer.current)applyPointer(pendingPointer.current);
        pendingPointer.current=undefined;
        panStart.current=undefined;dragStart.current=undefined;
        if(viewportRef.current?.hasPointerCapture(event.pointerId))viewportRef.current.releasePointerCapture(event.pointerId);
    };
    const transform=`translate(${pan.x}px, ${pan.y}px) scale(${zoom})`;
    const layerWidth=Math.max(viewport.width,(maxX+48)*zoom),layerHeight=Math.max(viewport.height,(maxY+86)*zoom);
    return <Box className="sina-spatial-canvas" data-spatial-zoom={level} onKeyDown={onKeyDown}>
        <Box className="sina-spatial-toolbar" role="toolbar" aria-label="Spatial thread controls">
            <IconButton size="small" aria-label="Zoom out" onClick={()=>setZoom(value=>clampSpatialZoom(value-0.1))}><RemoveIcon fontSize="small"/></IconButton>
            <Typography variant="caption" aria-live="polite">{Math.round(zoom*100)}%</Typography>
            <IconButton size="small" aria-label="Zoom in" onClick={()=>setZoom(value=>clampSpatialZoom(value+0.1))}><AddIcon fontSize="small"/></IconButton>
            <IconButton size="small" aria-label="Fit all threads" onClick={fit}><CenterFocusStrongIcon fontSize="small"/></IconButton>
            {!!selected.length&&<><Button size="small" onClick={()=>setMoveMode(value=>!value)} aria-pressed={moveMode}>{moveMode?'Finish moving':`Move selected (${selected.length})`}</Button>
                <Button size="small" onClick={reset}>Reset layout</Button></>}
            <IconButton size="small" aria-label="Spatial canvas options" aria-haspopup="menu" onClick={event=>setOptionsAnchor(event.currentTarget)}><MoreHorizIcon fontSize="small"/></IconButton>
        </Box>
        <Menu anchorEl={optionsAnchor} open={Boolean(optionsAnchor)} onClose={()=>setOptionsAnchor(null)}>
            <MenuItem onClick={()=>{setOptionsAnchor(null);setWalkthroughStep(0);}}>Five-step canvas guide</MenuItem>
            <MenuItem disabled>Branch (native host support unavailable)</MenuItem>
            <MenuItem disabled>Pin reference (native host support unavailable)</MenuItem>
            <MenuItem disabled>Synthesize (native host support unavailable)</MenuItem>
            <MenuItem disabled>Latest work (native activity service unavailable)</MenuItem>
        </Menu>
        <Dialog open={walkthroughStep!==null} onClose={()=>setWalkthroughStep(null)} aria-labelledby="sina-spatial-guide-title" aria-describedby="sina-spatial-guide-description">
            {walkthroughStep!==null&&<>
                <DialogTitle id="sina-spatial-guide-title">{WALKTHROUGH_STEPS[walkthroughStep].title} · {walkthroughStep+1} of {WALKTHROUGH_STEPS.length}</DialogTitle>
                <DialogContent id="sina-spatial-guide-description">{WALKTHROUGH_STEPS[walkthroughStep].body}</DialogContent>
                <DialogActions>
                    <Button onClick={()=>setWalkthroughStep(null)}>Skip guide</Button>
                    {walkthroughStep>0&&<Button onClick={()=>setWalkthroughStep(step=>step===null?null:step-1)}>Back</Button>}
                    <Button variant="contained" onClick={()=>setWalkthroughStep(step=>step===null||step===WALKTHROUGH_STEPS.length-1?null:step+1)}>
                        {walkthroughStep===WALKTHROUGH_STEPS.length-1?'Finish':'Next'}
                    </Button>
                </DialogActions>
            </>}
        </Dialog>
        <Box ref={viewportRef} className="sina-spatial-viewport" tabIndex={0} role="region" aria-label="Spatial conversation canvas"
            onPointerDown={event=>{const target=event.target as HTMLElement;if(target.closest('.sina-spatial-card,.sina-spatial-toolbar'))return;
                panStart.current={x:event.clientX,y:event.clientY,panX:pan.x,panY:pan.y};viewportRef.current?.setPointerCapture(event.pointerId);}}
            onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
            <Box className="sina-spatial-surface" style={{width:layerWidth,height:layerHeight}}>
                {visible.length===0&&<Box className="sina-spatial-empty" role="status">No conversation content to arrange yet.</Box>}
                <Box ref={layerRef} className="sina-spatial-layer" style={{transform}}>
                    <svg className="sina-spatial-edges" width={maxX+CARD_WIDTH} height={maxY+CARD_HEIGHT} aria-hidden="true">
                        {anchorPaths.map((path,index)=><path key={index} d={path} className="sina-spatial-ancestry"/>)}
                    </svg>
                    {visible.map(item=>{const point=positions[item.id]||{x:24,y:24};const focused=selected.includes(item.id);return <Box key={item.id} className={`sina-spatial-card${focused?' is-selected':''}`}
                        data-spatial-thread={item.id} data-parent-thread={item.parentId||undefined} data-selected={focused||undefined} tabIndex={0} role="group" aria-selected={focused} aria-label={`${item.title}. ${item.summary}`}
                        style={{left:point.x,top:point.y,width:CARD_WIDTH,minHeight:CARD_HEIGHT}}
                        onFocus={()=>{setSelected(current=>current.includes(item.id)?current:[item.id]);item.onSelect?.();}}
                        onClick={event=>selectThread(item.id,event.shiftKey)}
                        onKeyDown={event=>{if(event.target!==event.currentTarget)return;if(event.key==='Enter'){selectThread(item.id,event.shiftKey);setInspectorId(item.id);event.preventDefault();}else if(event.key===' '){selectThread(item.id,event.shiftKey);event.preventDefault();}}}
                        onPointerDown={event=>{event.stopPropagation();const target=event.target as HTMLElement;
                            if(event.shiftKey)selectThread(item.id,true);
                            if(!moveMode||!target.closest('.sina-spatial-card-heading'))return;
                            const ids=event.shiftKey?(selected.includes(item.id)?selected:[...selected,item.id]):selected.includes(item.id)?selected:[item.id];
                            if(!event.shiftKey&&!selected.includes(item.id))setSelected([item.id]);
                            const startPositions=Object.fromEntries(ids.map(id=>[id,positions[id]||{x:24,y:24}]));
                            dragStart.current={ids,x:event.clientX,y:event.clientY,positions:startPositions};viewportRef.current?.setPointerCapture(event.pointerId);}}>
                        <Box className="sina-spatial-card-heading"><Typography variant="subtitle2" noWrap>{item.title}</Typography>
                            {item.parentId&&<Typography variant="caption">Branch</Typography>}</Box>
                        <Box className="sina-spatial-origins">
                            {item.source&&<span data-spatial-origin-link={item.source.id}>From {item.source.kind} · event {item.source.seq}</span>}
                            {origins.filter(origin=>item.nodeIds.includes(origin.viewNodeId)).map(origin=>
                                <span key={origin.id} data-spatial-origin={origin.id}>{origin.kind} · event {origin.seq}</span>)}
                        </Box>
                        {level==='overview'?<Typography variant="caption">Conversation thread</Typography>
                            :level==='compact'||!focused||inspectorId===item.id?<Typography variant="body2" className="sina-spatial-summary">{item.summary}</Typography>
                            :<Box className="sina-spatial-content">{item.content}</Box>}
                    </Box>;})}
                </Box>
            </Box>
        </Box>
        {inspector&&<Box className="sina-spatial-inspector" role="region" aria-label={`Thread details: ${inspector.title}`}>
            <Box className="sina-spatial-inspector-heading"><Typography variant="subtitle2" noWrap>{inspector.title}</Typography>
                <Button size="small" sx={{minHeight:32}} onClick={()=>setInspectorId(undefined)}>Close details</Button></Box>
            <Box className="sina-spatial-inspector-content">{inspector.content}</Box>
        </Box>}
        {items.length>MAX_THREADS&&<Box role="status" className="sina-spatial-limit">Showing the first {MAX_THREADS} entries. Use the native session list for the rest.</Box>}
    </Box>;
}
