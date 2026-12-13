// node tests/v20-release.mjs baseline [V19-web-root] then candidate [V20-web-root]
// Real app bundles, deterministic 20 Hz proof updates; not Android FPS or persistence tests.
// For seven days we sample a single warm process, never queue hidden-time movement,
// never pick or restart a scene on resume. Forced encounters are a separate section.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

const [mode,root]=process.argv.slice(2);
assert.ok(['baseline','candidate','check'].includes(mode));
const web=path.resolve(root||(mode==='baseline'?'dist/v20-gate/baseline':'dist/web'));
const proof=path.resolve('dist/v20-gate',mode+'-evidence');
fs.mkdirSync(proof,{recursive:true});
const index=fs.readFileSync(path.join(web,'index.html'),'utf8');
const js=index.match(/src="\.\/(assets\/index-[^"]+\.js)"/)[1];
const hash=()=>createHash('sha256').update(fs.readFileSync(path.join(web,js))).digest('hex');
const bundleHash=hash();
if(mode==='baseline')assert.equal(bundleHash,'319dc33498b7cc4f107996ce79b8858bab2d0d0f9ba74caf0035aad09abe172c');

// Pretend wall time only. Production takes civil time from Date, the proof
// household takes elapsed showing time + advanceRest. Both clocks must match.
function installClock(){
 const Real=Date;
 const melbourne=11*3600_000; // AEDT throughout 7-13 Dec 2026
 let t=Real.UTC(2026,11,7,6)-melbourne;
 window.shiftTime=ms=>{t+=ms};
 window.Date=class extends Real{
   constructor(...args){if(args.length)super(...args);else super(t);}
   static now(){return t;}
   getTimezoneOffset(){return -660;}
   getFullYear(){return new Real(+this+melbourne).getUTCFullYear();}
   getMonth(){return new Real(+this+melbourne).getUTCMonth();}
   getDate(){return new Real(+this+melbourne).getUTCDate();}
   getHours(){return new Real(+this+melbourne).getUTCHours();}
   getMinutes(){return new Real(+this+melbourne).getUTCMinutes();}
 };
 let s=94761;
 Math.random=()=>((s=Math.imul(s,1664525)+1013904223)>>>0)/4294967296;
}
function exercise(p,mode){
 const frames={},pictures=[],visits=[],began=Date.now();
 const enabled=mode!=='baseline';
 if(enabled)p.civilClock(began);
 const canvas=document.getElementById('atlas');
 const sample=document.createElement('canvas');sample.width=48;sample.height=96;
 const ctx=sample.getContext('2d',{willReadFrequently:true});
 function picture(label){
   frames[label]=p.draw().split(',')[1];
   ctx.drawImage(canvas,0,0,48,96);
   const pix=ctx.getImageData(0,0,48,96).data;
   let min=255,max=0;
   for(let i=0;i<pix.length;i+=4){
     const y=(pix[i]+pix[i+1]+pix[i+2])/3;min=Math.min(min,y);max=Math.max(max,y);
   }
   const {day,action,dogVisible,screen,camera}=p.state(),{draws,triangles}=window.__snowPerf();
   pictures.push({label,action,dogVisible,screen,camera,draws,triangles,range:max-min,day});
 }
 let seed=81045;
 const rand=n=>Math.floor((((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)*n);
 const hz=20;
 function show(n){shiftTime(n*1000/hz);p.advanceAt(n,hz);}
 function verify(x,msg){if(!x)throw Error(msg);}
 function live(day,start,dwell){
   const gap=start-(Date.now()-began)/1000;
   verify(gap>=0&&gap<86400,'Invalid hidden time');
   const before=p.state(),d0=before.day;
   shiftTime(gap*1000);
   const oldTracks=p.traceCount?.(),skipped=p.advanceRest(gap);
   verify(skipped.progress.runs===d0.progress.runs&&skipped.progress.mealCount===d0.progress.mealCount&&
    skipped.progress.elapsed===d0.progress.elapsed&&skipped.farm.trips===d0.farm.trips&&skipped.activity===d0.activity,
    'hidden replay at '+start);
   const v={day,start,gap,dwell,steps:[],prior:d0.activity,priorFriend:d0.friend?.phase,
     priorNap:d0.napRemaining,priorVisits:d0.friend?.visits,oldTracks,afterSkipTracks:p.traceCount?.()};
   const record=frame=>{
     const {s,action,day:d,position}=p.state(),h=d.hearth,f=d.farm;
     verify(!d.review&&[s,...position,h.flame,h.fuel,d.napRemaining,d.progress.elapsed].every(Number.isFinite),'Invalid live state '+start);
     verify(h.flame>=0&&h.flame<=1&&h.fuel>=0&&h.fuel<=1&&[0,1,2].includes(h.wood),'Invalid fuel');
     if(frame===1)verify(Math.abs(s-before.s)<.5&&d.progress.runs<=d0.progress.runs+1,'jump after gap');
     const r={frame,action,goal:d.goal,step:d.activity,visit:h.visit,task:h.ownerActivity,farmer:f.mode,
       fire:h.flame,dark:h.dark,run:d.progress.runs,meals:d.progress.mealCount,s,nap:d.napRemaining};
     r.tracks=p.traceCount?.();r.thirst=f.thirst;r.accepted=d.friendAccepted;
     if(d.friend){r.phase=d.friend.phase;r.playing=d.friend.playing;r.distance=d.friend.distance;r.invite=d.friend.invite;r.visible=d.friend.visible;}
     if(frame===1||frame===dwell*hz){
       r.rhythm=d.rhythm;r.friend=d.friend;r.habits=d.habits;
     }
     v.steps.push(r);
     if(!frames.naturalFriend&&d.goal==='friend'&&d.friend?.playing)picture('naturalFriend');
     if(!frames.naturalRead&&h.ownerActivity==='read')picture('naturalRead');
     if(!frames.naturalQuiet&&d.sleeping&&!f.ownerVisible&&h.flame>.4&&h.dark>.45)picture('naturalQuiet');
   };
   show(1);record(1);show(hz-1);record(hz);
   for(let j=2;j<=dwell;j++){show(hz);record(j*hz);}
   visits.push(v);
 }
 // Bursts of work notifications separated by longer gaps; include an overnight
 // absence and one sustained look daily, plus short unlock/cancel/relock checks.
 for(let day=0;day<7;day++){
   for(const hour of [6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22]){
     let t=day*86400+(hour-6)*3600+rand(1480);
     const count=1+rand(4);
     for(let k=0;k<count;k++){
       const dwell=k===0&&hour===13?48:2+rand(12);
       live(day,t,dwell);t+=dwell+[2,14,46,125,260,418][rand(6)];
     }
   }
 }
 const {progress,friend}=p.state().day;
 // No forced scenes above. Now inspect a repeatable visual/control workload.
 if(enabled)p.civilClock(began+6*3600_000);
 p.review('sleep');show(20);picture('sleep');
 function pointer(kind,id,x,y){canvas.dispatchEvent(new PointerEvent('pointer'+kind,{pointerType:'touch',bubbles:true,button:0,pointerId:id,clientX:x,clientY:y}));}
 pointer('down',1,225,660);pointer('move',1,275,688);pointer('up',1,275,688);picture('pan');
 pointer('down',2,230,650);pointer('down',3,450,650);pointer('move',3,390,785);
 pointer('up',3,390,785);pointer('up',2,230,650);picture('twist');
 const camera=p.state().camera;pointer('down',4,110,320);pointer('cancel',4,110,320);pointer('move',4,355,550);
 verify(camera.every((x,i)=>Math.abs(p.state().camera[i]-x)<1e-6),'abandoned gesture moved globe');
 const hearth=[],pair=[],tap=[];
 const current=()=>{const {day,action}=p.state();return {action,h:day.hearth,friend:day.friend,accepted:day.friendAccepted,tracks:p.traceCount?.()};};
 p.review('hearth');
 for(let i=0;i<=100;i++){
  if(i)show(5);
  hearth.push(current());
  if([0,14,24,28,34,52,100].includes(i))picture('hearth'+i);
 }
 if(mode!=='baseline'){
   p.review('friend');
   for(let i=0;i<=120;i++){
     if(i)show(5);
     pair.push(current());
     if([0,5,12,20,26,36,44,60,76,100,120].includes(i))picture('friend'+i);
   }
   p.review('friend');show(4*hz);p.draw();
   const [x,y]=p.state().screen,rect=canvas.getBoundingClientRect();
   for(const type of ['down','up'])pointer(type,5,rect.left+(x+1)*rect.width/2,rect.top+(1-y)*rect.height/2);
   for(let i=0;i<155;i++){show(5);tap.push(current());}
 }
 return {frames,pictures,visits,progress,friend,hearth,pair,tap,viewport:[canvas.width,canvas.height],timezone:'AEDT UTC+11'};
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
 console.log(js,bundleHash,trace.viewport,trace.timezone);
 const {visits,pictures,progress}=trace;
 const tally=rows=>rows.reduce((acc,k)=>(acc[k]=(acc[k]||0)+1,acc),{});
 const opened=visits.map(v=>v.steps[0]);
 const firsts=new Map();
 for(const v of visits)for(const s of v.steps)if(s.run&&s.goal!=='home'&&!firsts.has(s.run))firsts.set(s.run,s.goal);
 const all=visits.flatMap(v=>v.steps),quiet=x=>['sleep','nest','window-watch'].includes(x.action);
 const summary={openings:opened.length,openActions:tally(opened.map(x=>x.action)),goals:tally([...firsts.values()]),progress,
   quietOpenings:opened.filter(quiet).length,quietSeconds:all.filter(x=>x.frame>1&&quiet(x)).length,
   totalSeconds:all.filter(x=>x.frame>1).length,friend:trace.friend,
   dogSleepWithVisitor:all.filter(s=>s.visible&&s.action==='sleep').length,
   missedVisitor:visits.filter(v=>v.gap>180&&v.priorFriend&&v.priorFriend!=='away').length,
   simultaneous:all.filter(s=>s.task==='tend'&&['food','water'].includes(s.goal)).length,
   tracksExpired:visits.filter(v=>v.gap>40&&v.oldTracks>0&&v.afterSkipTracks===0).length,
   coldRead:all.filter(s=>s.task==='read'&&s.fire<.01).length,
   staleWatch:all.filter(s=>['friend-watch','friend-share','friend-meet'].includes(s.action)&&(!s.visible||s.phase==='leave')).length,
   tap:tally(trace.tap.map(s=>s.action))};
 console.log(summary);fs.writeFileSync(path.join(proof,'summary.json'),JSON.stringify(summary,null,2));
 console.table(pictures.map(({label,action,dogVisible,draws,triangles,range,day})=>({label,action,dogVisible,draws,triangles,range:Math.round(range),task:day.hearth.ownerActivity})));
 const photo=name=>pictures.find(s=>s.label===name);
 for(const image of pictures){
   assert.ok(image.range>35,image.label+' blank');
   assert.ok(image.screen.every(Number.isFinite)&&image.camera.every(Number.isFinite),image.label+' invalid projection');
 }
 for(const id of ['sleep','pan','twist','hearth24','hearth52'])assert.ok(photo(id).dogVisible,id+' dog missing');
 assert.notDeepEqual(photo('sleep').camera,photo('pan').camera);
 assert.notDeepEqual(photo('twist').camera,photo('pan').camera);
 const h=trace.hearth,put=h.findIndex((r,i)=>i>0&&r.h.wood<h[i-1].h.wood);
 assert.ok(put>0&&h[put].h.ownerActivity==='tend'&&h[put].h.visit==='work','log not delivered to fire');
 assert.equal(h.filter((r,i)=>i>0&&r.h.fuel>h[i-1].h.fuel+.5).length,1,'duplicate/missing refuel');
 assert.ok(h.slice(0,put).some(x=>x.action==='hearth-listen')&&h.slice(put+1).some(x=>x.h.flame>.7),'hearth choreography');
 assert.equal(h.at(-1).h.visit,'inside');assert.equal(h.at(-1).action,'sleep');
 assert.ok(visits.every(v=>v.prior!=='sleep'||v.priorNap<=v.gap+.1||v.steps[0].action==='sleep'),'visitor woke sleeping dog early');
 assert.ok(all.every(s=>s.task==='none'||s.farmer==='inside'&&s.visit==='work'),'overlapping farmer jobs');
 assert.ok(visits.every(v=>v.steps.at(-1).meals<=v.steps[0].meals+1)&&progress.mealCount<=14,'replayed meal slot');
 assert.ok(summary.simultaneous>0,'no concurrent owner/needs coverage');
 assert.ok(opened.length===310&&summary.totalSeconds===2575,'replay timeline changed');
 if(mode!=='baseline'){
   const base=JSON.parse(fs.readFileSync(path.resolve(proof,'../baseline-evidence/trace.json'))),ref=name=>base.pictures.find(s=>s.label===name);
   assert.deepEqual(trace.viewport,base.viewport);assert.deepEqual(visits.map(v=>v.start),base.visits.map(v=>v.start));
   for(const id of ['sleep','pan','twist','hearth24','hearth52']){
     const a=photo(id),b=ref(id);
     assert.deepEqual(a.camera,b.camera,'camera regression '+id);
     const track=id.startsWith('hearth')?1:0;
     assert.ok(a.draws<=b.draws+track&&a.triangles<=b.triangles+52*track,'render regression '+id);
   }
   assert.ok(summary.tracksExpired>0&&visits.every(v=>v.gap<=40||v.afterSkipTracks===0),'stale tracks after absence');
   assert.ok(all.every(s=>s.tracks>=0&&s.tracks<=26),'unbounded tracks');
   assert.ok(all.every(s=>!s.invite||s.dark<=.62&&!['sleep','drink','eat','approach-food','approach-water'].includes(s.action)),'intrusive invitation');
   assert.equal(summary.staleWatch,0,'phantom play');
   assert.ok(opened.every(s=>s.friend&&s.rhythm)&&opened.some(s=>s.dark===1)&&opened.some(s=>s.dark===0),'civil time not exercised');
   assert.ok(visits.every(v=>v.steps[0].friend.visits<=v.priorVisits+1),'queued arrivals');
   assert.ok(visits.every(v=>v.gap<=180||v.priorFriend==='away'||!v.steps[0].visible||v.steps[0].friend.visits>v.priorVisits),'old guest persisted');
   const pair=trace.pair;
   assert.ok(pair.some(x=>x.action==='friend-watch'&&x.accepted&&x.friend.playing&&x.friend.distance<=1.05),'reciprocal play absent');
   assert.ok(pair.some(x=>x.friend.phase==='bow'&&x.friend.bow>.6)&&pair.some(x=>x.friend.phase==='dart')&&
             pair.some(x=>x.action==='friend-share')&&pair.some(x=>x.friend.phase==='leave'),'unreadable visit');
   assert.ok(!pair.at(-1).friend.visible&&pair.at(-1).action==='sleep','visit does not settle');
   assert.ok(trace.tap.some(x=>x.action==='greet')&&trace.tap.at(-1).action==='sleep'&&!trace.tap.at(-1).friend.visible,'touch interrupt did not settle');
   if(mode==='candidate'){
     assert.ok(summary.quietSeconds>summary.totalSeconds/2,'too much action');
     assert.ok(summary.goals.water/progress.runs<.7,'drinking dominates');
     assert.ok(trace.friend.plays>0&&photo('naturalFriend'),'no spontaneous game across full week');
     assert.ok(photo('naturalQuiet')&&photo('naturalRead'),'no quiet hearth / reading coverage');
   }
 }
 console.log('PASS',mode);
}finally{server.close();}

