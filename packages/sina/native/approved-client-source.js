window.__ModuleLoader__.load({id:'@local/dsh-sina',factory(require){
 const React=require('react'),h=React.createElement;
 // APPROVED HELPERS
 return{inject:['slots','layout','workspaces','sessions','uiConversation','uiWorkspace','remote','remote.session','connection','theme'],apply(ctx){
  const approved=require('@local/dsh-sina/approved');
  const unwrap=result=>{if(!result?.ok)throw new Error(result?.error?.message||'DSH request failed.');return result.value;};
  let mounted,host,workspaceId,activeView;
  const models=createNativeModelSelection(ctx.remote.session);
  void models.refresh();
  function readDshPalette(element){
   const styles=[element,document.body,document.documentElement].filter(Boolean).map(node=>getComputedStyle(node));
   const token=(names,property='color')=>{
    for(const name of names){
     if(!styles.some(style=>style.getPropertyValue(name).trim()))continue;
     const probe=document.createElement('span');probe.style.display='none';probe.style[property]=`var(${name})`;
     (element||document.body).appendChild(probe);
     const value=getComputedStyle(probe)[property];probe.remove();
     if(value&&value!=='transparent'&&value!=='rgba(0, 0, 0, 0)')return value;
    }
    return '';
   };
   return{palette:{background:token(['--dsw-alias-bg-layer-1','--dsw-alias-bg-base'],'backgroundColor'),surface:token(['--dsw-alias-bg-layer-2','--dsw-alias-bg-module-platform','--dsw-alias-bg-layer-1'],'backgroundColor'),text:token(['--dsw-alias-label-primary']),muted:token(['--dsw-alias-label-secondary']),border:token(['--dsw-alias-border-l2']),hover:token(['--dsw-alias-interactive-bg-hover'],'backgroundColor')},fontFamily:styles[0]?.fontFamily||styles[1]?.fontFamily};
  }
  const rpc=(method,args)=>ctx.connection.rpc.call('/api',`sina-native/${method}`,{args:{...args,workspaceId}}).then(unwrap);
  function resolveWorkspace(){
   if(workspaceId)return workspaceId;
   const workspaces=ctx.workspaces.list.getSnapshot().items||[];
   const current=Object.values(ctx.sessions.list.getSnapshot().byId||{}).find(row=>(row.retainedBy?.mainView||0)>0);
   const workspace=workspaces.find(item=>item.sessionIds.includes(current?.id))||workspaces[0];
   if(!workspace)throw new Error('Create a DSH workspace before opening Sina.');
   return workspaceId=workspace.workspaceId;
  }
  const bindings=new Map();
  const journal={get:id=>rpc('requestGet',{id}),put:operation=>rpc('requestPut',{operation})};
  const dataRequest=request=>{resolveWorkspace();return rpc('approved',{request});};
  const analytics=createApprovedTransport({service:ctx.remote.session,journal,onState:models.operation,
   async captureContext(body){
    const selectedModel=models.capture();
    resolveWorkspace();if(!activeView)throw new Error('Open an analytical session first.');
    let binding=bindings.get(activeView);
    if(!binding){
     const id=`approved-${activeView}`;const saved=await journal.get(id);
     if(saved?.phase==='accepted')binding={sessionId:saved.sessionId};
     else if(saved)throw new Error('Inspect the pending native session creation before retrying.');
     else{
      const candidate=crypto.randomUUID();
      const operation={id,workspaceId,phase:'prepared',sessionId:null,candidate};await journal.put(operation);
      const created=unwrap(await ctx.remote.session.create({workspaceId,sessionId:candidate,agentPreset:'sina-analytics'}));
      binding={sessionId:created.sessionId};await journal.put({...operation,phase:'accepted',sessionId:binding.sessionId});
     }
     bindings.set(activeView,binding);
    }
    const datasets=await dataRequest({path:'/api/sina-native/dataset-references',viewId:activeView});
    return{workspaceId,sessionId:binding.sessionId,requestId:crypto.randomUUID(),model:selectedModel,
     viewId:activeView,datasetReferences:datasets.references};
   },projectArtifact:createApprovedArtifactProjector({bindTable:(name,version,context)=>dataRequest({path:'/api/sina-native/bind-table',viewId:context.viewId,body:{name,version}})})});
  async function transport(input,init={}){
   const path=new URL(String(input),location.origin).pathname;
   if(/^\/api\/sina-approved\/assets\/demo_[a-z-]+\.zip$/.test(path)){
    const archive=await dataRequest({path:'/api/sina-native/example-archive',body:{name:path.split('/').at(-1)}});
    const binary=atob(archive.base64);return new Response(Uint8Array.from(binary,character=>character.charCodeAt(0)),{headers:{'Content-Type':'application/zip'}});
   }
   if(path.startsWith('/api/sina-approved/assets/')||path==='/demos/demos.yaml')return fetch(path==='/demos/demos.yaml'?'/api/sina-approved/assets/demos.yaml':path,init);
   const headers=new Headers(init.headers);activeView=headers.get('X-Sina-View-Id')||headers.get('X-Workspace-Id')||activeView;
   if(path.startsWith('/api/agent/'))return analytics(input,init);
   try{
    let body={},form;
    if(init.body instanceof FormData){
     const file=init.body.get('file'),raw=init.body.get('raw_data');form=Object.fromEntries([...init.body.entries()].filter(([,value])=>typeof value==='string'));
     if(raw instanceof Blob){
      const decoded=raw.stream().pipeThrough(new DecompressionStream('gzip'));
      form.rows=JSON.parse(await new Response(decoded).text());
     }
     if(file instanceof Blob){
      form.name=file.name;
      if(path==='/api/sessions/import')form.sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),value=>value.toString(16).padStart(2,'0')).join('');
      else form.text=await file.text();
     }
    }else if(typeof init.body==='string')body=JSON.parse(init.body);
    const data=await dataRequest({path,method:init.method||'GET',body,form,viewId:activeView});
    if(path==='/api/sessions/delete'){bindings.delete(body.id);if(activeView===body.id)activeView=null;}
    return Response.json({status:'success',data});
   }catch(error){return Response.json({status:'error',error:{code:'SINA_NATIVE_ADAPTER',message:String(error.message||error),retry:false}},{status:409});}
  }
  function Panel(){
   const ref=React.useRef();
   React.useEffect(()=>{
    if(!host){
     activeView=`connected-data-${resolveWorkspace()}`;
     host=document.createElement('div');host.style.cssText='height:100%;width:100%;min-height:0;min-width:0;overflow:hidden';
     const shadow=host.attachShadow({mode:'open'}),style=document.createElement('style');style.textContent=approved.css;
     const surface=document.createElement('div');surface.style.cssText='height:100%;width:100%;position:relative;isolation:isolate;overflow:hidden';shadow.append(style,surface);
     ref.current.append(host);
     mounted=approved.mountSina(surface,transport,{colorScheme:ctx.theme.getTheme().active.colorScheme,...readDshPalette(host)},activeView);
     bindDshTheme(ctx,mounted.setTheme,()=>readDshPalette(host));
    }
    ref.current.append(host);
    return()=>host.remove();
   },[]);
   return h('section',{style:{height:'100%',width:'100%',minHeight:0,overflow:'hidden'}},h('div',{ref,style:{height:'100%',position:'relative',minHeight:0,minWidth:0,overflow:'hidden'}}));
  }
  function ModelControl(){
   const state=React.useSyncExternalStore(models.subscribe,models.getSnapshot),busy=['preparing','running'].includes(state.phase);
   return h('div',{className:'sina-native-model',style:{display:'flex',alignItems:'center',gap:8,padding:'6px 12px',flexWrap:'wrap',background:'var(--dsw-alias-bg-base)',color:'var(--dsw-alias-label-primary)',font:'inherit'}},
    h('label',{htmlFor:'sina-native-model'},'DSH model'),
    h('select',{id:'sina-native-model','aria-label':'Sina model',disabled:busy,value:state.selected?JSON.stringify([state.selected.provider,state.selected.model]):'',onChange:event=>models.select(event.target.value),style:{maxWidth:'min(440px,60vw)',padding:'5px 8px',border:0,borderRadius:8,background:'var(--dsw-alias-bg-module-platform)',color:'inherit',font:'inherit'}},h('option',{value:'',disabled:true},state.phase==='loading'?'Loading DSH models…':'Choose a DSH model'),...state.models.map(item=>h('option',{key:JSON.stringify([item.route.provider,item.route.model]),value:JSON.stringify([item.route.provider,item.route.model])},item.label))),
    h('button',{type:'button',disabled:busy,onClick:()=>void models.refresh(),style:{border:0,borderRadius:8,padding:'5px 8px',background:'transparent',color:'inherit',cursor:'pointer'}},'Refresh models'),
    h('span',{role:state.error?'alert':'status',style:{fontSize:12,color:state.error?'var(--dsw-alias-status-error,var(--dsw-alias-label-primary))':'var(--dsw-alias-label-secondary)'}},state.error||(state.phase==='running'?'Running analysis with this model':state.phase==='preparing'?'Connecting to the native DSH session…':state.selected?'Uses your DSH provider connection':'Choose a model to start')));
  }
  const openedAsChat=new Set();
  function ReturnToSina({sessionId}){
   if(!openedAsChat.has(sessionId))return null;
   return h('button',{type:'button',title:'Back to Sina threads and canvas','aria-label':'Back to Sina threads and canvas',onMouseEnter:event=>{
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    event.currentTarget.querySelectorAll('svg path[data-row]').forEach((path,index)=>{
     path.getAnimations().forEach(animation=>animation.cancel());
     path.animate([{transform:'scaleX(1)'},{transform:'scaleX(.55)'},{transform:'scaleX(1)'}],{duration:500,delay:index*140,easing:'ease-in-out'});
    });
   },onClick:()=>{
    const binding=ctx.sessions.binding(sessionId),entry=ctx.slots.entries('conversation.session')[0];
    if(!binding||!entry)return;
    const store=ctx.slots.hostFace().storeOf(entry,{key:sessionId,ctx:binding.ctx});
    openedAsChat.delete(sessionId);
    store.actions.setView('sina');
    ctx.uiConversation.binding(sessionId).activate('sina');
   },style:{display:'inline-flex',alignItems:'center',justifyContent:'center',width:28,height:28,border:0,borderRadius:7,padding:0,background:'transparent',color:'var(--dsw-alias-label-primary)',cursor:'pointer'}},
    h('svg',{width:17,height:17,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},
     h('path',{d:'M8 5h13','data-row':true,style:{transformOrigin:'8px 5px'}}),h('path',{d:'M13 12h8','data-row':true,style:{transformOrigin:'13px 12px'}}),h('path',{d:'M13 19h8','data-row':true,style:{transformOrigin:'13px 19px'}}),
     h('path',{d:'M3 10a2 2 0 0 0 2 2h3'}),h('path',{d:'M3 5v12a2 2 0 0 0 2 2h3'})));
  }
  function SinaConversationView({sessionId}){
   const ref=React.useRef(null),[error,setError]=React.useState('');
   React.useEffect(()=>{
    if(!sessionId||!ref.current)return;
    activeView=sessionId;
    const node=document.createElement('div');node.style.cssText='height:100%;width:100%;min-height:0;min-width:0;overflow:hidden';
    const shadow=node.attachShadow({mode:'open'}),style=document.createElement('style');style.textContent=approved.css;
    const surface=document.createElement('div');surface.style.cssText='height:100%;width:100%;position:relative;overflow:hidden';
    shadow.append(style,surface);ref.current.append(node);
    const abort=new AbortController(),stops=[];
    let threadSessionIds=[sessionId];
    const branch=async source=>{
     const all=ctx.workspaces.list.getSnapshot().items||[];
     const owner=all.find(item=>item.sessionIds.includes(source.sessionId));
     if(!owner)throw new Error('The selected result is no longer in a DSH workspace.');
     workspaceId=owner.workspaceId;
     const saved=(await rpc('load',{})).analysis||{threads:[]};
     const threads=[...saved.threads];
     if(!threads.some(row=>row.sessionId===source.sessionId))threads.push({sessionId:source.sessionId,title:'Analysis'});
     // A fork has no replay-safe request ID. Never retry it automatically.
     const child=unwrap(await ctx.remote.session.fork({sessionId:source.sessionId,atSeq:source.atSeq}));
     threads.push({sessionId:child.sessionId,parentSessionId:source.sessionId,atSeq:source.atSeq,title:`Branch ${threads.length}`});
     try{await rpc('save',{analysis:{threads,activeSessionId:child.sessionId}});}
     catch(cause){throw new Error(`DSH created branch ${child.sessionId}, but Sina could not link it: ${String(cause?.message||cause)}. Open that session from the DSH sidebar; do not repeat the fork.`);}
     ctx.uiWorkspace.openSession(child.sessionId);
    };
    const openThreadChat=nodeIds=>{
     try{
      const target=threadSessionIds.find(id=>nodeIds.some(nodeId=>nodeId.startsWith(`dsh:${id}:`)))||sessionId;
      const binding=ctx.sessions.binding(target);
      const entry=ctx.slots.entries('conversation.session')[0];
      if(!binding||!entry)throw new Error('The selected DSH chat is unavailable.');
      const store=ctx.slots.hostFace().storeOf(entry,{key:target,ctx:binding.ctx});
      openedAsChat.add(target);
      store.actions.setView('chat');
      ctx.uiConversation.binding(target).activate('chat');
      ctx.uiWorkspace.openSession(target);
     }catch(cause){setError(String(cause?.message||cause));}
    };
    const view=approved.mountSinaChat(surface,transport,{colorScheme:'light',palette:{background:'rgba(255,255,255,0.001)',surface:'rgba(255,255,255,0.055)',text:'#f1f4f3',muted:'rgba(241,244,243,0.62)',border:'rgba(255,255,255,0.11)'}},branch,message=>setError(message),openThreadChat);
    const start=async()=>{
     const owner=(ctx.workspaces.list.getSnapshot().items||[]).find(item=>item.sessionIds.includes(sessionId));
     if(!owner)throw new Error('This DSH session has no workspace.');
     workspaceId=owner.workspaceId;
     const saved=(await rpc('load',{})).analysis;
     const threads=saved?.threads||[];
     let root=sessionId,ancestor=threads.find(row=>row.sessionId===sessionId);
     const seen=new Set();
     while(ancestor?.parentSessionId&&!seen.has(ancestor.sessionId)){
      seen.add(ancestor.sessionId);root=ancestor.parentSessionId;ancestor=threads.find(row=>row.sessionId===root);
     }
     const family=new Set([root]);
     for(let added=true;added;){added=false;for(const row of threads)if(row.parentSessionId&&family.has(row.parentSessionId)&&!family.has(row.sessionId)){family.add(row.sessionId);added=true;}}
     const rows=threads.filter(row=>family.has(row.sessionId));
     if(!rows.some(row=>row.sessionId===root))rows.unshift({sessionId:root,title:'Analysis'});
     threadSessionIds=rows.map(row=>row.sessionId);
     const snapshots=new Map();
     const sync=()=>{if(!abort.signal.aborted)Promise.resolve(view.syncDshConversation(root,rows.filter(row=>snapshots.has(row.sessionId)).map(row=>({...row,records:snapshots.get(row.sessionId)})))).catch(cause=>{if(!abort.signal.aborted)setError(String(cause?.message||cause));});};
     for(const row of rows){
      if(abort.signal.aborted)break;
      const reference=ctx.sessions.retain(row.sessionId,{source:'controllerOperation',signal:abort.signal});
      stops.push(()=>reference.release());
      const {session,eventSource}=await reference.ready;
      if(abort.signal.aborted)break;
      const update=()=>{snapshots.set(row.sessionId,eventSource.getSnapshot().entries);sync();};
      stops.push(eventSource.subscribe(update));update();
      while(!abort.signal.aborted&&session.getSnapshot().hasMore){await session.loadOlder();update();}
     }
    };
    start().catch(cause=>{if(!abort.signal.aborted)setError(String(cause?.message||cause));});
    return()=>{abort.abort();for(const stop of stops)stop();view.dispose();node.remove();};
   },[sessionId]);
   return h('section',{style:{height:'100%',width:'100%',minHeight:0,overflow:'hidden'}},
    error?h('div',{role:'alert',style:{padding:12,color:'var(--dsw-alias-status-error)'}},error):null,
    h('div',{ref,style:{height:'100%',width:'100%',minHeight:0}}));
  }
  ctx.slots.inject('conversation.view',()=>ctx.slots.register({name:'conversation.view',id:'sina',label:()=> 'Sina',inject:sessionId=>({sessionId})},SinaConversationView));
  ctx.slots.inject('conversation.session.header.actions',()=>ctx.slots.register({name:'conversation.session.header.actions',id:'sina-return',order:25,inject:sessionId=>({sessionId})},ReturnToSina));
  // Select the native view through DSH's own conversation store. This keeps
  // its composer and header, and never replaces or wraps the chat root.
  ctx.effect(()=>{
   const faces=new Map();
   const sync=()=>{
    const entry=ctx.slots.entries('conversation.session')[0];
    for(const [id,summary] of Object.entries(ctx.sessions.list.getSnapshot().byId||{})){
     if(!summary.retainedBy?.mainView)continue;
     const binding=ctx.sessions.binding(id);if(!binding||!entry)continue;
     if(!faces.has(id))faces.set(id,binding.session.projections.faceOf('agentPreset').subscribe(sync));
     const preset=binding.session.projections.faceOf('agentPreset').getSnapshot()??summary.projectionValues?.agentPreset;
     const store=ctx.slots.hostFace().storeOf(entry,{key:id,ctx:binding.ctx});
     const selected=store.getSnapshot().view;
     if(selected==='sina')openedAsChat.delete(id);
     const next=preset==='sina-analytics'&&!openedAsChat.has(id)?'sina':selected==='sina'?'chat':null;
     if(next&&next!==selected){store.actions.setView(next);ctx.uiConversation.binding(id).activate(next);}
    }
   };
   const offList=ctx.sessions.list.subscribe(sync),offSlot=ctx.slots.subscribe('conversation.session',sync);
   sync();return()=>{offList();offSlot();for(const off of faces.values())off();};
  });
  ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key:'sina'},Panel));
  function DataIcon(){return h('svg',{width:18,height:18,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.6,'aria-hidden':true},h('ellipse',{cx:12,cy:5,rx:8,ry:3}),h('path',{d:'M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0'}));}
  ctx.slots.inject('sidebar.panellist',()=>ctx.slots.register({name:'sidebar.panellist',id:'sina',order:15,label:()=> 'Connected data'},DataIcon));
  ctx.effect(()=>()=>{mounted?.dispose();host?.remove();});
 }};
}});
