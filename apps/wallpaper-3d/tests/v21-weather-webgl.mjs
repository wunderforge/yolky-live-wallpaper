// node tests/v21-weather-webgl.mjs baseline [V20 dist/web], then candidate [V21 dist/web].
// The same wallpaper bundle, same proof time and camera, not Android GPU/FPS evidence.
// All attribution probes (masking one GL draw, GL readback) run OUTSIDE timed samples.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const [mode='candidate',dir]=process.argv.slice(2),base=mode==='baseline';
assert.ok(base||mode==='candidate');
const output=path.resolve('dist/v21-weather-gate'),proof=path.join(output,mode+'-evidence');
const web=path.resolve(dir||(base?path.join(output,'baseline'):'dist/web'));
fs.mkdirSync(proof,{recursive:true});
const index=fs.readFileSync(path.join(web,'index.html'),'utf8');
const js=index.match(/src="\.\/(assets\/index-[^"]+\.js)"/)[1];
const hash=()=>createHash('sha256').update(fs.readFileSync(path.join(web,js))).digest('hex');
const bundleHash=hash(),v20='c33a24483dd224910b5fa1657fa529a88a3529cdbf6df767da0d96fb823db6ab';
if(base)assert.equal(bundleHash,v20);

// Proof draws can deliberately populate CPU witnesses. Also exercise the non-proof
// branch of the source, with no camera or wildlife, to catch dry-frame work.
if(!base){
 const T=await import('three');
 const {createSnowAmbience}=await import('../web/src/planet/snow-ambience.js');
 const {winterWeatherPreset}=await import('../web/src/planet/winter-weather.js');
 const scene=new T.Scene(),air=createSnowAmbience(scene,'snowWall');
 const snow=scene.children[0].children.find(o=>o.isPoints&&o.geometry.attributes.mark);
 const {wind,spin,fall}=snow.material.uniforms;
 const read=()=>[...wind.value,...spin.value,...fall.value];
 const ctx={weather:winterWeatherPreset('heavy'),snowBudget:1};
 air.update(1,false,ctx);const wet=read();
 ctx.weather=winterWeatherPreset('clear');
 for(let i=1;i<=180;i++)air.update(1+i/30,false,ctx);
 assert.deepEqual(read(),wet,'updated flake motion in a dry spell');
 assert.ok(!snow.visible&&snow.geometry.drawRange.count===0);
 ctx.weather=winterWeatherPreset('heavy');ctx.snowBudget=.5;
 for(let i=1;i<=40;i++)air.update(7+i/30,false,ctx);
 assert.equal(snow.geometry.drawRange.count,132);
 assert.notDeepEqual(read(),wet,'static snowfall after a dry spell');
 assert.ok(Object.values(snow.geometry.attributes).every(a=>a.version===0),'dynamic snow buffers');
 console.log('PASS: dry motion uniforms held for 180 non-proof frames, 132 pressure budget, static seeds.');
}

