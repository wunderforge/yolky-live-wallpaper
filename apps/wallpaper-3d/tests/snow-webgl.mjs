// Optional headless A/B: node tests/snow-webgl.mjs (set CHROME_HEADLESS_SHELL if needed).
// V19 to candidate, same Three version and camera, only flakes visible. "delta" is
// sum(abs(red difference))/sum(red V19), not a whole-frame similarity score.
// The JS microbenchmark measures air.update (flakes, clouds, geese) without
// wildlife or rendering; this is not phone GPU, frame-time, or battery evidence.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {spawn,execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const src='web/src/planet/snow-ambience.js';
const before=execFileSync('git',['show','0895279:apps/wallpaper-3d/'+src],{encoding:'utf8'}),after=fs.readFileSync(src,'utf8');
const isolate=s=>s.replace(/^import .*from '\.\/.*';\r?$/gm,'').replace("const polar=","const RADIUS=5.35; const polar=");
const modules={'/a.js':isolate(before),'/b.js':isolate(after),'/three.module.js':fs.readFileSync('node_modules/three/build/three.module.js'),'/three.core.js':fs.readFileSync('node_modules/three/build/three.core.js')};
const run=(T,a,b)=>{
 const size=768,renderer=new T.WebGLRenderer({antialias:false});
 renderer.setSize(size,size,false);const gl=renderer.getContext();
 const camera=new T.PerspectiveCamera(60,1,.1,100);camera.position.z=14;
 const pair=[a,b].map(creator=>{
  const scene=new T.Scene(),air=creator(scene,'snowWall'),snow=scene.children[0].children[0];
  scene.children[0].children.forEach(o=>o.visible=!!o.isPoints);
  const rgba=new Uint8Array(size*size*4);
  return {air,scene,snow,rgba};
 });
 function render(t,budget=1){
  for(const {air,scene,rgba} of pair){
   air.update(t,false,{snowBudget:budget});renderer.render(scene,camera);
   gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
   if(gl.getError())throw Error('gl error');
  }
  let base=0,diff=0,max=0;
  for(let i=0;i<pair[0].rgba.length;i+=4){
   const d=Math.abs(pair[0].rgba[i]-pair[1].rgba[i]);
   base+=pair[0].rgba[i];diff+=d;max=Math.max(max,d);
  }
  return {t,base,diff,max,delta:diff/base,points:renderer.info.render.points};
 }
 const rows=[0,.42,10,124.99,125,125.01,3000,2592000].map(t=>render(t));
 for(let i=1;i<=14;i++)pair[1].air.update(2592000+i*.1,false,{snowBudget:.5});
 const reduced=render(2592002,.5);
 const us=pair.map(({air})=>{
  const trace=[];
  for(let trial=0;trial<8;trial++){
   const start=performance.now();
   for(let i=0;i<3000;i++)air.update(i/30,false);
   trace.push((performance.now()-start)/3);
  }
  return trace.slice(2).sort((a,b)=>a-b)[3];
 });
 return {rows,reduced,us};
};
let hold,report;
const html='<script type="importmap">'+JSON.stringify({imports:{three:'/three.module.js'}})+'</script><script type="module">import * as T from "three";import {createSnowAmbience as a} from "/a.js";import {createSnowAmbience as b} from "/b.js";try{const data=('+run.toString()+')(T,a,b);await fetch("/done",{method:"POST",body:JSON.stringify(data)})}catch(e){await fetch("/done",{method:"POST",body:JSON.stringify({error:String(e)})})}</script><img src="/hold">';
const server=http.createServer((req,res)=>{
 if(req.url==='/hold'){hold=res;return;}
 if(req.url==='/done'){let data='';req.on('data',v=>data+=v);req.on('end',()=>{report=JSON.parse(data);res.end();hold?.end()});return;}
 if(req.url==='/'){res.setHeader('Content-Type','text/html');res.end(html);return;}
 res.setHeader('Content-Type','application/javascript');res.end(modules[req.url]||'');
});
await new Promise(k=>server.listen(0,'127.0.0.1',k));
const shell=process.env.CHROME_HEADLESS_SHELL||path.join(os.homedir(),'AppData/Local/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe');
try{
 fs.mkdirSync('dist/perf-qa',{recursive:true});
 const child=spawn(shell,['--headless','--disable-background-networking','--disable-extensions','--no-first-run','--user-data-dir='+fs.mkdtempSync(path.resolve('dist/perf-qa/profile-')),'--enable-unsafe-swiftshader','--use-angle=swiftshader','--dump-dom','http://127.0.0.1:'+server.address().port+'/'],{windowsHide:true,timeout:20000,stdio:['ignore','ignore','pipe']});
 let stderr='';child.stderr.on('data',v=>stderr+=v);
 await new Promise((ok,fail)=>{child.once('error',fail);child.once('close',ok);});
 assert.ok(!/SHADER_INFO_LOG|Shader Error/i.test(stderr),stderr);
 assert.ok(report,stderr.slice(-1200));assert.ok(!report.error,report.error);
 console.log(report);
 assert.ok(report.rows.every(r=>r.base>0&&r.delta<.01&&r.points===264));assert.equal(report.reduced.points,132);
 assert.ok(report.reduced.delta>.3&&report.reduced.delta<.7);
 console.log('PASS: eight full budget A/B frames and one reduced draw');
}finally{server.close();}
