
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const web=path.resolve('dist/web'),output=path.resolve('dist/v21-interactions');
fs.mkdirSync(output,{recursive:true});
function run(p){
 const cv=document.querySelector('#atlas'),results={},shots={};let id=34;
 const click=([x,y])=>{
  const opt={pointerId:id++,pointerType:'touch',isPrimary:true,button:0,clientX:x,clientY:y,bubbles:true};
  cv.dispatchEvent(new PointerEvent('pointerdown',opt));cv.dispatchEvent(new PointerEvent('pointerup',opt));
 };
 const evidence=key=>{
   const hit=p.reactions(true).targets.find(x=>x.key===key);
   return hit&&[hit.x,hit.y];
 };
 const shot=k=>{shots[k]=p.draw().split(',')[1];};
 const needed=(truth,label)=>{if(!truth)throw Error(label);};
 p.weather('heavy');
 p.review('sleep');p.draw();
 const touch=(type,i,x,y)=>cv.dispatchEvent(new PointerEvent(type,{pointerId:i,pointerType:'touch',button:0,isPrimary:i===91,clientX:x,clientY:y,bubbles:true}));
 const pinch=(start,end)=>{
   const x=cv.getBoundingClientRect().width*.48,y=cv.getBoundingClientRect().height*.53;
   touch('pointerdown',91,x-start*.5,y);touch('pointerdown',92,x+start*.5,y);
   for(let z=1;z<=8;z++){const d=(start+(end-start)*z/8)*.5;touch('pointermove',91,x-d,y);touch('pointermove',92,x+d,y);}
   touch('pointerup',91,x-end*.5,y);touch('pointerup',92,x+end*.5,y);
 };
 const base=p.state();pinch(105,133);p.draw();const close=p.state();
 needed(close.userZoom>base.userZoom+.12&&close.userZoom<=1.40001,'Pinch must pull closer and stay bounded');
 needed(Math.hypot(...close.camera.map((v,i)=>v/Math.hypot(...close.camera)-base.camera[i]/Math.hypot(...base.camera)))<.001,'Radial pinch rotated the camera');
 p.weather('light');const held=p.state();needed(Math.abs(held.userZoom-close.userZoom)<1e-7,'Weather setting changed the zoom');
 pinch(160,37);p.draw();needed(p.state().userZoom<.90&&p.state().userZoom>=.75999,'Pinch-out range clamp');
 results.zoom=[base.userZoom,close.userZoom,p.state().userZoom];
 p.zoom(1.13);p.weather('heavy');p.draw();
 const b=p.state().day.cues.knocks,door=evidence('door:0');
 needed(door,'Visible door tap target');click(door);
 needed(p.state().day.cues.knocks===b+1,'Physical door touch was not acknowledged');
 const doorway=[];
 for(let i=0;i<12;i++){p.advance(60);const x=p.state();doorway.push([x.day.farm.ownerVisible,x.day.hearth.visit,x.day.cues.visit]);if(i===4)shot('door');}
 needed(doorway.some(x=>x[0]&&x[1]==='work'&&x[2]==='door'),'Owner did not emerge and wait at door');
 needed(!doorway.at(-1)[0],'Owner remained out after knock');results.door=doorway;
 p.review('sleep');p.weather('light');p.zoom(1.09);p.draw();
 const before=p.state().snowProbe.count;
 for(const xy of p.snowTargets()){
  click(xy);if(p.state().snowProbe.count>before)break;
 }
 needed(p.state().snowProbe.count===before+1,'Ground tap did not generate snow puff');
 p.advance(13);shot('puff');
 const snow=[];
 for(let i=0;i<17;i++){p.advance(60);const st=p.state();snow.push([st.action,st.day.cues.lookedAtSnow,st.day.homeDistance,st.day.bow,st.snowProbe.visible]);if(st.action==='snow-inspect'&&!shots.sniff)shot('sniff');}
 needed(snow.some(x=>x[0]==='snow-inspect'&&x[3]>.5),'Dog did not stop and visibly sniff marked patch');
 needed(snow.at(-1)[2]<.18,'Dog did not return after looking');
 needed(!snow.at(-1)[4],'Snow puff never cleared');results.snow=snow;
 p.review('night');p.draw();p.advance(108);shot('owl');
 needed(p.state().owl.visible,'No visible nocturnal character in night preview');
 results.owl=p.state().owl;
 p.review('wolf');p.draw();
 let wolf=null;
 for(let i=0;i<11&&!wolf;i++){p.advance(15);p.draw();wolf=evidence('wolf:0');}
 needed(wolf,'Wolf never entered the screen as a target');
 shot('wolf');click(wolf);
 const shooed=p.state().wolf,startStage=shooed.stage;
 needed(shooed.visible&&['startle','retreat'].includes(shooed.stage),'Wolf was not visibly startled by tap');
 p.advance(34);shot('shoo');
 for(let i=0;i<58&&p.state().wolf.visible;i++)p.advance(30);
 needed(!p.state().wolf.visible,'Wolf never retreated out of scene');
 results.wolf={after:startStage,end:p.state().wolf.stage};
 p.review('sleep');p.weather('heavy');
 window.__snowMoonDate(Date.parse('2026-12-24T01:28:00Z'));
 const obscured=[];
 for(const z of [.76,1.40]){
   p.zoom(z);
   for(const [kind,angles] of [['sun',[[-37,39],[-39,41],[-67,66]]],['moon',[[132,-47],[133,-46],[131,-48],[113,-66]]]]){
     for(const [lon,lat] of angles){
       p.angle(lon,lat);const a=p.air()[kind];
       if(!a?.ndc||Math.abs(a.ndc[0])>1.20||Math.abs(a.ndc[1])>1.20)continue;
       const o=p.skyOcclusion(kind);if(o.uncovered>30)obscured.push({z,kind,...o});
     }
   }
 }
 needed(obscured.some(o=>o.kind==='sun'&&o.painted+12<o.uncovered),'No sun occlusion witnessed at zoom limits');
 needed(obscured.some(o=>o.kind==='moon'&&o.painted+12<o.uncovered),'No moon occlusion witnessed at zoom limits');
 needed(obscured.every(o=>o.painted<=o.uncovered+8),'A zoom caused an orb to draw through geometry');
 results.occlusion=obscured;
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
 const child=spawn(shell,['--headless','--disable-background-networking','--disable-extensions','--no-first-run','--user-data-dir='+fs.mkdtempSync(path.join(output,'profile-')),'--enable-unsafe-swiftshader','--use-angle=swiftshader','--window-size=678,1428','--dump-dom','http://127.0.0.1:'+server.address().port+'/?quality=snowWall&native=1&preview=1&proof=1'],{windowsHide:true,timeout:100000});
 const chunks=[];child.stdout.on('data',v=>chunks.push(v));child.stderr.on('data',v=>process.stderr.write(v));
 await new Promise((ok,fail)=>{child.once('error',fail);child.once('close',ok);});
 const html=Buffer.concat(chunks).toString(),m=html.match(/<script type="application\/json" id="evidence">([^]*?)<\/script>/);
 assert.ok(m,'No WebGL interaction evidence');
 const {results,shots,error}=JSON.parse(m[1]);assert.ok(!error,error);
 for(const [k,v]of Object.entries(shots))fs.writeFileSync(path.join(output,k+'.png'),Buffer.from(v,'base64'));
 fs.writeFileSync(path.join(output,'trace.json'),JSON.stringify(results,null,2));
 console.log('PASS combined pinch/weather plus actual door, ground→puff→sniff→rest, night owl and visible wolf retreat');
}finally{server.close();}

