import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { arrangeSpatialThreads, clampSpatialZoom, semanticZoomLevel, spatialAncestryEdges } from '../native/spatial-thread-layout.mjs';

test('spatial layout uses explicit ancestry and stable input order, never activity recency', () => {
  const items=[{id:'root'},{id:'branch-a',parentId:'root',createdAt:999},{id:'branch-b',parentId:'root',createdAt:1}];
  const positions=arrangeSpatialThreads(items);
  assert.deepEqual(positions,{root:{x:32,y:32},'branch-a':{x:452,y:32},'branch-b':{x:452,y:332}});
  assert.deepEqual(spatialAncestryEdges(items),[{from:'root',to:'branch-a',kind:'ancestry'},{from:'root',to:'branch-b',kind:'ancestry'}]);
});

test('spatial layout rejects duplicate IDs and ancestry cycles', () => {
  assert.throws(()=>arrangeSpatialThreads([{id:'same'},{id:'same'}]),/unique/);
  assert.throws(()=>arrangeSpatialThreads([{id:'a',parentId:'b'},{id:'b',parentId:'a'}]),/Cycle/);
});

test('semantic zoom clamps scale and selects overview, compact and full rendering bands', () => {
  assert.equal(clampSpatialZoom(-1),0.25);
  assert.equal(clampSpatialZoom(3),1.6);
  assert.equal(semanticZoomLevel(0.49),'overview');
  assert.equal(semanticZoomLevel(0.5),'compact');
  assert.equal(semanticZoomLevel(0.8),'full');
});

test('layout handles the required bounded fifty-thread fixture', () => {
  const items=Array.from({length:50},(_,index)=>({id:`thread-${index}`,...(index?{parentId:`thread-${Math.floor((index-1)/3)}`}:{})}));
  const positions=arrangeSpatialThreads(items);
  assert.equal(Object.keys(positions).length,50);
  assert.equal(spatialAncestryEdges(items).length,49);
});

test('spatial canvas keeps thread-card content selected-only and coalesces pointer updates per frame', async()=>{
  const source=await readFile(new URL('../upstream/overrides/src/views/SpatialThreadCanvas.tsx',import.meta.url),'utf8');
  const workspace=await readFile(new URL('../upstream/overrides/src/sina/ChatWorkspace.tsx',import.meta.url),'utf8');
  assert.match(source,/requestAnimationFrame\(/);
  assert.match(source,/cancelAnimationFrame\(/);
  assert.match(source,/level==='compact'\|\|!focused/);
  assert.match(source,/aria-label="Spatial conversation canvas"/);
  assert.match(source,/event\.key==='Escape'/);
  assert.match(source,/event\.shiftKey\?32:8/);
  assert.match(source,/selectThread\(item\.id,event\.shiftKey\)/);
  assert.match(source,/move\(selected,dx,dy\)/);
  assert.match(source,/aria-selected=\{focused\}/);
  assert.match(source,/event\.target!==event\.currentTarget/);
  assert.match(source,/event\.target\.isContentEditable/);
  assert.match(source,/if\(!moveMode\|\|!target\.closest\('\.sina-spatial-card-heading'\)\)return/);
  assert.match(source,/onClick=\{reset\}>Reset layout/);
  assert.match(source,/const reset=\(\)=>\{setPositions\(initial\);setPan\(\{x:0,y:0\}\);setZoom\(1\);setMoveMode\(false\);\}/);
  assert.match(workspace,/const showThreads = !narrow \|\| !canvasOnly;/);
  assert.match(workspace,/const showCanvas = !narrow \|\| canvasOnly;/);
  assert.match(workspace,/const split = showThreads && showCanvas;/);
  assert.match(workspace,/gridTemplateColumns: split \? [^\n]+ : 'minmax\(0, 1fr\)'/);
  assert.match(workspace,/split && <Box role="separator"/);
  assert.match(workspace,/<Box data-sina-canvas sx=\{\{[^}]*display: showCanvas \? 'flex' : 'none'/);
  assert.match(source,/event\.key==='Enter'.*setInspectorId\(item\.id\)/);
  assert.match(source,/item\.onSelect\?\.\(\)/);
  const dataThread=await readFile(new URL('../upstream/overrides/src/views/DataThread.tsx',import.meta.url),'utf8');
  assert.match(dataThread,/nativeBranchSource\?:\{sessionId:string;seq:number;kind:string;viewNodeId\?:string\};[\s\S]*nativeEventAnchors\?:unknown\[\];[\s\S]*nativeHistoryWarnings\?:unknown\[\]/);
  assert.match(dataThread,/turnsWithNativeMetadata\.find\(turn=>turn\.nativeBranchSource\|\|turn\.nativeHistoryWarnings\?\.length\)[\s\S]*\?\?turnsWithNativeMetadata\.find\(turn=>turn\.nativeEventAnchors\?\.length\)/);
  assert.match(source,/sina-spatial-inspector/);
  assert.match(source,/if\(inspectorId\)setInspectorId\(undefined\)/);
  const styles=await readFile(new URL('../upstream/overrides/src/views/spatial-thread-canvas.scss',import.meta.url),'utf8');
  assert.match(styles,/\.sina-spatial-inspector/);
  assert.match(styles,/color:\s*#f1f4f3/);
  const cardStyles=styles.match(/\.sina-spatial-card\s*\{([^}]*)\}/)?.[1]||'';
  assert.match(cardStyles,/background:\s*transparent/);
  assert.match(cardStyles,/border:\s*0/);
  assert.match(styles,/\.sina-spatial-card\.is-selected \.sina-spatial-card-heading \{[^}]*text-decoration:\s*underline/s);
  assert.match(styles,/\.sina-spatial-card:focus-visible \.sina-spatial-card-heading \{[^}]*outline:\s*2px solid/s);
});

test('spatial canvas exposes a dismissible, non-executing five-step guide from its options menu', async()=>{
  const source=await readFile(new URL('../upstream/overrides/src/views/SpatialThreadCanvas.tsx',import.meta.url),'utf8');
  assert.match(source,/aria-label="Spatial canvas options"/);
  assert.match(source,/Five-step canvas guide/);
  for(const unavailable of [
    'Branch (native host support unavailable)',
    'Pin reference (native host support unavailable)',
    'Synthesize (native host support unavailable)',
    'Latest work (native activity service unavailable)',
  ]) assert.ok(source.includes(`<MenuItem disabled>${unavailable}</MenuItem>`));
  assert.match(source,/<Dialog open=\{walkthroughStep!==null\} onClose=\{\(\)=>setWalkthroughStep\(null\)\}/);
  assert.match(source,/title:'Branch at an exact boundary'/);
  assert.match(source,/title:'Pin exact references'/);
  assert.match(source,/title:'Synthesize independently'/);
  assert.match(source,/title:'Check latest work'/);
  assert.match(source,/title:'Inspect without rerouting'/);
  assert.match(source,/Skip guide/);
  assert.match(source,/walkthroughStep===WALKTHROUGH_STEPS\.length-1\?'Finish':'Next'/);
  assert.match(source,/onClick=\{event=>setOptionsAnchor\(event\.currentTarget\)\}/);
  assert.doesNotMatch(source,/WALKTHROUGH_STEPS[^;]*\.branchFromChart|WALKTHROUGH_STEPS[^;]*\.dispatch\(/s);
});
