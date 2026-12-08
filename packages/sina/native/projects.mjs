import { createHash, randomUUID } from 'node:crypto';

/** Project/chat metadata references native sessions; it never owns conversation messages. */
export function createProjectStore(journal, {threadStore,workspaceId,principal}={}) {
  async function snapshot() {
    const state=await threadStore?.read();
    if(state?.migration.state==='complete'&&!state.migration.legacyMode)return{items:structuredClone(state.projects.items),revision:state.revision,canonical:true};
    return{items:(await journal.get('projects'))?.items||[],revision:null,canonical:false};
  }
  async function list() { return (await snapshot()).items; }
  async function updateProjects(apply,command={}) {
    const state=await threadStore?.read();
    if(state?.migration.state==='complete'&&!state.migration.legacyMode){
      if(typeof principal!=='string'||!principal||typeof workspaceId!=='string'||!workspaceId||
        typeof command.requestId!=='string'||!command.requestId||!Number.isSafeInteger(command.expectedRevision)||!command.input)
        throw Object.assign(new Error('Canonical project updates require a trusted host principal, request ID and current revision.'),{code:'UNAVAILABLE'});
      return threadStore.update({expectedRevision:command.expectedRevision,requestId:command.requestId,principal,action:'projects:update',input:command.input},current=>{
        const items=structuredClone(current.projects.items),next=apply(items);
        return {...current,projects:{...current.projects,items:next}};
      });
    }
    if(typeof journal.update!=='function')throw new Error('Workspace journal does not provide atomic metadata updates.');
    return journal.update('projects',current=>{
      const items=structuredClone(current?.items||[]);
      const next=apply(items);
      return {id:'projects',format:1,items:next};
    });
  }
  const projectIdFor=requestId=>`p-${createHash('sha256').update(`${workspaceId}\0${requestId}`).digest('hex').slice(0,32)}`;
  const chatIdFor=requestId=>`c-${createHash('sha256').update(`${workspaceId}\0${requestId}`).digest('hex').slice(0,32)}`;
  async function resolve(projectId,chatId) {
    const project=(await list()).find(item=>item.id===projectId);
    const chat=project?.chats.find(item=>item.id===chatId);
    if(!project || !chat)throw new Error('Choose an existing project and chat.');
    return {project,chat};
  }
  return {list,snapshot,resolve,
    async create(title,command={}) {
      if(typeof title!=='string'||!title.trim()||title.length>100)throw new Error('Project name must contain 1–100 characters.');
      const canonical=(await snapshot()).canonical;
      const project={id:canonical?projectIdFor(command.requestId):randomUUID(),title:title.trim(),datasetVersions:[],chats:[{id:canonical?chatIdFor(`${command.requestId}:initial-chat`):randomUUID(),title:'Chat 1'}]};
      const state=await updateProjects(items=>{
        if(items.some(item=>item.id===project.id))throw Object.assign(new Error('Project request identity is already in use.'),{code:'CONFLICT'});
        return [...items,project];
      },{...command,input:{kind:'project:create',title:project.title}});
      return state?.projects?{...project,canonicalRevision:state.revision}:project;
    },
    async chat(projectId,title,command={}) {
      if(typeof title!=='string'||!title.trim()||title.length>100)throw new Error('Chat name must contain 1–100 characters.');
      const canonical=(await snapshot()).canonical;
      const chat={id:canonical?chatIdFor(command.requestId):randomUUID(),title:title.trim()};
      const state=await updateProjects(items=>{const project=items.find(item=>item.id===projectId);if(!project)throw new Error('Project not found.');
        if(project.chats.some(item=>item.id===chat.id))throw Object.assign(new Error('Chat request identity is already in use.'),{code:'CONFLICT'});
        project.chats.push(chat);return items;},{...command,input:{kind:'chat:create',projectId,title:chat.title}});
      return state?.projects?{...chat,canonicalRevision:state.revision}:chat;
    },
    async link(projectId,version,command={}) {
      if(!/^[a-f0-9]{64}$/.test(version))throw new Error('Invalid dataset version.');
      const state=await updateProjects(items=>{const project=items.find(item=>item.id===projectId);if(!project)throw new Error('Project not found.');
        project.datasetVersions=[...new Set([...project.datasetVersions,version])];return items;},{...command,input:{kind:'dataset:link',projectId,version}});
      return state?.projects?{revision:state.revision,canonical:true}:{linked:true,canonical:false};
    },
  };
}
