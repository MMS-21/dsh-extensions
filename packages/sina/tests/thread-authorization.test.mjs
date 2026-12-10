import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { authorizeThreadMutation } from '../native/thread-authorization.mjs';

const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const request={principal:'user',analysisId:'analysis',targetAnalysisId:'analysis',action:'branch',args:{requestId:'r',title:'Branch'},currentRevision:4,expectedRevision:4};
const intent=(input,extra={})=>({approved:true,authority:'dsh-user',principal:input.principal,analysisId:input.analysisId,
  targetAnalysisId:input.targetAnalysisId,action:input.action,requestId:input.args.requestId,digest:digest({analysisId:input.analysisId,
    targetAnalysisId:input.targetAnalysisId,action:input.action,args:input.args}),revision:input.expectedRevision??input.currentRevision,...extra});

test('thread mutation policy requires exact same-principal action intent and current revision',()=>{
  assert.equal(authorizeThreadMutation(request).error.code,'CONFIRMATION_REQUIRED');
  assert.equal(authorizeThreadMutation({...request,expectedRevision:3,userIntent:intent(request)}).error.code,'CONFLICT');
  const result=authorizeThreadMutation({...request,userIntent:intent(request)});
  assert.equal(result.ok,true);
  assert.equal(result.value.execution,false);
  assert.equal(authorizeThreadMutation({...request,args:{...request.args,title:'Different'},userIntent:intent(request)}).error.code,'CONFIRMATION_REQUIRED');
});

test('cross-analysis, bulk and execution actions require matching explicit approval',()=>{
  const cross={...request,targetAnalysisId:'other'};
  assert.equal(authorizeThreadMutation({...cross,userIntent:intent(cross)}).error.code,'CONFIRMATION_REQUIRED');
  const bulk={...request,action:'organize',args:{requestId:'bulk',ids:['a','b','c','d','e','f']}};
  const bulkApproval=intent(bulk,{affectedCount:5});
  assert.equal(authorizeThreadMutation({...bulk,approval:bulkApproval}).error.code,'CONFIRMATION_REQUIRED');
  const continueRequest={...request,action:'continue',args:{requestId:'prompt',content:'Run this'}};
  assert.equal(authorizeThreadMutation({...continueRequest,userIntent:intent(continueRequest)}).error.code,'CONFIRMATION_REQUIRED');
  const approval=intent(continueRequest,{execution:true});
  assert.equal(authorizeThreadMutation({...continueRequest,approval}).value.execution,true);
});

test('focus uses acknowledged same-view intent without a graph revision',()=>{
  const focus={principal:'user',analysisId:'analysis',action:'focus',args:{requestId:'focus'},userIntent:{
    approved:true,authority:'dsh-user',principal:'user',analysisId:'analysis',targetAnalysisId:'analysis',action:'focus',requestId:'focus',
    digest:digest({analysisId:'analysis',targetAnalysisId:'analysis',action:'focus',args:{requestId:'focus'}}),revision:null,
  }};
  assert.equal(authorizeThreadMutation(focus).ok,true);
});
