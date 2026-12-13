import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';

const out=path.resolve('dist/v23-fauna'),cwd=process.cwd();
fs.mkdirSync(out,{recursive:true});
const html=`<!DOCTYPE html><img src="/hold" hidden>
<script>window.onerror=(message,file,line)=>{document.body.append(message+" "+file+":"+line);fetch("/done");}</script><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module">
import * as T from 'three';
import {makeAlpineAtlas} from '/web/src/planet/alpine-atlas.js';
import {createAlpineTerrain} from '/web/src/planet/alpine-terrain-render.js';
import {createAlpineFauna} from '/web/src/planet/alpine-fauna.js';
import {villageSites} from '/web/src/planet/alpine-town-life.js';
const scene=new T.Scene(),atlas=makeAlpineAtlas(),camera=new T.PerspectiveCamera(30,1,.02,160);
const terrain=createAlpineTerrain(scene,atlas,{sites:villageSites(atlas)});
const fauna=createAlpineFauna(scene,atlas,terrain);
scene.background=new T.Color(0x85bbd3);
const sun=new T.DirectionalLight(0xffedce,2.0);
scene.add(sun,new T.HemisphereLight(0xe7f5ff,0xffede1,1.8));
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
r.setSize(460,460);
const shots={};
for(let i=0;i<200;i++)fauna.update(1/30,{seconds:i/30});
for(const a of fauna.animals){
  const n=a.n,eye=a.root.position.clone();
  const side=new T.Vector3(1,0,.4).applyQuaternion(a.root.quaternion).normalize();
  const distance=a.kind==='deer'?2.9:1.47;
  camera.position.copy(eye).addScaledVector(n,distance*.72).addScaledVector(side,distance*.78);
  camera.up.copy(n);camera.lookAt(eye.addScaledVector(n,a.kind==='deer'?.23:.09));
  camera.updateMatrixWorld(true);
  sun.position.copy(n).addScaledVector(side,.66);
  terrain.update(camera);fauna.update(0,{seconds:6.7,camera});
  r.render(scene,camera);
  shots[a.id]=r.domElement.toDataURL().split(',')[1];
}
camera.position.copy(atlas.lake).multiplyScalar(95);camera.up.set(0,1,0);camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
sun.position.copy(atlas.lake);terrain.update(camera);fauna.update(0,{seconds:6.7,camera});
r.render(scene,camera);
shots.overview=r.domElement.toDataURL().split(',')[1];
const tree=fauna.squirrels[1],view=new T.Vector3(.84,0,.54).applyQuaternion(tree.root.quaternion);
camera.up.copy(tree.n);camera.position.copy(tree.root.position).addScaledVector(view,1.62).addScaledVector(tree.n,.55);
camera.lookAt(tree.root.position.clone().addScaledVector(tree.n,.36));camera.updateMatrixWorld(true);
sun.position.copy(tree.n).addScaledVector(view,.87);terrain.update(camera);
for(const [label,seconds] of [['forage',27.9],['climb',29.45],['peek',31.1]]){
 for(let i=0;i<36;i++)fauna.update(1/30,{seconds:seconds-(35-i)/30,camera});
 r.render(scene,camera);
 shots[label]=r.domElement.toDataURL().split(',')[1];
}
const pasture=atlas.nodes.pasture.n;
camera.up.copy(pasture);
camera.position.copy(atlas.loop.read(70.6)).multiplyScalar(27);
camera.lookAt(fauna.animals[2].root.position);camera.updateMatrixWorld(true);
sun.position.copy(pasture);terrain.update(camera);fauna.update(.1,{seconds:41,camera});r.render(scene,camera);
shots.herd=r.domElement.toDataURL().split(',')[1];
const block=document.createElement('script');block.type='application/json';block.id='shots';block.textContent=JSON.stringify(shots);
fetch('/done',{method:'POST',body:block.textContent});
</script>`;
let hold,payload;
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 if(name==='/hold'){hold=res;return;}
 if(name==='/done'){const chunks=[];req.on('data',v=>chunks.push(v));req.on('end',()=>{payload=Buffer.concat(chunks).toString(); hold?.end();res.end();});return;}
 if(name==='/'){res.setHeader('Content-Type','text/html');return res.end(html);}
 const file=path.resolve(cwd,'.'+name);
 if(!file.startsWith(cwd+path.sep)||!fs.existsSync(file)||!/[.]m?js$/.test(file)){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type','text/javascript');fs.createReadStream(file).pipe(res);
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const shell=process.env.CHROMIUM_HEADLESS||path.join(os.homedir(),'AppData/Local/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe');
try{
 const child=spawn(shell,['--headless','--user-data-dir='+fs.mkdtempSync(path.join(out,'profile-')),'--disable-background-networking','--disable-extensions','--enable-unsafe-swiftshader','--use-angle=swiftshader','--dump-dom','http://127.0.0.1:'+server.address().port+'/'],{timeout:60000,windowsHide:true});
 const output=[];child.stdout.on('data',v=>output.push(v));child.stderr.on('data',v=>process.stderr.write(v));
 await new Promise((ok,fail)=>{child.once('error',fail);child.once('close',ok);});

 if(!payload)console.log(child.exitCode,Buffer.concat(output).toString().slice(-700));assert.ok(payload,'missing fauna proof');
 const shots=JSON.parse(payload);assert.equal(Object.keys(shots).length,17);
 for(const [k,b64] of Object.entries(shots))fs.writeFileSync(path.join(out,k+'.png'),Buffer.from(b64,'base64'));
 console.log('Rendered',Object.keys(shots));
}finally{server.close();}
