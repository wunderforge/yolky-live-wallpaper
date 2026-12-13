import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const root=process.cwd(),out=path.join(root,'dist','v24-companion');
fs.mkdirSync(out,{recursive:true});
const html=`<!doctype html><title>Companion inspection</title>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<img src="/hold" hidden><script type=module>
import * as T from 'three';
import {createSnowFriend} from '/web/src/planet/snow-friend.js';
import {makeSphereMap} from '/web/src/planet/sphere-map.js';
import * as chart from '/public/map-review/map.mjs';
const map=makeSphereMap(chart);
const dog=createSnowFriend({map,root:new T.Group(),random:()=>.4});
const scene=new T.Scene(),camera=new T.OrthographicCamera(-.5,.5,.5,-.5,.01,10);
scene.background=new T.Color(0xb6cad5);
const hemi=new T.HemisphereLight('#f0f5ff','#d4e2e8',1.29);scene.add(hemi);
const key=new T.DirectionalLight('#fff1db',2.13);key.position.set(-7,12,11);scene.add(key);
const fill=new T.DirectionalLight('#c6ddff',.94);fill.position.set(6,-11,-8);scene.add(fill);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;renderer.setSize(500,500);
const board=document.createElement('canvas');board.width=1500;board.height=1000;
const ctx=board.getContext('2d');
for(const [i,[ax,ay,az,span,tx,ty,tz,sit]] of [[0,.1,2,.48,0,.359,.147],[1.39,.34,2,.495,0,.35,.15],[2,.23,.1,.50,0,.36,.158],[1.44,.98,2,.90,0,.268,.015],[2,.26,.03,.9,0,.265,.015],[0,2,.55,.83,0,.28,.04,true]].entries()){
 dog.reset('friend');
 const n=map.loop.read(.65,new T.Vector3());
 const f=dog.tick(0,{dogN:n,seconds:0});const a=f.actor;
 if(sit){
   const view=new T.Vector3(0,2,.5).applyQuaternion(a.quaternion).add(a.position);
   dog.greet(view);
   for(let j=1;j<34;j++)dog.tick(.05,{seconds:j*.05,dogN:n});
 }
 a.position.set(0,0,0);a.quaternion.identity();scene.add(a);
 camera.left=camera.bottom=-span/2;camera.top=camera.right=span/2;camera.updateProjectionMatrix();
 camera.position.set(ax+tx,ay+ty,az+tz);camera.lookAt(tx,ty,tz);
 renderer.render(scene,camera);ctx.drawImage(renderer.domElement,500*(i%3),500*Math.floor(i/3));
}
const result=document.createElement('script');result.id='evidence';result.type='application/json';
result.textContent=JSON.stringify({image:board.toDataURL().split(',')[1],draws:renderer.info.render.calls,triangles:renderer.info.render.triangles});document.body.append(result);
fetch('/done');
</script>`;
let held;
const server=http.createServer((req,res)=>{
 const n=new URL(req.url,'http://127.0.0.1').pathname;
 if(n==='/'){res.setHeader('Content-Type','text/html');return res.end(html);}
 if(n==='/hold'){held=res;return;}
 if(n==='/done'){held?.end();return res.end();}
 const f=path.join(root,n);
 if(!f.startsWith(root+path.sep)||!/^\/(node_modules\/three|web\/src|public\/map-review)\/.+\.m?js$/.test(n)||!fs.existsSync(f)){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type','application/javascript');res.end(fs.readFileSync(f));
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const shell=process.env.CHROMIUM_HEADLESS||path.join(os.homedir(),'AppData/Local/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe');
try{
 const child=spawn(shell,['--headless','--disable-background-networking','--disable-extensions','--no-first-run','--user-data-dir='+fs.mkdtempSync(path.join(out,'profile-')),'--enable-unsafe-swiftshader','--use-angle=swiftshader','--dump-dom','http://127.0.0.1:'+server.address().port+'/'],{windowsHide:true,timeout:30000});
 const chunks=[];child.stdout.on('data',v=>chunks.push(v));child.stderr.on('data',v=>process.stderr.write(v));
 await new Promise((ok,fail)=>{child.once('error',fail);child.once('close',ok);});
 const m=Buffer.concat(chunks).toString().match(/<script id="evidence" type="application\/json">([^]*?)<\/script>/);
 assert.ok(m,'No WebGL proof');
 const {image,draws,triangles}=JSON.parse(m[1]);
 fs.writeFileSync(path.join(out,'portrait.png'),Buffer.from(image,'base64'));
 assert.ok(draws===4&&triangles<1700);
 console.log({draws,triangles});
}finally{server.closeAllConnections();server.close();}
