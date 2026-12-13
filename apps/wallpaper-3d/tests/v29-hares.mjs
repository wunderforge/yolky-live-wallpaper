import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import * as T from 'three';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {createAlpineFauna} from '../web/src/planet/alpine-fauna.js';
import {mountainHare} from '../web/src/planet/hare-coat.js';
import {hare} from '../web/src/planet/snow-visitors.js';
import {winterRabbit} from '../web/src/planet/snow-life.js';

const atlas=makeAlpineAtlas(),trail=winterRabbit(),[coat,ears,pivot]=hare();
assert.equal(pivot.length,3);
for(const actor of [trail.root.children,mountainHare().root.children,mountainHare(undefined,'kit').root.children,[coat,ears]]){
  assert.equal(actor.length,2);
  const tris=actor.reduce((sum,m)=>sum+m.geometry.index.count/3,0);
  assert.ok(tris<=1024);
  for(const m of actor){
    const g=m.geometry;
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
    assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
  }
}
for(const map of [atlas,{...atlas,radius:undefined}]){
  const radius=map.radius??5.35;
  for(const lane of [-.70,0,.53]){
    trail.hop(map,2,lane,.4,.83);
    const p=trail.root.position.clone(),n=p.clone().normalize();
    assert.ok(Math.abs(p.length()-radius-map.height(n)-.036-.075*Math.abs(Math.sin(6))*.83)<1e-6);
    assert.ok(Math.abs(n.angleTo(map.loop.read(2))*radius-Math.abs(lane))<.005);
  }
}
const scene=new T.Scene(),fauna=createAlpineFauna(scene,atlas,{obstacleClearance:()=>Infinity});
const rabbits=fauna.animals.filter(a=>a.kind==='hare');
assert.equal(rabbits.length,4);
assert.equal(rabbits[0].head.geometry,rabbits[3].head.geometry);
assert.equal(rabbits[1].head.geometry,rabbits[2].head.geometry);
for(const target of rabbits){
  scene.updateMatrixWorld(true);
  const ray=new T.Raycaster(target.root.localToWorld(new T.Vector3(0,.45,0)),target.n.clone().negate());
  const id=fauna.animals.indexOf(target);
  assert.equal(fauna.pick(ray)?.index,id);
  assert.ok(fauna.tapIndex(id));
  for(let i=0;i<6;i++)fauna.update(.05);
  for(const a of rabbits)assert.equal(a.alarm>0,a===target);
  for(let i=0;i<80;i++)fauna.update(.05);
}
fauna.dispose();
console.log('All hare partitions, trail heights, four direct hits and independent flights passed.');
if(process.argv.includes('--logic-only'))process.exit(0);

const folder=path.resolve('dist/v29-hares');fs.mkdirSync(folder,{recursive:true});
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'hares29-'));
const exe=process.env.CHROME_PATH??path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe');
const source=`<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<body><script>window.onerror=(msg,file,line)=>document.body.textContent=msg+file+line</script><script type="module">
import * as T from 'three';
import {mountainHare,hare} from '/web/src/planet/hare-coat.js';
import {winterRabbit} from '/web/src/planet/snow-life.js';
const scene=new T.Scene();
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(1200,760);
const key=new T.DirectionalLight('#fff1db',2.13);key.position.set(-7,12,11);
const fill=new T.DirectionalLight('#c6ddff',.94);fill.position.set(6,-11,-8);
scene.add(key,fill,new T.HemisphereLight('#f0f5ff','#d4e2e8',1.29));
const plane=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshBasicMaterial({color:0xc6d8e7}));
plane.rotation.x=-Math.PI/2;
scene.add(plane);scene.background=new T.Color(0xc6d8e7);
const cam=new T.OrthographicCamera(-.18,.18,.171,-.171,.01,20);
renderer.setScissorTest(true);
function draw(i,dx,dy,dz,root){
  scene.add(root);root.visible=true;
  const h=.13;
  cam.position.set(dx,dy+h,dz);cam.lookAt(0,h,0);
  const x=i%3*400,y=i<3?380:0;
  renderer.setScissor(x,y,400,380);renderer.setViewport(x,y,400,380);renderer.render(scene,cam);
  scene.remove(root);
}
const adult=mountainHare(),small=mountainHare(undefined,'kit'),hero=winterRabbit();
draw(0,0,.35,2,hero.root);draw(1,1.5,.6,2,adult.root);draw(2,2,.38,.1,adult.root);
adult.head.rotation.set(.54,-.5,0);adult.root.scale.y=.73;
draw(3,-1.8,1.8,2,adult.root);
draw(4,-1.7,.6,2,small.root);
const [b,e,p]=hare(),hunt=new T.Group();
hunt.add(b,e);hunt.scale.setScalar(1/3.18);e.position.set(...p);e.rotation.x=-.42;
draw(5,1.5,1.15,-2,hunt);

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
