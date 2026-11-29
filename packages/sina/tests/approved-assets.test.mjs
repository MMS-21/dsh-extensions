import{test}from'node:test';import assert from'node:assert/strict';
import{registerApprovedAssets}from'../native/approved-assets.mjs';
test('approved assets declare buffered GETs and serve the example manifest',async()=>{
 const routes=[];const stop=await registerApprovedAssets({connection:{fetch:{register(route){routes.push(route);return()=>{};}}}});
 const route=routes.find(route=>route.path.endsWith('/demos.yaml'));assert.ok(route);
 assert.equal(route.requestBody,'buffered');assert.deepEqual(route.methods,['GET']);
 const response=await route.fetch();assert.equal(response.status,200);assert.match(await response.text(),/stock-prices/);
 assert.ok(routes.every(route=>route.requestBody==='buffered'));stop();
});
