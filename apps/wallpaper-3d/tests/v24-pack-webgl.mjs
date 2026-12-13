
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const bench=process.argv.find(s=>s.startsWith('--bench='))?.slice(8);
const web=path.resolve(bench||process.env.YOLKY_WEB_ROOT||'dist/web'),output=path.resolve('dist/v24-pack-art');
fs.mkdirSync(output,{recursive:true});
function run(p){
 const results={failures:[]},shots={};
 function frame(k){
   const w=p.state().wolf;
   shots[k]=p.draw().split(',')[1];results[k]={night:w.denNight,stage:w.stage,count:w.count};
 }
 p.weather('clear');p.review('pack-den');p.advanceAt(2,20);frame('hollow');
 p.advanceAt(164,20);frame('walk');
 p.zoom(.73);frame('near');
 p.review('sleep');p.civilClock(Date.parse('2026-12-13T12:32:00+11:00'));p.angle(-179,-25);p.zoom(.59);p.advanceAt(60,20);frame('antipode');
 p.angle(177.51,-31.93);p.advanceAt(66,20);frame('bank');
 p.weather('heavy');p.advanceAt(25,20);frame('snow');
 if(!results.antipode.night||results.antipode.count<3)results.failures.push('Local night has no family');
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
 assert.ok(m,'No WebGL interaction evidence');
 const {results,shots,error}=JSON.parse(m[1]);assert.ok(!error,error);
 for(const [k,v]of Object.entries(shots))fs.writeFileSync(path.join(output,k+'.png'),Buffer.from(v,'base64'));
 fs.writeFileSync(path.join(output,bench?'bench-'+path.basename(web)+'.json':'trace.json'),JSON.stringify(results,null,2));
 assert.deepEqual(results.failures,[],JSON.stringify(results,null,2));
 console.log('PASS antipode and den rendering');
}finally{server.close();}
