import os from 'node:os';

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const web=path.resolve('dist/web'),proof=path.resolve('dist/porch-evidence');
fs.mkdirSync(proof,{recursive:true});
const html=fs.readFileSync(path.join(web,'index.html'),'utf8').replace('</body>',`
<img src="/hold" style="display:none">
<script>
const frames={}, stats={};let stopped=false;
function result(data){if(stopped)return;stopped=true;const e=document.createElement('script');e.type='application/json';e.id='porch-proof';e.textContent=JSON.stringify(data);document.body.append(e);fetch('/done');}
window.addEventListener('error',e=>result({error:String(e.message||e.error)}));
const timer=setInterval(()=>{
 const p=window.__approvedPlanet;if(!p)return;clearInterval(timer);
 try{
  for(const kind of ['sleep','life-empty','life-food','life-turn']){
   p.review(kind);const rows=[];let max=.65,stood=0,ownerSeen=false;
   for(let k=0;k<27;k++){
    if(k)p.advance(60);
    const state=p.state(),d=state.day;
    max=Math.max(max,state.s);stood=Math.max(stood,d.porch?.stood??0);ownerSeen||=d.farm.ownerVisible;
    rows.push([k,state.s,state.action,d.porch?.owner,d.porch?.foodInHand,state.dogVisible]);
    if((kind==='sleep'&&k===0)||(kind!=='sleep'&&[0,5,7,9,14,23].includes(k))){frames[kind+k]=p.draw().split(',')[1];const perf=window.__snowPerf();rows.at(-1).push(perf.draws,perf.triangles);}
   }
   p.draw();const perf=window.__snowPerf();stats[kind]={rows,max,stood,ownerSeen,draws:perf.draws,triangles:perf.triangles};
  }
  result({frames,stats});
 }catch(e){result({error:String(e.stack||e)});}
},85);
</script></body>`);
let open;
const server=http.createServer((req,res)=>{
 const n=new URL(req.url,'http://127.0.0.1').pathname;
 if(n==='/'){res.setHeader('Content-Type','text/html');return res.end(html);}
 if(n==='/hold'){open=res;return;}
 if(n==='/done'){open?.end();return res.end();}
 const f=path.join(web,n);if(!f.startsWith(web)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',n.endsWith('.wasm')?'application/wasm':/\.(m?js)$/.test(n)?'application/javascript':'application/octet-stream');res.end(fs.readFileSync(f));
});
await new Promise(k=>server.listen(0,'127.0.0.1',k));
const shell=process.env.CHROMIUM_HEADLESS || path.join(os.homedir(),'AppData/Local/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe');
try{
 const child=spawn(shell,['--headless','--disable-background-networking','--disable-extensions','--no-first-run','--user-data-dir='+fs.mkdtempSync(path.join(proof,'profile-')),'--enable-unsafe-swiftshader','--use-angle=swiftshader','--window-size=678,1428','--dump-dom','http://127.0.0.1:'+server.address().port+'/?quality=snowWall&native=1&preview=1&proof=1'],{windowsHide:true,timeout:100000});
 let stdout='';child.stdout.on('data',v=>stdout+=v);child.stderr.on('data',v=>process.stderr.write(v));
 await new Promise((ok,fail)=>{child.once('error',fail);child.once('close',ok);});
 const marker=stdout.match(/<script type="application\/json" id="porch-proof">([^]*?)<\/script>/);
 assert.ok(marker,'Renderer did not return evidence');
 const {frames,stats,error}=JSON.parse(marker[1]);assert.ok(!error,error);
 for(const [id,png] of Object.entries(frames))fs.writeFileSync(path.join(proof,id+'.png'),Buffer.from(png,'base64'));
 fs.writeFileSync(path.join(proof,'trace.json'),JSON.stringify(stats,null,2));
 const a=stats['life-empty'],b=stats['life-food'],c=stats['life-turn'];
 assert.ok(a.ownerSeen&&b.ownerSeen&&c.ownerSeen);assert.equal(a.stood,0);assert.equal(b.stood,1);
 assert.ok(b.max>1.25);assert.ok(c.max+.28<b.max);assert.ok(c.rows.some(x=>x[2]==='sleep'));
 assert.ok(b.rows.some(x=>x[2]==='inspect'&&x[5]));
 console.log('PASS WebGL',Object.fromEntries(Object.entries(stats).map(([k,{rows,...s}])=>[k,s])));
}finally{server.close();}


