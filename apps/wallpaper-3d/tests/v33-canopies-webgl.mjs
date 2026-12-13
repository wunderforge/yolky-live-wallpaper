import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const web=path.resolve(process.env.YOLKY_WEB_ROOT||'dist/web'),output=path.resolve('dist/v33-canopies');
fs.mkdirSync(output,{recursive:true});
function run(p){
  const shots={},results={failures:[],taps:[]};
  const need=(ok,why)=>{if (!ok)results.failures.push(why);};
  const canvas=document.querySelector('#atlas');let pointer=0;
  const click=({x,y})=>{
    const event={clientX:x,clientY:y,pointerType:'touch',pointerId:++pointer,isPrimary:true,button:0,bubbles:true};
    canvas.dispatchEvent(new PointerEvent('pointerdown',event));canvas.dispatchEvent(new PointerEvent('pointerup',event));
  };
  for(const season of ['spring','summer','autumn','winter']){
    p.season(season);p.angle(7.5,40);p.zoom(.96);p.advanceAt(3,30);
    shots[season+'-tree']=p.draw().split(',')[1];
    const candidates=p.reactions(true).targets.filter(t=>t.key.startsWith('alpine-fir:'));
    let tap;
    for(const target of candidates){
      const before=p.reactions().hits;
      click(target);p.advanceAt(9,30);
      const reply=p.reactions();
      if(reply.hits>before&&reply.last?.startsWith('alpine-fir:')){tap=reply;break;}
    }
    need(tap?.treeKey!=null&&tap.last==='alpine-fir:'+tap.treeKey,'no individual tap '+season);
    need(tap?.snow===(season==='winter')&&tap?.leaves===(season!=='winter'),'wrong tap particles '+season);
    results.taps.push([season,tap?.last,tap?.snow,tap?.leaves]);
    shots[season+'-tap']=p.draw().split(',')[1];
    p.zoom(.01);p.advanceAt(7,30);p.draw();
    if(season==='winter')p.season('summer');
    else p.advanceAt(51,30);
    const end=p.reactions();
    need(end.treeKey===null&&!end.leaves&&!end.snow,'tap survived LOD or season switch '+season);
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
 const child=spawn(shell,['--headless','--disable-background-networking','--disable-extensions','--no-first-run','--user-data-dir='+fs.mkdtempSync(path.join(output,'profile-')),'--enable-unsafe-swiftshader','--use-angle=swiftshader','--window-size=678,1428','--dump-dom','http://127.0.0.1:'+server.address().port+'/?quality=snowWall&native=1&preview=1&proof=1&world=alpine'],{windowsHide:true,timeout:180000});
 const chunks=[];child.stdout.on('data',v=>chunks.push(v));child.stderr.on('data',v=>process.stderr.write(v));
 await new Promise((ok,fail)=>{child.once('error',fail);child.once('close',ok);});
 const html=Buffer.concat(chunks).toString(),m=html.match(/<script type="application\/json" id="evidence">([^]*?)<\/script>/);
 assert.ok(m,'No WebGL interaction evidence');
 const {results,shots,error}=JSON.parse(m[1]);assert.ok(!error,error);
 for(const [k,v]of Object.entries(shots))fs.writeFileSync(path.join(output,k+'.png'),Buffer.from(v,'base64'));
 fs.writeFileSync(path.join(output,'trace.json'),JSON.stringify(results,null,2));
 assert.deepEqual(results.failures,[],JSON.stringify(results,null,2));
 console.log('PASS individual tree taps, foliage/powder, interruption and LOD');
}finally{held?.end();server.closeAllConnections();server.close();}
