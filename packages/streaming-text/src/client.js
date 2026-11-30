import {ACTIVITY_CSS, mountThinkingTraces} from './thinking-ui.js';
import {ANSWER_CSS, createAnswerFooter} from './answer-ui.js';
import {mountWordReveal} from './word-reveal.js';

export function draftFollowUp(ctx, sessionId, prompt) {
  const binding = ctx.sessions.binding(sessionId);
  const scope = binding?.ctx;
  const input = scope?.get('conversation')?.input;
  if (!input || input.requestDraftInitialization(binding, {prompt, whenDraftExists: 'append'}) !== 'applied') {
    throw new Error('The composer is busy. Try again in a moment.');
  }
  input.for(scope).focus();
}

export const CSS = ACTIVITY_CSS + ANSWER_CSS;

export function mountMotion(doc = document) {
  const chips = new Set();
  let frame = 0;
  const scan = () => {
    frame = 0;
    for (const a of chips) if (!a.isConnected) { a.removeAttribute('data-dsh-source-chip'); chips.delete(a); }
    for (const a of doc.querySelectorAll('.xMeOpW_body a[href]')) {
      if (a.closest('pre,code,[data-chat-group-part="reasoning"],[data-turn-process-inline]') || a.hasAttribute('data-dsh-source-chip')) continue;
      try {
        const url = new URL(a.href);
        if (/^https?:$/.test(url.protocol) && a.textContent.trim() && !a.querySelector('img,video,audio') && a.textContent.trim().length <= 120) {
          a.setAttribute('data-dsh-source-chip',''); chips.add(a);
        }
      } catch {}
    }
  };
  const observer = new MutationObserver(() => { if (!frame) frame = doc.defaultView.requestAnimationFrame(scan); });
  observer.observe(doc.body, {subtree:true,childList:true});scan();
  const disposeWords = mountWordReveal(doc);
  return () => { observer.disconnect();doc.defaultView.cancelAnimationFrame(frame);disposeWords();for (const a of chips) a.removeAttribute('data-dsh-source-chip');chips.clear(); };
}

export function answerSources(text) {
  const prose = text.replace(/^\s*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\s*\1\s*$/gm, '').replace(/`+[^`]*`+/g, '').replace(/!\[[^\]]*\]\([^\n]*?\)/g, '');
  const unique = new Map();
  const labels = new Map([...prose.matchAll(/\[([^\]]+)\]\((https?:\/\/[^\s]+?)\)(?=\s|[.,;:]|$)/g)].map(match=>[match[2],match[1]]));
  for (const match of prose.matchAll(/https?:\/\/[^\s<>"\]]+/g)) {
    let href = match[0].replace(/[.,;:!?]+$/, '');
    // Remove Markdown closing parentheses, preserving URL parentheses.
    while (href.endsWith(')') && (href.match(/\)/g)?.length ?? 0) > (href.match(/\(/g)?.length ?? 0)) href = href.slice(0, -1);
    try { const url = new URL(href); if (!url.username && !url.password && !unique.has(url.href)) unique.set(url.href, {href:url.href, name:labels.get(href)??(url.pathname === '/' ? url.hostname : decodeURI(url.pathname).replace(/^\//, '')), domain:url.hostname}); } catch {}
  }
  return [...unique.values()];
}

export function answerFollowUps(text) {
  const clean=text.replace(/```[\s\S]*?```/g,' ').replace(/!\[[^\]]*\]\([^)]*\)/g,' ').replace(/\[[^\]]*\]\([^)]*\)/g,' ').replace(/https?:\/\/\S+/g,' ').replace(/[`*_#>]/g,' ').replace(/\s+/g,' ').trim();
  const files=[...new Set([...text.matchAll(/\b(?:[A-Za-z0-9_-]+[ ]+){0,5}[A-Za-z0-9_-]+\.(?:pbip|pbix|png|jpe?g|pdf|xlsx?|csv|docx?|pptx?)\b/gi)].map(m=>m[0].trim().replace(/^(?:Saved|Created|Rendered|Exported|with|and)\s+/i,'')))].slice(0,2);
  if(files.length>1)return [`Compare ${files[0]} and ${files[1]}`,`What should I check in ${files[0]}?`];
  if(files.length)return [`What should I check in ${files[0]}?`,`Summarize the key findings from ${files[0]}`];
  const topic=clean.match(/(?:about|for|of|in) ([A-Za-z][A-Za-z0-9 -]{4,45})/i)?.[1]?.trim().replace(/[.,;:].*$/,'');
  if(topic)return [`Explain the key point about ${topic}`,`What should I verify about ${topic}?`];
  return [];
}

export function createPlugin(require) {
  const React = require('react'), h = React.createElement;
  const {createRoot} = require('react-dom/client');
  const AnswerFooter = createAnswerFooter(React);
  function Footer({turn,useChat,draft}) {
    const closing=useChat(snapshot=>snapshot.timeline.turns.get(turn.turn)?.data.get('turn-tail')?.closing);
    const text=closing?.blocks?.filter(b=>b.kind==='text').map(b=>b.text).join('\n')??'';
    const sources=React.useMemo(()=>answerSources(text),[text]);
    if(!closing||!text.trim()||turn.status!=='closed')return null;
    return h(AnswerFooter,{sources,followUps:answerFollowUps(text),draft});
  }
  return {inject:['slots','sessions'],apply(ctx) {
    const style=document.createElement('style');style.textContent=CSS;document.head.append(style);
    const disposeMotion=mountMotion(),disposeTraces=mountThinkingTraces(React,createRoot);
    ctx.slots.inject('conversation.chat.turnTail',()=>ctx.slots.register({name:'conversation.chat.turnTail',id:'streaming-text',order:100,inject:sessionId=>({draft:prompt=>draftFollowUp(ctx,sessionId,prompt)})},Footer));
    ctx.effect(()=>()=>{disposeMotion();disposeTraces();style.remove();});
  }};
}
