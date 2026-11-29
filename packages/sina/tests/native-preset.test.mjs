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
  assert.equal(definition.plugins.length, 1);
  assert.match(definition.plugins[0].name, /native\/agent.mjs$/);
  cleanup(); assert.equal(removed, true);
});

test('analytics persona and four original design skills register and dispose in their supplied scope', () => {
  const sections = [], skills = [], removed = []; let cleanup;
  apply({ systemPrompt: { section: section => { sections.push(section); return () => removed.push('persona'); } },
    skills: { register: skill => { skills.push(skill); return () => removed.push(skill.name); } },
    effect: callback => { cleanup = callback(); } });
  assert.equal(sections[0].name, 'deployment:persona-prefix');
  assert.equal(sections[0].interpolate, false);
  assert.deepEqual(skills.map(skill => skill.name).sort(), ['analysis-report-workflow', 'dashboard-design-patterns', 'dashboard-design-process', 'dashboard-design-review']);
  for (const skill of skills) assert.ok(skill.resourceBase.path && skill.path);
  cleanup(); assert.equal(removed.length, 5);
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
