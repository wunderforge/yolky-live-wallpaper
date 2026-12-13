
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const bench=process.argv.find(s=>s.startsWith('--bench='))?.slice(8);
const skyLock=process.argv.includes('--sky-lock')||process.argv.includes('--sky-lock-baseline');
const wildlife=process.argv.includes('--v28-wildlife');
const alpine=skyLock||wildlife||process.argv.includes('--alpine');
const web=path.resolve(bench||process.env.YOLKY_WEB_ROOT||'dist/web'),output=path.resolve(process.env.YOLKY_PROOF_OUT||(process.argv.includes('--dec13')?(process.argv.includes('--sky-lock-baseline')?'dist/v31-sky-baseline':'dist/v31-sky-proof'):wildlife?'dist/v28-wildlife-proof':skyLock?(process.argv.includes('--sky-lock-baseline')?'dist/v27-sky-baseline':'dist/v27-sky-lock'):alpine?'dist/v23-interactions':'dist/v22-interactions'));
fs.mkdirSync(output,{recursive:true});
function run(p){
 const cv=document.querySelector('#atlas'),results={},shots={};let id=34;
 if(new URLSearchParams(location.search).has('skylock')){
   const baseline=new URLSearchParams(location.search).get('skylock')==='baseline';
   const require=(ok,msg)=>{if(!ok)throw Error(msg);};
   p.civilClock(Date.parse('2026-12-13T18:35:43+11:00'));p.advanceAt(1,30);p.zoom(.09);
   const degrees=180/Math.PI;
   const [x,y,z]=p.air().sun.solar;
   const at=(a,b,c)=>p.angle(Math.atan2(a,c)*degrees,Math.asin(b)*degrees);
   const shot=(name)=>{shots[name]=p.draw().split(',')[1];const air=p.air();results[name]={sky:air.stars,backdrop:air.backdrop,weather:p.state().weather,draws:window.__snowPerf().draws};};
   p.weather('auto');at(x,y,z);shot('live-daylight');
   at(-x,-y,-z);shot('live-night-snow');
   p.weather('clear');shot('live-night-clear');
   p.weather('heavy');shot('live-night-whiteout');
   p.review('sky-winter-core');shot('clear-winter-sky');
   if(new URLSearchParams(location.search).has('dec13')){
     p.review('');p.civilClock(Date.parse('2026-12-13T20:05:00+11:00'));p.advanceAt(1,30);p.draw();
     const altitude=p.air().sun.altitude;results.reportedSolarAltitude=altitude;
     require(altitude>3,'report time should still be before actual sunset');
     const [rx,ry,rz]=p.air().sun.solar;
     at(-rx,-ry,-rz);p.zoom(0);p.weather('auto');shot('dec13-2005-auto');
     p.weather('clear');shot('dec13-2005-clear');
     p.weather('light');shot('dec13-2005-light');
     require(results['dec13-2005-auto'].sky.visible===!baseline&&results['dec13-2005-auto'].weather.state==='heavy','reported snowstorm no longer globally switches off night sky');
     if(!baseline){
       const heavy=results['dec13-2005-auto'].sky, clear=results['dec13-2005-clear'].sky,light=results['dec13-2005-light'].sky;
       require(heavy.atmosphere===0&&heavy.milkyWay===clear.milkyWay&&heavy.light===light.light,'outside the clouds weather must not tint empty space');
       require(results['dec13-2005-auto'].backdrop===results['dec13-2005-clear'].backdrop,'outer sky backdrop itself must not be weather-tinted');
       const skyPixels=mode=>{p.weather(mode);p.draw();const image=document.createElement('canvas');image.width=cv.width;image.height=Math.floor(cv.height*.13);const c=image.getContext('2d',{willReadFrequently:true});c.drawImage(cv,0,0);return c.getImageData(0,0,image.width,image.height).data;};
       const clearPixels=skyPixels('clear'),stormPixels=skyPixels('heavy');
       let changed=0,lit=0;const tone=clearPixels.slice(0,3);
       for(let i=0;i<clearPixels.length;i+=4){
         if(tone.some((x,j)=>Math.abs(x-clearPixels[i+j])>12))lit++;
         if(tone.some((_,j)=>Math.abs(clearPixels[i+j]-stormPixels[i+j])>2))changed++;
       }
       results.openSkyPixels={changed,lit,total:clearPixels.length/4};
       require(lit>=12&&changed===0,'outer-space comparison '+JSON.stringify(results.openSkyPixels));
       for(const vx of [.05,.35,.7,1]){p.zoom(vx);p.weather('clear');p.draw();const open=p.air().stars;
         for(const mode of ['light','heavy','auto','clear']){p.weather(mode);p.draw();const snow=p.air().stars;
           require(snow.visible&&(mode==='clear'||snow.atmosphere===0?snow.milkyWay===open.milkyWay:snow.milkyWay<=open.milkyWay),'zoom, cloud shell and transmission should agree');
         }
       }
     }
     require(results['dec13-2005-clear'].sky.visible&&results['dec13-2005-clear'].sky.milkyWay>.6,'local night opens despite Melbourne daylight');
     require(results['dec13-2005-light'].sky.visible&&results['dec13-2005-light'].sky.milkyWay>.18,'openings in light snow still render the Milky Way');
     p.civilClock(Date.parse('2026-12-13T22:30:00+11:00'));p.advanceAt(1,30);p.draw();
     const [u,v,w]=p.air().sun.solar;at(-u,-v,-w);p.weather('auto');shot('dec13-live-auto');p.weather('clear');shot('dec13-live-2230');
     require(results['dec13-live-2230'].sky.visible&&!results['dec13-live-2230'].sky.guide,'ordinary clear night has real stars without guide');
     p.review('sky-tonight');shot('dec13-crux-finder');
     require(results['dec13-crux-finder'].sky.visible&&!!results['dec13-crux-finder'].sky.guide===!baseline,'the real Southern Cross should be findable');
     require(results['dec13-crux-finder'].sky.galacticCentre.altitude<0,'summer preview must not fake visible galaxy core');
     return {results,shots};
   }
   require(results['live-night-snow'].weather.state==='light','Did not reproduce snow at screenshot time');
   require(!results['live-daylight'].sky.visible,'Do not draw stars in daylight');
   require(results['live-night-clear'].sky.visible&&results['live-night-whiteout'].sky.visible===!baseline,'Clear/whiteout switching');
   require(results['clear-winter-sky'].sky.visible,'Preview still uses real July positions');
   if(!baseline){
     const snow=results['live-night-snow'].sky,clear=results['live-night-clear'].sky;
     require(snow.light>.46&&snow.milkyWay>.36&&snow.milkyWay<clear.milkyWay,'Snow makes live night unreadable');
   }
   return {results,shots};
 }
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
 if(new URLSearchParams(location.search).has('wildlife')){
   // No den review or encounter forced. Rotate to the actual far riverbank.
   p.civilClock(Date.parse('2026-12-13T12:32:00+11:00'));
   p.weather('clear');p.angle(177.51,-31.93);p.zoom(.54);p.advanceAt(8,20);shot('riverbank');
   const w=p.state().wolf;
   needed(w.encounter==='den'&&w.count===5,'unexpected live pack '+w.encounter+' / '+w.count);
   needed(w.pack.filter(a=>a.pup).length===2,'missing pups');
   results.normal={count:w.count,night:w.denNight,clicks:[]};
   for(const index of [3,1,4,0,2]){
     const key='wolf:'+index,xy=evidence(key);
     needed(xy,key+' offscreen');click(xy);
     needed(p.reactions().last===key,key+' hit '+p.reactions().last);
     p.advanceAt(11,20);shot('respond-'+index);
     const {noticed,pack}=p.state().wolf;
     needed(noticed===index&&pack[index].alert>.98,key+' did not respond');
     needed(pack.every((a,i)=>i===index||a.alert<.14),'synchronized flinch');
     results.normal.clicks.push({key,xy,alerts:pack.map(a=>a.alert)});
     p.advanceAt(117,20);p.draw();
   }
   p.review('wolf');p.advanceAt(10,20);p.draw();
   const visitor=evidence('wolf:1');needed(visitor,'missing second visitor');
   click(visitor);p.advanceAt(5,20);shot('visitor');
   const pair=p.state().wolf.pack;
   needed(pair[1].jump>.7&&pair[0].jump===0,'paired flinch or no visitor reaction');
   results.pair=pair.slice(0,2).map(a=>a.jump);
   return {results,shots};
 }
 if(new URLSearchParams(location.search).has('bench')){
   p.weather('clear');
   results.idle=p.profile('idle',64);
   results.pan=p.profile('pan',64);
   p.review('sleep');p.angle(-173,-14);p.draw();
   results.back=window.__snowPerf();
   return {results,shots};
 }
 const closed=()=>!p.doorPose().opening;
 const before=p.state().day.cues.knocks, door=evidence('door:0');
 needed(door,'door visible');
 click(door);needed(p.state().day.cues.knocks===before+1,'doorknock tap not received');
 p.advance(9);const first=p.doorPose();click(door);
 p.advance(67);needed(closed()&&!p.state().day.farm.ownerVisible,'door opened before end of knock beat');
 needed(p.state().day.cues.knocks===before+1,'second tap restarted the door');
 p.advance(32);needed(p.doorPose().opening,'door did not open after wait');
 p.advance(200);needed(p.state().day.farm.ownerVisible&&p.state().day.hearth.visit==='work','farmer did not answer');
 shot('door');
 p.advance(520);needed(closed()&&!p.state().day.farm.ownerVisible,'door did not close on return');
 results.knock={first,minimumWait:76/60};
 const stat=()=>window.__snowPerf();
 p.weather('clear');p.review('friend');shot('friends-in-yard');results.draws={yard:stat().draws};
 const rigged=new URLSearchParams(location.search).has('rigged'),rigStart=rigged?p.companionModel():null;
 if(rigged){
   needed(rigStart?.skinned>0&&rigStart.head?.every(Number.isFinite),'new companion must be a live skinned model, not the old approximation');
   needed(rigStart.triangles<38000,'new companion exceeds the mobile geometry cap');
 }
 const phases=new Set(),activity=new Set(),positions=[],path=[];
 let rigMoved=false;
 let maxSeparation=0,near=Infinity;
 for(let i=0;i<76;i++){
   p.advanceAt(10,20);
   const x=p.state(),f=x.day.friend;
   needed(f.visible,'resident disappeared during daylight');
   if(Number.isFinite(f.distance)){near=Math.min(near,f.distance);maxSeparation=Math.max(maxSeparation,f.distance);}
   phases.add(f.phase);activity.add(x.action);positions.push(x.position);if(i===4||i===13||i===24||i===39)shot('play-'+i);
   if(rigged){const m=p.companionModel();rigMoved||=m.head.some((v,j)=>Math.abs(v-rigStart.head[j])>.035);}
   if(f.playing)path.push([i*.5,x.action,x.s,f.phase,f.s,f.distance]);
 }
 needed(near>.70,'dog silhouettes fail clearance: '+near);
 needed(phases.size>=4,'companion looks scripted/stuck: '+[...phases]);
 needed(path.length>1,'no play in companion preview');
 if(rigged){
   needed(rigMoved,'new skinned face is static through play');
   results.newModel=rigStart;
 }
 needed(positions.some(v=>Math.hypot(...v.map((k,i)=>k-positions[0][i]))>.19),'Yolky never moved');
 results.friends={phases:[...phases],activity:[...activity],near,maxSeparation,path};
 p.review('sleep');p.seek(-3.2);let passGap=Infinity,returned=false;
 for(let i=0;i<90;i++){
   p.advanceAt(4,20);
   const st=p.state(),f=st.day.friend;
   if(Number.isFinite(f.distance))passGap=Math.min(passGap,f.distance);
   if(st.day.homeDistance<.16){returned=true;break;}
 }
 needed(passGap>.72&&returned,'Yolky clipped the companion or was blocked on his way home: '+passGap);
 results.returnFromBridge={passGap,returned};
 for(const which of ['companion','yolky']){
   p.review('friend');p.draw();
   const xy=which==='companion'?p.companionTapTarget():p.yolkyTapTarget();
   needed(xy,which+' not on screen');
   const prev=p.state().greeting.count;
   click(xy);const stages=[];
   for(let i=0;i<17;i++){p.advance(15);const x=p.state();stages.push([x.greeting.stage,x.day.friend.phase,x.day.friend.sit??null]);if(i===7)shot('greet-'+which);}
   const yolkyGreet=p.state().greeting.count>prev,friendGreet=stages.some(x=>x[1]==='greet');
   if(new URLSearchParams(location.search).get('world')==='alpine'){
     needed(yolkyGreet===(which==='yolky')&&friendGreet===(which==='companion'),
       'Only the selected Alpine dog should greet: '+which+' '+JSON.stringify(stages));
   }else{
     needed(yolkyGreet,'tap did not greet: '+which);
     needed(stages.some(x=>String(x[1]).match(/greet|sit/)||x[2]>.5),'companion did not sit: '+JSON.stringify(stages));
   }
   results['greet-'+which]=stages;
 }
 if(new URLSearchParams(location.search).has('companions'))return {results,shots};
 p.review('pack-den');p.draw();p.advance(60);shot('den');
 const den={...p.state().wolf};needed(den.encounter==='den'&&den.count>=3,'den should have at least three wolves');
 const wolf=evidence('wolf:0');needed(wolf,'den tapping target visible');click(wolf);p.advance(48);shot('den-notice');
 const noticed=p.state().wolf;needed(den.stage==='rest'&&noticed.encounter==='den'&&noticed.stage==='notice'&&noticed.noticed>=0,'tap should wake den wolves, not shoo them');
 results.den={before:den.stage,after:noticed.stage,count:den.count,draws:stat().draws};
 for(const kind of ['wolf-hare','wolf-deer']){
   p.review(kind);p.draw();
   const states=[];
   for(let i=0;i<52;i++){
     p.advanceAt(10,20);
     const w=p.state().wolf;const state=[w.stage,w.quarry?.stage,w.quarry?.visible,w.encounter,w.count];
     if(i===0||JSON.stringify(state)!==JSON.stringify(states.at(-1))){states.push(state);if(w.quarry?.visible)shot(kind+'-'+i);}
   }
   needed(states.some(s=>s[2]===true)&&states.some(s=>String(s[0])+' '+String(s[1])!=='away undefined'),'preview never showed quarry '+kind);
   results[kind]=states;
 }
 p.review('wolf');p.draw();p.advance(60);shot('porch-pack');
 results.draws.pack=stat().draws;results.draws.tris=stat().triangles;
 p.review('ramble');p.draw();let field=false,returnedHome=false,fieldPeak=0;
 for(let i=0;i<94;i++){
   p.advanceAt(10,20);const st=p.state();
   if(st.action==='field-rest'){
     if(!field)shot('rest-among-the-pines');
     field=true;fieldPeak=Math.max(fieldPeak,st.day.homeDistance);
   }else if(field&&st.action==='sleep'&&st.day.homeDistance<.09){returnedHome=true;break;}
 }
 needed(field&&fieldPeak>4&&returnedHome,'Short outdoor rest did not finish at the home bed');
 results.roam={fieldPeak,returnedHome};
 if(new URLSearchParams(location.search).has('sky')){
   results.sky={};
   for(const kind of ['sky-noon','sky-tonight','sky-other-season','sky-winter-core','sky-now']){
     p.review(kind);p.draw();const a=p.air();
     const label=document.getElementById('melbourne-sky-time');
     needed(label&&!label.hidden&&label.textContent.includes('Melbourne'),'sky demo should show the Melbourne time');
     needed(Number.isFinite(a.sun.altitude)&&Number.isFinite(a.moon.altitude),'demo does not use real sky positions');
     results.sky[kind]={label:label.textContent,sun:a.sun,moon:a.moon,stars:a.stars??a.melbourneSky??null,camera:p.state().camera,draws:stat().draws};
     shot(kind);
   }
   needed(results.sky['sky-noon'].sun.altitude>10&&results.sky['sky-tonight'].sun.altitude<-6,'civil solar altitude not acting on real date');
   needed(Math.abs(results.sky['sky-tonight'].moon.altitude-results.sky['sky-other-season'].moon.altitude)>1,'Moon moved with camera rather than clock/date');
   needed(results.sky['sky-tonight'].camera.every((x,i)=>Math.abs(x-results.sky['sky-other-season'].camera[i])<1e-8),'The seasonal comparison camera changed');
   needed(results.sky['sky-winter-core'].stars?.visible===true,'Clear July sky should draw the actual star sphere');
   p.review('');p.draw();
   needed(document.getElementById('melbourne-sky-time').hidden,'returning to current conditions leaves stale demo');
   if(new URLSearchParams(location.search).get('world')==='alpine'){
     p.civilClock(Date.parse('2026-12-13T17:14:00+11:00'));
     p.advanceAt(2,30);p.weather('clear');p.zoom(.17);p.draw();
     const degrees=180/Math.PI;
     const [x,y,z]=p.air().sun.solar;
     const at=(a,b,c)=>p.angle(Math.atan2(a,c)*degrees,Math.asin(b)*degrees);
     at(x,y,z);const bright=p.air().stars?.visible??false;
     at(-x,-y,-z);const dark=p.air().stars?.visible??false;
     results.localNight={bright,dark};
     needed(!bright&&dark,'opposite side should have local night without changing the Melbourne clock');
     needed(p.air().moon.sunDot>.67&&p.air().moon.sunDot<.74,'17:14 Melbourne crescent must not be forced into opposition');
   }
 }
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
 const child=spawn(shell,['--headless','--disable-background-networking','--disable-extensions','--no-first-run','--user-data-dir='+fs.mkdtempSync(path.join(output,'profile-')),'--enable-unsafe-swiftshader','--use-angle=swiftshader','--window-size=678,1428','--dump-dom','http://127.0.0.1:'+server.address().port+'/?quality=snowWall&native=1&proof=1'+(wildlife?'&keepOrbit=1&wildlife=1':skyLock?'&keepOrbit=1&skylock='+(process.argv.includes('--sky-lock-baseline')?'baseline':'candidate'):'&preview=1')+(process.argv.includes('--dec13')?'&dec13=1':'')+(alpine?'&world=alpine':'')+(process.argv.includes('--companions')?'&companions=1':'')+(process.argv.includes('--sky')?'&sky=1':'')+(process.argv.includes('--rigged')?'&rigged=1':'')+(bench?'&bench=1':'')],{windowsHide:true,timeout:120000});
 const chunks=[];child.stdout.on('data',v=>chunks.push(v));child.stderr.on('data',v=>process.stderr.write(v));
 await new Promise((ok,fail)=>{child.once('error',fail);child.once('close',ok);});
 const html=Buffer.concat(chunks).toString(),m=html.match(/<script type="application\/json" id="evidence">([^]*?)<\/script>/);
 assert.ok(m,'No WebGL interaction evidence');
 const {results,shots,error}=JSON.parse(m[1]);assert.ok(!error,error);
 for(const [k,v]of Object.entries(shots))fs.writeFileSync(path.join(output,k+'.png'),Buffer.from(v,'base64'));
 fs.writeFileSync(path.join(output,bench?'bench-'+path.basename(web)+'.json':'trace.json'),JSON.stringify(results,null,2));
 console.log(wildlife?'PASS 5 individual native wolf taps and independent visitor reaction':bench?'Captured comparable WebGL draw and timing counters':process.argv.includes('--companions')?'PASS physical knock and integrated two-dog greeting/play':'PASS V22 physical knock, two-dog greeting/play and wolf ecology');
}finally{server.close();}

