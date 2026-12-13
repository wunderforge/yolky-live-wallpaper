import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';

const root=path.resolve(process.env.YOLKY_WEB_ROOT??'dist/web');
const finalArt=false,tapProof=false,bellProof=false,fireProof=false;
const calendar=process.argv.includes('--calendar');
const output=path.resolve(calendar?'dist/v33-calendar/preview':'dist/v32-season-proof');fs.mkdirSync(output,{recursive:true});
function test(p){
 const results={failures:[],samples:[],retained:true},shots={};
 const shell=new URLSearchParams(location.search).has('shell');
 const fail=(ok,msg)=>{if(!ok)results.failures.push(msg);};
 const shot=id=>{shots[id]=p.draw().split(',')[1];};
 if(new URLSearchParams(location.search).has('climate')){
   const before=p.state();
   fail(before.day.season==='summer'&&before.day.hearth.heat===0&&before.weather.snow===0,'summer must already be active on first draw');
   shot('calendar-first');
   p.angle(1,29);p.zoom(.7);
   const camera=p.state();
   const check=(name,time)=>{
     window.calendarTime=Date.parse(time);
     document.dispatchEvent(new Event('visibilitychange'));
     p.draw();
     const state=p.state();
     fail(state.day.season===name,'wrong Melbourne season after wake '+name);
     fail(state.userZoom===camera.userZoom&&state.camera.every((x,i)=>Math.abs(x-camera.camera[i])<1e-6),'calendar moved camera');
     fail(state.s===camera.s&&state.action===camera.action,'calendar moved dog');
     if(name!=='winter')fail(state.weather.snow===0&&p.air().snow===0,'snow in '+name);
     if(name==='winter')fail(!p.seasonFauna().some(a=>a.kind==='duck'),'frozen lake still has ducks');
   };
   check('summer','2027-02-28T12:59:59Z');
   check('autumn','2027-02-28T13:00:00Z');
   check('winter','2027-05-31T14:00:00Z');
   check('spring','2027-08-31T14:00:00Z');
   check('summer','2027-11-30T13:00:00Z');
   window.__yolkyMoment('season-winter');window.__yolkyMoment('weather-heavy');
   check('winter','2027-12-21T16:00:00Z');
   window.__yolkyMoment('season-live');check('summer','2027-12-21T16:00:00Z');
   fail(p.state().weather.mode==='auto'&&p.state().day.hearth.heat===0,'Auto retained stale winter weather or heat');
   p.review('sky-winter-core');fail(p.state().day.season==='summer','demo changed Melbourne season');
   window.__yolkyMoment('season-live');fail(!p.season()&&p.state().day.season==='summer','Auto retained sky demo');
   results.calendar=true;
 }
 if(new URLSearchParams(location.search).has('queued'))fail(p.season()?.name==='winter','a choice made during boot must replace the default summer');
 p.review('');p.angle(1,27);p.zoom(.62);
 const start=p.state(),kinds=['summer','autumn','winter','spring'];
 for(const name of kinds){
   window.__yolkyMoment('season-'+name);
   const pre=p.state(),s=p.season();
   fail(s?.name===name,'native bridge route missing: '+name);
   fail(pre.userZoom===start.userZoom&&pre.camera.every((x,i)=>Math.abs(x-start.camera[i])<1e-6),'season switch moved camera');
   fail(pre.s===start.s&&pre.action===start.action,'season switch reset the inhabitant');
   fail(name==='winter'?s.ice>.8&&s.snow>0:s.snow===0,'season snow or ice mismatch '+name);
   if(name==='summer'&&!shell)fail(s.fire<.001,'summer fire is lit');
   shot(name+'-home');
 }
 p.angle(16,30);p.zoom(0);
 for(const name of kinds){p.season(name);shot(name+'-globe');const pf=window.__snowPerf();results.samples.push([name,pf.draws,pf.triangles]);}
 for(let i=0;i<18;i++)p.season(kinds[i%4]);
 p.draw();p.draw();const steady=window.__snowPerf();
 p.season(kinds[17%4]);p.draw();p.draw();
 fail(window.__snowPerf().draws===steady.draws,'same state increased draw budget');
 p.angle(159,-24);p.zoom(.80);p.season('summer');p.advanceAt(25,30);shot('summer-lake');
 const ducks=p.seasonFauna().filter(a=>a.kind==='duck');
 if(!shell)fail(ducks.length>=3,'no ducks in warm open-water scene');
 p.season('winter');p.advanceAt(6,30);shot('winter-lake');
 fail(!p.seasonFauna().some(a=>a.kind==='duck'),'ducks remain after lake freezes');
 p.season('summer');p.review('night');p.draw();
 fail(p.air().sun.altitude<0,'night review must use the night clock, even in summer lab');
 p.review('traveller-camp');p.draw();
 window.__yolkyMoment('season-summer');p.advanceAt(2,30);p.draw();
 fail(p.air().sun.altitude>35,'reselecting summer must exit a stacked late-night camp clock');
 fail(p.season('invalid')===false,'invalid override accepted');
 p.season(null);fail(p.season()===null,'manual season did not clear on exit');
 return {results,shots};
}
let hold;
const html=fs.readFileSync(path.join(root,'index.html'),'utf8').replace('</body>',`
<img src="/hold" hidden><script>
if(new URLSearchParams(location.search).has('climate')){
 window.calendarTime=Date.parse('2026-12-01T04:00Z'); Date.now=()=>window.calendarTime;
}
if(new URLSearchParams(location.search).has('queued'))window.__yolkyPendingSeason='season-winter';
function report(result){
 const d=document.createElement('script');d.type='application/json';d.id='evidence';
 d.textContent=JSON.stringify(result);document.body.append(d);fetch('/done');
}
const id=setInterval(()=>{
 const p=window.__approvedPlanet;if(!p)return;
 clearInterval(id);
 try{report((${test.toString()})(p));}catch(error){report({error:String(error.stack||error)});}
},100);
</script></body>`);
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(url.pathname==='/'){res.setHeader('Content-Type','text/html');return res.end(html);}
 if(url.pathname==='/hold'){hold=res;return;}
 if(url.pathname==='/done'){hold?.end();return res.end();}
 const f=path.resolve(root,'.'+url.pathname);
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',/\.m?js$/.test(f)?'application/javascript':f.endsWith('.wasm')?'application/wasm':'application/octet-stream');
 return res.end(fs.readFileSync(f));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const shell=process.env.CHROMIUM_HEADLESS??path.join(os.homedir(),'AppData/Local/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe');
