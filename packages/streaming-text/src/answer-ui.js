export const ANSWER_CSS = `
.xMeOpW_root { font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; font-size:13px; line-height:1.65; }
.xMeOpW_body { --dsh-assistant-block-gap:14px; }
.dsh-answer-tail[data-turn-tail] { display:flex; flex-direction:column; align-items:stretch; gap:8px; min-width:0; }
.dsh-answer-tail .dsh-answer-pass { display:contents; }
.dsh-answer-tail .dsh-stream-tools { order:2; display:flex; flex-direction:column; width:100%; min-width:0; }
.dsh-answer-tail[data-turn-tail] > ._1KfHza_actions { margin:8px 0 0 -4px; gap:2px; }
.dsh-answer-tail > ._1KfHza_actions { order:1; align-self:flex-start; }
.dsh-answer-tail ._1KfHza_action { width:20px; height:20px; padding:3px; border-radius:5px; color:var(--dsw-alias-label-tertiary); }
.dsh-answer-tail :is(._1KfHza_action,.Hyy-Wa_action) svg { width:11px; height:11px; }
.dsh-stream-tools { color:var(--dsw-alias-label-primary); font:13px/1.6 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; min-width:0; }
.dsh-stream-tools button { font-family:inherit; }
.dsh-source-toggle { order:2; align-self:flex-start; display:flex; align-items:center; gap:6px; min-height:24px; padding:2px 4px; margin-top:8px; border:0; border-radius:6px; background:transparent; color:var(--dsw-alias-label-secondary); font-size:12px; cursor:pointer; }
.dsh-source-toggle:hover,.dsh-stream-follow:hover,.dsh-stream-sources a:hover { background:var(--dsw-alias-interactive-bg-hover); }
.dsh-source-stack { display:flex; padding-inline-start:3px; }
.dsh-source-avatar { display:grid; place-items:center; flex:none; width:16px; height:16px; border-radius:4px; color:white; background:var(--source-color,#488273); }
.dsh-source-avatar svg { width:10px; height:10px; }
.dsh-source-stack .dsh-source-avatar { width:14px; height:14px; margin-inline-start:-3px; border-radius:50%; box-shadow:0 0 0 1.5px var(--dsw-alias-bg-base); }
.dsh-stream-sources-reveal { order:3; display:grid; transition:grid-template-rows 300ms cubic-bezier(.23,1,.32,1),opacity 300ms; }
.dsh-stream-sources-clip { overflow:hidden; min-height:0; }
.dsh-stream-sources { display:flex; flex-direction:column; margin-top:6px; border-radius:10px; padding:4px; background:var(--dsw-alias-bg-layer-1); box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l1); }
.dsh-stream-sources a { display:flex; align-items:center; gap:8px; border-radius:6px; padding:4px 6px; color:var(--dsw-alias-label-secondary); text-decoration:none; font-size:12px; min-width:0; }
.dsh-source-name { min-width:0; overflow-wrap:anywhere; }
.dsh-stream-sources a:hover .dsh-source-name { text-decoration:underline; text-underline-offset:3px; }
.dsh-stream-domain { margin-inline-start:auto; font:10.5px/1.5 ui-monospace,SFMono-Regular,Consolas,monospace; color:var(--dsw-alias-label-tertiary); overflow-wrap:anywhere; }
.dsh-stream-followups { order:1; display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-top:12px; padding-top:10px; border-top:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent); }
.dsh-stream-heading { width:100%; margin:0 0 2px; font-size:11px; font-weight:500; color:var(--dsw-alias-label-tertiary); }
.dsh-stream-follow { display:inline-flex; align-items:center; gap:7px; max-width:100%; min-height:32px; padding:5px 10px; border:0; border-radius:10px; background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 44%,transparent); color:var(--dsw-alias-label-secondary); text-align:start; font-size:12px; line-height:18px; cursor:pointer; backdrop-filter:blur(12px); }
.dsh-stream-follow:focus-visible { outline:2px solid var(--dsw-focus-ring-color,currentColor); outline-offset:2px; }
.dsh-stream-follow svg { width:11px; height:11px; flex:none; color:var(--dsw-alias-label-tertiary); }
.dsh-stream-tools :focus-visible { outline:2px solid var(--dsw-focus-ring-color,var(--dsw-alias-label-secondary)); outline-offset:2px; }
.dsh-stream-status:empty { display:none; }
.dsh-stream-status { order:4; margin:6px 0 0; color:var(--dsw-alias-label-secondary); font-size:12px; }
.K5rwea_root .K5rwea_presented:not([data-single="true"]) { grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr)); }
.K5rwea_root .K5rwea_file, .K5rwea_root .K5rwea_fileIcon, .K5rwea_root .K5rwea_actions, .K5rwea_root .K5rwea_actions :is(button,span,div):not(:focus-visible) { border:0; box-shadow:none; }
.K5rwea_root .K5rwea_cardPreview:focus-visible, .K5rwea_root .K5rwea_actions button:focus-visible { outline:2px solid var(--dsw-focus-ring-color,currentColor); outline-offset:-2px; }
.xMeOpW_body a[data-dsh-source-chip] { display:inline-flex; align-items:center; gap:4px; vertical-align:middle; padding:0 3px; margin-inline-end:4px; min-height:18px; max-width:100%; border-radius:5px; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-secondary); font:10.5px/18px ui-monospace,SFMono-Regular,Consolas,monospace; font-weight:400; box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l1); text-decoration:none; }
.xMeOpW_body a[data-dsh-source-chip] svg { display:none; }
.xMeOpW_body a[data-dsh-source-chip]::before { content:''; width:12px; height:12px; border-radius:3px; background:#488273; mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Ccircle cx='8' cy='8' r='6' fill='none' stroke='black' stroke-width='1.5'/%3E%3Cpath d='M2 8h12M8 2a12 12 0 0 0 0 12A12 12 0 0 0 8 2' fill='none' stroke='black' stroke-width='1.5'/%3E%3C/svg%3E") center/contain no-repeat; }
.xMeOpW_root[data-streaming] > .xMeOpW_body::after { content:''; display:inline-block; width:2px; height:12px; background:currentColor; border-radius:2px; }
::highlight(dsh-stream-reveal) { color:transparent; }
.dsh-stream-word { position:fixed; pointer-events:none; user-select:none; white-space:pre; margin:0; padding:0; border:0; z-index:20; }
@media(prefers-reduced-motion:no-preference) {
 .dsh-stream-follow { animation:dsh-answer-follow 350ms cubic-bezier(.23,1,.32,1) both; }
 .xMeOpW_body a[data-dsh-source-chip] { animation:dsh-answer-pop 250ms cubic-bezier(.23,1,.32,1) both; }
}
@keyframes dsh-answer-follow { from { opacity:0; transform:translateY(4px); } to { opacity:1; transform:none; } }
@keyframes dsh-answer-pop { from { opacity:0; transform:scale(.94); } to { opacity:1; transform:none; } }
@media(max-width:540px) { .dsh-stream-sources a { flex-wrap:wrap; } .dsh-stream-domain { max-width:100%; }  }
@media(prefers-reduced-motion:reduce) { .dsh-stream-tools *, .dsh-stream-tools *::before { animation:none!important; transition:none!important; } }
`;

