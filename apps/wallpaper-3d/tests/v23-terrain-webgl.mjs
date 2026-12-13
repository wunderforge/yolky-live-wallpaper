import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {bakeAlpineTerrain} from '../web/src/planet/alpine-terrain-render.js';
const output='dist/v23-terrain';
fs.mkdirSync(output,{recursive:true});
const bake=bakeAlpineTerrain(makeAlpineAtlas());
let held;
const html=`<body><img hidden src="/hold"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module">
import * as T from 'three';
import {makeAlpineAtlas} from '/web/src/planet/alpine-atlas.js';
import {createAlpineTerrain} from '/web/src/planet/alpine-terrain-render.js';
import {createAlpineView} from '/web/src/planet/alpine-lens.js';
import {alpineSeason} from '/web/src/planet/alpine-season.js';
const result={shots:{},stats:[]};
try{
 const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
 R.debug.onShaderError=(gl,_,v,f)=>result.error=gl.getShaderInfoLog(v)+' '+gl.getShaderInfoLog(f);
 R.setSize(356,750);R.setClearColor(0x7299b9);
 const scene=new T.Scene(),atlas=makeAlpineAtlas(),camera=new T.PerspectiveCamera();
 const q=new T.Quaternion(),lens=createAlpineView(camera,atlas,q);
 const bake=await fetch('/data').then(r=>r.arrayBuffer()),time=performance.now();
 const terrain=createAlpineTerrain(scene,atlas,{bake});
 result.decode=performance.now()-time;
 scene.add(new T.HemisphereLight(0xf0f5ff,0xd4e2e8,1.29));
 const sun=new T.DirectionalLight(0xfff1db,2.13);scene.add(sun);
 for(const [name,lon,lat,zoom,date,snow] of [
   ['summer',22,16,.57,0,0],['autumn',22,16,.57,3,0],['winter',22,16,.57,6,.75],
   ['summit',66,59,.42,0,0],['town-low',22,16,.46,0,0],['delta',159,-24,.59,0,0],['wide',43,30,0,0,0]
 ]){
  q.setFromUnitVectors(new T.Vector3(0,0,1),atlas.toN([lon,lat]));
  lens.update(zoom,356/750);sun.position.set(-7,12,11).applyQuaternion(q);
  terrain.update(camera,snow,alpineSeason(Date.UTC(2026,date,1)/1000));
  R.render(scene,camera);
  result.stats.push([name,R.info.render.calls,R.info.render.triangles]);
  result.shots[name]=R.domElement.toDataURL().split(',')[1];
 }
 terrain.dispose();R.dispose();
}catch(e){result.error=e.stack;}
const r=document.createElement('script');r.type='application/json';r.id='results';r.textContent=JSON.stringify(result);document.body.append(r);fetch('/done');
</script></body>`;
const server=http.createServer((req,res)=>{
  if(req.url==='/'){res.setHeader('Content-Type','text/html');return res.end(html);}
  if(req.url==='/data')return res.end(bake);
  if(req.url==='/hold'){held=res;return;}
  if(req.url==='/done'){held?.end();return res.end();}
  if(!/^\/(web\/src\/planet|public\/map-review|node_modules\/three\/(?:build|examples\/jsm))\/[\w\-./]+\.m?js$/.test(req.url)||req.url.includes('..')){res.writeHead(404);return res.end();}
  res.setHeader('Content-Type','text/javascript');res.end(fs.readFileSync('.'+req.url));
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
try{
  const shell=process.env.CHROMIUM_HEADLESS||path.join(os.homedir(),'AppData/Local/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe');
  const child=spawn(shell,['--headless','--user-data-dir='+fs.mkdtempSync(path.resolve(output,'profile-')),'--no-first-run','--disable-background-networking','--disable-extensions','--enable-unsafe-swiftshader','--use-angle=swiftshader','--dump-dom','http://127.0.0.1:'+server.address().port+'/'],{windowsHide:true,timeout:60000});
  const chunks=[];child.stdout.on('data',v=>chunks.push(v));child.stderr.on('data',v=>process.stderr.write(v));
  await new Promise((ok,bad)=>{child.once('error',bad);child.once('close',(code,signal)=>{console.log({code,signal});ok();});});
  const body=Buffer.concat(chunks).toString().match(/<script type="application\/json" id="results">([^]*?)<\/script>/);
  if(!body)console.log(Buffer.concat(chunks).toString().slice(0,430));
  assert.ok(body,'Missing terrain evidence');
  const {error,shots,stats,decode}=JSON.parse(body[1]);assert.ok(!error,error);
  for(const [name,data] of Object.entries(shots))fs.writeFileSync(path.join(output,name+'.png'),Buffer.from(data,'base64'));
  assert.notEqual(shots.summer,shots.autumn);assert.notEqual(shots.autumn,shots.winter);
  console.log({decode,stats});
}finally{held?.end();server.closeAllConnections();server.close();}