try{
 const child=spawn(shell,['--headless','--disable-background-networking','--disable-extensions','--no-first-run',
   '--user-data-dir='+fs.mkdtempSync(path.join(output,'profile-')),'--enable-unsafe-swiftshader','--use-angle=swiftshader',
   '--window-size=678,1428','--dump-dom','http://127.0.0.1:'+server.address().port+'/?quality=snowWall&native=1&preview=1&world=alpine&proof=1'+(calendar?'&climate=melbourne':'')+(process.argv.includes('--queued')?'&seasonLab=1&queued=1':'')+(process.argv.includes('--shell')?'&shell=1':'')+(finalArt?'&art26=1':'')+(tapProof?'&tap28=1':'')+(bellProof?'&bell29=1':'')+(fireProof?'&fire30=1':'')],
   {windowsHide:true,timeout:150000});
 const buffers=[],browserLog=[];child.stdout.on('data',data=>buffers.push(data));child.stderr.on('data',data=>{browserLog.push(data);process.stderr.write(data);});
 await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve);});
 const match=Buffer.concat(buffers).toString().match(/<script type="application\/json" id="evidence">([^]*?)<\/script>/);
 assert.ok(match,'No evidence from real WebGL build');
 if(finalArt)assert.doesNotMatch(Buffer.concat(browserLog).toString(),/shader error|validat[eE]_status false|shader compilation failed/i);
 const {results,shots,error}=JSON.parse(match[1]);assert.ok(!error,error);
 for(const [key,data]of Object.entries(shots))fs.writeFileSync(path.join(output,key+'.png'),Buffer.from(data,'base64'));
 fs.writeFileSync(path.join(output,'trace.json'),JSON.stringify(results,null,2));
 assert.deepEqual(results.failures,[]);
 if(calendar)assert.equal(results.calendar,true);
 console.log('PASS native seasonal switch, camera, ecology, and work budgets',results.samples);
}finally{server.close();}
