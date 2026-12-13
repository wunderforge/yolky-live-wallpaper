import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import * as T from 'three';
import {makeOwner} from '../web/src/planet/snow-owner.js';
import {card} from '../web/src/planet/winter-mesh.js';

const roles=['owner','baker','woodworker','forester','warden'];
const up=new T.Vector3(0,1,0),forward=new T.Vector3(0,0,1),feet=new T.Vector3();
for(const role of roles){
  const {actor,update}=makeOwner(new T.Group(),{},card(),role);
  let faces=0,draws=0;
  actor.traverse(m=>{
    if(!m.geometry)return;
    faces+=m.geometry.index.count/3;draws++;
    for(const a of Object.values(m.geometry.attributes))assert.ok(a.array.every(Number.isFinite));
  });
  assert.equal(draws,8);
  assert.ok(faces<=1598,'A resident must stay within the old owner triangle budget');
  console.log({role,faces,draws});
  const pose={ownerN:up,ownerFacing:forward,clock:0,feet};
  update(pose);
  const size=new T.Box3().setFromObject(actor,true);
  assert.ok(size.max.y>.63&&size.max.y<.72&&Math.abs(size.min.y)<.005);
  for(const activity of ['door','ward','trade','tend','read','walk']){
    for(let i=0;i<=40;i++){
      update({...pose,activity,clock:i*.1,ownerTime:i*.1,walking:activity==='walk'?.7:0});
      actor.updateMatrixWorld(true);
      actor.traverse(m=>assert.ok(m.matrixWorld.elements.every(Number.isFinite)));
    }
  }
}
if(process.argv.includes('--logic-only'))process.exit(0);

const folder=path.resolve('dist/v29-resident-proof');fs.mkdirSync(folder,{recursive:true});
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'alpine29-'));
const exe=process.env.CHROME_PATH??path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe');
const source=`<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<body><script>window.onerror=(msg,file,line)=>document.body.textContent=msg+file+line</script><script type="module">
import * as T from 'three';

import {makeOwner} from '/web/src/planet/snow-owner.js';
import {card} from '/web/src/planet/winter-mesh.js';
const scene=new T.Scene();
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(1400,880);
const key=new T.DirectionalLight('#fff1db',2.13);key.position.set(-7,12,11);
const fill=new T.DirectionalLight('#c6ddff',.94);fill.position.set(6,-11,-8);
scene.add(key,fill,new T.HemisphereLight('#f0f5ff','#d4e2e8',1.29));

scene.background=new T.Color(0xc6d8e7);
const cam=new T.OrthographicCamera(-.32,.32,.40,-.40,.01,20);
renderer.setScissorTest(true);
function draw(i,role,dx,dy,dz,activity=''){
  const {actor,wood,update}=makeOwner(scene,{},card(),role);
  update({ownerN:new T.Vector3(0,1,0),ownerFacing:new T.Vector3(0,0,1),clock:1.4,feet:new T.Vector3(),activity,ownerTime:1.4});
  cam.position.set(dx,dy+.34,dz);cam.lookAt(0,.34,0);
  const x=i%4*350,y=i<4?440:0;
  renderer.setScissor(x,y,350,440);renderer.setViewport(x,y,350,440);renderer.render(scene,cam);
  scene.remove(actor,wood);
}
draw(0,'owner',0,.12,2);draw(1,'owner',1.7,.27,1.8);draw(2,'owner',2,.12,.1);draw(3,'owner',.6,1.9,2,'door');
draw(4,'baker',-.48,.31,2);draw(5,'woodworker',1.3,.7,2,'read');draw(6,'forester',-.83,.17,2);draw(7,'warden',.93,.32,2);
document.body.textContent=renderer.domElement.toDataURL();
</script>`;
const server=http.createServer((req,res)=>{
  if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html'});return res.end(source);}
  if(req.url.includes('..')||!/^\/(public\/map-review|web\/src\/planet|node_modules\/three)\/[\w\-\/.]+\.m?js$/.test(req.url)){res.writeHead(404);return res.end();}
  res.writeHead(200,{'Content-Type':'text/javascript'});fs.createReadStream('.'+req.url).pipe(res);
});
server.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
const browser=spawn(exe,['--headless','--no-first-run','--disable-background-networking','--disable-extensions','--enable-unsafe-swiftshader','--use-angle=swiftshader','--user-data-dir='+profile,'--dump-dom','http://127.0.0.1:'+server.address().port],{windowsHide:true});
let html='',err='';browser.stdout.on('data',c=>html+=c);browser.stderr.on('data',c=>err+=c);
await new Promise(resolve=>browser.once('close',resolve));server.close();
const png=html.match(/data:image\/png;base64,([a-zA-Z0-9+/=]+)/);
assert.ok(png,err.slice(-900)+html.slice(-300));
fs.writeFileSync(path.join(folder,'portrait.png'),Buffer.from(png[1],'base64'));
console.log('Wrote portrait.png');
