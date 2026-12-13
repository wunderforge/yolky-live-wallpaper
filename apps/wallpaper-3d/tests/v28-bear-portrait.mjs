import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createAlpineBears} from '../web/src/planet/alpine-bears.js';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';

const bears=createAlpineBears(new T.Scene(),makeAlpineAtlas());
const tris=bears.group.children.reduce((a,b)=>a+b.geometry.index.count*b.count/3,0);
assert.ok(tris<9000);
for(const m of bears.group.children)for(const v of m.geometry.getAttribute('position').array)assert.ok(Number.isFinite(v));
for(const [i,a] of bears.actors.entries()){
  const p=a.position.clone().addScaledVector(a.n,.24*a.size);
  const dir=new T.Vector3(0,0,1).applyQuaternion(a.rotation);
  const hit=bears.pick(new T.Raycaster(p.addScaledVector(dir,.63*a.size),dir.negate()));
  assert.equal(hit?.index,i);assert.ok(bears.tapIndex(i));
  for(let k=0;k<13;k++)bears.update(.05);
  for(const [j,b] of bears.actors.entries()){
    assert.equal(b.state==='notice',j===i);
    assert.equal(b.alert>.8,j===i);
    assert.equal(b.lie<.1,j===i);
  }
  for(let k=0;k<90;k++)bears.update(.05);
  assert.equal(a.state,'sleep');
}
assert.equal(bears.tapIndex(3),false);
assert.equal(bears.pick(new T.Raycaster(new T.Vector3(0,30,0),new T.Vector3(0,1,0))),null);
bears.dispose();
console.log({tris,picking:'three direct hits & independent responses'});
if(process.argv.includes('--logic-only'))process.exit(0);

const folder=path.resolve('dist/v28-bear-art');fs.mkdirSync(folder,{recursive:true});
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bears28-'));
const exe=process.env.CHROME_PATH??path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe');
const source=`<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<body><script>window.onerror=(msg,file,line)=>document.body.textContent=msg+file+line</script><script type="module">
import * as T from 'three';
import {createAlpineBears} from '/web/src/planet/alpine-bears.js';
import {makeAlpineAtlas} from '/web/src/planet/alpine-atlas.js';
const scene=new T.Scene();
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(1200,760);
const bears=createAlpineBears(scene,makeAlpineAtlas());
const group=bears.group;
const key=new T.DirectionalLight('#fff1db',2.13);key.position.set(-7,12,11);
const fill=new T.DirectionalLight('#c6ddff',.94);fill.position.set(6,-11,-8);
scene.add(key,fill,new T.HemisphereLight('#f0f5ff','#d4e2e8',1.29));
const plane=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshBasicMaterial({color:0xc6d8e7}));
plane.rotation.x=-Math.PI/2;
scene.add(plane);scene.background=new T.Color(0xc6d8e7);
const cam=new T.OrthographicCamera(-.58,.58,.551,-.551,.01,20);
renderer.setScissorTest(true);
function draw(i,dx,dy,dz,id=0){
  // Show each actor alone for silhouette review; restore all matrices after.
  const saved=group.children.map(m=>m.instanceMatrix.array.slice());
  for(const m of group.children){
    for(let k=0;k<m.count;k++)if(Math.floor(k/(m.count/3))!==id)
      m.setMatrixAt(k,new T.Matrix4().makeTranslation(0,-32,0));
    m.instanceMatrix.needsUpdate=true;
  }
  const a=bears.actors[id];
  group.quaternion.copy(a.rotation).invert();group.position.copy(a.position).applyQuaternion(group.quaternion).negate();
  group.scale.setScalar(1/a.size);group.position.multiplyScalar(1/a.size);
  const h=i===3?.22:.305;
  cam.position.set(dx,dy+h,dz);cam.lookAt(0,h,.048);
  const x=i%3*400,y=i<3?380:0;
  renderer.setScissor(x,y,400,380);renderer.setViewport(x,y,400,380);renderer.render(scene,cam);
  group.children.forEach((m,k)=>{m.instanceMatrix.array.set(saved[k]);m.instanceMatrix.needsUpdate=true;});
}
draw(3,1.8,1.8,2);
bears.review();
draw(0,0,.35,2);draw(1,1.5,.6,2);draw(2,2,.38,.1);draw(4,-1.7,.6,2,1);
bears.tapIndex(2);for(let k=0;k<12;k++)bears.update(.05);
draw(5,1.3,1.15,2,2);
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
