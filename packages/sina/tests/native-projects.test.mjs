import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createProjectStore} from '../native/projects.mjs';
test('projects own distinct chats and reference dataset versions without duplicating data',async()=>{
  const values=new Map(),journal={get:async id=>structuredClone(values.get(id)),put:async value=>values.set(value.id,structuredClone(value))};
  const store=createProjectStore(journal),a=await store.create('Sales'),b=await store.create('Operations');
  const chat=await store.chat(a.id,'Monthly review');
  await store.link(a.id,'a'.repeat(64));await store.link(a.id,'a'.repeat(64));
  const restored=createProjectStore(journal);
  assert.equal((await restored.resolve(a.id,chat.id)).chat.title,'Monthly review');
  assert.equal((await restored.list())[0].datasetVersions.length,1);
  assert.equal((await restored.list())[1].datasetVersions.length,0);
  await assert.rejects(restored.resolve(b.id,chat.id),/existing project and chat/);
});
