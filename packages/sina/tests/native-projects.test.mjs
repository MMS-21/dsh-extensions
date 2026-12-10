import {test} from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {createProjectStore} from '../native/projects.mjs';
import {createOperationJournal} from '../native/operation-journal.mjs';
test('projects own distinct chats and reference dataset versions without duplicating data',async()=>{
  const values=new Map(),journal={get:async id=>structuredClone(values.get(id)),update:async(id,apply)=>{const next=apply(structuredClone(values.get(id)));values.set(id,structuredClone(next));return next;}};
  const store=createProjectStore(journal),a=await store.create('Sales'),b=await store.create('Operations');
  const chat=await store.chat(a.id,'Monthly review');
  await store.link(a.id,'a'.repeat(64));await store.link(a.id,'a'.repeat(64));
  const restored=createProjectStore(journal);
  assert.equal((await restored.resolve(a.id,chat.id)).chat.title,'Monthly review');
  assert.equal((await restored.list())[0].datasetVersions.length,1);
  assert.equal((await restored.list())[1].datasetVersions.length,0);
  await assert.rejects(restored.resolve(b.id,chat.id),/existing project and chat/);
});

test('concurrent project and chat mutations use the shared journal transaction',async t=>{
  const root=await mkdtemp(join(tmpdir(),'sina-project-owner-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const journal=createOperationJournal(root,'workspace'),store=createProjectStore(journal);
  const projects=await Promise.all(Array.from({length:8},(_,index)=>store.create(`Project ${index}`)));
  const chats=await Promise.all(projects.map(project=>store.chat(project.id,'Concurrent chat')));
  const saved=(await journal.get('projects')).items;
  assert.equal(saved.length,8);assert.equal(saved.reduce((sum,project)=>sum+project.chats.length,0),16);
  for(let index=0;index<projects.length;index++)assert.equal((await store.resolve(projects[index].id,chats[index].id)).chat.title,'Concurrent chat');
});
