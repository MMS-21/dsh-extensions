/** Native model routes only: no provider configuration or credentials in the view. */
export function createNativeModelSelection(service){
 let state={models:[],selected:null,available:false,phase:'loading',error:''};const listeners=new Set();
 const update=patch=>{state={...state,...patch};for(const listener of listeners)listener();};
 const key=route=>JSON.stringify([route?.provider,route?.model]);
 return{
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},getSnapshot:()=>state,
  async refresh(){
   try{
    const reply=await service.modelCatalog();if(!reply?.ok)throw new Error(reply?.error?.message||'Could not load DSH models.');
    const catalog=reply.value;
    const models=(catalog.groups||[]).flatMap(group=>(group.models||[]).map(model=>({route:{provider:group.id,model:model.id},label:`${group.name||group.label||group.id} · ${model.name||model.label||model.id}`})));
    const selected=state.selected?models.find(item=>key(item.route)===key(state.selected))?.route||null:models.find(item=>key(item.route)===key(catalog.default))?.route||null;
    update({models,selected,available:models.length>0,phase:models.length?'ready':'unavailable',error:models.length?'':'No models are configured in DSH. Add one in DSH Settings → Models.'});
   }catch(error){update({available:false,phase:'unavailable',error:String(error.message||error)});}
  },
  select(value){const model=state.models.find(item=>key(item.route)===value);if(!model)throw new Error('This model is not available in DSH.');if(['preparing','running'].includes(state.phase))throw new Error('Wait for the current analysis before changing its model.');update({selected:model.route,error:''});},
  capture(){if(!state.available||!state.selected)throw new Error(state.error||'Choose a DSH model before sending your question.');return{...state.selected};},
  operation(value){update({phase:value.phase,error:value.error||''});},
 };
}
