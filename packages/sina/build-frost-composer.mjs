import {build} from 'esbuild';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const cwd=fileURLToPath(new URL('.',import.meta.url));
export async function frostComposerPayload(){
 const result=await build({absWorkingDir:cwd,entryPoints:['frost-composer.mjs'],bundle:true,format:'cjs',external:['react','react/*','react-dom','react-dom/*'],write:false});
 const cli=JSON.parse(await readFile(new URL('./node_modules/@tailwindcss/cli/package.json',import.meta.url),'utf8')).bin.tailwindcss;
 const css=execFileSync(process.execPath,[new URL('./node_modules/@tailwindcss/cli/'+cli,import.meta.url).pathname.replace(/^\/(?=[A-Za-z]:)/,''),'-i','frost-composer.css'],{cwd,encoding:'utf8'}).replaceAll(':root',':host');
 return 'const {ChatComposer,PaperclipIcon}=(()=>{const module={exports:{}};\n'+result.outputFiles[0].text+'\nreturn module.exports;})();\nconst frostComposerCss='+JSON.stringify(css)+';';
}
