export const ACTIVITY_CSS = `
[data-dsh-trace-enhanced] > [data-dsh-trace-original-header], [data-dsh-trace-enhanced] > [data-step-process-body] { display:none; }
[data-dsh-trace-enhanced][data-dsh-inspecting] > [data-step-process-body]:not([hidden]) { display:block; margin:8px 0 12px 22px; max-height:360px; }
[data-dsh-trace-enhanced][data-dsh-inspecting] .BE0jCW_content > :not([data-dsh-trace-detail]):not(:has([data-dsh-trace-detail])) { display:none; }
[data-dsh-trace-detail] [data-disclosure-header] { display:none; }
[data-dsh-trace-ui] { --ink:var(--dsw-alias-label-primary); --ink-2:var(--dsw-alias-label-secondary); --ink-3:var(--dsw-alias-label-tertiary); --line:var(--dsw-alias-border-l1); color:var(--ink); font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; }
.dsh-thinking { width:100%; max-width:380px; padding:2px 0; font-size:13px; line-height:1.5; }
.dsh-thinking button { font-family:inherit; }
.dsh-thinking-head { display:flex; width:fit-content; max-width:100%; align-items:center; gap:8px; padding:4px 6px; margin-inline-start:-6px; border:0; border-radius:6px; background:transparent; color:var(--ink-2); text-align:start; cursor:pointer; }
.dsh-thinking-head:hover,.dsh-thinking-row:is(button,a):hover { background:var(--dsw-alias-interactive-bg-hover); }
.dsh-thinking-head > svg:first-child { width:16px; height:16px; flex:none; }
.dsh-thinking-label { font-size:13px; font-weight:500; overflow-wrap:anywhere; }
.dsh-thinking-chevron { width:14px; height:14px; flex:none; color:var(--ink-3); transition:transform 300ms cubic-bezier(.23,1,.32,1); }
.dsh-thinking-head[aria-expanded=true] .dsh-thinking-chevron { transform:rotate(180deg); }
.dsh-thinking-reveal { display:grid; transition:grid-template-rows 400ms cubic-bezier(.23,1,.32,1),opacity 300ms; }
.dsh-thinking-clip { overflow:hidden; min-height:0; }
.dsh-thinking-rail { position:relative; margin:4px 0 0 5px; padding:4px 0 4px 16px; }
.dsh-thinking-rail::before { content:''; position:absolute; inset-block:0 4px; inset-inline-start:3px; width:1px; background:var(--line); }
.dsh-thinking-row { box-sizing:border-box; display:flex; align-items:flex-start; gap:8px; width:100%; min-height:28px; padding:4px 6px; margin:0; border:0; border-radius:6px; background:transparent; color:var(--ink); font-size:12.5px; line-height:20px; text-align:start; text-decoration:none; }
.dsh-thinking-row:is(button,a) { cursor:pointer; }
.dsh-thinking-row[aria-pressed=true] { background:var(--dsw-alias-interactive-bg-hover); }
.dsh-thinking-row > svg,.dsh-thinking-spinner,.dsh-thinking-dot { flex:none; width:14px; height:14px; margin-top:3px; color:var(--ink-3); }
.dsh-thinking-primary { min-width:0; overflow-wrap:anywhere; font-weight:500; }
.dsh-thinking-primary:not(.dsh-thinking-prose) { flex-shrink:0; max-width:45%; }
.dsh-thinking-prose { color:var(--ink-2); font-weight:400; line-height:1.65; }
.dsh-thinking-secondary { min-width:0; flex:1; margin-inline-start:auto; text-align:end; color:var(--ink-3); font-size:11.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.dsh-thinking-code { font-family:ui-monospace,SFMono-Regular,Consolas,monospace; font-size:11.5px; }
.dsh-thinking-dot { display:grid; place-items:center; border-radius:50%; background:var(--dsh-source-color,#3f786e); color:white; }
.dsh-thinking-dot svg { width:9px; height:9px; }
.dsh-thinking-spinner { box-sizing:border-box; border:1.5px solid var(--line); border-top-color:var(--ink-2); border-radius:50%; }
.dsh-thinking-row[data-state=error] { color:var(--dsw-alias-state-error-primary); }
.dsh-tool-result { align-items:center; min-height:38px; gap:10px; padding:6px 9px; border:1px solid var(--line); border-radius:9px; background:var(--dsw-alias-bg-layer-1); }
.dsh-tool-result:hover { background:var(--dsw-alias-interactive-bg-hover); }
.dsh-tool-result[aria-expanded=true] { border-color:var(--dsw-alias-border-l2); border-end-start-radius:5px; border-end-end-radius:5px; }
.dsh-tool-result[data-state=error] { color:var(--ink); }
.dsh-tool-state { display:grid; place-items:center; flex:none; width:20px; height:20px; border-radius:50%; color:var(--dsw-alias-label-secondary); background:var(--dsw-alias-bg-base); }
.dsh-tool-state svg { width:12px; height:12px; margin:0; }
.dsh-tool-state .dsh-thinking-spinner { width:11px; height:11px; margin:0; border-color:var(--line); border-top-color:var(--ink-2); }
.dsh-tool-result[data-state=ok] .dsh-tool-state { color:#72b8a2; }
.dsh-tool-result[data-state=error] .dsh-tool-state { color:var(--dsw-alias-state-error-primary); }
.dsh-tool-copy { display:flex; flex:1; min-width:0; align-items:baseline; gap:8px; }
.dsh-tool-title { flex:none; font-size:12px; font-weight:550; }
.dsh-tool-summary { min-width:0; overflow:hidden; color:var(--ink-3); font:11px/1.5 ui-monospace,SFMono-Regular,Consolas,monospace; text-overflow:ellipsis; white-space:nowrap; }
.dsh-tool-result[data-state=error] .dsh-tool-summary { color:var(--dsw-alias-state-error-primary); }
.dsh-tool-chevron { width:13px; height:13px; flex:none; color:var(--ink-3); transition:transform 220ms; }
.dsh-tool-result[aria-expanded=true] .dsh-tool-chevron { transform:rotate(90deg); }
[data-dsh-inspecting] .EqXNNG_body { box-sizing:border-box; max-height:150px; margin:0 0 8px 28px; padding:10px 12px; border-radius:8px; font-size:11.5px; line-height:1.55; }
.dsh-thinking-empty { color:var(--ink-3); padding:8px 6px; font-size:12.5px; }
.dsh-thinking :focus-visible { outline:2px solid var(--dsw-focus-ring-color,var(--ink-2)); outline-offset:2px; }
@media(prefers-reduced-motion:no-preference) {
 .dsh-thinking-label[data-working] { background:linear-gradient(90deg,var(--ink-3) 35%,var(--ink) 50%,var(--ink-3) 65%); background-size:200% 100%; background-clip:text; color:transparent; animation:dsh-thinking-shimmer 1.4s linear infinite; }
 .dsh-thinking-spinner { animation:dsh-thinking-spin 700ms linear infinite; }
 .dsh-thinking-row { animation:dsh-thinking-enter 320ms cubic-bezier(.23,1,.32,1) both; }
}
@keyframes dsh-thinking-shimmer { to { background-position:-200% 0; } }
@keyframes dsh-thinking-spin { to { transform:rotate(360deg); } }
@keyframes dsh-thinking-enter { from { opacity:0; transform:translateY(4px); } to { opacity:1; transform:none; } }
@media(prefers-reduced-motion:reduce) { .dsh-thinking *, .dsh-thinking *::before { animation:none!important; transition:none!important; } }
`;

