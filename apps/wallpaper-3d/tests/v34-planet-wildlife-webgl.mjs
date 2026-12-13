import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';

// Sample the exact shipped viewer, at fixed views and dates. The baseline
// runs against the previous APK's identical web assets for the same lenses.
const baseline=process.argv.includes('--baseline');
const root=path.resolve(process.env.YOLKY_WEB_ROOT??'dist/web');
const out=path.resolve('dist/v34-wildlife',baseline?'v33':'v34');
fs.mkdirSync(out,{recursive:true});
function run(p){
 const views=[['home',1,27,.59],['village',22,16,.57],['grazing',78.09,-12.47,.58],
   ['mountain',65,64,.53],['lake',159,-24,.78],['far-river',177.51,-31.93,.54],
   ['backwood',-173,-14,.58],['south',-53,-42,.58],['orbit',16,30,0]];
 const viewsBySeason={},shots={},fails=[];
 const validActor=a=>a?.enabled!==false;
 const onScreen=a=>a.visible&&a.screen&&(a.screen[0]>=0&&a.screen[0]<=1&&a.screen[1]>=0&&a.screen[1]<=1);
 function sample(name){
   const r=p.wildlifeWorld?.()??{},actors=(r.actors??[]).filter(validActor);
   const entries=actors.filter(onScreen);
   const season=p.seasonFauna().filter(a=>a.visible&&a.screen&&Math.abs(a.screen[0])<1&&Math.abs(a.screen[1])<1);
   const perf=window.__snowPerf();
   return {name,population:actors.length,habitats:[...new Set(actors.map(a=>a.habitat).filter(Boolean))].sort(),
     actors:entries.map(a=>[a.id,a.kind,a.habitat,a.activity]),seasonal:season.map(a=>[a.id,a.kind,a.state]),
     draws:perf.draws,triangles:perf.triangles,dog:r.dogAttention??null,
     moths:(r.moths??[]).filter(a=>a.visible).map(a=>a.activity)};
 }
 const settings=new URLSearchParams(location.search),isBaseline=settings.has('baseline');
 for(const season of ['summer','winter']){
   p.review('');window.__yolkyMoment('season-'+season);
   const list=viewsBySeason[season]=[];
   for(const [name,lon,lat,zoom] of views){
     p.angle(lon,lat);p.zoom(zoom);p.advanceAt(24,30);p.draw();
     list.push(sample(name));
     if(['home','lake','grazing','backwood','orbit'].includes(name))shots[season+'-'+name]=p.draw().split(',')[1];
   }
 }
 if(!isBaseline){
   const summer=viewsBySeason.summer,winter=viewsBySeason.winter;
   if(!(summer[0].population>winter[0].population))fails.push('summer is not a larger living population');
   if(!(summer[0].actors.length>=1))fails.push('normal summer cottage view has no neighbourhood fauna');
   if(summer[0].habitats.length<5)fails.push('not enough distinct habitats');
   if(summer.slice(1,-1).filter(v=>v.actors.length||v.seasonal.length).length<4)fails.push('seasonal coverage absent from too many sampled areas');
   if(winter.some(v=>v.seasonal.some(a=>a[1]==='duck')))fails.push('ducks appear on frozen winter water');
 }
 p.review('');window.__yolkyMoment('season-live');
 p.civilClock(Date.parse('2026-12-13T21:36:03+11:00'));
 const late=viewsBySeason.night=[];
 for(const [name,lon,lat,zoom] of views.filter(v=>['home','lake','far-river','backwood'].includes(v[0]))){
   p.angle(lon,lat);p.zoom(zoom);p.advanceAt(24,30);p.draw();
   late.push(sample(name));
   if(name==='home'||name==='far-river')shots['night-'+name]=p.draw().split(',')[1];
 }
 if(!isBaseline&&late[0].actors.length+late[0].moths.length<1)fails.push('night cottage is empty at the reported hour');
 return {viewsBySeason,shots,fails};
}
const html=fs.readFileSync(path.join(root,'index.html'),'utf8').replace('</body>',`
<img src="/hold" hidden><script>
const t0=Date.parse('2026-12-13T01:00:00Z'), RealDate=Date;
window.Date=class extends RealDate{constructor(...a){super(...(a.length?a:[t0]));} static now(){return t0;}};
function report(r){const q=document.createElement('script');q.type='application/json';q.id='evidence';q.textContent=JSON.stringify(r);document.body.appendChild(q);fetch('/done');}
const id=setInterval(()=>{const p=window.__approvedPlanet;if(!p)return;clearInterval(id);try{report((${run.toString()})(p));}catch(e){report({error:String(e.stack||e)});}},75);
</script></body>`);
let hold;
const server=http.createServer((req,res)=>{
 const route=new URL(req.url,'http://127.0.0.1').pathname;
 if(route==='/'){res.setHeader('Content-Type','text/html');return res.end(html);}
 if(route==='/hold'){hold=res;return;}
 if(route==='/done'){hold?.end();return res.end();}
 const file=path.resolve(root,'.'+route);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',/\.m?js$/.test(file)?'application/javascript':file.endsWith('.wasm')?'application/wasm':'application/octet-stream');
 fs.createReadStream(file).pipe(res);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const shell=process.env.CHROMIUM_HEADLESS??path.join(os.homedir(),'AppData/Local/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe');
try{
 const child=spawn(shell,['--headless','--disable-background-networking','--disable-extensions','--no-first-run',
   '--user-data-dir='+fs.mkdtempSync(path.join(out,'profile-')),'--enable-unsafe-swiftshader','--use-angle=swiftshader','--window-size=470,1000',
   '--dump-dom','http://127.0.0.1:'+server.address().port+'/?quality=snowWall&native=1&preview=1&proof=1&world=alpine&climate=melbourne'+(baseline?'&baseline=1':'')],{windowsHide:true,timeout:150000});
 const chunks=[],stderr=[];child.stdout.on('data',b=>chunks.push(b));child.stderr.on('data',b=>stderr.push(b));
 await new Promise((ok,fail)=>{child.once('error',fail);child.once('close',ok);});
 const match=Buffer.concat(chunks).toString().match(/<script type="application\/json" id="evidence">([^]*?)<\/script>/);
 assert.ok(match,Buffer.concat(stderr).toString().slice(-1600));
 const {shots,viewsBySeason,fails,error}=JSON.parse(match[1]);assert(!error,error);
 for(const [name,encoding] of Object.entries(shots))fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(encoding,'base64'));
 fs.writeFileSync(path.join(out,'trace.json'),JSON.stringify({viewsBySeason,fails},null,2));
 for(const [season,rows] of Object.entries(viewsBySeason))console.log(season,rows.map(v=>[v.name,v.actors.length,v.seasonal.length,v.draws,v.triangles]));
 assert.deepEqual(fails,[]);
}finally{server.close();}
