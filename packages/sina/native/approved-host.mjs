import{apply as applyNative}from'./host.mjs';
import{registerApprovedAssets}from'./approved-assets.mjs';
export const name='sina-approved-native';
export const inject=['agentPresets'];
export async function apply(ctx){
 await applyNative(ctx);
 ctx.inject?.(['connection'],scoped=>scoped.effect(()=>registerApprovedAssets(scoped)));
}
