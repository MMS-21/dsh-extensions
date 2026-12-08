export const SPATIAL_ZOOM_MIN=0.25;
export const SPATIAL_ZOOM_MAX=1.6;

export function clampSpatialZoom(value){
  if(!Number.isFinite(value))return 1;
  return Math.max(SPATIAL_ZOOM_MIN,Math.min(SPATIAL_ZOOM_MAX,value));
}

export function semanticZoomLevel(zoom){
  const value=clampSpatialZoom(zoom);
  return value<0.5?'overview':value<0.8?'compact':'full';
}

/** Deterministic first layout from explicit parent edges; never uses activity timestamps. */
export function arrangeSpatialThreads(items,{columnGap=420,rowGap=300,padding=32}={}){
  if(!Array.isArray(items)||!Number.isFinite(columnGap)||!Number.isFinite(rowGap)||!Number.isFinite(padding))throw new TypeError('Valid spatial thread descriptors are required.');
  const byId=new Map();
  for(const item of items){
    if(!item||typeof item.id!=='string'||!item.id||byId.has(item.id))throw new Error('Spatial thread IDs must be unique.');
    byId.set(item.id,item);
  }
  const depths=new Map(),visiting=new Set();
  const depth=id=>{
    if(depths.has(id))return depths.get(id);
    if(visiting.has(id))throw new Error('Cycle in spatial thread ancestry.');
    visiting.add(id);
    const parent=byId.get(id).parentId;
    const value=parent&&byId.has(parent)?depth(parent)+1:0;
    visiting.delete(id);depths.set(id,value);return value;
  };
  const rows=new Map(),positions={};
  for(const item of items){
    const column=depth(item.id),row=rows.get(column)||0;rows.set(column,row+1);
    positions[item.id]={x:padding+column*columnGap,y:padding+row*rowGap};
  }
  return positions;
}

export function spatialAncestryEdges(items){
  const known=new Set(items.map(item=>item.id));
  return items.filter(item=>item.parentId&&known.has(item.parentId)).map(item=>({from:item.parentId,to:item.id,kind:'ancestry'}));
}
