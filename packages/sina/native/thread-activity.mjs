const WORK = new Set(['user/message','assistant/message','tool/result']);

function completion(event) {
  if (event?.type !== 'turn/end') return false;
  const reason=event.data?.reason;
  return reason?.kind==='completed' || reason==='completed' || event.data?.status==='completed';
}

/** Reduce already-authorized bounded projections; never rank sessions by seq or arrival order. */
export function reduceThreadActivity(sessions) {
  if(!Array.isArray(sessions))throw new TypeError('Authorized session projections are required.');
  const seen=new Set(),rows=[];
  for(const session of sessions){
    if(!session||typeof session.sessionId!=='string'||!session.sessionId||seen.has(session.sessionId))throw new Error('Invalid or duplicate native session identity.');
    if(session.membershipVerified!==true)throw Object.assign(new Error('Native session membership must be verified before reduction.'),{code:'UNAVAILABLE'});
    seen.add(session.sessionId);
    const events=(session.historyVerified===true&&Array.isArray(session.events)?session.events:[]).map(row=>row?.event?{...row.event,seq:row.event.seq??row.seq}:row)
      .filter(event=>event&&Number.isSafeInteger(event.seq)&&WORK.has(event.type))
      .sort((a,b)=>a.seq-b.seq);
    const last=events.at(-1),ends=(session.historyVerified===true&&Array.isArray(session.events)?session.events:[]).map(row=>row?.event??row)
      .filter(event=>event&&Number.isSafeInteger(event.seq)&&event.type==='turn/end').sort((a,b)=>a.seq-b.seq);
    const lastEnd=ends.filter(completion).at(-1);
    const order=event=>Number.isFinite(event?.globalOrder)&&event.globalOrderVerified===true?event.globalOrder:null;
    const state=session.statusVerified===true&&['running','queued','awaiting_user','completed','failed','cancelled','unknown'].includes(session.status)
      ? session.status : 'unknown';
    rows.push({sessionId:session.sessionId,status:state,completeness:session.completenessVerified===true&&session.completeness==='complete'?'complete':'incomplete',
      lastWork:last?{seq:last.seq,kind:last.type==='tool/result'?'result':'message'}:null,
      lastCompleted:lastEnd?.seq??null,
      lastWorkOrder:order(last),lastCompletedOrder:order(lastEnd),
    });
  }
  const working=rows.filter(row=>['running','queued','awaiting_user'].includes(row.status));
  const latestWork=rank(rows.filter(row=>row.lastWork),row=>row.lastWorkOrder);
  const latestCompleted=rank(rows.filter(row=>row.lastCompleted!==null),row=>row.lastCompletedOrder);
  return {sessions:rows,working,latestWork,latestCompleted};
}

export function resolveLatestThread(activity,kind,{includeCandidates=false}={}) {
  if(!activity||!['working','latest_work','latest_completed'].includes(kind))throw new TypeError('A valid activity reduction and latest-work kind are required.');
  let result;
  if(kind==='working'){
    if(activity.working.length===1)result={status:'resolved',candidate:activity.working[0],reason:'verified_native_active_state'};
    else if(activity.working.length>1)result={status:'ambiguous',reason:'multiple_active_sessions',candidates:activity.working};
    else if(activity.latestWork.status==='resolved')result={...activity.latestWork,reason:'no_verified_active_session_fallback_to_latest_work'};
    else result=activity.latestWork.status==='none'?{status:'none',reason:'no_verified_work'}:{...activity.latestWork,reason:'active_state_unavailable_and_work_order_ambiguous'};
  } else result=kind==='latest_work'?activity.latestWork:activity.latestCompleted;
  return result;
}

function rank(candidates,orderOf) {
  if(!candidates.length)return {status:'none',candidates:[]};
  if(candidates.some(row=>orderOf(row)===null))return {status:'ambiguous',reason:'cross_session_order_unverified',candidates};
  const max=Math.max(...candidates.map(orderOf));
  const winners=candidates.filter(row=>orderOf(row)===max);
  return winners.length===1?{status:'resolved',candidate:winners[0]}:{status:'ambiguous',reason:'cross_session_order_tie',candidates:winners};
}