export function createAnswerFooter(React) {
  const h=React.createElement;
  const colors=['#488273','#447dbe','#b96b34'];
  const avatar=(source,index)=>h('span',{className:'dsh-source-avatar',style:{'--source-color':colors[index%colors.length]},'aria-hidden':true},h('svg',{viewBox:'0 0 16 16',fill:'none',stroke:'currentColor',strokeWidth:1.4},h('circle',{cx:8,cy:8,r:6}),h('path',{d:'M2 8h12M8 2a12 12 0 0 0 0 12A12 12 0 0 0 8 2'})));
  return function AnswerFooter({sources,followUps,draft}) {
    const [open,setOpen]=React.useState(false),[status,setStatus]=React.useState('');
    const ref=React.useRef(null),id=React.useId();
    React.useLayoutEffect(()=>{
      const tail=ref.current?.closest('[data-turn-tail]');if(!tail)return;
      // Slot providers insert their own wrappers between our component and the
      // native tail. Flatten this exact ancestor path, not unrelated slot content.
      const wrappers=[];
      for(let node=ref.current.parentElement;node&&node!==tail;node=node.parentElement){
        if(!node.classList.contains('dsh-answer-pass')){node.classList.add('dsh-answer-pass');wrappers.push(node);}
      }
      tail.classList.add('dsh-answer-tail');
      return()=>{tail.classList.remove('dsh-answer-tail');for(const node of wrappers)node.classList.remove('dsh-answer-pass');};
    },[]);
    return h('div',{className:'dsh-stream-tools',ref},
      sources.length>0&&h('button',{type:'button',className:'dsh-source-toggle','aria-expanded':open,'aria-controls':id,onClick:()=>setOpen(v=>!v)},h('span',{className:'dsh-source-stack'},sources.slice(0,3).map((s,i)=>h(React.Fragment,{key:s.href},avatar(s,i)))),h('span',null,`${sources.length} ${sources.length===1?'source':'sources'}`)),
      sources.length>0&&h('div',{id,className:'dsh-stream-sources-reveal',inert:!open,'aria-hidden':!open,style:{gridTemplateRows:open?'1fr':'0fr',opacity:open?1:0}},h('div',{className:'dsh-stream-sources-clip'},h('div',{className:'dsh-stream-sources'},sources.map((source,i)=>h('a',{key:source.href,href:source.href,target:'_blank',rel:'noopener noreferrer'},avatar(source,i),h('span',{className:'dsh-source-name'},source.name),h('span',{className:'dsh-stream-domain'},source.domain)))))),
      followUps.length>0&&h('div',{className:'dsh-stream-followups'},h('p',{className:'dsh-stream-heading'},'Follow-ups'),followUps.map((prompt,i)=>h('button',{key:prompt,type:'button',className:'dsh-stream-follow',style:{animationDelay:`${i*90}ms`},onClick:()=>{try{draft(prompt);setStatus('Added to your composer. Review and send.');}catch(error){setStatus(error.message);}}},h('svg',{viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:'m9 10-5 5 5 5M20 4v7a4 4 0 0 1-4 4H4'})),prompt))),h('p',{className:'dsh-stream-status',role:'status'},status));
  };
}
