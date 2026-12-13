import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';

function capture(T,createAlpineTraveller,makeAlpineAtlas){
 const scene=new T.Scene(),atlas=makeAlpineAtlas(),v=createAlpineTraveller(scene,atlas);
 const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),side=330;
 r.setSize(side*3,side*3);r.setScissorTest(true);
 scene.background=new T.Color('#b4cbdb');
 const key=new T.DirectionalLight(0xfff1dc,2.1);scene.add(key,new T.AmbientLight(0xffffff,1.7));
 const camera=new T.OrthographicCamera(-1.94,1.94,1.94,-1.94,.01,15);
 const results={};
 const secs=name=>v.proofSeconds('camp-'+name,1797127200),setup=secs('setup'),pack=secs('pack');
 const person=scene.getObjectByName('The apothecary');
 for(const [i,t] of [setup+5.6,setup+11.95,setup+14.6,setup+16.8,setup+28,secs('tend')+6.32,pack+5.1,pack+11.7,pack+17].entries()){
   v.update(0,{seconds:t});const st=v.state(),cart=v.root.getObjectByName('Saffron dry-goods wagon').parent;
   const at=cart.localToWorld(new T.Vector3(.71,.2,-.09));
   camera.position.set(4.5,3.66,3.64).applyQuaternion(cart.quaternion).add(at);camera.up.set(0,1,0).applyQuaternion(cart.quaternion);camera.lookAt(at);
   key.position.set(3,9,7).applyQuaternion(cart.quaternion);
   const x=i%3*side,y=side*(2-Math.floor(i/3));
   r.setScissor(x,y,side,side);r.setViewport(x,y,side,side);r.render(scene,camera);
   results[i]=[st.action,r.info.render.calls,r.info.render.triangles,person.visible];
 }
 document.body.textContent=JSON.stringify(results)+' '+r.domElement.toDataURL();
}
const page='<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>'+
  '<body><script type="module">import * as T from "three";'+
  'import {createAlpineTraveller} from "/web/src/planet/alpine-traveller.js";'+
  'import {makeAlpineAtlas} from "/web/src/planet/alpine-atlas.js";'+
  '('+capture+')(T,createAlpineTraveller,makeAlpineAtlas);</script>';
const server=http.createServer((req,res)=>{
  if(req.url==='/'){res.setHeader('Content-Type','text/html');return res.end(page);}
  if(req.url.includes('..')||!/^\/(public\/map-review|web\/src\/planet|node_modules\/three\/(build|examples\/jsm))\/[\w./-]+\.m?js$/.test(req.url)||!fs.existsSync('.'+req.url)){
    res.writeHead(404);return res.end();
  }
  res.setHeader('Content-Type','text/javascript');fs.createReadStream('.'+req.url).pipe(res);
});
server.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
const folder=path.resolve('dist/v31-camp');
const exe=process.env.CHROMIUM_HEADLESS??path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe');
try{
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'camp31-'));
  const browser=spawn(exe,['--headless','--no-first-run','--disable-background-networking','--disable-extensions','--enable-unsafe-swiftshader','--use-angle=swiftshader','--user-data-dir='+profile,'--dump-dom','http://127.0.0.1:'+server.address().port],{windowsHide:true,timeout:45000});
  let html='',err='';browser.stdout.on('data',c=>html+=c);browser.stderr.on('data',c=>err+=c);
  await new Promise((resolve,reject)=>{browser.once('close',resolve);browser.once('error',reject);});
  const match=html.match(/<body>(\{.*?\}) data:image\/png;base64,([a-zA-Z0-9+/=]+)/);
  assert.ok(match,err.slice(-600)+html.slice(-400));
  fs.mkdirSync(folder,{recursive:true});
  fs.writeFileSync(path.join(folder,'contact.png'),Buffer.from(match[2],'base64'));
  const rows=Object.values(JSON.parse(match[1]));
  assert.deepEqual(rows.map(r=>r[0]),['pitchTent','gatherBranches','carryBranches','stack','warm','carryBranches','douse','packTent','remount']);
  const packed=rows.at(-1);
  assert(rows[4][1]-packed[1]===3,'settled camp: one canvas, one ring, one glow');
  assert(rows.every(r=>r[1]-packed[1]<=5&&r[2]-packed[2]<1200),'peak camp budget');
  console.log(rows);
}finally{server.close();}
