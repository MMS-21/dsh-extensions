import assert from 'node:assert/strict';
import {test} from 'node:test';
import {qualifyArtifactOwnerRoute} from '../native/artifact-evidence.mjs';

test('artifact dispatch qualification requires an owner receive and a non-owner denial',async()=>{
 function fixture(ownerOnly){
  const routes=new Map();
  const connection={fetch:{register(route){routes.set(route.path,route);return()=>routes.delete(route.path);}},
   createSharedFetchHandler(){return {fetch(request,peer){
    if(ownerOnly&&peer.principal.kind!=='owner')return new Response(null,{status:403});
    return routes.get(new URL(request.url).pathname).fetch(request);
   }};}};
  return {connection,routes};
 }
 for(const expected of [true,false]){
  const {connection,routes}=fixture(expected);
  assert.equal(await qualifyArtifactOwnerRoute(connection),expected);
  assert.equal(routes.size,0);
 }
 assert.equal(await qualifyArtifactOwnerRoute({}),false);
});
