import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ANALYTICS_PERSONA } from './preset.mjs';
import { analyticsTools } from './tools.mjs';

export const name = 'sina-analytics-agent';
export const inject = ['systemPrompt', 'skills'];

/** Mounted by the preset registry in its own scope; never install globally. */
export function apply(ctx) {
  const dispose = [];
  try {
    dispose.push(ctx.systemPrompt.section({ name: 'deployment:persona-prefix', order: 0,
      text: ANALYTICS_PERSONA, interpolate: false }));
    const root = new URL('./skills/', import.meta.url);
    for (const name of readdirSync(root)) {
      const resourceBase = { kind: 'directory', path: fileURLToPath(new URL(`${name}/`, root)) };
      const path = fileURLToPath(new URL(`${name}/SKILL.md`, root));
      const source = readFileSync(path, 'utf8');
      const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(source);
      const description = match && /^description: (.+)$/m.exec(match[1])?.[1];
      if (!description || !new RegExp(`^name: ${name}$`, 'm').test(match[1])) throw new Error(`Invalid Sina skill: ${name}`);
      dispose.push(ctx.skills.register({ name, description, content: match[2], path, resourceBase, source: 'bundled' }));
    }
  } catch (error) { dispose.reverse().forEach(stop => stop()); throw error; }
  ctx.effect(() => () => dispose.reverse().forEach(stop => stop()));
  ctx.inject?.(['tools', 'workspaceRegistry'], scoped => {
    scoped.effect(() => {
      const stops = [];
      try { for (const tool of analyticsTools(scoped.workspaceRegistry, scoped.tools)) stops.push(scoped.tools.register(tool)); }
      catch (error) { stops.reverse().forEach(stop => stop()); throw error; }
      return () => stops.reverse().forEach(stop => stop());
    });
  });
}
