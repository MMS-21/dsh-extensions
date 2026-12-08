window.__ModuleLoader__.load({id:'@local/dsh-sina-canvas-fixture',factory(require){
 const React=require('react'),h=React.createElement;
 return{inject:['slots'],apply(ctx){
  const approved=require('@local/dsh-sina/approved');
  const parentId='fixture-root',messageBranchId='fixture-message-branch',artifactBranchId='fixture-artifact-branch',incompleteId='fixture-incomplete-branch';
  const event=(seq,type,data)=>({seq,type,data});
  const rootRecords=[
   event(0,'turn/start',{turn:1}),
   event(1,'user/message',{role:'user',content:[{type:'text',text:'Synthetic fixture: explain the first request.'}]}),
   event(2,'assistant/message',{turn:1,message:{content:[{type:'text',text:'First assistant message: this is the exact branch source.'}]}}),
   event(3,'assistant/message',{turn:1,message:{content:[{type:'text',text:'Second assistant message: later content stays visible but is not inherited by that branch.'}]}}),
   event(4,'turn/end',{turn:1}),
   event(5,'turn/start',{turn:2}),
   event(6,'user/message',{role:'user',content:[{type:'text',text:'Create a synthetic chart and summary.'}]}),
   event(7,'assistant/message',{turn:2,message:{content:[{type:'text',text:'The synthetic preview below uses deterministic in-memory rows.'}]}}),
   event(8,'tool/result',{turn:2,message:{content:[{type:'text',text:JSON.stringify({artifact:{id:'fixture-sales-chart',origin:{sessionId:parentId},kind:'bar',title:'Synthetic sales by period',chartSpec:{chart_type:'Bar Chart',title:'Synthetic sales by period',encodings:{x:{field:'period'},y:{field:'sales'}}}},preview:{schema:[{name:'period',type:'string'},{name:'sales',type:'number'}],rows:[['Alpha',12],['Beta',18],['Gamma',15]]}})}]}}),
   event(9,'tool/result',{turn:2,message:{content:[{type:'text',text:JSON.stringify({report:{id:'fixture-summary',origin:{sessionId:parentId},title:'Synthetic summary',content:'Synthetic fixture only. Sales peak in Beta and then decline slightly.',chartIds:['fixture-sales-chart']}})}]}}),
   event(10,'turn/end',{turn:2})
  ];
  const messageBranch=[...rootRecords.slice(0,3),
   event(3,'turn/start',{turn:3}),
   event(4,'user/message',{role:'user',content:[{type:'text',text:'Synthetic message branch: continue from the first assistant message only.'}]}),
   event(5,'assistant/message',{turn:3,message:{content:[{type:'text',text:'This child inherits through event 2, not the later event 3.'}]}}),
   event(6,'turn/end',{turn:3})
  ];
  const artifactBranch=[...rootRecords.slice(0,9),
   event(9,'turn/start',{turn:4}),
   event(10,'user/message',{role:'user',content:[{type:'text',text:'Synthetic artifact branch: continue from the chart event only.'}]}),
   event(11,'assistant/message',{turn:4,message:{content:[{type:'text',text:'The branch is anchored to the synthetic chart artifact.'}]}}),
   event(12,'turn/end',{turn:4})
  ];
  const incomplete=[
   event(9,'turn/start',{turn:5}),
   event(10,'user/message',{role:'user',content:[{type:'text',text:'Synthetic incomplete-history branch for warning verification.'}]}),
   event(11,'assistant/message',{turn:5,message:{content:[{type:'text',text:'Earlier fixture events are intentionally absent.'}]}}),
   event(12,'turn/end',{turn:5})
  ];
  const sessions=[
   {sessionId:parentId,records:rootRecords},
   {sessionId:messageBranchId,parentSessionId:parentId,atSeq:2,records:messageBranch},
   {sessionId:artifactBranchId,parentSessionId:parentId,atSeq:8,records:artifactBranch},
   {sessionId:incompleteId,parentSessionId:parentId,atSeq:8,records:incomplete}
  ];
  const chartEdits={};let revision=0;
  async function transport(input,init={}){
   const path=new URL(String(input),location.origin).pathname;
   if(path==='/api/app-config'&&(init.method||'GET').toUpperCase()==='GET')
    return Response.json({status:'success',data:{SPACE:{},SINA_FIXTURE:true}});
   if(path==='/api/workspace/files'&&(init.method||'GET').toUpperCase()==='GET')
    return Response.json({status:'success',data:{files:[]}});
   if(path!=='/api/sina-native/chart-edits')throw new Error('Synthetic fixture transport blocked non-memory route: '+path);
   if((init.method||'GET').toUpperCase()==='GET')return Response.json({status:'success',data:{charts:chartEdits,revision}});
   if((init.method||'GET').toUpperCase()!=='POST')throw new Error('Synthetic fixture transport rejected method.');
   const body=JSON.parse(String(init.body||'{}'));
   if(body.base_revision!==revision)return Response.json({status:'error',error:{message:'Synthetic fixture revision conflict.'}},{status:409});
   for(const key of Object.keys(chartEdits))delete chartEdits[key];
   Object.assign(chartEdits,body.charts||{});revision++;
   return Response.json({status:'success',data:{revision}});
  }
  let mounted,host;
  function Panel(){
   const ref=React.useRef(null),[error,setError]=React.useState(''),[projection,setProjection]=React.useState('v2'),[projectionReady,setProjectionReady]=React.useState(false);
   React.useEffect(()=>{
    if(!host){
     host=document.createElement('div');host.style.cssText='height:100%;width:100%;min-height:0;min-width:0;overflow:hidden';
     const shadow=host.attachShadow({mode:'open'}),style=document.createElement('style');style.textContent=approved.css;
     const surface=document.createElement('div');surface.style.cssText='height:100%;width:100%;position:relative;isolation:isolate;overflow:hidden;background:#111817;color:#edf4f1';shadow.append(style,surface);
     ref.current.append(host);
     mounted=approved.mountSinaChat(surface,transport,{colorScheme:'dark',palette:{background:'#111817',surface:'#202827',text:'#edf4f1',muted:'#aab7b2',border:'#34413d'}},undefined,message=>setError(String(message)),undefined);
     mounted.syncDshConversation(parentId,sessions,{v2:true}).then(()=>setProjectionReady(true)).catch(cause=>setError(String(cause?.message||cause)));
    }
    ref.current.append(host);
    return()=>host.remove();
   },[]);
  const toggleProjection=async()=>{const next=projection==='v2'?'legacy':'v2';try{await mounted.syncDshConversation(parentId,sessions,{v2:next==='v2'});setProjection(next);}catch(cause){setError(String(cause?.message||cause));}};
  return h('section',{style:{height:'100%',width:'100%',minHeight:0,overflow:'hidden',display:'flex',flexDirection:'column'}},
    h('aside',{'data-sina-fixture-banner':'synthetic','data-testid':'sina-fixture-banner',role:'note',style:{padding:'7px 12px',background:'#553e19',color:'#fff3d2',font:'12px system-ui',flex:'none'}},'SYNTHETIC FIXTURE — deterministic events and artifacts; no DSH session log access; chart edits are browser-memory only.'),
    h('div',{style:{display:'flex',alignItems:'center',gap:10,padding:'4px 12px',background:'#111817',color:'#edf4f1',font:'12px system-ui',flex:'none'}},
     h('span',{role:'status','data-testid':'sina-fixture-projection'},`Test projection: ${projection}`),
     h('button',{type:'button',disabled:!projectionReady,onClick:()=>void toggleProjection(),style:{padding:'3px 7px',border:'1px solid #53635e',borderRadius:5,background:'#202827',color:'inherit',cursor:'pointer'}},`Use ${projection==='v2'?'legacy':'v2'} projection`)),
    error&&h('div',{role:'alert',style:{padding:8,color:'#ffc5c5'}},error),
    h('div',{ref,style:{flex:1,minHeight:0,overflow:'hidden'}}));
  }
  function FixtureIcon(){return h('span',{style:{fontSize:18},'aria-hidden':true},'◇');}
  ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key:'sina-canvas-fixture'},Panel));
  ctx.slots.inject('sidebar.panellist',()=>ctx.slots.register({name:'sidebar.panellist',id:'sina-canvas-fixture',order:16,label:()=> 'Synthetic canvas fixture'},FixtureIcon));
 }};
}});
