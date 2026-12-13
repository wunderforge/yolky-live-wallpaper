import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';

// Camp frames share a fixed camera; road frames track the torso so only
// actual limb motion (not whole-mesh translation) changes the foot mask.
function capture(T,createAlpineTraveller,makeAlpineAtlas){
  const scene=new T.Scene(),v=createAlpineTraveller(scene,makeAlpineAtlas());
  const dog=scene.getObjectByName('Copper | travelling spitz');
  for(const o of v.root.children)o.visible=o===dog;
  dog.children[1].visible=false; // omit the contact decal from the mask
  const r=new T.WebGLRenderer({alpha:true,preserveDrawingBuffer:true});
  const side=256,gl=r.getContext(),camera=new T.OrthographicCamera(-.34,.34,.34,-.34,.01,5);
  r.setSize(side*4,side*3);r.setScissorTest(true);
  const key=new T.DirectionalLight(0xfff1dc,2.1);scene.add(key,new T.AmbientLight(0xffffff,1.7));
  const result={camp:[],road:[],wake:[]};
  for(const mode of ['camp','road','wake']){
    const wake=mode==='wake',road=mode==='road',t=v.proofSeconds(wake?'camp':mode,1797127200);
    const times=wake?[0,.34,.92,3]:road?[0,.08,.16,.24]:[0,2.5,5,7.5];
    v.reset();let last=0;
    for(const [i,elapsed] of times.entries()){
      const count=Math.max(1,Math.round((elapsed-last)*60));
      for(let k=1;k<=count;k++)v.update((elapsed-last)/count,{seconds:t+last+(elapsed-last)*k/count});
      if(wake&&!i)v.tapIndex('dog');
      for(const o of v.root.children)o.visible=o===dog;
      last=elapsed;
      if(!i||road){
        const at=dog.localToWorld(new T.Vector3(0,.18,0));
        camera.position.set(...(wake?[.01,.41,2]:[2,.1,.05])).applyQuaternion(dog.quaternion).add(at);
        camera.up.set(0,1,0).applyQuaternion(dog.quaternion);camera.lookAt(at);
        key.position.set(4,9,7).applyQuaternion(dog.quaternion);
      }
      const x=i*side,y=road?0:wake?side:2*side;
      r.setViewport(x,y,side,side);r.setScissor(x,y,side,side);r.render(scene,camera);
      const pixels=new Uint8Array(side*side*4);
      gl.readPixels(x,y,side,side,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      let minX=side,maxX=0,minY=side,hash=0,samples=0;
      for(let j=0;j<side*side;j++)if(pixels[4*j+3]>127){
        minY=Math.min(minY,j>>8);
        if((j>>8)<minY+10){
          minX=Math.min(minX,j%side);maxX=Math.max(maxX,j%side);
          hash=(Math.imul(hash,31)+j)|0;samples++;
        }
      }
      result[mode].push({elapsed,minX,maxX,minY,hash,samples});
    }
  }
  document.body.textContent=JSON.stringify(result)+' '+r.domElement.toDataURL();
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
const folder=path.resolve('dist/v30-scout');
const exe=process.env.CHROMIUM_HEADLESS??path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe');
try{
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'scout30-'));
  const browser=spawn(exe,['--headless','--no-first-run','--disable-background-networking','--disable-extensions','--enable-unsafe-swiftshader','--use-angle=swiftshader','--user-data-dir='+profile,'--dump-dom','http://127.0.0.1:'+server.address().port],{windowsHide:true,timeout:45000});
  let html='',err='';browser.stdout.on('data',c=>html+=c);browser.stderr.on('data',c=>err+=c);
  await new Promise((resolve,reject)=>{browser.once('close',resolve);browser.once('error',reject);});
  const match=html.match(/<body>(\{.*?\}) data:image\/png;base64,([a-zA-Z0-9+/=]+)/);
  assert.ok(match,err.slice(-600)+html.slice(-400));
  fs.mkdirSync(folder,{recursive:true});
  fs.writeFileSync(path.join(folder,'contact.png'),Buffer.from(match[2],'base64'));
  const {camp,road,wake}=JSON.parse(match[1]);
  console.log({camp,road,wake});
  assert([...camp,...road].every(p=>p.samples>20));
  assert.equal(new Set(camp.map(p=>[p.minX,p.minY,p.maxX].join(','))).size,1);
  assert(Math.max(...camp.map(p=>p.samples))-Math.min(...camp.map(p=>p.samples))<8,'contact silhouette drift');
  assert(wake.every(p=>p.samples>20));
  assert.equal(new Set(road.map(p=>p.hash)).size,4);
  console.log('PASS stationary resting paw pixels and distinct moving footfalls');
}finally{server.close();}
