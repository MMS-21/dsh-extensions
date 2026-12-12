import { createDatasetStore } from './dataset-store.mjs';
import { createProjectStore } from './projects.mjs';
import { createApprovedDataAdapter } from './approved-data.mjs';
import { openThreadStore, previewThreadMigration } from './thread-store.mjs';
import { authorizeThreadMutation } from './thread-authorization.mjs';
import {qualifyArtifactOwnerRoute,readArtifactEvidence} from './artifact-evidence.mjs';
import { createHash, randomUUID } from 'node:crypto';

/** UI metadata and upload transport only. Conversation/model execution stays native. */
export function registerUiRpc(ctx,{authorizeThreadCommand}={}) {
  const workspaceStores=new Map();
  const threadReadCursors=new Map();
  function services(workspace){
    const key=JSON.stringify([workspace.id,workspace.path]);
    if(!workspaceStores.has(key))workspaceStores.set(key,(async()=>{
      const store=createDatasetStore({workspaceId:workspace.id,workspacePath:workspace.path,
        ownsLegacyReportSession:id=>{
          const owners=ctx.workspaceRegistry.list().filter(row=>row.sessionIds.includes(id));
          return owners.length===1&&owners[0].id===workspace.id;
        }});
      const journal=await store.journal();
      const threadStore=await openThreadStore({root:await store.journalRoot(),workspaceId:workspace.id,
        getAuthorizedSessionIds:async()=>workspace.sessionIds});
      return{store,journal,threadStore,approved:createApprovedDataAdapter({store,journal,threadStore})};
    })());
    return workspaceStores.get(key);
  }
  let artifactGate;
  const methods = ['artifactEvidence','load', 'save', 'resolveAnalysis', 'threadCommand', 'upload', 'page', 'chart', 'requestGet', 'requestPut','projects','projectState','createProject','createChat','linkDataset','approved'];
  const stops = methods.map(method => ctx.connection.fetch.register({
    path: `/api/sina-native/${method}`, methods: ['POST'], requestBody: 'buffered',
    async fetch(request) {
      let rpcId = 'invalid';
      try {
        const body = await request.json(); rpcId = body.rpcId;
        if (body.type !== 'client-request' || body.method !== `sina-native/${method}` || typeof rpcId !== 'string') throw new Error('Invalid native Sina request.');
        const args = body.payload?.args;
        if(method==='artifactEvidence'){
          artifactGate??=qualifyArtifactOwnerRoute(ctx.connection);
          if(!await artifactGate)throw Object.assign(new Error('Saved artifact review is unavailable on this DSH host.'),{code:'UNAVAILABLE'});
          const value=await readArtifactEvidence(ctx.workspaceRegistry,args??{},request.signal);
          return Response.json({type:'server-response',rpcId,result:{ok:true,value}});
        }
        const workspace = ctx.workspaceRegistry.get(args?.workspaceId);
        if (!workspace) throw new Error('Choose an existing DSH workspace.');
        const {store,journal,threadStore,approved}=await services(workspace);
        const projects=createProjectStore(journal,{threadStore,workspaceId:workspace.id,principal:`dsh-workspace:${workspace.id}`});
        let analysisKey='analysis';
        if(args.projectId || args.chatId){await projects.resolve(args.projectId,args.chatId);analysisKey=`analysis-${args.chatId}`;}
        let value;
        if(method==='approved')value=await approved.dispatch(args.request);
        else if(method==='threadCommand'){
          if(typeof args.analysisId!=='string'||!args.analysisId)
            throw Object.assign(new Error('A canonical analysis identity is required.'),{code:'UNAVAILABLE'});
          if(args.command==='patch'&&typeof authorizeThreadCommand!=='function')
            throw Object.assign(new Error('A trusted DSH identity and user-intent adapter is not installed.'),{code:'UNAVAILABLE'});
          if(!['read','patch'].includes(args.command))
            throw Object.assign(new Error('Only bounded reads and authorized metadata patches are available through this route.'),{code:'UNAVAILABLE'});
          const state=await threadStore.read();
          if(state.migration.state!=='complete'||state.migration.legacyMode)throw Object.assign(new Error('Canonical thread state is not activated.'),{code:'UPGRADE_REQUIRED'});
          const analysis=state.analyses.find(row=>row.analysisId===args.analysisId);
          if(!analysis)throw Object.assign(new Error('Analysis is outside this workspace.'),{code:'NOT_FOUND_OR_FORBIDDEN'});
          if(args.command==='read'){
            if(args.section!==undefined&&args.section!=='threads')throw new Error('Only thread metadata is available through this bounded read.');
            const limit=args.limit??20;
            if(!Number.isSafeInteger(limit)||limit<1||limit>50)throw new Error('Thread read limit must be between 1 and 50.');
            const now=Date.now();for(const[token,cursor]of threadReadCursors)if(cursor.expiresAt<=now)threadReadCursors.delete(token);
            let offset=0;
            if(args.cursor!==undefined){
              const cursor=threadReadCursors.get(args.cursor);
              if(!cursor||cursor.workspaceId!==workspace.id||cursor.analysisId!==analysis.analysisId||cursor.revision!==state.revision)
                throw Object.assign(new Error('Thread read cursor expired or no longer matches this analysis revision.'),{code:'CONFLICT'});
              offset=cursor.offset;threadReadCursors.delete(args.cursor);
            }
            const page=analysis.threads.slice(offset,offset+limit),nextOffset=offset+page.length;
            let cursor=null;
            if(nextOffset<analysis.threads.length){
              cursor=randomUUID();threadReadCursors.set(cursor,{workspaceId:workspace.id,analysisId:analysis.analysisId,revision:state.revision,offset:nextOffset,expiresAt:now+15*60*1000});
              while(threadReadCursors.size>256)threadReadCursors.delete(threadReadCursors.keys().next().value);
            }
            value={revision:state.revision,analysis:{analysisId:analysis.analysisId,projectId:analysis.projectId,chatId:analysis.chatId,
              aliases:analysis.aliases,threadCount:analysis.threads.length,threads:page},cursor};
            if(Buffer.byteLength(JSON.stringify(value),'utf8')>64*1024)throw Object.assign(new Error('Thread page exceeds the response size limit.'),{code:'LIMIT'});
          }else{
            const allowed=new Set(['workspaceId','analysisId','command','action','ids','title','requestId','expectedRevision']);
            if(Object.keys(args).some(key=>!allowed.has(key)))throw new Error('Thread patch contains unsupported fields.');
            const {action,ids}=args;
            if(!['rename','archive','restore'].includes(action))throw Object.assign(new Error('This thread mutation is not supported by the canonical metadata adapter.'),{code:'UNAVAILABLE'});
            if(!Array.isArray(ids)||!ids.length||ids.length>50||ids.some(id=>typeof id!=='string'||!id)||new Set(ids).size!==ids.length)
              throw new Error('Thread patch requires 1–50 unique session IDs.');
            if(action==='rename'&&(ids.length!==1||typeof args.title!=='string'||!args.title.trim()||args.title.trim().length>100))
              throw new Error('Rename requires one thread and a title of 1–100 characters.');
            if(action!=='rename'&&args.title!==undefined)throw new Error('Only rename accepts a title.');
            if(typeof args.requestId!=='string'||!args.requestId||args.requestId.length>200||!Number.isSafeInteger(args.expectedRevision)||args.expectedRevision<0)
              throw new Error('A stable request ID and expected canonical revision are required.');
            const membership=workspace.sessionIds;
            if(!Array.isArray(membership)||membership.some(id=>typeof id!=='string'||!id))
              throw Object.assign(new Error('Trusted workspace session membership is unavailable.'),{code:'UNAVAILABLE'});
            const threads=new Map(analysis.threads.map(thread=>[thread.sessionId,thread]));
            if(ids.some(id=>!membership.includes(id)||!threads.has(id)))
              throw Object.assign(new Error('A target thread is outside this analysis or workspace.'),{code:'NOT_FOUND_OR_FORBIDDEN'});
            const policyArgs={requestId:args.requestId,ids:[...ids],...(action==='rename'?{title:args.title.trim()}:{})};
            const input={analysisId:analysis.analysisId,...policyArgs};
            const operationAction=`ui:${action}`;
            const inputDigest=createHash('sha256').update(JSON.stringify({workspaceId:workspace.id,action:operationAction,input})).digest('hex');
            const identity=await authorizeThreadCommand({request,workspaceId:workspace.id,analysisId:analysis.analysisId,
              action,args:policyArgs,currentRevision:state.revision,expectedRevision:args.expectedRevision});
            const principal=identity?.principal;
            if(typeof principal!=='string'||!principal)
              throw Object.assign(new Error('The trusted host did not resolve an authenticated user principal.'),{code:'UNAVAILABLE'});
            const prior=state.receipts.find(row=>row.principal===principal&&row.requestId===args.requestId);
            if(prior){
              if(prior.inputDigest!==inputDigest)throw Object.assign(new Error('Request ID was reused with different input.'),{code:'CONFLICT'});
              value={analysisId:analysis.analysisId,revision:state.revision,updated:ids.length};
            }else{
              const authorized=authorizeThreadMutation({principal,analysisId:analysis.analysisId,action,args:policyArgs,
                currentRevision:state.revision,expectedRevision:args.expectedRevision,
                userIntent:identity.userIntent,approval:identity.approval});
              if(!authorized.ok)throw Object.assign(new Error(authorized.error.message),{code:authorized.error.code});
              const updated=await threadStore.update({expectedRevision:args.expectedRevision,requestId:args.requestId,
                principal,action:operationAction,input},current=>{
                  let changed=0;
                  const analyses=current.analyses.map(row=>{
                    if(row.analysisId!==analysis.analysisId)return row;
                    const nextThreads=row.threads.map(thread=>{
                      if(!ids.includes(thread.sessionId))return thread;
                      changed++;
                      return action==='rename'?{...thread,title:policyArgs.title}:{...thread,archived:action==='archive'};
                    });
                    return {...row,threads:nextThreads};
                  });
                  if(changed!==ids.length)throw Object.assign(new Error('A target thread changed before the patch.'),{code:'CONFLICT'});
                  return {...current,analyses};
                });
              value={analysisId:analysis.analysisId,revision:updated.revision,updated:ids.length};
            }
          }
        }
        else if(method==='resolveAnalysis'){
          const selectors=[args.projectId||args.chatId,args.sessionId,args.viewId].filter(Boolean).length;
          if(selectors!==1)throw Object.assign(new Error('Resolve one project/chat, native session, or approved view at a time.'),{code:'AMBIGUOUS'});
          const membership=workspace.sessionIds;
          if(!Array.isArray(membership)||membership.some(id=>typeof id!=='string'||!id))throw Object.assign(new Error('Trusted workspace session membership is unavailable.'),{code:'UNAVAILABLE'});
          const canonical=await threadStore.read();
          const canonicalActive=canonical.migration.state==='complete'&&!canonical.migration.legacyMode;
          const preview=canonicalActive?null:await previewThreadMigration({journal,workspaceId:workspace.id,sessionIds:membership});
          const analyses=canonicalActive?canonical.analyses:preview.analyses;
          let candidate,viewBinding;
          if(args.projectId||args.chatId){
            if(typeof args.projectId!=='string'||typeof args.chatId!=='string')throw new Error('Both projectId and chatId are required.');
            const {project,chat}=await projects.resolve(args.projectId,args.chatId);
            candidate=analyses.find(row=>row.projectId===project.id&&row.chatId===chat.id);
            const key=`analysis-${chat.id}`;
            value={analysisId:candidate?.analysisId??`a-${createHash('sha256').update(`${workspace.id}\0chat\0${chat.id}`).digest('hex')}`,
              projectId:project.id,chatId:chat.id,analysisKey:key,analysis:canonicalActive?{threads:candidate?.threads.map(thread=>({sessionId:thread.sessionId,title:thread.title,...(thread.parentSessionId?{parentSessionId:thread.parentSessionId,...(thread.anchor?{atSeq:thread.anchor.seq}:{})}:{})}))||[],activeSessionId:null,revision:canonical.revision,canonical:true}:await journal.get(key)??null,status:'resolved'};
          }else if(args.sessionId){
            if(typeof args.sessionId!=='string'||!membership.includes(args.sessionId))throw Object.assign(new Error('Native session is outside this workspace.'),{code:'NOT_FOUND_OR_FORBIDDEN'});
            const matches=analyses.filter(row=>row.threads.some(thread=>thread.sessionId===args.sessionId));
            if(matches.length>1)throw Object.assign(new Error('Native session maps to more than one analysis.'),{code:'AMBIGUOUS'});
            candidate=matches[0];
            if(!candidate)value={analysisId:null,projectId:null,chatId:null,analysisKey:null,analysis:null,status:'unbound'};
            else {
              const chatKeys=candidate.aliases.legacyKeys.filter(key=>key.startsWith('analysis-')&&key!=='analysis-');
              if(chatKeys.length>1)throw Object.assign(new Error('Native session maps to more than one project chat.'),{code:'AMBIGUOUS'});
              const key=chatKeys[0]||candidate.aliases.legacyKeys.find(key=>key==='analysis')||null;
              const project=chatKeys.length? (await projects.list()).flatMap(item=>item.chats.map(chat=>({project:item,chat}))).find(item=>`analysis-${item.chat.id}`===key):undefined;
              value={analysisId:candidate.analysisId,projectId:project?.project.id??candidate.projectId??null,chatId:project?.chat.id??candidate.chatId??null,analysisKey:key,
                analysis:canonicalActive?{threads:candidate.threads.map(thread=>({sessionId:thread.sessionId,title:thread.title,...(thread.parentSessionId?{parentSessionId:thread.parentSessionId,...(thread.anchor?{atSeq:thread.anchor.seq}:{})}:{})})),activeSessionId:null,revision:canonical.revision,canonical:true}:key?await journal.get(key)??null:null,status:'resolved'};
            }
          }else {
            if(typeof args.viewId!=='string'||!args.viewId)throw new Error('An approved view ID is required.');
            viewBinding=(canonicalActive?canonical.viewBindings:preview.viewBindings).find(row=>row.viewId===args.viewId);
            if(!viewBinding)throw Object.assign(new Error('Approved view is not present in this workspace.'),{code:'NOT_FOUND_OR_FORBIDDEN'});
            candidate=analyses.find(row=>row.analysisId===viewBinding.analysisId);
            value={analysisId:viewBinding.analysisId,projectId:candidate?.projectId??null,chatId:candidate?.chatId??null,
              analysisKey:candidate?.aliases.legacyKeys.find(key=>key.startsWith('analysis-')&&key!=='analysis-')||candidate?.aliases.legacyKeys.find(key=>key==='analysis')||null,
              analysis:canonicalActive?{threads:candidate?.threads.map(thread=>({sessionId:thread.sessionId,title:thread.title,...(thread.parentSessionId?{parentSessionId:thread.parentSessionId,...(thread.anchor?{atSeq:thread.anchor.seq}:{})}:{})}))||[],activeSessionId:null,revision:canonical.revision,canonical:true}:null,viewBinding,status:viewBinding.status};
          }
          if(value.status==='resolved')value.migration={state:canonicalActive?canonical.migration.state:preview.state,issues:canonicalActive?canonical.migration.issues.length:preview.issues.length};
          value.canonical=canonicalActive;
        }
        else if(method==='projects')value=await projects.list();
        else if(method==='projectState')value=await projects.snapshot();
        else if(method==='createProject'){
          const migrate=args.migrateLegacy===true && !(await projects.list()).length;
          value=await projects.create(args.title,args);
          if(migrate){const legacy=await journal.get('analysis');if(legacy)await journal.put({...legacy,id:`analysis-${value.chats[0].id}`});
            for(const dataset of await store.list())await projects.link(value.id,dataset.version);
            value=(await projects.list()).find(item=>item.id===value.id);
          }
        }
        else if(method==='createChat')value=await projects.chat(args.targetProjectId,args.title,args);
        else if(method==='linkDataset'){await store.inspect(args.version,{limit:1});value=await projects.link(args.targetProjectId,args.version,args);}
        else if (method === 'load') value = { analysis: await journal.get(analysisKey) ?? null, datasets: await store.list(), charts: await store.charts(),projects:await projects.list() };
        else if (method === 'save') {
          const state = args.analysis;
          if (!Array.isArray(state?.threads) || state.threads.length > 50 || state.threads.some(row =>
            typeof row.sessionId !== 'string' || !workspace.sessionIds.includes(row.sessionId) || typeof row.title !== 'string')) throw new Error('Invalid native analysis threads.');
          if (state.activeSessionId && !state.threads.some(row=>row.sessionId===state.activeSessionId)) throw new Error('Active thread is not part of this analysis.');
          const expectedRevision=args.expectedRevision??state.revision;
          if(args.analysisKey!==undefined){
            if(args.analysisKey==='analysis')analysisKey='analysis';
            else if(typeof args.analysisKey==='string'&&args.analysisKey.startsWith('analysis-')&&args.analysisKey!=='analysis-'){
              const exists=(await projects.list()).some(project=>project.chats.some(chat=>`analysis-${chat.id}`===args.analysisKey));
              if(!exists)throw Object.assign(new Error('Analysis identity is outside an existing project chat.'),{code:'NOT_FOUND_OR_FORBIDDEN'});
              analysisKey=args.analysisKey;
            }else throw new Error('Invalid analysis identity.');
          }
          const threadState=await threadStore.read();
          if(threadState.migration.state==='complete'&&!threadState.migration.legacyMode)
            throw Object.assign(new Error('Legacy whole-graph saves are disabled after thread-state activation.'),{code:'UPGRADE_REQUIRED'});
          value=await journal.update(analysisKey,current=>{
            const revision=current?.revision??0;
            if(expectedRevision!==undefined&&expectedRevision!==revision)throw Object.assign(new Error('Native analysis changed; reload it before saving.'),{code:'CONFLICT'});
            return {id:analysisKey,threads:state.threads.map(row=>({sessionId:row.sessionId,title:row.title,
              ...(row.parentSessionId?{parentSessionId:row.parentSessionId,atSeq:row.atSeq}:{})})),activeSessionId:state.activeSessionId??null,revision:revision+1};
          });
          value = { saved: true, revision:value.revision };
        } else if (method === 'upload') value = await store.importCsv({ text: args.text, name: args.name });
        else if (method === 'page') value = await store.inspect(args.version, { limit: 200 });
        else if (method === 'chart') value = await store.chart({ version: args.version, kind: args.kind, x: args.x, y: args.y, title: args.title });
        else if (method === 'requestGet') value = (await journal.get(`request-${args.id}`))?.operation ?? null;
        else {
          const operation = args.operation;
          if (!operation || operation.workspaceId !== workspace.id || operation.id === 'analysis' || !['prepared', 'running', 'unknown', 'accepted', 'failed'].includes(operation.phase)) throw new Error('Invalid prompt operation.');
          if (operation.sessionId && !workspace.sessionIds.includes(operation.sessionId)) throw new Error('Request session belongs to another workspace.');
          if (JSON.stringify(operation).length > 128000) throw new Error('Prompt operation exceeds the MVP size limit.');
          await journal.put({ id: `request-${operation.id}`, operation }); value = { saved: true };
        }
        return Response.json({ type: 'server-response', rpcId, result: { ok: true, value } });
      } catch (error) {
        const code=['CONFLICT','LIMIT','NOT_FOUND_OR_FORBIDDEN','UPGRADE_REQUIRED','UNAVAILABLE','WRITER_BUSY','AMBIGUOUS','CONFIRMATION_REQUIRED'].includes(error.code)?error.code:'sina/invalid-request';
        return Response.json({ type: 'server-response', rpcId, result: { ok: false, error: { code, message: String(error.message || error), details: {} } } });
      }
    },
  }));
  return async () => {stops.reverse().forEach(stop => stop());await Promise.all([...workspaceStores.values()].map(service=>service.then(value=>value.threadStore.dispose())));workspaceStores.clear();};
}
