import{test}from'node:test';import assert from'node:assert/strict';
import{createApprovedArtifactProjector}from'../native/approved-artifacts.mjs';
test('native chart becomes an approved chart card with native dataset provenance',async()=>{
  const bindings=[];const project=createApprovedArtifactProjector({bindTable:async(...args)=>bindings.push(args)});
  const context={workspaceId:'w',sessionId:'s'};
  const result={artifact:{id:'chart-abc',title:'Revenue',kind:'bar',dataset:{workspaceId:'w',version:'v'},origin:{sessionId:'s'},encoding:{x:'region',y:'sales'}},preview:{schema:[{name:'region'},{name:'sales'}],rows:[['Cairo',12]]}};
  const event={data:{message:{content:[{type:'text',text:JSON.stringify(result)}]}}};
  const projected=await project(event,context);
  assert.equal(projected[1].content.result.refined_goal.chart.chart_type,'Bar Chart');
  assert.deepEqual(projected[1].content.result.content.rows,[{region:'Cairo',sales:12}]);
  assert.equal(bindings[0][1],'v');
  assert.deepEqual(await project(event,{...context,workspaceId:'other'}),[]);
  assert.deepEqual(await project({data:{message:{...event.data.message,isError:true}}},context),[]);
});
