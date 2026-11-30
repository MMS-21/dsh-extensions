import { createDatasetStore } from './dataset-store.mjs';
import { createProjectStore } from './projects.mjs';
import { createApprovedDataAdapter } from './approved-data.mjs';

/** UI metadata and upload transport only. Conversation/model execution stays native. */
export function registerUiRpc(ctx) {
  const workspaceStores=new Map();
  function services(workspace){
    const key=JSON.stringify([workspace.id,workspace.path]);
    if(!workspaceStores.has(key))workspaceStores.set(key,(async()=>{
      const store=createDatasetStore({workspaceId:workspace.id,workspacePath:workspace.path});
      const journal=await store.journal();
      return{store,journal,approved:createApprovedDataAdapter({store,journal})};
    })());
    return workspaceStores.get(key);
  }
  const methods = ['load', 'save', 'upload', 'page', 'chart', 'requestGet', 'requestPut','projects','createProject','createChat','linkDataset','approved'];
  const stops = methods.map(method => ctx.connection.fetch.register({
    path: `/api/sina-native/${method}`, methods: ['POST'], requestBody: 'buffered',
    async fetch(request) {
      let rpcId = 'invalid';
      try {
        const body = await request.json(); rpcId = body.rpcId;
        if (body.type !== 'client-request' || body.method !== `sina-native/${method}` || typeof rpcId !== 'string') throw new Error('Invalid native Sina request.');
        const args = body.payload?.args;
        const workspace = ctx.workspaceRegistry.get(args?.workspaceId);
        if (!workspace) throw new Error('Choose an existing DSH workspace.');
        const {store,journal,approved}=await services(workspace);
        const projects=createProjectStore(journal);
        let analysisKey='analysis';
        if(args.projectId || args.chatId){await projects.resolve(args.projectId,args.chatId);analysisKey=`analysis-${args.chatId}`;}
        let value;
        if(method==='approved')value=await approved.dispatch(args.request);
        else if(method==='projects')value=await projects.list();
        else if(method==='createProject'){
          const migrate=args.migrateLegacy===true && !(await projects.list()).length;
          value=await projects.create(args.title);
          if(migrate){const legacy=await journal.get('analysis');if(legacy)await journal.put({...legacy,id:`analysis-${value.chats[0].id}`});
            for(const dataset of await store.list())await projects.link(value.id,dataset.version);
            value=(await projects.list()).find(item=>item.id===value.id);
          }
        }
        else if(method==='createChat')value=await projects.chat(args.targetProjectId,args.title);
        else if(method==='linkDataset'){await store.inspect(args.version,{limit:1});await projects.link(args.targetProjectId,args.version);value={linked:true};}
        else if (method === 'load') value = { analysis: await journal.get(analysisKey) ?? null, datasets: await store.list(), charts: await store.charts(),projects:await projects.list() };
        else if (method === 'save') {
          const state = args.analysis;
          if (!Array.isArray(state?.threads) || state.threads.length > 50 || state.threads.some(row =>
            typeof row.sessionId !== 'string' || !workspace.sessionIds.includes(row.sessionId) || typeof row.title !== 'string')) throw new Error('Invalid native analysis threads.');
          if (state.activeSessionId && !state.threads.some(row=>row.sessionId===state.activeSessionId)) throw new Error('Active thread is not part of this analysis.');
          await journal.put({ id: analysisKey, threads: state.threads.map(row => ({ sessionId: row.sessionId, title: row.title,
            ...(row.parentSessionId ? { parentSessionId: row.parentSessionId, atSeq: row.atSeq } : {}) })), activeSessionId: state.activeSessionId ?? null });
          value = { saved: true };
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
        return Response.json({ type: 'server-response', rpcId, result: { ok: false, error: { code: 'sina/invalid-request', message: String(error.message || error), details: {} } } });
      }
    },
  }));
  return () => {stops.reverse().forEach(stop => stop());workspaceStores.clear();};
}
