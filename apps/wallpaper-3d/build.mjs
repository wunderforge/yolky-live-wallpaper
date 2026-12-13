import fs from 'node:fs';
import path from 'node:path';
import {build} from 'vite';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const base=fileURLToPath(new URL('.',import.meta.url)),root=path.join(base,'web'),out=process.env.YOLKY_WEB_OUT?path.resolve(process.env.YOLKY_WEB_OUT):path.join(base,'dist','web');
if(!out.startsWith(path.join(base,'dist')+path.sep))throw new Error('Build output must stay in this app’s dist folder');
const keep=['DRACO-LICENSE.txt','THREE-LICENSE.txt','HYG-CATALOGUE-LICENSE.txt','map-review/map.mjs','models/yolky.glb','models/companion.glb','models/traveller-horse.glb','models/yolky-draco/draco_decoder.js','models/yolky-draco/draco_decoder.wasm','models/yolky-draco/draco_wasm_wrapper.js','snow-fallback.jpg'];
await build({root,configFile:false,base:'./',publicDir:false,plugins:[{name:'winter-only',transformIndexHtml:{order:'pre',handler(html){
return html.replace(/<meta name="description"[^>]+>/,'<meta name="description" content="Yolky at home on a tiny winter planet." />').replace(/<title>[^<]*<\/title>/,'<title>Yolky 3D Snow</title>').replace(/^\s*<(?:meta\s+(?:name="twitter:[^"]+"|property="og:[^"]+")|link\s+rel="canonical")[^>]+>\s*$/gm,'').replace('src="/src/main.js"','src="/src/snow-wallpaper-entry.js"');
}}}],build:{outDir:out,emptyOutDir:true,target:'es2022',assetsInlineLimit:0,chunkSizeWarningLimit:1500}});
for(const f of keep){const t=path.join(out,f);fs.mkdirSync(path.dirname(t),{recursive:true});fs.copyFileSync(path.join(base,'public',f),t);}
fs.copyFileSync(path.join(base,'public','alpine-fallback.jpg'),path.join(out,'alpine-fallback.jpg'));
execFileSync(process.execPath,[path.join(base,'tools','bake-alpine-terrain.mjs'),path.join(out,'alpine','terrain-v1.bin')],{stdio:'inherit'});
