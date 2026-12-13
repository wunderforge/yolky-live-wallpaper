import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import * as T from 'three';
import {robin,gooseProfile} from '../web/src/planet/winter-plumage.js';
import {makeOwl} from '../web/src/planet/night-owl.js';

const bird=robin(),owl=makeOwl(new T.Scene()),{f}=gooseProfile();
const robinTris=bird.root.children.reduce((sum,m)=>sum+m.geometry.index.count/3,0);
const owlTris=owl.mesh.geometry.index.count/3,gooseTris=f.i.length/3;
const total=robinTris*4+owlTris+gooseTris*5;
assert.ok(total<4800);assert.equal(bird.root.children.length,3);
for(const m of [...bird.root.children,owl.mesh,{geometry:f.geometry()}]){
 const g=m.geometry;
 assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
 for(const attrib of Object.values(g.attributes))assert.ok(attrib.array.every(Number.isFinite));
 assert.ok(g.attributes.normal.array.every((_,i,n)=>i%3!==0||Math.hypot(n[i],n[i+1],n[i+2])>.97));
}
console.log({robinTris,owlTris,gooseTris,total});
if(process.argv.includes('--logic-only'))process.exit(0);

const folder=path.resolve('dist/v29-bird-art');fs.mkdirSync(folder,{recursive:true});
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'birds29-'));
const exe=process.env.CHROME_PATH??path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe');
const source=`<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<body><script>window.onerror=(msg,file,line)=>document.body.textContent=msg+file+line</script><script type="module">
import * as T from 'three';
import {robin} from '/web/src/planet/winter-plumage.js';
import {makeOwl} from '/web/src/planet/night-owl.js';
import {createSnowAmbience} from '/web/src/planet/snow-ambience.js';
const scene=new T.Scene();
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(1080,1080);renderer.setScissorTest(true);
const key=new T.DirectionalLight('#fff1db',1.95);key.position.set(-7,12,11);
const fill=new T.DirectionalLight('#c6ddff',.8);fill.position.set(6,-11,-8);
scene.add(key,fill,new T.HemisphereLight('#f0f5ff','#d4e2e8',1.24));
scene.background=new T.Color(0xc6d8e7);
const cam=new T.OrthographicCamera(-.5,.5,.5,-.5,.01,20);
function draw(i,dx,dy,dz,h,size,z=0){
 cam.position.set(dx,dy+h,dz+z);cam.lookAt(0,h,z);
 cam.zoom=1/size;cam.updateProjectionMatrix();
 const x=i%3*360,y=720-Math.floor(i/3)*360;
 renderer.setScissor(x,y,360,360);renderer.setViewport(x,y,360,360);renderer.render(scene,cam);
}
const a=robin();
scene.add(a.root);
draw(0,.32,.15,2,.342,.86);draw(1,2,.42,.43,.348,1.24,-.128);
a.pose(.38,1);draw(2,-.84,1.52,2,.355,1.58,-.07);
scene.remove(a.root);
const b=makeOwl(scene);
b.mesh.visible=true;b.animate(-.28,.11,.09,0,0);
draw(3,0,.65,2,.255,.644);draw(4,1.96,.73,.72,.254,.685);
b.animate(-.87,0,0,1,.18);draw(5,-.23,1.8,1.5,.266,1.39);
scene.remove(b.mesh);
const air=createSnowAmbience(new T.Scene(),'low');
const {geese,flockN}=air;scene.add(geese);
geese.geometry.setDrawRange(0,geese.userData.facesPerBird*3);
function pose(t){
 air.update(t);
 const y=flockN[0].clone().normalize(),x=new T.Vector3().crossVectors(y,new T.Vector3(y.z,0,-y.x)).normalize();
 geese.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,new T.Vector3().crossVectors(x,y))).invert();
 geese.position.copy(flockN[0]).applyQuaternion(geese.quaternion).negate();
}
pose(.028);draw(6,.25,2,-.17,0,.48);
pose(.204);draw(7,1.15,.72,2,0,.409);
pose(.522);draw(8,1.48,.77,-2,0,.435);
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
