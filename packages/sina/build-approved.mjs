import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dirname,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile,copyFile,readdir,cp} from 'node:fs/promises';
const source=process.env.SINA_UPSTREAM_SOURCE?resolve(process.env.SINA_UPSTREAM_SOURCE):fileURLToPath(new URL('../../../research/data-formulator-approved/',import.meta.url));
const revision='8fbe65f3e0111d94d70a0955ce0104dd3bef5ed5';
if(execFileSync('git',['rev-parse','HEAD'],{cwd:source,encoding:'utf8'}).trim()!==revision)throw new Error('Use the pinned approved upstream revision '+revision);
await cp(new URL('./upstream/overrides/src/',import.meta.url),source+'/src',{recursive:true});
const sourceRequire=createRequire(source+'/package.json');
const {build,transform}=sourceRequire('esbuild');
const sass=sourceRequire('sass');
const outdir=fileURLToPath(new URL('./native/approved/',import.meta.url));await mkdir(outdir,{recursive:true});
const pluginPath=source+'/vite-plugins/dfReactRuntime.sina.mjs';
await writeFile(pluginPath,(await transform(await readFile(source+'/vite-plugins/dfReactRuntime.ts','utf8'),{loader:'ts',format:'esm'})).code);
const {dfReactRuntime}=await import(pathToFileURL(pluginPath).href);
const upstreamRuntime=dfReactRuntime({root:source});upstreamRuntime.configResolved({command:'build',mode:'production'});
await build({entryPoints:[source+'/src/sina/entry.tsx'],outfile:outdir+'/view.cjs',bundle:true,format:'cjs',platform:'browser',target:'chrome130',jsx:'automatic',
  external:['react','react/*','react-dom','react-dom/*'],
  loader:{'.svg':'file','.png':'file','.webp':'file','.woff':'file','.woff2':'file','.ttf':'file','.gif':'file'},
  assetNames:'[name]-[hash]',publicPath:'/api/sina-approved/assets',minify:true,logLevel:'warning',
  define:{'process.env.NODE_ENV':'"production"','import.meta.env.DEV':'false','import.meta.hot':'undefined'},
  plugins:[{name:'approved-upstream-runtime',setup(build){
    build.onResolve({filter:/^@sina\/dsh-thread-projection$/},()=>({path:fileURLToPath(new URL('./native/dsh-thread-projection.mjs',import.meta.url))}));
    build.onResolve({filter:/^@sina\/dsh-formulator-projection$/},()=>({path:fileURLToPath(new URL('./native/dsh-formulator-projection.mjs',import.meta.url))}));
    build.onResolve({filter:/^@sina\/spatial-thread-layout$/},()=>({path:fileURLToPath(new URL('./native/spatial-thread-layout.mjs',import.meta.url))}));
    build.onResolve({filter:/[\\/]approved[\\/]thread-graph\.mjs$/},()=>({path:source+'/src/app/threadGraph.ts'}));
    build.onResolve({filter:/^virtual:df-react-runtime/},args=>({path:args.path,namespace:'sina-upstream-runtime'}));
    build.onLoad({filter:/.*/,namespace:'sina-upstream-runtime'},async args=>({contents:await upstreamRuntime.load.call({addWatchFile(){}},'\0'+args.path),loader:'js'}));
    build.onResolve({filter:/\?raw$/},args=>({path:sourceRequire.resolve(args.path.slice(0,-4),{paths:[args.resolveDir]}),namespace:'sina-raw'}));
    build.onLoad({filter:/.*/,namespace:'sina-raw'},async args=>({contents:'export default '+JSON.stringify(await readFile(args.path,'utf8')),loader:'js'}));
  }},{name:'approved-scss',setup(build){build.onLoad({filter:/\.scss$/},args=>({contents:sass.compile(args.path,{loadPaths:[source+'/node_modules'],quietDeps:true}).css,loader:'css',resolveDir:dirname(args.path)}));}}],
  banner:{js:'/* Approved Sina UI adapted from Microsoft Data Formulator (MIT). See UPSTREAM-LICENSE.txt. */'},
});
// Reuse Microsoft's thread graph and branching rules in the native session
// adapter. This pure module is shared by the DSH chat projection; the large
// Data Formulator application shell stays in its own Connected data surface.
await build({entryPoints:[source+'/src/app/threadGraph.ts'],outfile:outdir+'/thread-graph.mjs',
  bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,logLevel:'warning',
  plugins:[{name:'sina-thread-root-ids',setup(graphBuild){
    graphBuild.onResolve({filter:/^\.\.\/components\/ComponentType$/},()=>({path:'root-ids',namespace:'sina-thread-root-ids'}));
    graphBuild.onLoad({filter:/.*/,namespace:'sina-thread-root-ids'},()=>({loader:'js',contents:
      'export const createConversationRootId=(id=crypto.randomUUID())=>`conversation-root:${id}`;export const isConversationRootId=id=>!!id?.startsWith("conversation-root:");'}));
  }}]});
await copyFile(sourceRequire.resolve('pdfjs-dist/build/pdf.worker.min.mjs'),outdir+'/pdf.worker.min.mjs');
await copyFile(source+'/py-src/data_formulator/analyst/chart_catalog.json',outdir+'/chart-catalog.json');
for(const name of await readdir(source+'/public/demos')){
  if(/\.(zip|webp|png)$/.test(name))await copyFile(source+'/public/demos/'+name,outdir+'/'+name);
}
await writeFile(outdir+'/demos.yaml',(await readFile(source+'/public/demos/demos.yaml','utf8')).replaceAll('/demos/','/api/sina-approved/assets/'));
const bundle=await readFile(outdir+'/view.cjs','utf8');
const css=await readFile(outdir+'/view.css','utf8');
await writeFile(outdir+'/module.js','window.__ModuleLoader__.load({id:"@local/dsh-sina/approved",factory(require){globalThis.__SINA_NATIVE_HOST__=true;const module={exports:{}};let exports=module.exports;\n'+bundle+'\nreturn {...module.exports,css:'+JSON.stringify(css.replaceAll(':root',':host'))+'};}});\n');
console.log('Built the approved source as a host-React module, with scoped CSS/assets.');