export function createThinkingTrace(React) {
  const h=React.createElement;
  const svg=(path,props={})=>h('svg',{viewBox:'0 0 24 24',width:14,height:14,fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true,...props},h('path',{d:path}));
  return function ThinkingTrace({model,inspect,setNativeOpen}) {
    const [manual,setManual]=React.useState(null),[selected,setSelected]=React.useState(null);
    const previous=React.useRef(new Map());
    const expanded=manual??model.running,bodyId=React.useId();
    React.useEffect(()=>{
      const row=model.rows.find(item=>item.key===selected);
      if(row?.kind==='tool'&&previous.current.get(selected)==='running'&&row.state!=='running'){
        setSelected(null);inspect(null);
      }
      previous.current=new Map(model.rows.filter(item=>item.kind==='tool').map(item=>[item.key,item.state]));
    },[model.rows,selected,inspect]);
    return h('section',{className:'dsh-thinking'},
      h('button',{type:'button',className:'dsh-thinking-head','aria-expanded':expanded,'aria-controls':bodyId,onClick:()=>{setManual(!expanded);if(expanded){setSelected(null);setNativeOpen(false);}}},
        svg('M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z',{fill:'currentColor',strokeWidth:0}),
        h('span',{className:'dsh-thinking-label','data-working':model.running||undefined,role:'status'},model.label),svg('m6 9 6 6 6-6',{className:'dsh-thinking-chevron'})),
      h('div',{id:bodyId,className:'dsh-thinking-reveal',inert:!expanded,'aria-hidden':!expanded,style:{gridTemplateRows:expanded?'1fr':'0fr',opacity:expanded?1:0}},h('div',{className:'dsh-thinking-clip'},h('div',{className:'dsh-thinking-rail'},
        model.rows.length?model.rows.map((row,i)=>{
          const icon=row.state==='running'?h('span',{className:'dsh-thinking-spinner','aria-label':'Running'}):row.state==='error'?svg('m6 6 12 12M18 6 6 18'):row.kind==='reasoning'?null:row.kind==='search'?h('span',{className:'dsh-thinking-dot',style:{'--dsh-source-color':['#447dbe','#b96b34','#3e876e'][i%3]}},svg('M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18')):svg('m5 12 4 4L19 6');
          const props={key:row.key,className:'dsh-thinking-row','data-state':row.state,style:{animationDelay:`${Math.min(i*90,270)}ms`}};
          if(row.kind==='tool'){
            const status=row.state==='running'?'Running':row.state==='error'?'Failed':row.state==='cancelled'?'Cancelled':'Completed';
            const toolIcon=row.state==='running'?icon:row.state==='error'?svg('M12 8v4m0 4h.01M10.3 3.9 2.7 17a2 2 0 0 0 1.7 3h15.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z'):svg('m5 12 4 4L19 6');
            const content=[h('span',{className:'dsh-tool-state',title:status,'aria-label':status},toolIcon),h('span',{className:'dsh-tool-copy'},h('span',{className:'dsh-tool-title'},row.primary),h('span',{className:'dsh-tool-summary',title:row.secondary||status},row.secondary||status)),row.inspectable&&svg('m9 18 6-6-6-6',{className:'dsh-tool-chevron'})];
            if(row.inspectable)return h('button',{...props,className:'dsh-thinking-row dsh-tool-result','data-state':row.state,type:'button','aria-expanded':selected===row.key,'aria-label':`${row.primary}, ${status}${row.secondary?`. ${row.secondary}`:''}`,onClick:()=>{const next=selected!==row.key;setSelected(next?row.key:null);inspect(next?row.key:null);}},...content);
            return h('div',{...props,className:'dsh-thinking-row dsh-tool-result'},...content);
          }
          const contents=[icon,h('span',{className:`dsh-thinking-primary${row.kind==='reasoning'?' dsh-thinking-prose':''}`},row.primary),row.secondary&&h('span',{title:row.secondary,className:`dsh-thinking-secondary${row.kind==='coding'?' dsh-thinking-code':''}`},row.secondary)];
          if(row.inspectable)return h('button',{...props,type:'button','aria-pressed':row.actionOnly?undefined:selected===row.key,'aria-label':row.state==='error'?`${row.primary}: failed. ${row.secondary??''}`:undefined,onClick:()=>{if(row.actionOnly){inspect(row.key);return;}const next=selected!==row.key;setSelected(next?row.key:null);inspect(next?row.key:null);}},...contents);
          if(row.href)return h('a',{...props,href:row.href,target:'_blank',rel:'noopener noreferrer'},...contents);
          return h('div',props,...contents);
        }):h('div',{className:'dsh-thinking-empty'},model.running?'Waiting for activity…':'No additional activity details.')))));
  };
}

