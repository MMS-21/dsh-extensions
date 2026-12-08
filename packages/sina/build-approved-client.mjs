import{readFile,writeFile}from'node:fs/promises';
import{createSessionAdapter}from'./native/session-adapter.mjs';
import{projectApprovedAnswerEvent}from'./native/approved-answer-events.mjs';
import{createApprovedTransport}from'./native/approved-transport.mjs';
import{createApprovedArtifactProjector}from'./native/approved-artifacts.mjs';
import{bindDshTheme}from'./native/theme-bridge.mjs';
import{createNativeModelSelection}from'./native/model-selection.mjs';
const favicon=(await readFile(new URL('./native/sina-favicon.png',import.meta.url))).toString('base64');
const helpers=[`const SINA_FAVICON="data:image/png;base64,${favicon}";`,`const SINA_PRESET_ID='sina-analytics';`,createNativeModelSelection,createSessionAdapter,projectApprovedAnswerEvent,createApprovedTransport,createApprovedArtifactProjector,bindDshTheme].map(value=>value.toString()).join('\n');
const source=(await readFile(new URL('./native/approved-client-source.js',import.meta.url),'utf8')).replace('// APPROVED HELPERS',()=>helpers);
const approved=await readFile(new URL('./native/approved/module.js',import.meta.url),'utf8');
const guard='try {\n'+approved+'\n} catch (error) {\n'+
 'if (!String(error?.message).includes(\'duplicate factory registration for "@local/dsh-sina/approved"\')) throw error;\n}\n';
await writeFile(new URL('./native/approved-client.js',import.meta.url),guard+source);
console.log('Built approved UI candidate; installed entry remains unchanged.');
