import { createHash } from 'node:crypto';
import { createConnectorRegistry } from './connector-registry.mjs';

export function createConnectorProposals({store,journal}) {
  const registry = createConnectorRegistry({store,journal});
  const pending = new Map();
  return {
    async propose(sessionId,{type,name}) {
      if (!sessionId || typeof name !== 'string' || !name.trim() || name.trim().length > 80)
        throw new Error('Provide a connection name of up to 80 characters.');
      const {types} = await registry('list');
      if (!types.some(item => item.type === type)) throw new Error('Choose a registered connector type.');
      const title = name.trim();
      const id = 'connection-proposal-' + createHash('sha256').update(JSON.stringify([sessionId,type,title])).digest('hex');
      await journal.put({id,sessionId,type,name:title});
      return {connectorProposal:{id}};
    },
    async dispatch(sessionId,{id,action,name,config}={}) {
      if (typeof id !== 'string' || !/^connection-proposal-[a-f0-9]{64}$/.test(id) || !sessionId)
        throw new Error('Invalid connection proposal.');
      const proposal = await journal.get(id);
      if (!proposal || proposal.sessionId !== sessionId) throw new Error('This proposal belongs to another Sina chat.');
      const resultId='result-'+id;
      if (action === 'read') {
        const {types}=await registry('list');
        const definition=types.find(item=>item.type===proposal.type);
        if (!definition) throw new Error('This connector type is unavailable.');
        return {name:proposal.name,definition,connection:(await journal.get(resultId))?.connection??null};
      }
      if (action !== 'confirm') throw new Error('Unknown connector proposal action.');
      if (pending.has(id)) return pending.get(id);
      const run=(async()=>{
        const previous=await journal.get(resultId);
        if(previous) return previous.connection;
        const connection=await registry('add',{type:proposal.type,name,config});
        await journal.put({id:resultId,connection});
        return connection;
      })();
      pending.set(id,run);
      try{return await run;}
      finally{pending.delete(id);}
    },
  };
}
