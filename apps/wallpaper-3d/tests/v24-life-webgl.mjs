import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';

const root=path.resolve(process.env.YOLKY_WEB_ROOT??'dist/web');
const finalArt=process.argv.includes('--v26-art');
const tapProof=process.argv.includes('--v28-taps');
const bellProof=process.argv.includes('--v29-bell');
const fireProof=process.argv.includes('--v30-fire');
const output=path.resolve(fireProof?'dist/v30-fire':bellProof?'dist/v29-bell':tapProof?'dist/v28-taps':finalArt?'dist/v26-life':'dist/v24-life');
fs.mkdirSync(output,{recursive:true});

function test(p){
  const results={failures:[]},shots={};
  const need=(ok,msg)=>{if(!ok)results.failures.push(msg);};
  const shot=key=>{shots[key]=p.draw().split(',')[1];};
  p.weather('clear');
  if(new URLSearchParams(location.search).has('fire30')){
    const cv=document.querySelector('#atlas');let id=740;
    const fireTap=key=>{
      const w=p.reactions(true).targets.find(v=>v.key===key);
      need(w,key+' should have a real visible tap target');
      if(!w)return null;
      const opt={clientX:w.x,clientY:w.y,pointerType:'touch',pointerId:++id,isPrimary:true,button:0,bubbles:true};
      cv.dispatchEvent(new PointerEvent('pointerdown',opt));cv.dispatchEvent(new PointerEvent('pointerup',opt));
      p.advanceAt(14,30);shot(key.replace(':','-')+'-sparks');
      const hit=p.reactions();
      need(hit.last===key&&hit.fires.find(f=>f.id===key)?.sparks>0,key+' should scatter visible sparks at its own hearth');
      need(hit.fires.find(f=>f.id!==key)?.sparks===0,'one fire must not trigger the other fire');
      p.advanceAt(38,30);
      need(p.reactions().fires.every(f=>!f.sparks),'spark pool remains visible after its burst');
      return hit.fires;
    };
    p.review('sleep');p.advanceAt(36,30);
    const house=fireTap('fire:0');
    p.review('traveller-camp');p.advanceAt(36,30);
    const camp=fireTap('fire:1');
    need(house?.[0].sparks===camp?.[1].sparks,'spark timing differs by site');
    p.review('traveller-road');p.advanceAt(15,30);
    need(p.reactions().fires[1].lit===false&&p.reactions(true).targets.every(t=>t.key!=='fire:1'),'travelling fire remains clickable when packed');
    results.campfires={house,camp};return {results,shots};
  }
  if(new URLSearchParams(location.search).has('bell29')){
    const cv=document.querySelector('#atlas');let id=390;
    const click=({x,y})=>{
      const opts={clientX:x,clientY:y,pointerType:'touch',pointerId:++id,isPrimary:true,button:0,bubbles:true};
      cv.dispatchEvent(new PointerEvent('pointerdown',opts));cv.dispatchEvent(new PointerEvent('pointerup',opts));
    };
    p.review('');p.draw();const home=p.state().camera,degrees=180/Math.PI;
    const alignHome=()=>{p.angle(Math.atan2(home[0],home[2])*degrees,Math.asin(home[1]/Math.hypot(...home))*degrees);p.zoom(.59);};
    const bellPoint=()=>p.reactions(true).targets.find(v=>v.key==='bell:0');
    p.review('ramble');p.advanceAt(300,30);
    p.seek(24);p.advanceAt(1,30);alignHome();
    const first=p.state(),target=bellPoint();
    need(target&&first.day.homeDistance>10,'far dog and reachable bell required');
    if(!target)return {results,shots};
    const downs=first.day.cues.knocks;click(target);click(target);click(target);
    p.advanceAt(3,30);shot('bronze-bell');
    const call=p.state();
    need(call.day.cues.bellCalls===first.day.cues.bellCalls+1&&call.day.cues.knocks===downs,'bell is distinct from door and debounces repeats');
    need(p.reactions().last==='bell:0'&&Math.abs(p.reactions().bellAngle)>.12,'bell did not visibly swing');
    need(call.day.friend.callingHome||call.day.friend.phase==='bell-wait','second dog did not hear call');
    const walkBack=label=>{
      let step=0,friendStep=0,done=-1,trail=new Set(),paths=new Set(),previous=p.state().position,priorFriend=p.companionModel()?.world;
      for(let i=0;i<3600;i++){
        p.advanceAt(1,30);
        const current=p.state(),f=p.companionModel()?.world;
        step=Math.max(step,Math.hypot(...current.position.map((x,j)=>x-previous[j])));previous=current.position;
        if(f&&priorFriend){friendStep=Math.max(friendStep,Math.hypot(...f.map((x,j)=>x-priorFriend[j])));}
        priorFriend=f;trail.add(current.action);paths.add(current.path);
        if(current.day.homeDistance<.30&&current.day.friend.phase==='bell-wait'){done=i;break;}
      }
      need(done>=0,label+': both dogs must finish the walk home: '+JSON.stringify(p.state().day.friend));
      need(step<.13&&friendStep<.13,label+': teleport or large step: '+step+'/'+friendStep);
      need(trail.has('homeward'),label+': return did not use actual locomotion');
      need(!p.reactions().bellAngle,label+': bell should settle exactly');
      return {done,step,friendStep,trail:[...trail],paths:[...paths]};
    };
    results.bell={...walkBack('main trail'),from:first.day.homeDistance};
    shot('dogs-back-home');
    p.review('alpine-walk');
    let branch=null;
    for(let i=0;i<1800;i++){p.advanceAt(4,30);const s=p.state();if(s.path!=='loop'&&s.action==='climb'){branch=s;break;}}
    need(!!branch,'mountain-ridge precondition');
    if(branch){
      p.advanceAt(84,30);alignHome();
      const across=bellPoint();need(across,'bell reachable while Yolky is on the ridge');
      if(across){click(across);p.advanceAt(2,30);results.ridge=walkBack('ridge');need(results.ridge.paths.length>1,'must cross real ridge-to-loop junction');}
    }
    return {results,shots};
  }
  if(new URLSearchParams(location.search).has('tap28')){
    const cv=document.querySelector('#atlas');let id=70;
    const click=({x,y})=>{
      const opt={clientX:x,clientY:y,pointerType:'touch',pointerId:++id,isPrimary:true,button:0,bubbles:true};
      cv.dispatchEvent(new PointerEvent('pointerdown',opt));cv.dispatchEvent(new PointerEvent('pointerup',opt));
    };
    const tryTap=prefix=>{
      const candidates=p.reactions(true).targets.filter(a=>a.key.startsWith(prefix));
      for(const entry of candidates.slice(0,34)){
        const hits=p.reactions().hits;click(entry);
        const r=p.reactions();if(r.hits>hits&&r.last?.startsWith(prefix))return r.last;
        p.advanceAt(8,30);
      }
      return null;
    };
    p.review('alpine-overview');p.angle(90,-12);p.zoom(.48);p.advanceAt(28,30);
    const tree=tryTap('alpine-fir:');p.advanceAt(8,30);
    need(tree&&p.reactions().snow&&String(p.reactions().treeKey)===tree.split(':')[1],'actual Alpine fir must shake individually and drop snow');
    shot('fir-selected');p.zoom(.01);p.advanceAt(50,30);
    need(p.reactions().treeKey===null&&!p.reactions().snow,'tree shake settles after changing LOD');
    p.review('traveller-home');p.advanceAt(39,30);
    const start=p.travellerState();
    const rider=tryTap('caravan:traveller');p.advanceAt(12,30);
    const hello=p.travellerState();
    need(rider&&hello.taps.traveller===start.taps.traveller+1&&hello.taps.horse===start.taps.horse&&Math.abs(hello.attention.traveller)>.75,'traveller tap should wave; must not cue horse');
    shot('traveller-wave');p.advanceAt(52,30);
    const horse=tryTap('caravan:horse');p.advanceAt(12,30);
    const alert=p.travellerState();
    need(horse&&alert.taps.horse===hello.taps.horse+1&&alert.taps.traveller===hello.taps.traveller&&Math.abs(alert.attention.horse)>.75,'horse tap should lift its head; must not cue traveller');
    need(alert.trip===start.trip&&alert.phase===start.phase,'click must not interrupt scheduled event');
    shot('horse-attention');
    results.taps={tree,rider,horse,start,hello,alert};
    if(alert.taps.dog!==undefined){
      p.advanceAt(98,30);
      const scout=tryTap('caravan:dog');p.advanceAt(12,30);
      const wag=p.travellerState();
      need(scout&&wag.taps.dog===alert.taps.dog+1&&wag.taps.horse===alert.taps.horse&&wag.taps.traveller===alert.taps.traveller,
        'traveller dog should respond independently');
      shot('scout-attention');results.taps.scout=scout;
    }
    return {results,shots};
  }
  if(new URLSearchParams(location.search).has('art26')){
    p.review('friend');p.advanceAt(30,30);
    const sibling=p.companionModel();
    need(sibling?.skinned>0&&sibling.name.includes('Lapphund'),'playing companion must be the new Lapphund asset');
    shot('two-lapphunds');
    p.review('pack-den');p.advanceAt(36,30);
    const wolf=p.state().wolf;
    need(wolf?.count>=5&&/v25|derived/i.test(wolf?.visualId??''),'live wolf family must use the V25-derived visual');
    shot('riverbend-wolf-family');
    p.review('traveller-road');p.advanceAt(4,30);
    const horse0=p.travellerHorseModel(),wagon0=p.travellerState();
    p.advanceAt(23,30);const horse1=p.travellerHorseModel(),wagon1=p.travellerState();
    need(horse0?.meshes>0&&horse0.triangles<40000,'merchant must use the authored mobile horse');
    const movingLimbs=horse0?.limbs.filter((v,i)=>horse1?.limbs[i]?.some((x,j)=>Math.abs(x-v[j])>.008)).length??0;
    need(movingLimbs>=4,'horse gait must move multiple limbs, not slide a static sculpture');
    need(Math.hypot(...wagon1.cartN.map((v,i)=>v-wagon0.cartN[i]))>.001,'actual cart has to be moving during horse proof');
    shot('horse-walking');
    const roadsidePortrait=p.travellerHorsePortrait();
    if(roadsidePortrait)shots['horse-coat-on-road']=roadsidePortrait.split(',')[1];
    results.kanids={sibling,wolf: wolf?.visualId,horseTriangles:horse0?.triangles,movingLimbs};
  }
  p.review('forest-bears');p.advanceAt(12,30);shot('bear-family');
  need(p.bearState()?.visible&&p.bearState().actors.length===3,'adult and both cubs visible in their own habitat');
  p.civilClock(Date.parse('2026-12-13T13:00:00+11:00'));
  p.review('shore-visit');p.angle(106,-5);p.zoom(.63);
  let bark=-1,barkCount=0,both=null,retreat=false;
  for(let j=0;j<740;j++){
    p.advanceAt(4,30);
    const b=p.bearState(),s=p.state();
    if(b.barking){
      barkCount++;
      if(bark<0){
        bark=j;both={yk:s.s,husky:s.day.companion?.s??s.day.friend?.s??null,bear:b.target};
        shot('dogs-alert-family');
      }
    }
    if(bark>=0&&!b.barking&&['lead-away','shelter'].includes(b.stage)&&b.depth>2.6){
      if(!retreat)shot('bear-leading-cubs-away');
      retreat=true;
    }
    if(retreat&&j-bark>85)break;
  }
  need(bark>=0&&barkCount>=10,'natural shore route brings both dogs into the alert together');
  need(retreat,'bear family should leave the trail, not attack');
  results.bears={bark,barkCount,both,retreat};
  if(typeof p.travellerState==='function'){
    p.review('traveller-camp');p.advanceAt(9,30);shot('traveller-camp');
    const camp=p.travellerState();
    p.review('traveller-home');p.advanceAt(10,30);shot('traveller-at-the-cottage');
    const arrival=p.travellerState();let traded=false,play=false;
    if(new URLSearchParams(location.search).has('art26')){
      const portrait=p.travellerHorsePortrait();
      need(portrait?.startsWith('data:image/png'),'actual horse coat portrait must be rendered in scene');
      if(portrait)shots['horse-coat-in-context']=portrait.split(',')[1];
    }
    for(let j=0;j<220;j++){
      p.advanceAt(6,30);
      const t=p.travellerState(),r=p.state().day.reception;
      if(!traded&&(t.tradeDone||r?.traded)){traded=true;shot('exchange');}
      if(!play&&(r?.played||t.playing||t.played)){play=true;shot('dogs-play');}
    }
    results.traveller={camp,arrival,traded,play};
    need(camp.fire,'traveler is operating a real rear-side campfire');
    need(traded,'host and traveler should exchange physically at home');
    need(play,'dogs should have a real shared play beat');
  }
  p.review('');p.advanceAt(10,30);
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
   '--window-size=678,1428','--dump-dom','http://127.0.0.1:'+server.address().port+'/?quality=snowWall&native=1&preview=1&world=alpine&proof=1'+(finalArt?'&art26=1':'')+(tapProof?'&tap28=1':'')+(bellProof?'&bell29=1':'')+(fireProof?'&fire30=1':'')],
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
 console.log(fireProof?'PASS both campfires, matched sparks, expired and packed fire':
   tapProof?'PASS individual tree and caravan touches':
   bellProof?'PASS cottage bell, two dogs, main trail and ridge':
   'PASS actual rear forest and paired dog response'+(results.traveller?' and traveler welcome/exchange':''));
}finally{server.close();}
