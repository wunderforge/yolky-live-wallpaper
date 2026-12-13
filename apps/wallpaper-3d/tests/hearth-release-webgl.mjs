// Usage: node tests/hearth-release-webgl.mjs baseline [web-root]
//        node tests/hearth-release-webgl.mjs candidate [web-root]
//        node tests/hearth-release-webgl.mjs wood [web-root]
// Isolated SwiftShader submission work, not device frame time or battery life.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

const [mode,root]=process.argv.slice(2);
assert.ok(['baseline','candidate','check','wood'].includes(mode));
const web=path.resolve(root||(mode==='baseline'?path.join(os.homedir(),'Yolky Snow Trial/dist-snow-v17'):'dist/web'));
const proof=path.resolve('dist/hearth-proof',mode);
fs.mkdirSync(proof,{recursive:true});
const index=fs.readFileSync(path.join(web,'index.html'),'utf8');
const js=index.match(/src="\.\/(assets\/index-[^"]+\.js)"/)[1];
const hash=()=>createHash('sha256').update(fs.readFileSync(path.join(web,js))).digest('hex');
const bundleHash=hash();

function exercise(p,mode){
 const frames={},rows=[],canvas=document.getElementById('atlas');
 const small=document.createElement('canvas');small.width=36;small.height=76;
 const ctx=small.getContext('2d',{willReadFrequently:true});
 function sample(label,frame=true){
   if(frame) frames[label]=p.draw().split(',')[1];
   const {action,day,screen,camera,dogVisible,dragCount,s}=p.state();
   const {draws,triangles}=window.__snowPerf();
   const row={label,action,screen,camera,dogVisible,dragCount,s,draws,triangles,owner:day.farm.ownerVisible,day};
   if(frame){
     ctx.drawImage(canvas,0,0,36,76);
     const pixels=ctx.getImageData(0,0,36,76).data;
     let lo=255,hi=0;
     for(let i=0;i<pixels.length;i+=4){const y=(pixels[i]+pixels[i+1]+pixels[i+2])/3;lo=Math.min(lo,y);hi=Math.max(hi,y);}
     row.range=hi-lo;
   }
   rows.push(row);return row;
 }
 if(mode==='wood'){
   p.review('chores');p.weather('clear');
   sample('before');
   let prior=0;
   for(const [label,t] of [['raise',5.25],['chips',5.67],['carry',10.34],['lower',12.78],['place',13.18],['flame',14.34],['leave',15.72],['inside',16.82]]){
     const end=Math.round(t*60);p.advanceAt(end-prior,60);prior=end;sample(label);
   }
   p.review('hearth');
   for(let i=0;i<110;i++){p.advanceAt(12,60);sample('low'+i,false);}
   return {frames,rows,viewport:[canvas.width,canvas.height]};
 }
 sample('open');p.advance(60);sample('open1',false);
 p.review('sleep');sample('sleep');
 p.advance(60);sample('idle');
 function pointer(kind,id,x,y){canvas.dispatchEvent(new PointerEvent('pointer'+kind,{pointerType:'touch',bubbles:true,button:0,pointerId:id,clientX:x,clientY:y}));}
 pointer('down',1,225,660);pointer('move',1,275,688);pointer('up',1,275,688);
 sample('pan');
 pointer('down',2,230,650);pointer('down',3,450,650);
 pointer('move',3,390,785);pointer('up',3,390,785);pointer('up',2,230,650);
 sample('twist');
 p.review('chores');p.advance(300);sample('chores');
 if(mode==='candidate'){
   function observe(name){
     for(let i=0;i<=120;i++){
       if(i)p.advance(15);
       // Quarter-second state trace; actual images taken independent of the handoff.
       sample(name+i,(name==='visit'?[0,8,16,22,25,27,28,34,46,60,120]:[8,16,20,23,28,46,120]).includes(i));
     }
   }
   p.review('hearth');observe('visit');
   // The live schedule, without preview acceleration or a scripted trigger.
   p.review('');p.advanceRest(10800);observe('away');
 }
 return {frames,rows,viewport:[canvas.width,canvas.height]};
}

