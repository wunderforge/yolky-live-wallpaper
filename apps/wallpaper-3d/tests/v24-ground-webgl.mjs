import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const bench=process.argv.find(s=>s.startsWith('--bench='))?.slice(8);
const web=path.resolve(bench||process.env.YOLKY_WEB_ROOT||'dist/web'),output=path.resolve('dist/v24-ground');
fs.mkdirSync(output,{recursive:true});
function run(p){
 const shots={},results={failures:[],trials:[]};
 const need=(a,b)=>{if(!a)results.failures.push(b);};
 const cv=document.querySelector('#atlas');
 const emit=(type,[x,y],pointerId=51)=>cv.dispatchEvent(new PointerEvent(type,{pointerId,pointerType:'touch',button:0,isPrimary:pointerId===51,clientX:x,clientY:y,bubbles:true}));
 const tap=q=>{emit('pointerdown',q);emit('pointerup',q);};
 p.civilClock(Date.parse('2026-12-13T10:15:00+11:00'));
 p.weather('clear');p.review('sleep');
 let q=p.snowTargets(true)[0],first=p.state().snowProbe.count;
 need(q,'off-trail test point');
 emit('pointerdown',q);emit('pointerup',[q[0]+15,q[1]]);
 emit('pointerdown',q);emit('pointercancel',q);emit('pointerup',q);
 emit('pointerdown',q);emit('pointerdown',[q[0]+70,q[1]],52);emit('pointerup',q);emit('pointerup',[q[0]+70,q[1]],52);
 p.advance(15);need(p.state().snowProbe.count===first&&!p.investigation(),'drag/cancel/pinch created cue');
 for(const [kind,zoom] of [['sleep',.59],['bakery',.59],['sleep',.74]]){
   p.review(kind);p.angle(0,31);p.zoom(zoom);p.draw();
   const choices=p.snowTargets(true),before=p.state(),count=before.snowProbe.count;
   let hit;
   for(const q of choices){
     tap(q);
     if(p.state().snowProbe.count>count){hit=q;break;}
   }
   if(!hit){results.failures.push('No puff '+kind+' '+zoom);continue;}
   tap(hit);p.advanceAt(5,20);
   need(p.state().snowProbe.count===count+1&&p.state().snowProbe.visible,'cooldown or puff');
   const key=kind+'-'+zoom;
   if(kind==='sleep')shots[key+'-puff']=p.draw().split(',')[1];
   const phases=new Set();let min=Infinity,peak=0,moved=0,maxStep=0,prev=before.position,end=false;
   for(let i=0;i<160;i++){
     p.advanceAt(2,20);
     const st=p.state(),trip=p.investigation();
     maxStep=Math.max(maxStep,Math.hypot(...st.position.map((x,j)=>x-prev[j])));
     prev=st.position;
     if(!trip){if(phases.size){end=true;break;}continue;}
     phases.add(trip.phase);min=Math.min(min,trip.gap);moved=Math.max(moved,trip.distance);
     if(trip.phase==='snow-inspect'){
       peak=Math.max(peak,st.day.bow);
       if(st.day.bow>.7&&!shots[key])shots[key]=p.draw().split(',')[1];
     }
   }
   const after=p.state();
   results.trials.push({kind,zoom,hit,phases:[...phases],min,peak,moved,maxStep,end,goal:after.day.goal,fail:end?null:[p.investigation(),after.day.friend]});
   need(end&&moved>.35&&peak>.7&&min<.43&&maxStep<.14,'Did not inspect exact patch safely: '+key);
   need(after.day.cues.lookedAtSnow===before.day.cues.lookedAtSnow+1,'Sniff counted once: '+key);
   need(!after.snowProbe.visible,'Puff cleared: '+key);
   if(kind==='bakery')need(after.day.goal==='bakery','Destroyed original outing');
 }
 p.review('sleep');p.angle(0,31);p.zoom(.68);p.draw();
 const a=p.state(),r=cv.getBoundingClientRect();
 tap([r.left+(1+a.screen[0])*r.width/2,r.top+(1-a.screen[1])*r.height/2]);
 let greeted=false;
 for(let k=0;k<35;k++){p.advanceAt(2,20);if(p.state().action==='greet')greeted=true;}
 need(greeted&&p.state().snowProbe.count===a.snowProbe.count,'Dog centre became ground tap');
 return {results,shots};
}
let held=null;
const insert=`<img src="/hold" hidden><script>
function report(v){let d=document.createElement('script');d.type="application/json";d.id="evidence";d.textContent=JSON.stringify(v);document.body.append(d);fetch('/done');}
const poll=setInterval(()=>{const p=window.__approvedPlanet;if(!p)return;clearInterval(poll);try{report((${run.toString()})(p));}catch(e){report({error:String(e.stack||e)});}},100);
</script>`;
const html=fs.readFileSync(path.join(web,'index.html'),'utf8').replace('</body>',insert+'</body>');
const server=http.createServer((req,res)=>{
 const n=new URL(req.url,'http://127.0.0.1').pathname;
 if(n==='/' ){res.setHeader('Content-Type','text/html');return res.end(html);}
 if(n==='/hold'){held=res;return;}
 if(n==='/done'){held?.end();return res.end();}
 const f=path.join(web,n);
 if(!f.startsWith(web)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',n.endsWith('.wasm')?'application/wasm':/\.(m?js)$/.test(n)?'application/javascript':'application/octet-stream');
 return res.end(fs.readFileSync(f));
});
await new Promise(k=>server.listen(0,'127.0.0.1',k));
const shell=process.env.CHROMIUM_HEADLESS||path.join(os.homedir(),'AppData/Local/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe');
try{
 const child=spawn(shell,['--headless','--disable-background-networking','--disable-extensions','--no-first-run','--user-data-dir='+fs.mkdtempSync(path.join(output,'profile-')),'--enable-unsafe-swiftshader','--use-angle=swiftshader','--window-size=678,1428','--dump-dom','http://127.0.0.1:'+server.address().port+'/?quality=snowWall&native=1&preview=1&proof=1&world=alpine'+(process.argv.includes('--companions')?'&companions=1':'')+(process.argv.includes('--sky')?'&sky=1':'')+(bench?'&bench=1':'')],{windowsHide:true,timeout:120000});
 const chunks=[];child.stdout.on('data',v=>chunks.push(v));child.stderr.on('data',v=>process.stderr.write(v));
 await new Promise((ok,fail)=>{child.once('error',fail);child.once('close',ok);});
 const html=Buffer.concat(chunks).toString(),m=html.match(/<script type="application\/json" id="evidence">([^]*?)<\/script>/);
 assert.ok(m,'No WebGL interaction evidence '+JSON.stringify([child.exitCode,child.signalCode,html.length,html.slice(-500)]));
 const {results,shots,error}=JSON.parse(m[1]);assert.ok(!error,error);
 for(const [k,v]of Object.entries(shots))fs.writeFileSync(path.join(output,k+'.png'),Buffer.from(v,'base64'));
 fs.writeFileSync(path.join(output,bench?'bench-'+path.basename(web)+'.json':'trace.json'),JSON.stringify(results,null,2));
 assert.deepEqual(results.failures,[],JSON.stringify(results,null,2));
 console.log('PASS ground tap: gesture cancellation, wake, inspection, safe return, resume visit');
}finally{server.close();}
