import fs from'node:fs';import assert from'node:assert/strict';import{createApprovedTransport}from'./native/approved-transport.mjs';
const rows=JSON.parse(fs.readFileSync('D:/DSH/sina-evidence/latest-native-log.json','utf8'));const id=rows.find(row=>row.type==='user/message'&&row.data?.source?.rpcId)?.data.source.rpcId;
const expected=rows.filter(row=>row.type==='assistant/message').flatMap(row=>row.data?.message?.content||[]).filter(block=>block.type==='text').map(block=>block.text).join('');
const stored=new Map();const service={selectModel:async()=>({ok:true,value:{}}),prompt:async()=>({ok:true,value:{accepted:true}}),async*follow(){yield{type:'snapshot',cursor:3,records:[]};for(const event of rows.filter(row=>Number.isSafeInteger(row.seq)&&row.seq>3))yield{type:'event',event};}};
const transport=createApprovedTransport({service,journal:{get:async id=>stored.get(id),put:async value=>stored.set(value.id,value)},captureContext:async()=>({workspaceId:'verification',sessionId:'recorded-session',requestId:id,model:{provider:'recorded',model:'recorded'}})});
const response=await transport('/api/agent/analyst-streaming',{body:JSON.stringify({user_question:'Replay recorded events for verification only'})});const events=(await response.text()).trim().split('\n').map(JSON.parse);
assert.ok(expected.length>0);assert.equal(events.find(event=>event.type==='completion')?.content.summary,expected);
console.log('PASS: the repaired adapter delivers the completed answer from the actual recorded DSH session. No provider request made.');
