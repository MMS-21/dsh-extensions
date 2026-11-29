import { sinaPresetDefinition } from './preset.mjs';
import { registerUiRpc } from './ui-rpc.mjs';

export const name = 'sina-native';
export const inject = ['agentPresets'];

/** Explicit alternate entry while the old embedded package is being retired. */
export async function apply(ctx) {
  const unregister = await ctx.agentPresets.register(sinaPresetDefinition(new URL('./agent.mjs', import.meta.url).href));
  ctx.effect(() => unregister);
  ctx.inject?.(['connection', 'workspaceRegistry'], scoped => scoped.effect(() => registerUiRpc(scoped)));
}
