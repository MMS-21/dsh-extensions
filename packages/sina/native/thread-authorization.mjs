import { createHash } from 'node:crypto';

const EXECUTION=new Set(['continue','synthesize:start']);
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const fail=(code,message)=>({ok:false,error:{code,message,details:{}}});

/** Pure policy check. The caller supplies user-intent/approval evidence from a trusted host path. */
export function authorizeThreadMutation({principal,analysisId,targetAnalysisId=analysisId,action,args={},currentRevision,expectedRevision,
  userIntent,approval}) {
  if(typeof principal!=='string'||!principal||typeof analysisId!=='string'||!analysisId||typeof action!=='string'||!action||!args||typeof args!=='object')
    return fail('UNAVAILABLE','Trusted principal and analysis scope are required.');
  const requestId=args.requestId;
  if(typeof requestId!=='string'||!requestId)return fail('INVALID_ANCHOR','A stable operation request ID is required.');
  const digest=hash({analysisId,targetAnalysisId,action,args});
  const expected=action==='focus'?undefined:expectedRevision;
  const boundRevision=action==='focus'?null:(expected??currentRevision);
  if(action!=='focus'&&(!Number.isSafeInteger(expected)||expected<0||!Number.isSafeInteger(currentRevision)||expected!==currentRevision))
    return fail('CONFLICT','The thread revision changed; reload before applying this action.');
  const crossesAnalysis=targetAnalysisId!==analysisId;
  const bulk=Array.isArray(args.ids)&&args.ids.length>5;
  const execution=EXECUTION.has(action)||(action==='synthesize'&&args.start===true);
  const requiresApproval=execution||crossesAnalysis||bulk;
  const evidence=requiresApproval?approval:userIntent;
  if(!evidence||evidence.approved!==true||evidence.authority!=='dsh-user' || evidence.principal!==principal ||
      evidence.analysisId!==analysisId || evidence.targetAnalysisId!==targetAnalysisId || evidence.action!==action ||
      evidence.requestId!==requestId || evidence.digest!==digest || evidence.revision!==boundRevision)
    return fail('CONFIRMATION_REQUIRED','A matching explicit user decision is required for this exact action and revision.');
  if(execution&&evidence.execution!==true)return fail('CONFIRMATION_REQUIRED','Execution requires explicit user authorization.');
  if(bulk&&evidence.affectedCount!==args.ids.length)return fail('CONFIRMATION_REQUIRED','Bulk approval does not match the affected thread count.');
  return {ok:true,value:{principal,analysisId,targetAnalysisId,action,requestId,digest,revision:boundRevision,
    execution:execution===true,affectedCount:Array.isArray(args.ids)?args.ids.length:1}};
}