const html=index.replace('</body>',`<img src="/hold" style="display:none">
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
 const child=spawn(shell,['--headless','--disable-background-networking','--disable-extensions','--no-first-run','--user-data-dir='+fs.mkdtempSync(path.join(proof,'profile-')),'--enable-unsafe-swiftshader','--use-angle=swiftshader','--window-size=678,1428','--dump-dom','http://127.0.0.1:'+server.address().port+'/?quality=snowWall&native=1&preview=1&proof=1'+(mode==='wood'?'&world=alpine':'')],{windowsHide:true,timeout:120000,stdio:['ignore','ignore','pipe']});
 let stderr='';child.stderr.on('data',v=>stderr+=v);
 await new Promise((ok,fail)=>{child.once('error',fail);child.once('close',ok);});
 assert.ok(report,stderr.slice(-1200)||'Renderer did not return evidence');assert.ok(!report.error,report.error);
 assert.equal(hash(),bundleHash,'Build changed during measurement');
 const {frames,rows,viewport}=report;
 for(const [id,png] of Object.entries(frames)){assert.match(id,/^[\w-]+$/);fs.writeFileSync(path.join(proof,id+'.png'),Buffer.from(png,'base64'));}
 fs.writeFileSync(path.join(proof,'trace.json'),JSON.stringify({js,bundleHash,viewport,rows},null,2));
 console.log(js,bundleHash,viewport);
 console.table(rows.filter(r=>r.range!==undefined).map(({label,action,dogVisible,draws,triangles,owner,range})=>({label,action,dogVisible,draws,triangles,owner,range:Math.round(range)})));
 if(mode==='wood'){
   const [before,raise,chips,carry,lower,place,flame,leave,inside]=rows;
   assert.deepEqual([raise,chips,carry,lower,place,flame,leave].map(x=>x.day.hearth.ownerActivity),
     ['split','split','carry','tend','tend','tend','return']);
   assert([raise,chips,carry,lower,place,flame,leave].every(x=>x.owner));
   assert([before,raise,chips,carry,lower].every(x=>x.day.hearth.fuel===0));
   assert(place.day.hearth.fuel>.7&&place.day.hearth.flame<.1);
   assert(flame.day.hearth.flame>.55&&inside.day.hearth.flame>.8&&!inside.owner);
   assert(rows.slice(0,9).every(x=>x.range>35));
   const low=rows.slice(9).map(x=>x.day.hearth);
   assert(low.some(h=>h.ownerActivity==='carry-log')&&low.some(h=>h.ownerActivity==='tend'));
   assert(low.some(h=>h.flame===0)&&low.some(h=>h.flame>.68));
   assert.equal(low.filter((h,i)=>i&&h.fuel>low[i-1].fuel+.5).length,1);
   console.log('PASS Alpine native preview: split, chips, carry, placement, fire rise and empty return; independent low-fire response');
 }else{
 const [first,second,sleep,idle,pan,twist]=rows;
 for(const r of rows.filter(r=>r.range!==undefined))assert.ok(r.range>35,r.label+' blank');
 assert.ok(first.dogVisible&&second.dogVisible&&sleep.dogVisible&&idle.dogVisible);
 assert.equal(idle.action,'sleep');assert.equal(idle.owner,false);
 assert.equal(pan.dragCount,idle.dragCount+1);
 assert.notDeepEqual(pan.camera,idle.camera);
 assert.notDeepEqual(twist.camera,pan.camera);assert.equal(twist.dragCount,pan.dragCount);
 if(mode==='candidate'){
   const base=JSON.parse(fs.readFileSync(path.resolve(proof,'../baseline/trace.json')));
   assert.deepEqual(viewport,base.viewport);
   for(const r of [sleep,idle,pan,twist]){
     const b=base.rows.find(t=>t.label===r.label);
     assert.deepEqual(r.camera,b.camera);
     assert.ok(r.draws<=b.draws&&r.triangles<=b.triangles,r.label+' idle workload exceeds baseline');
   }
   for(const r of [first,second,sleep,idle]){
     assert.equal(r.day.hearth.visit,'inside');assert.equal(r.owner,false);
   }
   for(const name of ['visit','away']){
     const trace=rows.filter(r=>r.label.startsWith(name));
     const h=trace.map(r=>r.day.hearth);
     const deposit=h.findIndex((a,i)=>i&&a.fuel>h[i-1].fuel+.5);
     const out=h.findIndex(a=>a.flame<.01);
     const warm=h.findIndex((a,i)=>i>deposit&&a.flame>.7);
     const finish=h.findIndex((a,i)=>i>warm&&a.visit==='inside');
     const pictured=trace.filter(r=>r.range!==undefined);
     const working=pictured.filter(r=>r.day.hearth.ownerActivity==='tend');
     const maxDraws=Math.max(...pictured.map(r=>r.draws)),maxTris=Math.max(...pictured.map(r=>r.triangles));
     console.log({name,out:out/4,deposit:deposit/4,warm:warm/4,finish:finish/4,maxDraws,maxTris});
     assert.ok(out>=0&&out<deposit&&deposit<warm&&warm<finish,name+' fire sequence');
     assert.equal(h[deposit].ownerActivity,'tend');assert.ok(trace[deposit].owner);
     assert.equal(h[deposit].wood,h[deposit-1].wood-1);
     assert.equal(h.filter((a,i)=>i&&a.fuel>h[i-1].fuel+.5).length,1);
     assert.ok(working.length>0&&working.every(r=>r.owner));
     // Bound real work relative to V17's firewood trip, not an idle horizon.
     const old=base.rows.find(t=>t.label==='chores');
     assert.ok(maxDraws<=old.draws+3&&maxTris<=old.triangles*1.03,name+' exceeds working budget');
     if(name==='visit'){
       assert.ok(h[0].flame>.10&&h[0].flame<.45);
       assert.ok(trace.some(r=>r.action==='hearth-door')&&trace.some(r=>r.action==='hearth-listen'));
       assert.ok(trace.every(r=>r.dogVisible));
       assert.equal(trace.at(-1).owner,false);
       assert.ok(trace.at(-1).draws<=idle.draws&&trace.at(-1).triangles<=idle.triangles,'draw work persisted after exit');
     }
   }
 }
 console.log('PASS',mode);
 }
}finally{server.close();}

