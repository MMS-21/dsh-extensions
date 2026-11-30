// Animate visual copies of only appended words. CSS Highlights hide their
// originals briefly, keeping React's text nodes, selection and Markdown intact.
export function mountWordReveal(doc=document) {
  const win=doc.defaultView;
  if(!win.CSS?.highlights||!win.Highlight)return()=>{};
  const reduced=win.matchMedia('(prefers-reduced-motion: reduce)'),highlight=new win.Highlight(),active=new Set();
  win.CSS.highlights.set('dsh-stream-reveal',highlight);
  const finish=entry=>{entry.animation?.cancel();highlight.delete(entry.range);entry.span.remove();active.delete(entry);};
  const clear=()=>{for(const entry of [...active])finish(entry);};
  function reveal(node,start){
    const parent=node.parentElement,root=parent?.closest('.xMeOpW_root[data-streaming]');
    if(!root||reduced.matches||parent.closest('pre,code,a,[data-dsh-trace-ui],[data-chat-group-part=reasoning],[data-turn-process-inline],.VJlF5q_root'))return;
    for(const entry of [...active])if(entry.node===node)finish(entry);
    let count=0;
    for(const match of node.data.slice(start).matchAll(/\S+/g)){
      if(++count>40||active.size>=80)break;
      const range=doc.createRange();range.setStart(node,start+match.index);range.setEnd(node,start+match.index+match[0].length);
      const rect=range.getBoundingClientRect();if(!rect.width||!rect.height)continue;
      const style=win.getComputedStyle(parent),span=doc.createElement('span');span.className='dsh-stream-word';span.setAttribute('aria-hidden','true');span.textContent=match[0];
      Object.assign(span.style,{left:`${rect.left}px`,top:`${rect.top}px`,font:style.font,fontSize:style.fontSize,fontFamily:style.fontFamily,fontWeight:style.fontWeight,letterSpacing:style.letterSpacing,lineHeight:`${rect.height}px`,color:style.color});
      doc.body.append(span);highlight.add(range);
      const entry={node,range,span,animation:span.animate([{filter:'blur(3px)',opacity:0},{filter:'blur(0px)',opacity:1}],{duration:240,easing:'cubic-bezier(.23,1,.32,1)'})};active.add(entry);
      entry.animation.finished.then(()=>finish(entry),()=>{});
    }
  }
  const observer=new MutationObserver(records=>{
    const pending=new Map();
    for(const record of records){
      if(record.type==='characterData'){
        const old=record.oldValue??'',now=record.target.data;
        if(now.startsWith(old))pending.set(record.target,Math.min(pending.get(record.target)??old.length,old.length));
      }else for(const added of record.addedNodes){
        if(added.nodeType===3)pending.set(added,0);
        else if(added.nodeType===1&&!added.matches('.dsh-stream-word,[data-dsh-trace-ui]')){const walker=doc.createTreeWalker(added,win.NodeFilter.SHOW_TEXT);let node;while((node=walker.nextNode()))pending.set(node,0);}
      }
    }
    for(const [node,start]of pending)if(node.isConnected)reveal(node,start);
  });
  observer.observe(doc.body,{subtree:true,childList:true,characterData:true,characterDataOldValue:true});
  win.addEventListener('scroll',clear,true);win.addEventListener('resize',clear);reduced.addEventListener('change',clear);
  return()=>{observer.disconnect();clear();win.CSS.highlights.delete('dsh-stream-reveal');win.removeEventListener('scroll',clear,true);win.removeEventListener('resize',clear);reduced.removeEventListener('change',clear);};
}
