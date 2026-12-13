import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';

const root=path.resolve(process.argv[2]??process.env.YOLKY_WEB_ROOT??'dist/web');
const output=path.resolve('dist/v29-bell-edges');
fs.mkdirSync(output,{recursive:true});
function test(p){
  const results={failures:[]},shots={};
  p.weather('clear');
    const cv=document.querySelector('#atlas');let id=390;
    const click=({x,y})=>{
      const opts={clientX:x,clientY:y,pointerType:'touch',pointerId:++id,isPrimary:true,button:0,bubbles:true};
      cv.dispatchEvent(new PointerEvent('pointerdown',opts));cv.dispatchEvent(new PointerEvent('pointerup',opts));
    };
    p.review('');p.draw();const home=p.state().camera,degrees=180/Math.PI;
    const alignHome=()=>{p.angle(Math.atan2(home[0],home[2])*degrees,Math.asin(home[1]/Math.hypot(...home))*degrees);p.zoom(.59);};
    const bellPoint=()=>p.reactions(true).targets.find(v=>v.key==='bell:0');

  function exercise(label,kind,{seek,lead=2,beforeGreeting=false,greetAfter=false,repeat=false,resume=false,until,limit=36}={}){
    p.review(kind);
    if(seek!=null)p.seek(p.state().loopLength+seek);
    p.advanceAt(lead,30);
    if(until){
      for(let i=0;i<800&&!until(p.state());i++)p.advanceAt(6,30);
      if(!until(p.state())){const s=p.state();results.failures.push(label+': missed starting state '+s.action+' @'+s.s+' '+s.day.friend.phase);return;}
    }
    if(beforeGreeting){p.greet();p.advanceAt(8,30);}
    alignHome();
    const start=p.state(),target=bellPoint(),trail=new Set(),phases=new Set(),paths=new Set();
    const need=(cond,msg)=>{if(!cond)results.failures.push(label+': '+msg);};
    if(!target){need(false,'bell hidden');return;}
    click(target);click(target);
    let gap=1e3,prev=start.position,fp=p.companionModel()?.world,step=0,friendStep=0;
    let done=-1,s=start;
    for(let j=1;j<=30*limit;j++){
      if(j===55&&repeat)click(target);
      if(j===70&&resume)p.advanceRest(240);
      if(j===80&&greetAfter)p.greet();
      p.advanceAt(1,30);
      s=p.state();
      if(j===2)need(s.day.cues.bellCalls===start.day.cues.bellCalls+1,'no bell / duplicate');
      gap=Math.min(gap,s.day.friend.distance??1e3);
      const f=p.companionModel()?.world;
      step=Math.max(step,Math.hypot(...s.position.map((v,k)=>v-prev[k])));prev=s.position;
      if(f&&fp)friendStep=Math.max(friendStep,Math.hypot(...f.map((v,k)=>v-fp[k])));
      fp=f;
      trail.add(s.action);phases.add(s.day.friend.phase);paths.add(s.path);
      if(s.day.homeDistance<.26&&s.day.friend.phase==='bell-wait'&&s.day.farm.mode==='inside'&&s.action!=='greet'&&j>90){done=j;break;}
    }
    const round=x=>Number(x.toFixed(3));
    results[label]={start:start.action,from:round(start.day.homeDistance),time:round(done/30),end:round(s.day.homeDistance),
      step:round(step),friendStep:round(friendStep),gap:round(gap),distance:round(s.s>s.loopLength/2?s.s-s.loopLength:s.s),main:[...trail],companion:[...phases],paths:[...paths],farm:s.day.farm.mode};
    need(done>0,'dogs did not settle together');
    need(step<.13&&friendStep<.13,'teleported');
    need(gap>.715,'dogs clipped');
    need(s.day.cues.knocks===start.day.cues.knocks,'bell opened door');
    if(repeat)need(s.day.cues.bellCalls===start.day.cues.bellCalls+2,'delayed ring ignored');
    if(resume)need(s.day.farm.resumed>start.day.farm.resumed,'missed simulated background gap');
    if(kind==='shore-visit')need(paths.size===2&&trail.has('descend'),'skipped branch path');
    p.advanceAt(60,30);
  }
  exercise('bay-return','sleep',{seek:-4,repeat:true});
  exercise('mid-greeting','sleep',{seek:-5,beforeGreeting:true});
  exercise('re-greet','sleep',{seek:-10,greetAfter:true});
  exercise('resume','sleep',{seek:-8,resume:true});
  exercise('play','friend',{until:s=>s.day.friend.playing});
  exercise('owner','owner',{until:s=>s.day.farm.mode==='outside'});
  exercise('midmeal','food',{until:s=>s.action==='eat'});
  exercise('field','ramble',{until:s=>s.action==='field-rest'});
  exercise('shore','shore-visit',{until:s=>s.action==='shore-path'&&s.s>1.5,limit:130});
  return {results,shots};
}

let hold;
const html=fs.readFileSync(path.join(root,'index.html'),'utf8').replace('</body>',`
<img src="/hold" hidden><script>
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
   '--window-size=678,1428','--dump-dom','http://127.0.0.1:'+server.address().port+'/?quality=snowWall&native=1&preview=1&world=alpine&proof=1'],
   {windowsHide:true,timeout:150000});
 const buffers=[],browserLog=[];child.stdout.on('data',data=>buffers.push(data));child.stderr.on('data',data=>{browserLog.push(data);process.stderr.write(data);});
 await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve);});
 const match=Buffer.concat(buffers).toString().match(/<script type="application\/json" id="evidence">([^]*?)<\/script>/);
 assert.ok(match,'No evidence from real WebGL build');
 assert.doesNotMatch(Buffer.concat(browserLog).toString(),/shader error|validat[eE]_status false|shader compilation failed/i);
 const {results,shots,error}=JSON.parse(match[1]);assert.ok(!error,error);
 for(const [key,data]of Object.entries(shots))fs.writeFileSync(path.join(output,key+'.png'),Buffer.from(data,'base64'));
 fs.writeFileSync(path.join(output,'trace.json'),JSON.stringify(results,null,2));
 assert.deepEqual(results.failures,[]);
 console.log('PASS actual bell approaches, interruptions and return without clipping');
}finally{server.close();}
