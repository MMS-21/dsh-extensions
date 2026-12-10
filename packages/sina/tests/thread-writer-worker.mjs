import { createOperationJournal } from '../native/operation-journal.mjs';
try {
  if(process.argv[2]==='--leave-dispatching'){
    const root=process.argv[3];
    const {openThreadStore}=await import('../native/thread-store.mjs');
    const journal=createOperationJournal(root,'workspace');
    await journal.put({id:'projects',format:1,items:[]});
    const options={root,workspaceId:'workspace',assertLegacyWritersQuiesced:async()=>true,
      assertCompatibleClient:async()=>true,getAuthorizedSessionIds:async()=>[]};
    const store=await openThreadStore(options);
    await store.commitMigration({requestId:'migration',principal:'fixture'});
    await store.activate({requestId:'activation',principal:'fixture'});
    await store.update({expectedRevision:2,requestId:'analysis',principal:'fixture',action:'seed-analysis',input:{}},state=>({...state,
      analyses:[{analysisId:'analysis',projectId:null,chatId:null,aliases:{legacyKeys:[],approvedViewIds:[]},threads:[],references:[],synthesis:[]}]}));
    await store.prepareOperation({expectedRevision:3,requestId:'branch',principal:'fixture',analysisId:'analysis',action:'branch',inputDigest:'branch-input',candidateSessionId:'child'});
    await store.transitionOperation({expectedRevision:4,requestId:'claim',principal:'fixture',targetRequestId:'branch',transition:{type:'claim'}});
    await store.dispose();
  }else await createOperationJournal(process.argv[2], 'workspace').put({id:'projects',format:1,items:[]});
  process.exitCode = 0;
} catch (error) {
  if (error.code !== 'WRITER_BUSY') throw error;
  process.exitCode = 23;
}