function installClock(){
 const Real=Date,t=Real.UTC(2026,11,13,1);
 window.Date=class extends Real{
   constructor(...args){super(...(args.length?args:[t]));}
   static now(){return t;}
   getTimezoneOffset(){return -660;}
   getHours(){return new Real(+this+39600000).getUTCHours();}
   getMinutes(){return new Real(+this+39600000).getUTCMinutes();}
 };
 let s=94761;
 Math.random=()=>((s=Math.imul(s,1664525)+1013904223)>>>0)/4294967296;
}
function exercise(p,mode){
 const base=mode==='baseline',frames={},photos=[],orbits=[],profiles={},modes=base?['v20']:['clear','light','heavy'];
 const canvas=document.getElementById('atlas'),gl=canvas.getContext('webgl2'),W=canvas.width,H=canvas.height;
 const ok=(value,message)=>{if(!value)throw Error(message);};
 ok(W===678&&H===1428&&location.search.includes('quality=snowWall'),'unexpected viewport/quality');
 function pixels(){const a=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,a);return a;}
 // Local edge contrast on the fixed portrait, rather than mean luminance.
 function contrast(pix,x,y,w,h){
   const Y=i=>.2126*pix[i]+.7152*pix[i+1]+.0722*pix[i+2];
   let sum=0,n=0;
   for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
     const k=((H-j-1)*W+i)*4;
     sum+=(Y(k)-Y(k+8))**2+(Y(k)-Y(k-W*8))**2;n+=2;
   }
   return Math.sqrt(sum/n);
 }
 // Isolate the visible GL_POINTS contribution by holding projection, time,
 // actors and atmospheric scattering fixed. Exclude imperceptible tails.
 function footprint(a,b){
   const mask=new Uint8Array(W*H),sizes=[];
   let count=0;
   for(let i=0;i<mask.length;i++){
     const k=i*4;
     if(Math.max(Math.abs(a[k]-b[k]),Math.abs(a[k+1]-b[k+1]),Math.abs(a[k+2]-b[k+2]))>=9){mask[i]=1;count++;}
   }
   for(let i=0;i<mask.length;i++)if(mask[i]){
     const stack=[i];mask[i]=0;let size=0;
     while(stack.length){
       const u=stack.pop();size++;
       for(const j of [u-W,u+W,u-1,u+1])if(mask[j]&&Math.abs(u%W-j%W)<2){mask[j]=0;stack.push(j);}
     }
     sizes.push(size);
   }
   sizes.sort((a,b)=>a-b);
   return {count,components:sizes.length,p90:sizes[Math.floor(sizes.length*.9)]||0,max:sizes.at(-1)||0};
 }
 function set(name){
   if(base)return;
   const scene=()=>{const {camera,position,screen,action,s,day}=p.state();return JSON.stringify([camera,position,screen,action,s,day.progress,day.activity]);};
   const old=scene();p.weather(name);
   ok(scene()===old,'preset reset scene '+name);
 }
 function capture(label,measure=false){
   const {wildlife,...air}=p.air();
   const {camera,position,screen,weather,dogVisible,action,day}=p.state();
   const row={label,camera,position,screen,dogVisible,action,dark:day.rhythm.dark,weather,air};
   let hide=false;
   const arrays=gl.drawArrays,bind=gl.bindFramebuffer,instances=gl.drawElementsInstanced;
   let maskCloud=false;
   gl.drawElementsInstanced=function(){
     if(maskCloud){
       const program=gl.getParameter(gl.CURRENT_PROGRAM);
       if(gl.getAttribLocation(program,'trait')>=0&&gl.getAttribLocation(program,'centre')>=0)return;
     }
     return Reflect.apply(instances,gl,arguments);
   };
   row.points=[];row.offscreen=0;
   gl.drawArrays=function(type,start,count){
     if(type===gl.POINTS){
       const program=gl.getParameter(gl.CURRENT_PROGRAM);
       const snow=gl.getAttribLocation(program,'mark')>=0&&gl.getAttribLocation(program,'basis')>=0;
       row.points.push({snow,count});if(snow&&hide)return;
     }
     return Reflect.apply(arrays,gl,arguments);
   };
   gl.bindFramebuffer=function(target,f){if(f)row.offscreen++;return Reflect.apply(bind,gl,arguments);};
   try{
     frames[label]=p.draw().split(',')[1];
     const {draws,triangles}=window.__snowPerf();
     Object.assign(row,{draws,triangles});
     if(measure){
       const a=pixels();hide=true;
       gl.bindFramebuffer=bind;
       const points=row.points;row.points=[];
       p.air();const b=pixels();row.points=points;
       row.flakes=footprint(a,b);
       row.edges={dog:contrast(b,170,545,122,105),door:contrast(b,184,374,171,109),
         firs:contrast(b,11,133,161,153),bank:contrast(b,360,1195,250,203)};
     }
     if(!base&&/^(home|pan|twist)-/.test(label)){
       hide=false;gl.bindFramebuffer=bind;gl.drawArrays=arrays;
       p.air();const a=pixels();maskCloud=true;p.air();const b=pixels();
       // Hand-checked bounding regions for the hut and mat in each fixed view.
       const [left,top,right,bottom]=label.startsWith('home-')?[130,183,425,650]:
         label.startsWith('pan-')?[355,302,677,783]:[306,256,677,672];
       let sky=0,subject=0,total=0;
       for(let i=0;i<W*H;i++){
         const k=i*4;
         if(Math.max(Math.abs(a[k]-b[k]),Math.abs(a[k+1]-b[k+1]),Math.abs(a[k+2]-b[k+2]))<9)continue;
         total++;
         const x=i%W,y=H-1-Math.floor(i/W);
         if(y<130)sky++;
         if(x>left&&x<right&&y>top&&y<bottom)subject++;
       }
       row.cloudMask={sky,subject,total};
     }
     ok(gl.getError()===gl.NO_ERROR,'WebGL error '+label);
   }finally{gl.drawElementsInstanced=instances;gl.drawArrays=arrays;gl.bindFramebuffer=bind;}
   photos.push(row);
 }
 p.review('sleep');p.civilClock(Date.now());p.advanceAt(20,20);
 for(const m of modes){set(m);capture('home-'+m,true);}
 function pointer(type,id,x,y){canvas.dispatchEvent(new PointerEvent('pointer'+type,{pointerType:'touch',bubbles:true,button:0,pointerId:id,clientX:x,clientY:y}));}
 pointer('down',1,225,660);pointer('move',1,275,688);pointer('up',1,275,688);
 for(const m of [...modes].reverse()){set(m);capture('pan-'+m);}
 pointer('down',2,230,650);pointer('down',3,450,650);pointer('move',3,390,785);
 pointer('up',3,390,785);pointer('up',2,230,650);
 for(const m of modes){set(m);capture('twist-'+m);}
 p.review('sleep');p.civilClock(Date.now()+10*3600000);p.advanceAt(10,20);
 for(const m of base?modes:['clear','heavy']){set(m);capture('night-'+m);}
 window.__snowMoonDate(Date.parse('2026-12-24T01:28:00Z'));
 for(const [kind,angles] of Object.entries({
   sun:[[-88,42],[-37,39],[-39,41],[-67,66]],
   moon:[[132,-47],[133,-46],[131,-48],[113,-66]]
 })){
   p.civilClock(Date.now()+(kind==='moon'?10:0)*3600000);p.advanceAt(1,20);
   for(let i=0;i<angles.length;i++){
     const coords=angles[i];p.angle(...coords);
     const result=p.skyOcclusion(kind);
     orbits.push({kind,coords,...result});
     if(i<2)capture(kind+'-'+i);
   }
 }
 let natural;
 if(!base){
   set('auto');
   const prev=p.state(),states={};
   let w=prev.weather,maxDelta=0,dryOvercast=0;
   // Advance hidden time, not animation. No per-second render is allowed.
   const start=window.__snowPerf().frames;
   for(let i=0;i<1440;i++){
     p.advanceRest(60);const s=p.state(),next=s.weather;
     ok(next.mode==='auto','preset persisted');
     maxDelta=Math.max(maxDelta,...['cloud','snow','wind','veil'].map(k=>Math.abs(next[k]-w[k])));
     states[next.state]=(states[next.state]||0)+1;
     if(!next.snow&&next.cloud>.35)dryOvercast++;
     w=next;
   }
   const after=p.state();
   ok(start===after.perf.frames,'hidden animation');
   ok(JSON.stringify([prev.position,prev.camera,prev.day.progress])===JSON.stringify([after.position,after.camera,after.day.progress]),'moved during hidden time');
   natural={maxDelta,states,cloudsBeforeOrAfterSnow:dryOvercast};
 }
 for(const m of modes){
   set(m);p.civilClock(Date.now());
   profiles[m]=p.profile('pan',24);
 }
 return {viewport:[W,H],photos,frames,profiles,orbits,natural};
}

