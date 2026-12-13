import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';

const root=path.resolve(process.env.YOLKY_WEB_ROOT??'dist/web');
const finalArt=process.argv.includes('--v26-art');
const output=path.resolve(finalArt?'dist/v26-life':'dist/v24-life');
fs.mkdirSync(output,{recursive:true});

function test(p){
  const results={failures:[]},shots={};
  const need=(ok,msg)=>{if(!ok)results.failures.push(msg);};
  const shot=key=>{shots[key]=p.draw().split(',')[1];};
  p.weather('clear');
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
   '--window-size=678,1428','--dump-dom','http://127.0.0.1:'+server.address().port+'/?quality=snowWall&native=1&preview=1&world=alpine&proof=1'+(finalArt?'&art26=1':'')],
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
 console.log('PASS actual rear forest and paired dog response'+(results.traveller?' and traveler welcome/exchange':''));
}finally{server.close();}
