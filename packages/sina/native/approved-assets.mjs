import {readdir,readFile} from 'node:fs/promises';
import {extname} from 'node:path';
const mime={'.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.gif':'image/gif','.css':'text/css','.mjs':'text/javascript','.zip':'application/zip','.yaml':'text/yaml','.jpg':'image/jpeg','.json':'application/json'};
export async function registerApprovedAssets(ctx){
  const root=new URL('./approved/',import.meta.url),stops=[];
  for(const name of await readdir(root)){
    const type=mime[extname(name)];if(!type)continue;
    stops.push(ctx.connection.fetch.register({path:`/api/sina-approved/assets/${name}`,methods:['GET'],requestBody:'buffered',async fetch(){return new Response(await readFile(new URL(name,root)),{headers:{'Content-Type':type,'Cache-Control':'private, max-age=3600'}});}}));
  }
  return()=>stops.reverse().forEach(stop=>stop());
}
