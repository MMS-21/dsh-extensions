import {build} from '../shell-theme/node_modules/esbuild/lib/main.js';
import {readFile, writeFile} from 'node:fs/promises';
let host = await readFile(new URL('../../../shell-style-evidence/dsh-client-ui-chat-client.js',import.meta.url),'utf8');
if (!host.includes('exports.apply=apply')) throw Error('Host export marker changed');
host = host.replace('exports.apply=apply', 'exports.QaTail=TurnTailNodeView;exports.QaActions=MessageIconActions;exports.QaProcessHeader=ProcessGroupHeader;exports.QaReasoning=ReasoningRow;exports.QaCommand=GenericCommandCard;exports.apply=apply');
const source = `
import React from '../shell-theme/node_modules/react/index.js';
import * as jsx from '../shell-theme/node_modules/react/jsx-runtime.js';
import * as ReactDOM from '../shell-theme/node_modules/react-dom/index.js';
import {createRoot} from '../shell-theme/node_modules/react-dom/client.js';
import {CSS,createPlugin} from './src/client.js';
const h=React.createElement;
const Icon=()=>h('svg',{width:14,height:14,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,'aria-hidden':true},h('path',{d:'m12 3 2 7 7 2-7 2-2 7-2-7-7-2 7-2Z'}));
const TextShimmer=({children,className,active})=>h('span',{className,'data-qa-running':active||undefined},children);
// Service boundaries and shared primitives are substitutes; header, reasoning
// and command-card components and their styles are the installed host code.
const DisclosureRow=({className,rowClassName,leadingClassName,titleClassName,icon,title,open,expandable,onToggle,children,collapsedContent})=>h('div',{className:className||rowClassName},h('button',{'data-disclosure-header':'','aria-expanded':expandable?open:undefined,onClick:onToggle,type:'button'},h('span',{className:leadingClassName},icon),h('span',{className:titleClassName},title),!open&&collapsedContent),open&&children);
const primitives=new Proxy({TextShimmer,DisclosureRow,IconCopyOutlineRegular:()=>h('svg',{width:15,height:15,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.8},h('rect',{x:9,y:9,width:12,height:12,rx:2.5}),h('path',{d:'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'})),Tooltip:({children})=>children,useClipboardCopy:()=>({copied:false,onCopy:()=>{window.qaCopied=true;}})},{get:(target,key)=>target[key]??Icon});
let native;
window.__ModuleLoader__={load:mod=>{const require=name=>name==='react'?React:name==='react/jsx-runtime'?jsx:name==='react-dom'?ReactDOM:name==='@deepseek-ai/dsh-client-ui-primitives'?primitives:{};require.asset=()=>'';native=mod.factory(require);}};
(0,eval)(${JSON.stringify(host)});
let Footer,footerProps,cleanup;
const input={requestDraftInitialization(_binding,{prompt}){const field=document.querySelector('textarea');field.value+=(field.value?'\\n':'')+prompt;return 'applied';},for:()=>({focus:()=>document.querySelector('textarea').focus()})};
const scope={get:()=>({input})};
const plugin=createPlugin(name=>name==='react'?React:name==='react-dom/client'?{createRoot}:primitives);
plugin.apply({sessions:{binding:()=>({ctx:scope})},effect:fn=>{cleanup=fn();},slots:{inject:(_name,fn)=>fn(),register:(spec,component)=>{Footer=component;footerProps=spec.inject('fixture');}}});
window.qaDispose=()=>cleanup();

const dict={'message.stepProcess.thinking':'Thinking','message.stepProcess.webSearch':'Searching the web','message.stepProcess.code':'Running tools','message.stepProcess.read':'Reading files','message.stepProcess.done.thinking':'Thought','message.stepProcess.done.code':'Ran tools','message.stepProcess.done.webSearch':'Searched the web','message.turnProcess.separator':' · ','copy':'Copy','copied':'Copied','message.think':'Thinking','command.done':'Completed','command.failed':'Failed','command.running':'Running'};
const t=key=>dict[key]||key;
function useDisclosure(){const [expanded,set]=React.useState(false);return{expanded,toggle:()=>set(v=>!v)};}

const articleMode=new URLSearchParams(location.search).has('article');
function Feedback(){return h(React.Fragment,null,...['Good response','Bad response'].map(label=>h('button',{type:'button',key:label,className:'_1KfHza_action','aria-label':label,onClick:()=>{window.qaFeedback=label;}},h('svg',{width:15,height:15,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.8,style:{transform:label==='Bad response'?'rotate(180deg)':undefined}},h('path',{d:'M7 10v11H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3l5-8a3 3 0 0 1 3 4l-1 4h6a2 2 0 0 1 2 2l-2 8a2 2 0 0 1-2 1H7'})))));}
const sourceText=()=>articleMode?'[EnterpriseAM Egypt](https://enterpriseam.example/egypt) [Full report](https://enterpriseam.example/hydrogen) [Announcement](https://enterpriseam.example/innovation) [Coverage](https://enterpriseam.example/procurement)':'[Scoop Data](https://scoopdata.io) [Trends Index](https://trends.google.com/trends/) [Market Basket](https://marketbasket.io)';
function AnswerTail({answer,answerDone}){
 const turn={turn:2,status:answerDone?'closed':'open'};
 const closing=answerDone?{finalNode:{seq:3,messageId:'fixture-message'},blocks:[{kind:'text',text:sourceText()}],time:Date.now()}:null;
 const snapshot={timeline:{turns:new Map([[2,{data:new Map([['turn-tail',{closing}]])}]])}};
 return h(native.QaTail,{node:{data:{turn:2,seq:3,closing},location:{kind:'turn',turn}},openFile:()=>{},forkAt:()=>{},t,useAccess:()=>true,useChat:()=>true,usePerformanceUsage:selector=>selector('off'),renderSlot:(name,props)=>name==='conversation.chat.turnTail'?h('div',{'data-slot':'conversation.chat.turnTail'},h('div',{'data-slot-entry':'streaming-text'},h(Footer,{...props,useChat:selector=>selector(snapshot),...footerProps}))):h(Feedback)});
}
function Article(){
 const link=(label,path)=>h('a',{href:'https://enterpriseam.example/'+path},h('svg',{viewBox:'0 0 16 16',width:14,height:14,'aria-hidden':true},h('circle',{cx:8,cy:8,r:6})),label);
 return h('div',{className:'xMeOpW_root'},h('div',{className:'xMeOpW_body'},
 h('p',null,'I found a current Egypt-focused source via its RSS feed: ',link('EnterpriseAM Egypt','egypt'),'.'),
 h('h3',null,'Recent technology/innovation-related developments'),
 h('ul',null,h('li',null,h('strong',null,'Green hydrogen pipeline shrinks: '),'EnterpriseAM reports that ',h('strong',null,'20 companies have withdrawn, stalled, or allowed agreements to lapse'),', citing weak European demand, limited long-term buyers, high financing/production costs, and grid-delivery costs. Projects still progressing include ',h('strong',null,'Egypt Green'),', EDF-Zero Waste, Acwa’s East Nile project, and Ocior’s solar-linked ammonia project.',h('br'),link('Full report','hydrogen')),
 h('li',null,h('strong',null,'AI and innovation coverage expands: '),'EnterpriseAM launched ',h('strong',null,'AI + Innovation'),', a MENA-focused publication tracking AI investment and deployment across the region.',h('br'),link('Announcement','innovation')),
 h('li',null,h('strong',null,'Digital procurement under scrutiny: '),'Egypt’s Competition Authority referred suppliers of electronic marking devices and answer sheets to prosecutors over alleged bid coordination in Alexandria University tenders. These are allegations, not convictions.',h('br'),link('Coverage','procurement'))),
 h('p',null,h('strong',null,'Overall: '),'Egypt’s technology story is currently strongest around ',h('strong',null,'energy technology and green hydrogen'),', while AI coverage and digital-infrastructure regulation are also gaining attention.')));
}

function App(){
 const [answer,setAnswer]=React.useState('Pistachio is your fastest-growing flavor — sales are up 23% this month and margins beat vanilla by 8 points.');const [answerDone,setAnswerDone]=React.useState(true);React.useEffect(()=>{window.qaStream={setAnswer,setAnswerDone};},[]);const [phase,setPhase]=React.useState('thinking');const [failed,setFailed]=React.useState(false);const [closed,setClosed]=React.useState(false);const [open,setOpen]=React.useState(true);
 const data={closed,summary:{running:phase,counts:[{kind:phase,count:3}],runningDetail:'',preparing:false}};
 return h('main',{className:articleMode?'qa-article':undefined},h('h1',null,'DSH · Thinking & streaming answers'),h('nav',null,...['thinking','webSearch','code'].map(p=>h('button',{key:p,onClick:()=>{setPhase(p);setClosed(false);setFailed(false)}},p)),h('button',{onClick:()=>setClosed(true)},'Finish'),h('button',{onClick:()=>setFailed(true)},'Fail tool')),
 h('div',{className:'BE0jCW_root','data-step-process':true},h('div',null,h(native.QaProcessHeader,{groupKey:'turn-1',useChatGroup:(_key,selector)=>selector({data}),usePresentation:selector=>selector({liveProcessDetail:true}),t,open,bodyId:'trace-body',toggle:()=>setOpen(v=>!v)})),
 h('div',{hidden:!open,id:'trace-body',className:'BE0jCW_body','data-step-process-body':true},h('div',{className:'BE0jCW_content'},
 h(native.QaReasoning,{text:'Checking the available project files before making a change.\\n\\nThe result will use the existing application controls.',running:!closed&&phase==='thinking',useDisclosure,usePresentation:selector=>selector({settledReasoningPreview:true}),renderSlot:(_name,{text})=>h('p',null,text),t}),
 h(native.QaCommand,{node:{name:'Read',outcome:{kind:'ok',text:'src/components/chat/ActivityTrace.tsx'}},t}),
 h(native.QaCommand,{node:{name:phase==='webSearch'?'Search':'Run',outcome:closed?{kind:'ok',text:'Completed'}:failed?{kind:'error',text:'Command failed. Expand for details.\\nExit code 1'}:null},t}),
 phase==='webSearch'&&h('a',{href:'https://example.org/guide'},'Source returned by search'),
 h(native.QaCommand,{node:{name:'Read',outcome:{kind:'ok',text:'src/very/long/project/path/with/many/segments/that/should/remain/accessible/without/overflow/ActivityTrace.tsx'}},t})
 ))),h('section',{className:'qa-answer'},articleMode?h(Article):h('div',{className:'xMeOpW_root','data-streaming':answerDone?undefined:''},h('div',{className:'xMeOpW_body'},h('p',{id:'qa-answer-text'},answer,' ',h('a',{href:'https://scoopdata.io'},'scoopdata.io'),' Stone-fruit flavors are trending in the same range.'))),h(AnswerTail,{answer,answerDone}),h('textarea',{'aria-label':'Message',defaultValue:'Existing draft'})));
}
createRoot(document.getElementById('app')).render(h(App));
`;
const {outputFiles}=await build({stdin:{contents:source,resolveDir:new URL('.',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'),loader:'js'},bundle:true,format:'iife',write:false,platform:'browser',define:{'process.env.NODE_ENV':'"development"'}});
await writeFile(new URL('design-preview.js',import.meta.url),outputFiles[0].text);
await writeFile(new URL('design-preview.html',import.meta.url),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DSH reference design fixture</title><style>:root{color-scheme:dark;--dsw-alias-label-primary:#ececec;--dsw-alias-label-secondary:#b9b9b9;--dsw-alias-label-tertiary:#b0b0b0;--dsw-alias-label-caption:#b0b0b0;--dsw-alias-bg-base:#212121;--dsw-alias-interactive-bg-hover:#303030;--dsw-alias-bg-layer-1:#292929;--dsw-alias-border-l1:#444;--dsw-alias-border-l2:#555;--dsw-alias-state-error-primary:#ff9999}*{box-sizing:border-box}body{margin:0;background:var(--dsw-alias-bg-base);color:#ececec;font:14px/1.65 'Segoe UI',sans-serif}main{max-width:740px;margin:40px auto;padding:20px}h1{font-size:20px}nav{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:30px}button{color:inherit;background:transparent;border:0;padding:4px;border-radius:6px;font:inherit;cursor:pointer}nav button{background:#303030}button[data-disclosure-header]{display:flex;align-items:center;gap:8px;text-align:left;max-width:100%}[hidden]{display:none!important}a{color:inherit}.qa-answer{margin-top:32px;max-width:580px}textarea{width:100%;margin-top:28px;min-height:80px;border:0;border-radius:16px;padding:12px;background:#2b2b2b;color:inherit;font:13px/1.6 inherit}.BE0jCW_root{margin-bottom:24px}body:has(.qa-article){background:#141414}body:has(.qa-article) main{max-width:860px}body:has(.qa-article) .qa-answer{max-width:none;margin-top:0}body:has(.qa-article) main>h1,body:has(.qa-article) main>nav,body:has(.qa-article) main>.BE0jCW_root,body:has(.qa-article) textarea{display:none} .xMeOpW_body h3{font-size:18px;margin:20px 0 10px}.xMeOpW_body ul{padding-inline-start:18px;margin:0}.xMeOpW_body li{margin-bottom:8px}.xMeOpW_body a{color:#78aaff;font-weight:600}.xMeOpW_body a svg{margin-inline-end:4px;vertical-align:middle}</style><div id="app"></div><script src="design-preview.js"></script></html>`);
