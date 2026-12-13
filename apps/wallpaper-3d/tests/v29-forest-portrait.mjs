import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import {spawn,execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import * as T from 'three';
import {reindeer,fox,marmalade,redSquirrel} from '../web/src/planet/forest-coats.js';
import {reindeer as live} from '../web/src/planet/snow-wildlife.js';

assert.equal(live,reindeer);
const adults=reindeer(false),young=reindeer(true),doe=reindeer(false,false);
const counts={};
const second=reindeer(false);
assert.equal(second.head.geometry,adults.head.geometry);
assert.notEqual(second.root.children[0].geometry,adults.root.children[0].geometry);
const idle=second.root.children[0].geometry.attributes.position.array.slice();
for(const [name,list] of Object.entries({
  stag:adults.root.children,doe:doe.root.children,calf:young.root.children,
  fox:fox().slice(0,2),cat:marmalade().root.children,
  squirrel:redSquirrel(new T.Group(),new T.MeshLambertMaterial()).model.children
})){
  assert.equal(list.length,2);
  let count=0;
  for(const mesh of list){
    const {index,attributes}=mesh.geometry;count+=index.count/3;
    for(const id of index.array)assert(id<attributes.position.count);
    for(const a of Object.values(attributes))for(const v of a.array)assert(Number.isFinite(v));
  }
  assert(count<2000);counts[name]=count;
}
for(const animal of [adults,young,doe]){
  const {attributes,boundingSphere}=animal.root.children[0].geometry;
  const rest=attributes.position.array.slice(),normal=attributes.normal.array.slice();
  for(let i=0;i<60;i++){
    animal.root.userData.gait(i*.12,.96);
    const p=new T.Vector3();
    for(let j=0;j<attributes.position.count;j++)assert(boundingSphere.containsPoint(p.fromBufferAttribute(attributes.position,j)));
  }
  assert.notDeepEqual(attributes.position.array,rest);
  assert.deepEqual(second.root.children[0].geometry.attributes.position.array,idle);
  animal.root.userData.gait(0,0);
  assert.deepEqual(attributes.position.array,rest);assert.deepEqual(attributes.normal.array,normal);
}
console.log(counts);
if(process.argv.includes('--logic-only'))process.exit(0);

const before=process.argv.includes('--before');
const folder=path.resolve('dist/v29-forest');fs.mkdirSync(folder,{recursive:true});
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'forest29-'));
const exe=process.env.CHROME_PATH??path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe');
const source=`<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<body><script>window.onerror=(msg,file,line)=>document.body.textContent=msg+file+line</script><script type="module">
import * as T from 'three';
${before?`
import {reindeer,marmalade,paper} from '/web/src/planet/snow-wildlife.js';
import {fox} from '/web/src/planet/snow-visitors.js';
import {redSquirrel} from '/web/src/planet/alpine-squirrels.js';
`:`
import {reindeer,marmalade,fox,redSquirrel} from '/web/src/planet/forest-coats.js';
const paper=null;`}
const scene=new T.Scene();
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(960,1500);
const f=new T.Group(),[body,tail,anchor]=fox(paper);
tail.position.set(...anchor);f.add(body,tail);
const squirrel=redSquirrel(new T.Group(),new T.MeshLambertMaterial({vertexColors:true})).model;
const key=new T.DirectionalLight('#fff1db',2.13);key.position.set(-7,12,11);
const fill=new T.DirectionalLight('#c6ddff',.94);fill.position.set(6,-11,-8);
scene.add(key,fill,new T.HemisphereLight('#f0f5ff','#d4e2e8',1.29));
scene.background=new T.Color(0xc6d8e7);
const cam=new T.OrthographicCamera(-.58,.58,.551,-.551,.01,20);
renderer.setScissorTest(true);
const grazing=reindeer(false,false);grazing.head.rotation.x=1.87;
const calf=reindeer(true);calf.root.userData.gait(1,.60);
const rows=[reindeer(false).root,calf.root,f,marmalade().root,squirrel];
for(let r=0;r<rows.length;r++){
  for(let col=0;col<3;col++){
    const obj=(r===1&&col===2)?grazing.root:rows[r];
    scene.add(obj);
    const bounds=new T.Box3().setFromObject(obj),center=bounds.getCenter(new T.Vector3());
    const scale=[2.35,1.87,1.72,1.34,.30][r];
    const dir=[new T.Vector3(.01,.16,1),new T.Vector3(.85,.38,1),new T.Vector3(1,.17,.025)][col];
    cam.left=-scale*.533;cam.right=scale*.533;cam.top=scale*.5;cam.bottom=-scale*.5;
    cam.position.copy(center).addScaledVector(dir,3);cam.lookAt(center);cam.updateProjectionMatrix();
    const x=col*320,y=1200-r*300;
    renderer.setScissor(x,y,320,300);renderer.setViewport(x,y,320,300);renderer.render(scene,cam);
    scene.remove(obj);
  }
}
document.body.textContent=renderer.domElement.toDataURL();
</script>`;
const server=http.createServer((req,res)=>{
  if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html'});return res.end(source);}
  if(before && ['/web/src/planet/snow-wildlife.js','/web/src/planet/snow-visitors.js','/web/src/planet/alpine-squirrels.js'].includes(req.url)){
    res.writeHead(200,{'Content-Type':'text/javascript'});
    const previous='2245cf559a60975131f4ad860c9ba8f7b775b135:apps/wallpaper-3d';
    const code=execFileSync('git',['show',previous+req.url],{encoding:'utf8',windowsHide:true});
    return res.end(code.replace(/function (fox|redSquirrel|marmalade)\(/g,'export function $1('));
  }
  if(req.url.includes('..')||!/^\/(public\/map-review|web\/src\/planet|node_modules\/three)\/[\w\-\/.]+\.m?js$/.test(req.url)){res.writeHead(404);return res.end();}
  res.writeHead(200,{'Content-Type':'text/javascript'});fs.createReadStream('.'+req.url).pipe(res);
});
server.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
const browser=spawn(exe,['--headless','--no-first-run','--disable-background-networking','--disable-extensions','--enable-unsafe-swiftshader','--use-angle=swiftshader','--user-data-dir='+profile,'--dump-dom','http://127.0.0.1:'+server.address().port],{windowsHide:true});
let html='',err='';browser.stdout.on('data',c=>html+=c);browser.stderr.on('data',c=>err+=c);
await new Promise(resolve=>browser.once('close',resolve));server.close();
const png=html.match(/data:image\/png;base64,([a-zA-Z0-9+/=]+)/);
assert.ok(png,err.slice(-900)+html.slice(-300));
fs.writeFileSync(path.join(folder,before?'before.png':'portrait.png'),Buffer.from(png[1],'base64'));
console.log(before?'Wrote before.png':'Wrote portrait.png');
