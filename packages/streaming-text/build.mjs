import {build} from '../shell-theme/node_modules/esbuild/lib/main.js';
import {writeFile} from 'node:fs/promises';
const result = await build({entryPoints:[new URL('./src/client.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1')], bundle:true, format:'cjs', platform:'browser', write:false, target:'chrome120'});
await writeFile(new URL('./client.js',import.meta.url), 'window.__ModuleLoader__.load({id:"@local/dsh-streaming-text",factory(require){const module={exports:{}};const exports=module.exports;\n'+result.outputFiles[0].text+'\nreturn module.exports.createPlugin(require);}});\n');
