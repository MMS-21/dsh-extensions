const PHASES=new Set(['prepared','dispatching','accepted','succeeded','failed','unknown','cancelled']);
const fail=(code,message)=>{throw Object.assign(new Error(message),{code});};

function validate(operation){
  if(!operation||typeof operation.requestId!=='string'||!operation.requestId||typeof operation.principal!=='string'||!operation.principal||
      typeof operation.analysisId!=='string'||!operation.analysisId||typeof operation.action!=='string'||!operation.action||
      typeof operation.inputDigest!=='string'||!operation.inputDigest||!PHASES.has(operation.phase))fail('INVALID_STATE','Invalid native operation record.');
  return operation;
}

/** Pure durable receipt transitions. Native create/fork/prompt calls happen elsewhere. */
export function prepareThreadOperation({requestId,principal,analysisId,action,inputDigest,candidateSessionId=null,nativeReceipt=null}){
  return validate({requestId,principal,analysisId,action,inputDigest,phase:'prepared',candidateSessionId,nativeReceipt,result:null,error:null});
}

export function transitionThreadOperation(operation,command){
  const current=validate(structuredClone(operation));
  if(!command||typeof command.type!=='string')fail('INVALID_STATE','A typed operation transition is required.');
  if(command.requestId!==current.requestId||command.principal!==current.principal)fail('NOT_FOUND_OR_FORBIDDEN','Operation receipt is outside the authorized principal scope.');
  switch(command.type){
    case 'claim':
      if(current.phase!=='prepared')fail('CONFLICT','Only a prepared operation can be claimed.');
      return {...current,phase:'dispatching'};
    case 'accepted':
      if(current.phase!=='dispatching')fail('CONFLICT','Only a dispatched operation can be accepted.');
      if(command.evidenceVerified!==true||typeof command.sessionId!=='string'||!command.sessionId||!command.receipt||typeof command.receipt!=='object')fail('UNKNOWN_OUTCOME','Native acceptance requires verified session evidence and a receipt.');
      if(current.candidateSessionId&&current.candidateSessionId!==command.sessionId)fail('CONFLICT','Native session does not match the prepared candidate.');
      return {...current,phase:'accepted',candidateSessionId:command.sessionId,nativeReceipt:structuredClone(command.receipt),error:null};
    case 'succeeded':
      if(current.phase!=='accepted')fail('CONFLICT','Only an accepted operation can be linked as successful.');
      if(command.linkVerified!==true||!command.result||typeof command.result!=='object')fail('CONFLICT','A successful result requires verified graph linkage.');
      return {...current,phase:'succeeded',result:structuredClone(command.result),error:null};
    case 'failed':
      if(current.phase!=='dispatching'||command.definitive!==true||command.evidenceVerified!==true||!command.error||typeof command.error!=='object')fail('UNKNOWN_OUTCOME','Only a verified definitive native rejection can be recorded as failed.');
      return {...current,phase:'failed',error:structuredClone(command.error)};
    case 'cancelled':
      if(current.phase!=='prepared')fail('CONFLICT','An operation can only be cancelled before dispatch.');
      return {...current,phase:'cancelled',error:command.error?structuredClone(command.error):null};
    case 'lost_ack':
      if(!['dispatching','accepted'].includes(current.phase))fail('CONFLICT','Only a possibly dispatched operation can have an unknown outcome.');
      return {...current,phase:'unknown',error:{code:'UNKNOWN_OUTCOME',reason:'acknowledgement_lost'}};
    case 'restart':
      if(current.phase==='dispatching')return {...current,phase:'unknown',error:{code:'UNKNOWN_OUTCOME',reason:'restart_during_dispatch'}};
      return current;
    case 'reconcile':
      if(current.phase==='accepted'){
        if(command.linkVerified===true&&command.result&&typeof command.result==='object')return {...current,phase:'succeeded',result:structuredClone(command.result),error:null};
        return current;
      }
      if(current.phase!=='unknown')return current;
      if(command.match==='unique'&&command.evidenceVerified===true&&typeof command.sessionId==='string'&&command.sessionId&&command.receipt&&typeof command.receipt==='object'){
        if(current.candidateSessionId&&current.candidateSessionId!==command.sessionId)fail('CONFLICT','Reconciled session conflicts with the prepared candidate.');
        return {...current,phase:'accepted',candidateSessionId:command.sessionId,nativeReceipt:structuredClone(command.receipt),error:null};
      }
      // None/ambiguous evidence remains unknown. It is never permission to dispatch again.
      return current;
    default: fail('INVALID_STATE','Unsupported operation transition.');
  }
}