// Native elements remain the source of truth and retain their real handlers.
export function mountThinkingTraces(React,createRoot,doc=document) {
  const ThinkingTrace=createThinkingTrace(React),mounted=new Map(),ids=new WeakMap();
  let seq=0,frame=0;
  const key=node=>{if(!ids.has(node))ids.set(node,`trace-${++seq}`);return ids.get(node);};
  function scan(){
    frame=0;
    for(const [group,entry] of mounted)if(!group.isConnected){entry.root.unmount();mounted.delete(group);}
    for(const group of doc.querySelectorAll('.BE0jCW_root[data-step-process]')){
      const nativeHeader=group.querySelector('.BE0jCW_title'),content=group.querySelector('.BE0jCW_content');
      if(!nativeHeader||!content)continue;
      let entry=mounted.get(group);
      if(!entry){
        const container=doc.createElement('div');container.dataset.dshTraceUi='';group.insertBefore(container,group.firstChild);
        nativeHeader.parentElement.setAttribute('data-dsh-trace-original-header','');
        entry={container,root:createRoot(container),signature:'',rows:new Map(),previews:new WeakMap()};mounted.set(group,entry);
      }
      const rows=[];entry.rows.clear();
      for(const node of content.querySelectorAll('[data-variant][data-state]')){
        if(node.parentElement.closest('[data-variant][data-state]'))continue;
        const header=node.querySelector('[data-disclosure-header]')??node;
        const title=header.querySelector('[class*="_title"]'),summary=header.querySelector('[class*="_summary"]');
        const trigger=header.matches('button')?header:header.querySelector('button');
        let primary=(title?.textContent??header.textContent??'').trim();if(!primary)continue;
        const kind=node.dataset.variant==='think'?'reasoning':node.matches('.EqXNNG_root')?'tool':/search|fetch|web/i.test(node.dataset.variant+' '+primary)?'search':'coding';
        const actionLink=header.querySelector('a[href]');
        const id=key(node);entry.rows.set(id,{node,trigger,actionLink});
        let secondary=summary?.textContent?.trim()||undefined;
        if(kind==='reasoning'){
          const prose=secondary||entry.previews.get(node)||node.querySelector('.VJlF5q_thinkBody')?.textContent?.trim().split(/\n/)[0];
          if(prose){entry.previews.set(node,prose);primary=prose;secondary=undefined;}
        }
        rows.push({key:id,primary,secondary,kind,state:node.dataset.state,inspectable:!!trigger?.hasAttribute('aria-expanded')||!!actionLink,actionOnly:!trigger?.hasAttribute('aria-expanded')&&!!actionLink});
      }
      for(const link of content.querySelectorAll('a[href]')){
        if(link.closest('[data-variant]'))continue;
        try{const url=new URL(link.href);if(/^https?:$/.test(url.protocol))rows.push({key:key(link),primary:link.textContent.trim()||url.hostname,secondary:url.hostname,kind:'search',state:'ok',href:url.href});}catch{}
      }
      const running=content.querySelector('[data-state=running]')!==null||nativeHeader.querySelector('[data-shimmer-active=true],[data-qa-running=true]')!==null;
      const model={label:nativeHeader.textContent.trim()||(running?'Thinking':'Completed'),running,rows};
      const signature=JSON.stringify(model);if(signature===entry.signature)continue;entry.signature=signature;
      const clear=()=>{group.removeAttribute('data-dsh-inspecting');for(const n of group.querySelectorAll('[data-dsh-trace-detail]'))n.removeAttribute('data-dsh-trace-detail');};
      const setNativeOpen=open=>{if((nativeHeader.getAttribute('aria-expanded')==='true')!==open)nativeHeader.click();if(!open)clear();};
      entry.root.render(React.createElement(ThinkingTrace,{model,setNativeOpen,inspect:id=>{
        clear();if(!id)return;const row=entry.rows.get(id);if(!row)return;
        if(!row.trigger?.hasAttribute('aria-expanded')&&row.actionLink){row.actionLink.click();return;}
        setNativeOpen(true);row.node.setAttribute('data-dsh-trace-detail','');group.setAttribute('data-dsh-inspecting','');
        if(row.trigger?.getAttribute('aria-expanded')==='false')row.trigger.click();
      }}));
      group.setAttribute('data-dsh-trace-enhanced','');
    }
  }
  const observer=new MutationObserver(records=>{
    if(records.every(r=>(r.target.nodeType===1?r.target:r.target.parentElement)?.closest('[data-dsh-trace-ui]')))return;
    if(!frame)frame=doc.defaultView.requestAnimationFrame(scan);
  });
  observer.observe(doc.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['data-state','aria-expanded','data-process-activity','data-shimmer-active']});scan();
  return()=>{observer.disconnect();doc.defaultView.cancelAnimationFrame(frame);for(const [group,entry]of mounted){entry.root.unmount();entry.container.remove();group.removeAttribute('data-dsh-trace-enhanced');group.removeAttribute('data-dsh-inspecting');group.querySelector('[data-dsh-trace-original-header]')?.removeAttribute('data-dsh-trace-original-header');for(const n of group.querySelectorAll('[data-dsh-trace-detail]'))n.removeAttribute('data-dsh-trace-detail');}mounted.clear();};
}
