/** Public assistant output only. Never send internal context/reasoning to the approved UI. */
export function projectApprovedAnswerEvent(event) {
  if(event.type==='assistant/message'){
    const blocks=event.data?.message?.content;
    const text=Array.isArray(blocks)?blocks.filter(block=>block.type==='text'&&typeof block.text==='string').map(block=>block.text).join('\n'):'';
    return text?[{type:'text_delta',channel:'answer',content:text}]:[];
  }
  if(event.type==='turn/end'){
    if(event.data?.reason?.kind==='completed')return[{type:'completion'}];
    return[{type:'error',error:{code:'SINA_NATIVE_TURN_ENDED',message:`DSH turn ended: ${event.data?.reason?.kind||'unknown'}`,retry:false}}];
  }
  return[];
}
