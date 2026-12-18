import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ANALYTICS_PERSONA } from './preset.mjs';
import { analyticsTools } from './tools.mjs';
import { threadTools } from './thread-tools.mjs';
import { createThreadService } from './thread-service.mjs';

const THREAD_CAPABILITIES=JSON.parse(readFileSync(new URL('./thread-capabilities.json',import.meta.url),'utf8'));

export const name = 'sina-analytics-agent';
export const inject = ['systemPrompt', 'skills'];

/** Mounted by the preset registry in its own scope; never install globally. */
export function apply(ctx) {
  const threadService = createThreadService({ capabilities: () => THREAD_CAPABILITIES.capabilities });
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
      try {
        const deny = ['render_ui', 'ui_library'].filter(name => scoped.tools.get(name));
        if (deny.length) stops.push(scoped.tools.restrict({ deny }));
        const registered=[...analyticsTools(scoped.workspaceRegistry, scoped.tools,
          request => scoped.get?.('userQuestions')?.ask(request)),...threadTools({
          getOwnerReads:()=>scoped.get?.('ownerThreadReadsV1'),
          capabilities:THREAD_CAPABILITIES.capabilities,capabilityProvider:threadService.getCapabilities,handlers:threadService.handlers,authorize:threadService.authorize,
        })];
        for (const tool of registered) stops.push(scoped.tools.register(tool));
      }
      catch (error) { stops.reverse().forEach(stop => stop()); throw error; }
      return () => stops.reverse().forEach(stop => stop());
    });
  });
}
