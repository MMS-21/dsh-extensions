import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { apply } from '../native/agent.mjs';
import { apply as mountHost } from '../native/host.mjs';
import { SINA_PRESET_ID } from '../native/preset.mjs';

test('preset registration contains only scoped analytics plugin and disposes cleanly', async () => {
  let definition, removed = false, cleanup;
  await mountHost({ agentPresets: { register: async value => { definition = value; return () => { removed = true; }; } },
    effect: callback => { cleanup = callback(); } });
  assert.equal(definition.id, SINA_PRESET_ID);
  assert.equal(definition.plugins.length, 6);
  assert.equal(definition.plugins.find(plugin => plugin.id === 'tool-subagent').config.provider, 'spawn');
  assert.equal(definition.plugins.find(plugin => plugin.id === 'tool-subagent-fork').config.provider, 'fork');
  assert.equal(definition.plugins.find(plugin => plugin.id === 'tool-schedule').name, '@deepseek-ai/dsh-tool-schedule');
  assert.deepEqual(definition.plugins.find(plugin => plugin.id === 'tool-ask-user'), { id: 'tool-ask-user', name: '@deepseek-ai/dsh-tool-ask-user' });
  assert.match(definition.plugins[0].name, /native\/agent.mjs$/);
  cleanup(); assert.equal(removed, true);
});

test('analytics persona and original plus thread skills register and dispose in their supplied scope', () => {
  const sections = [], skills = [], removed = []; let cleanup;
  apply({ systemPrompt: { section: section => { sections.push(section); return () => removed.push('persona'); } },
    skills: { register: skill => { skills.push(skill); return () => removed.push(skill.name); } },
    effect: callback => { cleanup = callback(); } });
  assert.equal(sections[0].name, 'deployment:persona-prefix');
  assert.equal(sections[0].interpolate, false);
  assert.deepEqual(skills.map(skill => skill.name).sort(), ['analysis-report-workflow', 'dashboard-design-patterns', 'dashboard-design-process', 'dashboard-design-review', 'data-loading-and-transformation', 'latest-working-thread', 'thread-branching', 'thread-context-synthesis', 'thread-navigation']);
  assert.match(sections[0].text, /use only thread tools present and qualified/);
  assert.match(sections[0].text, /call sina_ask_user before doing the affected analysis/);
  assert.match(sections[0].text, /use sina_review_data_plan.*even for a read-only analysis/);
  assert.match(sections[0].text, /until the review returns approved: true/);
  for (const skill of skills) assert.ok(skill.resourceBase.path && skill.path);
  cleanup(); assert.equal(removed.length, skills.length + 1);
});

test('thread skills describe typed unavailable tools for unqualified capabilities', () => {
  const root = new URL('../native/skills/', import.meta.url);
  for (const name of ['thread-navigation','latest-working-thread','thread-branching','thread-context-synthesis']) {
    const skill = readFileSync(new URL(`${name}/SKILL.md`, root), 'utf8');
    assert.match(skill, /^---\nname: /);
    assert.match(skill, /Capability-aware use/);
    assert.match(skill, /`UNAVAILABLE`/);
  }
});

test('agent registers capability-gated thread tools in its own scope and disposes them', async () => {
  const registered=[],removed=[];let scopedCleanup,restriction,restrictionReleased=false;
  apply({
    systemPrompt:{section:()=>()=>{}},skills:{register:()=>()=>{}},effect:()=>{},
    inject:(_services,setup)=>setup({workspaceRegistry:{},tools:{
      get:name=>['render_ui','ui_library','execute_python_script'].includes(name) ? {name} : undefined,
      restrict:filter=>{restriction=filter;return()=>{restrictionReleased=true;};},
      register:tool=>{registered.push(tool);return()=>removed.push(tool.name);},
    },effect:callback=>{scopedCleanup=callback();}}),
  });
  const thread=registered.filter(tool=>tool.name.startsWith('sina_thread_'));
  assert.equal(thread.length,10);
  assert.equal((await thread.find(tool=>tool.name==='sina_thread_read').execute({sessionId:'s'},{})).error.code,'UNAVAILABLE');
  assert.deepEqual(restriction,{deny:['render_ui','ui_library']});
  scopedCleanup();
  assert.equal(restrictionReleased,true);
  assert.equal(removed.length,registered.length);
});

test('bundled design skills and reference files match the user source exactly', () => {
  const original = new URL('../../powerbi-live-designer/skills/', import.meta.url);
  const copied = new URL('../native/skills/', import.meta.url);
  function compare(a, b) {
    for (const entry of readdirSync(a, { withFileTypes: true })) {
      const left = new URL(entry.name + (entry.isDirectory() ? '/' : ''), a);
      const right = new URL(entry.name + (entry.isDirectory() ? '/' : ''), b);
      if (entry.isDirectory()) compare(left, right);
      else assert.deepEqual(readFileSync(right), readFileSync(left));
    }
  }
  compare(original, copied);
});

test('failed skill registration rolls back persona and earlier skills', () => {
  let removed = 0, registered = 0;
  assert.throws(() => apply({ systemPrompt: { section: () => () => removed++ },
    skills: { register: () => { if (++registered === 2) throw new Error('scope failure'); return () => removed++; } },
    effect: () => {} }), /scope failure/);
  assert.equal(removed, 2);
});
