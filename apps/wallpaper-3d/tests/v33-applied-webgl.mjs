// Actual installed entry: no preview or proof flag, no scene debug hooks.
// Freeze the device clock for noon in summer/winter. Capture the first
// complete frame synchronously as the production renderer reveals itself.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';

const root=path.resolve(process.env.YOLKY_WEB_ROOT??'dist/web');
const output=path.resolve('dist/v33-calendar/applied');fs.mkdirSync(output,{recursive:true});
const shell=process.env.CHROMIUM_HEADLESS??path.join(os.homedir(),'AppData/Local/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe');
const base=fs.readFileSync(path.join(root,'index.html'),'utf8');
const query='?map=approved&climate=melbourne&world=alpine&quality=snowWall&native=1&keepOrbit=1&session=1&wake=1';
function witness(ms){
 const OriginalDate=Date;
 window.Date=class extends OriginalDate {
   constructor(...args){super(...(args.length?args:[ms]));}
   static now(){return ms;}
 };
 const ready=window.__snowBootReady;
 const first=document.getElementById('snow-boot');
 const splash=getComputedStyle(first).backgroundImage;
 function report(o){
   const el=document.createElement('script');el.type='application/json';el.id='result';el.textContent=JSON.stringify(o);
   document.body.appendChild(el);fetch('/done');
 }
 window.__snowBootFailure=err=>report({error:String(err)});
 window.__snowBootReady=()=>{
   try{
     const canvas=document.getElementById('atlas'),shot=canvas.toDataURL('image/png').split(',')[1];
     const scratch=document.createElement('canvas');scratch.width=160;scratch.height=300;
     const ctx=scratch.getContext('2d');ctx.drawImage(canvas,0,0,160,300);
     const data=ctx.getImageData(0,0,160,300).data;
     let grass=0,snow=0,lit=0;
     for(let i=0;i<data.length;i+=4){
       const r=data[i],g=data[i+1],b=data[i+2];
       if(g>65&&g>b+16&&g>r-15)grass++;
       if(r>142&&g>145&&b>150&&b>=r-10&&b>=g-10)snow++;
       if(g>40)lit++;
     }
     const stored=!!localStorage.getItem('yolky.snow.household.v12');
     report({shot,splash,grass,snow,lit,stored,hasControls:!!(window.__approvedPlanet||window.__yolkyMoment),perf:window.__snowPerf()});
     ready();
   }catch(e){report({error:String(e.stack||e)});}
 };
}
let held,ms;
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(url.pathname==='/'){
   res.setHeader('Content-Type','text/html');
   res.setHeader('Content-Security-Policy',"connect-src 'self' blob: data:");
   return res.end(base.replace('</body>','<img src="/hold" hidden><script>('+witness+')('+ms+');</script></body>'));
 }
 if(url.pathname==='/hold'){held=res;return;}
 if(url.pathname==='/done'){held?.end();return res.end();}
 const file=path.resolve(root,'.'+url.pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',/\.m?js$/.test(file)?'application/javascript':file.endsWith('.wasm')?'application/wasm':'application/octet-stream');
 fs.createReadStream(file).pipe(res);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const samples={};
try{
 for(const [season,time] of [['summer','2026-12-13T01:00:00Z'],['winter','2026-07-13T02:00:00Z']]){
   ms=Date.parse(time);
   const child=spawn(shell,['--headless','--disable-background-networking','--disable-extensions','--no-first-run',
     '--user-data-dir='+fs.mkdtempSync(path.join(output,'profile-')),'--enable-unsafe-swiftshader','--use-angle=swiftshader',
     '--window-size=412,852','--dump-dom','http://127.0.0.1:'+server.address().port+'/'+query],
     {windowsHide:true,timeout:65000});
   const chunks=[],stderr=[];child.stdout.on('data',b=>chunks.push(b));child.stderr.on('data',b=>stderr.push(b));
   await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve);});
   const m=Buffer.concat(chunks).toString().match(/<script type="application\/json" id="result">([^]*?)<\/script>/);
   assert.ok(m,Buffer.concat(stderr).toString().slice(-1000));
   const {shot,error,...info}=JSON.parse(m[1]);assert(!error,error);
   fs.writeFileSync(path.join(output,season+'.png'),Buffer.from(shot,'base64'));
   const {splash,hasControls,stored,lit,grass,snow}=info;
   assert(!splash.includes('fallback'));assert(!hasControls);assert(stored);assert(lit>15000);
   samples[season]={grass,snow,lit,stored,hasControls};
 }
 console.log(samples);
 assert(samples.summer.grass>samples.winter.grass+500);
 assert(samples.winter.snow>samples.summer.snow+500);
 console.log('PASS applied offline WebGL first summer/winter frame, actual household store, no preview controls');
}finally{server.close();}