const html=index.replace('<head>',`<head><script>(${installClock})();</script>`).replace('</body>',`<img src="/hold" style="display:none">
<script>
let stopped=false;
function result(data){if(stopped)return;stopped=true;fetch('/done',{method:'POST',body:JSON.stringify(data)});}
window.addEventListener('error',e=>result({error:String(e.message||e.error)}));
const timer=setInterval(()=>{
 const p=window.__approvedPlanet;if(!p)return;clearInterval(timer);
 try{result((${exercise})(p,'${mode}'));}catch(e){result({error:String(e.stack||e)});}
},85);
</script></body>`);
let open,report;
const server=http.createServer((req,res)=>{
 const n=new URL(req.url,'http://127.0.0.1').pathname;
 if(n==='/'){res.setHeader('Content-Type','text/html');return res.end(html);}
 if(n==='/hold'){open=res;return;}
 if(n==='/done'){
   let body='';req.on('data',chunk=>body+=chunk);
   req.on('end',()=>{report=JSON.parse(body);res.end();open?.end();});return;
 }
 const f=path.join(web,n);
 if(!f.startsWith(web+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',n.endsWith('.wasm')?'application/wasm':/\.(m?js)$/.test(n)?'application/javascript':'application/octet-stream');
 res.end(fs.readFileSync(f));
});
await new Promise(k=>server.listen(0,'127.0.0.1',k));
const shell=process.env.CHROME_HEADLESS_SHELL||path.join(os.homedir(),'AppData/Local/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe');
try{
 const child=spawn(shell,['--headless','--disable-background-networking','--disable-extensions','--no-first-run','--user-data-dir='+fs.mkdtempSync(path.join(proof,'profile-')),'--enable-unsafe-swiftshader','--use-angle=swiftshader','--window-size=678,1428','--dump-dom','http://127.0.0.1:'+server.address().port+'/?quality=snowWall&native=1&proof=1'],{windowsHide:true,timeout:210000,stdio:['ignore','ignore','pipe']});
 let stderr='';child.stderr.on('data',v=>stderr+=v);
 await new Promise((ok,fail)=>{child.once('error',fail);child.once('close',ok);});
 assert.ok(report,stderr.slice(-1200)||'Renderer did not return evidence');assert.ok(!report.error,report.error);
 assert.equal(hash(),bundleHash,'Build changed during measurement');
 const {frames,...trace}=report;
 for(const [id,png] of Object.entries(frames)){assert.match(id,/^[\w-]+$/);fs.writeFileSync(path.join(proof,id+'.png'),Buffer.from(png,'base64'));}
 fs.writeFileSync(path.join(proof,'trace.json'),JSON.stringify({js,bundleHash,...trace}));

 console.log(js,bundleHash,trace.viewport,trace.natural);
 console.table(trace.photos.map(({label,draws,triangles,offscreen,points,flakes,edges,dark})=>({label,draws,triangles,offscreen,points:points.filter(p=>p.snow).reduce((n,k)=>n+k.count,0),dark,...flakes,...edges})));
 console.table(trace.photos.filter(p=>p.cloudMask).map(({label,cloudMask})=>({label,...cloudMask})));
 console.table(trace.orbits);
 console.table(Object.entries(trace.profiles).map(([state,{bands:b}])=>({state,submitMedian:b.submit.p50,submitP95:b.submit.p95,draws:b.calls.p50,triangles:b.tris.p50})));
 const ref=base?trace:JSON.parse(fs.readFileSync(path.join(output,'baseline-evidence/trace.json')));
 assert.equal(ref.bundleHash??bundleHash,v20);
 const photo=name=>trace.photos.find(r=>r.label===name);
 for(const row of trace.photos){
   const anchor=ref.photos.find(r=>r.label===row.label.replace(/-(clear|heavy|light)$/,'-v20'));
   assert.deepEqual(row.camera,anchor.camera,row.label+' camera');
   assert.deepEqual(row.position,anchor.position,row.label+' dog position');
   assert.equal(row.dark,anchor.dark,row.label+' daylight');
   assert.ok(row.offscreen<=anchor.offscreen,row.label+' new offscreen pass');
   assert.ok(row.draws<=anchor.draws+1&&row.triangles<=anchor.triangles+1500,row.label+' render regression');
 }
 const first=photo(base?'home-v20':'home-clear');
 assert.notDeepEqual(first.camera,photo(base?'pan-v20':'pan-heavy').camera);
 assert.notDeepEqual(photo(base?'pan-v20':'pan-heavy').camera,photo(base?'twist-v20':'twist-clear').camera);
 for(const kind of ['sun','moon']){
   const arc=trace.orbits.filter(r=>r.kind===kind);
   assert.ok(arc.some(x=>x.painted>20&&x.painted<x.uncovered*.99),kind+' no partial occlusion');
   assert.ok(arc.some(x=>x.painted===0&&x.uncovered>100),kind+' no full occlusion');
   assert.deepEqual(arc.map(r=>r.ndc),ref.orbits.filter(r=>r.kind===kind).map(r=>r.ndc));
 }
 if(!base){
   const dry=photo('home-clear'),light=photo('home-light'),heavy=photo('home-heavy');
   assert.ok(dry.dogVisible&&light.dogVisible&&heavy.dogVisible);
   assert.equal(dry.air.snow,0);assert.equal(dry.air.active,0);
   assert.equal(dry.flakes.count,0);assert.ok(!dry.points.some(p=>p.snow));
   for(const r of [light,heavy]){
     assert.equal(r.points.filter(p=>p.snow).length,1);
     assert.ok(r.air.snow<=264&&r.air.snow>0&&r.air.active>0&&r.flakes.components>3,'missing flakes');
   }
   assert.ok(heavy.flakes.count>light.flakes.count&&heavy.flakes.p90>light.flakes.p90,'heavier flakes not larger');
   for(const r of trace.photos.filter(r=>r.cloudMask)){
     assert.equal(r.cloudMask.subject,0,r.label+' cloud over cabin or mat');
     if(r.weather.mode==='clear')assert.equal(r.cloudMask.total,0,r.label+' cloud on clear sky');
   }
   assert.ok(Math.max(heavy.cloudMask.sky,photo('pan-heavy').cloudMask.sky)>1000,'no visible elevated cloud in either everyday view');
   assert.ok(heavy.flakes.count<.012*678*1428&&heavy.flakes.max<500,'overwhelming flakes');
   const strength=k=>heavy.edges[k]/dry.edges[k];
   assert.ok(strength('door')>.7&&strength('dog')>.7,'foreground washed out');
   assert.ok(strength('firs')<Math.min(strength('door'),strength('dog'))*.94,'distance unchanged');
   assert.ok(trace.natural.states.clear&&trace.natural.states.heavy&&trace.natural.cloudsBeforeOrAfterSnow>0&&trace.natural.maxDelta<.3,'no natural fronts');
 }
 console.log('PASS',mode);
}finally{server.close();}
