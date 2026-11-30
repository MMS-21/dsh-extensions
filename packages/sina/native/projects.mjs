import { randomUUID } from 'node:crypto';

/** Project/chat metadata references native sessions; it never owns conversation messages. */
export function createProjectStore(journal) {
  async function list() { return (await journal.get('projects'))?.items || []; }
  async function put(items) { await journal.put({id:'projects',format:1,items}); return items; }
  async function resolve(projectId,chatId) {
    const project=(await list()).find(item=>item.id===projectId);
    const chat=project?.chats.find(item=>item.id===chatId);
    if(!project || !chat)throw new Error('Choose an existing project and chat.');
    return {project,chat};
  }
  return {list,resolve,
    async create(title) {
      if(typeof title!=='string'||!title.trim()||title.length>100)throw new Error('Project name must contain 1–100 characters.');
      const project={id:randomUUID(),title:title.trim(),datasetVersions:[],chats:[{id:randomUUID(),title:'Chat 1'}]};
      await put([...(await list()),project]);return project;
    },
    async chat(projectId,title) {
      if(typeof title!=='string'||!title.trim()||title.length>100)throw new Error('Chat name must contain 1–100 characters.');
      const items=await list(),project=items.find(item=>item.id===projectId);if(!project)throw new Error('Project not found.');
      const chat={id:randomUUID(),title:title.trim()};project.chats.push(chat);await put(items);return chat;
    },
    async link(projectId,version) {
      if(!/^[a-f0-9]{64}$/.test(version))throw new Error('Invalid dataset version.');
      const items=await list(),project=items.find(item=>item.id===projectId);if(!project)throw new Error('Project not found.');
      project.datasetVersions=[...new Set([...project.datasetVersions,version])];await put(items);
    },
  };
}
