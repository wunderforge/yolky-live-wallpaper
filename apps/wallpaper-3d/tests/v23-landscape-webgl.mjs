
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const bench=process.argv.find(s=>s.startsWith('--bench='))?.slice(8);
const benchScenes=process.argv.find(s=>s.startsWith('--scenes='))?.slice(9);
const web=path.resolve(bench||process.env.YOLKY_WEB_ROOT||'dist/web'),output=path.resolve('dist/v23-landscape');
fs.mkdirSync(output,{recursive:true});
function run(p){
 const cv=document.querySelector('#atlas'),shots={},results={failures:[]},geo=p.atlas();
 const need=(a,b)=>{if(!a)results.failures.push(b);};
 if(new URLSearchParams(location.search).has('bench')){
   p.weather('clear');
   const scenes=['idle','pan','market','overview','close','den'];
   if(typeof p.travellerState==='function')scenes.push('traveller-home','traveller-camp');
   const pick=new URLSearchParams(location.search).get('scenes')?.split(',');
   for(const mode of scenes)if(!pick||pick.includes(mode))results[mode]=p.profile(mode,52);
   return {results,shots};
 }
 if(!geo||Math.abs(geo.radius/5.35-3)>=1e-9||geo.path<=85)throw Error('not the expanded world');
 const place=(id,lon,lat,z)=>{p.angle(lon,lat);p.zoom(z);shots[id]=p.draw().split(',')[1];const pf=window.__snowPerf();return {draws:pf.draws,triangles:pf.triangles,camera:p.state().camera};};
 p.weather('clear');
 results.full=place('whole-globe',16,30,0);
 const w=cv.width,h=cv.height;
 need(Math.hypot(...results.full.camera)>geo.envelope,'global lens inside envelope');
 results.home=place('home',1,27,.59);
 results.market=place('market',20,16,.64);
 results.saddle=place('saddle',61,54,.44);
 results.south=place('south',-94,-72,.39);
 results.lake=place('lake',158,-20,.45);
 results.rear=place('rear-forest',-153,28,.45);
 p.review('sleep');p.seek(.65);
 const [dx,dy,dz]=p.state().position;
 p.angle(Math.atan2(dx,dz)*180/Math.PI,Math.asin(dy/Math.hypot(dx,dy,dz))*180/Math.PI);p.zoom(1);
 shots['yolky-close']=p.draw().split(',')[1];
 const bounds=p.actorBounds(), fraction=Math.max(bounds.w,bounds.h)/Math.min(w,h);
 need(fraction>.32&&fraction<.52,'true posed dog bbox out of bounds '+fraction+' '+JSON.stringify(bounds));
 need(bounds.min.every(x=>x>-1)&&bounds.max.every(x=>x<1),'close camera clipped dog');
 p.greet();p.advance(156);
 shots['yolky-close-greeting']=p.draw().split(',')[1];
 const greeting=p.actorBounds();
 need(p.state().greeting.count>0,'Yolky did not greet at close zoom');
 need(greeting.min.every(x=>x>-1)&&greeting.max.every(x=>x<1),'close camera clipped greeting');
 const touch=(type,id,x,y)=>cv.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',button:0,isPrimary:id===91,clientX:x,clientY:y,bubbles:true}));
 const r=cv.getBoundingClientRect(),x=r.left+r.width*.5,y=r.top+r.height*.5;
 p.zoom(.60);
 const start=p.state().userZoom;
 touch('pointerdown',91,x-75,y);touch('pointerdown',92,x+75,y);
 touch('pointermove',91,x-119,y);touch('pointermove',92,x+119,y);
 touch('pointerup',91,x-119,y);touch('pointerup',92,x+119,y);
 p.draw();need(p.state().userZoom>start+.05,'pinch didn’t change larger-world zoom');
 results.close={bounds,fraction,greeting,viewport:[w,h]};results.geo=geo;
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
 const child=spawn(shell,['--headless','--disable-background-networking','--disable-extensions','--no-first-run','--user-data-dir='+fs.mkdtempSync(path.join(output,'profile-')),'--enable-unsafe-swiftshader','--use-angle=swiftshader','--window-size=678,1428','--dump-dom','http://127.0.0.1:'+server.address().port+'/?quality=snowWall&native=1&preview=1&proof=1&world=alpine'+(process.argv.includes('--companions')?'&companions=1':'')+(process.argv.includes('--sky')?'&sky=1':'')+(bench?'&bench=1':'')+(benchScenes?'&scenes='+encodeURIComponent(benchScenes):'')],{windowsHide:true,timeout:120000});
 const chunks=[];child.stdout.on('data',v=>chunks.push(v));child.stderr.on('data',v=>process.stderr.write(v));
 await new Promise((ok,fail)=>{child.once('error',fail);child.once('close',ok);});
 const html=Buffer.concat(chunks).toString(),m=html.match(/<script type="application\/json" id="evidence">([^]*?)<\/script>/);
 assert.ok(m,'No WebGL interaction evidence');
 const {results,shots,error}=JSON.parse(m[1]);assert.ok(!error,error);
 for(const [k,v]of Object.entries(shots))fs.writeFileSync(path.join(output,k+'.png'),Buffer.from(v,'base64'));
 fs.writeFileSync(path.join(output,bench?'bench-'+path.basename(web)+(benchScenes?'-focused':'')+'.json':'trace.json'),JSON.stringify(results,null,2));
 assert.deepEqual(results.failures,[],JSON.stringify(results,null,2));
 console.log('PASS expanded terrain, complete overview, measured posed Yolky and actual pinch');
}finally{server.close();}

