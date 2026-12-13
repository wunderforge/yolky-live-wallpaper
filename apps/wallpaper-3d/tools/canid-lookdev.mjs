import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const repo=process.cwd(),out=path.join(repo,'dist','canid-comparison');
const canonicalPath=process.argv.slice(2).find(x=>!x.startsWith('--'));
const args=canonicalPath?JSON.parse(fs.readFileSync(canonicalPath,'utf8').replace(/^\uFEFF/,'')):[
  {label:'Yolky | approved control',path:'public/models/yolky.glb',yaw:0}
];
const specs=args.map((item,i)=>({...item,src:'/model/'+i,path:path.resolve(item.path)}));
fs.mkdirSync(out,{recursive:true});
const html=`<!doctype html><title>Matched Canid Lookdev</title>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<img src="/hold" hidden><script type=module>
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
const specs=${JSON.stringify(specs.map(({label,src,yaw,idle})=>({label,src,yaw,idle})))};
const tile=416,cell=tile+26;
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.02,30);
scene.background=new T.Color('#b2c2c5');
const hemi=new T.HemisphereLight('#f5f7ff','#a6a492',1.55);scene.add(hemi);
const key=new T.DirectionalLight('#fff1dc',2.35);key.position.set(-3.8,5.6,3.1);scene.add(key);
const fill=new T.DirectionalLight('#d4e8ff',.94);fill.position.set(3.1,2.4,-3.3);scene.add(fill);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'low-power'});
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
renderer.setSize(tile,tile);
const draco=new DRACOLoader().setDecoderPath('/public/models/yolky-draco/');
const loader=new GLTFLoader().setDRACOLoader(draco);
const board=document.createElement('canvas');board.width=tile*4;board.height=cell*specs.length;
const g=board.getContext('2d');
const V=T.Vector3,normal=new V(),origin=new V();
const shots=[
  ['three-quarter',new V(1.84,.91,2.8),new V(0,.54,.01),1.7],
  ['profile',new V(3.2,.32,.035),new V(0,.54,0),1.85],
  ['wallpaper angle',new V(1.35,3.6,2.09),new V(0,.46,.01),1.76],
  ['face',new V(.17,.14,3.2),new V(0,.79,.16),.83]
];
function report(value){
 const out=document.createElement('script');out.id='evidence';out.type='application/json';
 out.textContent=JSON.stringify(value);document.body.append(out);fetch('/done');
}
try{
const stats=[],images=[];
for(let i=0;i<specs.length;i++){
 const s=specs[i],asset=await loader.loadAsync(s.src),actor=new T.Group(),turn=new T.Group();
 let skinned=0,triangles=0,materials=new Set();
 asset.scene.traverse(o=>{
   if(!o.isMesh)return;
   if(o.isSkinnedMesh)skinned++;
   triangles+=Math.floor((o.geometry.index?.count??o.geometry.attributes.position.count)/3);
   for(const m of (Array.isArray(o.material)?o.material:[o.material]))materials.add(m);
 });
 actor.add(turn);turn.add(asset.scene);turn.rotation.y=(s.yaw||0)*Math.PI/180;scene.add(actor);
 const idle=asset.animations.find(c=>c.name===(s.idle??'Idle'));
 if(idle){const m=new T.AnimationMixer(asset.scene);m.clipAction(idle).play();m.update(Math.min(.26,idle.duration*.24));}
 actor.updateMatrixWorld(true);
 actor.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});
 const box=new T.Box3().setFromObject(actor,true),size=box.getSize(new V()),middle=box.getCenter(new V());
 const scale=1/size.y;
 actor.scale.setScalar(scale);actor.position.set(-middle.x*scale,-box.min.y*scale,-middle.z*scale);
 for(let j=0;j<shots.length;j++){
   const [name,angle,aim,span]=shots[j];
   camera.position.copy(aim).add(angle);camera.lookAt(aim);
   camera.left=camera.bottom=-span/2;camera.right=camera.top=span/2;camera.updateProjectionMatrix();
   renderer.render(scene,camera);
   g.drawImage(renderer.domElement,j*tile,i*cell);
   g.fillStyle='#172124';g.fillRect(j*tile,i*cell+tile,tile,26);
   g.fillStyle='#f3f6f4';g.font='13px system-ui';g.fillText(s.label+' / '+name,j*tile+10,i*cell+tile+17);
 }
 stats.push({label:s.label,skinned,triangles,materials:materials.size,clips:asset.animations.map(a=>a.name),bounds:size.toArray(),draws:renderer.info.render.calls});
 scene.remove(actor);
}
draco.dispose();
if(${JSON.stringify(process.argv.includes('--runtime'))}){
   const {loadRiggedCompanion}=await import('/web/src/player/rigged-companion.js');
   const model=await loadRiggedCompanion('/',{url:'model/0',height:.575});
   const actor=model(scene),head=actor.actor.getObjectByName('Head'),w=new T.Box3();
   const motion=[];
   for(let i=0;i<108;i++){
     const t=i/30,move=i>=20&&i<45?1:0,lie=i>=94?1:0;
     actor.pose(t,t*2*Math.PI,move,i>=43&&i<58?.84:0,i>=48&&i<62?1:0,.13*Math.sin(t),.48,.12,i>=68&&i<90?1:0,i>=68&&i<90?.76:0,lie,0);
     if(i>=54&&i<67)actor.bark(.7,.38);
     if(i%12===0){actor.actor.updateMatrixWorld(true);w.setFromObject(actor.actor,true);motion.push({i,head:head.quaternion.toArray(),floor:w.min.y});}
   }
   if(motion.some(f=>!f.head.every(Number.isFinite)||!Number.isFinite(f.floor)||f.floor<-.11))throw Error('Invalid foot or head pose');
   if(new Set(motion.map(f=>JSON.stringify(f.head))).size<4)throw Error('Face fails animation');
   stats[0].runtime=motion;
}
report({stats,png:board.toDataURL('image/png').split(',')[1]});
}catch(e){report({error:String(e.stack||e)});}
</script>`;
let held;
const server=http.createServer((req,res)=>{
  const n=new URL(req.url,'http://localhost').pathname;
  if(n==='/'){res.setHeader('Content-Type','text/html');return res.end(html);}
  if(n==='/hold'){held=res;return;}
  if(n==='/done'){held?.end();return res.end();}
  const m=/^\/model\/(\d+)$/.exec(n);
  const file=m?specs[+m[1]]?.path:/^\/models\/yolky-draco\//.test(n)?path.resolve(repo,'public'+n):
   /^\/(node_modules\/three|public\/models\/yolky-draco|web\/src\/player)\//.test(n)?path.resolve(repo,'.'+n):null;
  if(!file||(!m&&!file.startsWith(repo+path.sep))||!fs.existsSync(file)||!fs.statSync(file).isFile()){
    res.writeHead(404);return res.end();
  }
  res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.wasm')?'application/wasm':'application/octet-stream');
  return res.end(fs.readFileSync(file));
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const shell=process.env.CHROMIUM_HEADLESS||path.join(os.homedir(),'AppData/Local/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe');
try{
 const child=spawn(shell,['--headless','--disable-background-networking','--disable-extensions','--no-first-run',
  '--user-data-dir='+fs.mkdtempSync(path.join(out,'profile-')),'--enable-unsafe-swiftshader','--use-angle=swiftshader',
  '--dump-dom','http://127.0.0.1:'+server.address().port+'/'],{windowsHide:true,timeout:120000});
 const buffers=[];child.stdout.on('data',b=>buffers.push(b));child.stderr.on('data',b=>process.stderr.write(b));
 await new Promise((ok,err)=>{child.once('error',err);child.once('close',ok);});
 const m=Buffer.concat(buffers).toString().match(/<script id="evidence" type="application\/json">([^]*?)<\/script>/);
 assert.ok(m,'No real WebGL comparison evidence');
 const {stats,png,error}=JSON.parse(m[1]);assert.ok(!error,error);
 fs.writeFileSync(path.join(out,'matched-canids.png'),Buffer.from(png,'base64'));
 fs.writeFileSync(path.join(out,'matched-canids.json'),JSON.stringify(stats,null,2));
 console.log(stats);
}finally{server.closeAllConnections();server.close();}
