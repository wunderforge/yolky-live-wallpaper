import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createAlpineTraveller} from '../web/src/planet/alpine-traveller.js';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {winterPack} from '../web/src/planet/winter-pack.js';

const atlas=makeAlpineAtlas(),scene=new T.Scene();
const pack=winterPack()('control',[{tone:0xffffff}]).root.children[0].geometry;
const original=pack.attributes.color.array.slice();
const caravan=createAlpineTraveller(scene,atlas);
const trader=scene.getObjectByName('The apothecary');
const dog=scene.getObjectByName('Copper | travelling spitz');
const total=o=>{let t=0; o.traverse(m=>{if(m.geometry)t+=m.geometry.index.count/3;});return t;};
console.log({trader:total(trader),dog:total(dog)});
assert(total(trader)<4000&&total(dog)<4500);
assert.deepEqual(pack.attributes.color.array,original);
assert.notDeepEqual(dog.children[0].geometry.attributes.color.array,original);
for(const group of [trader,dog])group.traverse(o=>{
  if(o.geometry)for(const a of Object.values(o.geometry.attributes))assert(a.array.every(Number.isFinite));
});
for(const kind of ['road','market','camp','herbs','home']){
  const seconds=caravan.proofSeconds(kind,1797127200);
  for(const [name,object] of [['dog',dog],['traveller',trader]]){
    caravan.reset();caravan.update(0,{seconds});scene.updateMatrixWorld(true);
    const witness=caravan.tapWitnesses().find(([id])=>id===name)[1];
    const dir=new T.Vector3(.15,1,.2).normalize().applyQuaternion(object.quaternion);
    const ray=new T.Raycaster(witness.clone().addScaledVector(dir,.4),dir.negate());
    assert.equal(caravan.pick(ray)?.index,name);
    assert(caravan.tapIndex(name));assert(!caravan.tapIndex(name));
    caravan.update(.3,{seconds:seconds+.3});
    const a=caravan.state().attention;
    assert.equal(a[name],1);
    assert.equal(a.horse,0);
    assert.equal(a[name==='dog'?'traveller':'dog'],0);
    caravan.update(1.45,{seconds:seconds+1.75});
    assert.equal(caravan.state().attention[name],0);
  }
}
console.log('PASS 5 states/independent greetings, cooldown, recovery and control wolf');
if(process.argv.includes('--logic-only'))process.exit(0);

const folder=path.resolve('dist/v29-caravan-art');fs.mkdirSync(folder,{recursive:true});
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'copper29-'));
const exe=process.env.CHROME_PATH??path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe');
const source=`<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<body><script>window.onerror=(msg,file,line)=>document.body.textContent=msg+file+line</script><script type="module">
import * as T from 'three';
import {createAlpineTraveller} from '/web/src/planet/alpine-traveller.js';
import {makeAlpineAtlas} from '/web/src/planet/alpine-atlas.js';
const scene=new T.Scene(),renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(1200,800);
const caravan=createAlpineTraveller(scene,makeAlpineAtlas());
const actor=scene.getObjectByName('The apothecary'),dog=scene.getObjectByName('Copper | travelling spitz');
scene.background=new T.Color(0xc6d8e7);
const key=new T.DirectionalLight('#fff1db',2.13),fill=new T.DirectionalLight('#c6ddff',.94);
scene.add(key,fill,new T.HemisphereLight('#f0f5ff','#d4e2e8',1.29));
renderer.setScissorTest(true);
function draw(i,subject,dx,dy,dz,when,tap=false){
  const seconds=caravan.proofSeconds(when,1797127200);
  caravan.reset();caravan.update(0,{seconds});
  if(tap){caravan.tapIndex(subject===actor?'traveller':'dog');caravan.update(.39,{seconds:seconds+.39});}
  for(const child of caravan.root.children)child.visible=child===subject;
  const u=subject===actor?.464:.345,h=subject===actor?.41:.18;
  const cam=new T.OrthographicCamera(-u,u,u,-u,.01,20);
  const at=subject.localToWorld(new T.Vector3(0,h,0));
  const place=(obj,x,y,z)=>obj.position.set(x,y,z).applyQuaternion(subject.quaternion);
  place(key,-7,12,11);place(fill,6,-11,-8);
  place(cam,dx,dy,dz);cam.position.add(at);cam.up.set(0,1,0).applyQuaternion(subject.quaternion);cam.lookAt(at);
  renderer.setScissor(i%3*400,i<3?400:0,400,400);
  renderer.setViewport(i%3*400,i<3?400:0,400,400);renderer.render(scene,cam);
}
draw(0,actor,0,.16,2,'home');draw(1,actor,1.4,.55,2,'market',true);draw(2,actor,-2,.3,.55,'herbs');
draw(3,dog,.13,.3,2,'home');draw(4,dog,1.4,1.45,2,'market',true);draw(5,dog,2,.31,.1,'road');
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
