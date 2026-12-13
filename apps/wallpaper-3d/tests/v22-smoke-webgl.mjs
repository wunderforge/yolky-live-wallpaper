import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {chimneyVapour} from '../web/src/planet/chimney-vapour.js';
const vapour=chimneyVapour(),{width:N,data}=vapour.image;
const alpha=(x,y)=>data[(Math.floor(N*y)*N+Math.floor(N*x))*4+3];
assert.ok(alpha(.5,.5)>70 && alpha(.5,.5)<alpha(.72,.5)-25,'A translucent dimple, not a hole or a solid centre');
assert.equal(alpha(.02,.02),0,'Soft edges fully clear at texture bounds');
vapour.dispose();
const web=path.resolve(process.argv[2]||'dist/web'),output=path.resolve(process.argv[3]||'dist/v22-smoke-proof');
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

 const needed=(truth,label)=>{if(!truth)throw Error(label);};

 p.review('sleep');p.weather('clear');p.zoom(new URLSearchParams(location.search).get('world')==='alpine'?.58:1);p.draw();
 const target=evidence('chimney:0'), roof=evidence('house:0');
 needed(target&&roof,'Chimney and roof not in frame');
 const gl=cv.getContext('webgl2');let calls=0;
 for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
    const f=gl[name].bind(gl);gl[name]=(...args)=>{calls++;return f(...args);};
 }
 const frame=k=>{
    p.draw(); // Warm any scheduled shadow refresh for this exact pose.
    calls=0;p.drawWithoutPuffs();const baseline=calls;
    calls=0;p.draw();
    const c=document.createElement('canvas'),scale=cv.width/cv.clientWidth;c.width=248;c.height=288;
    c.getContext('2d').drawImage(cv,target[0]*scale-124,Math.max(0,target[1]*scale-228),c.width,c.height,0,0,c.width,c.height);
    shots[k]=c.toDataURL().split(',')[1];
    results[k]=[p.reactions().smoke,calls,baseline];
 };
 frame('before');click(roof);needed(p.reactions().last==='chimney:0','Wrong roof reaction');
 p.advance(16);frame('one');click(roof);needed(p.reactions().hits===1,'Cooldown failure');
 p.advance(21);frame('two');
 p.advance(24);frame('three');p.advance(24);frame('drift');
 p.advance(78);frame('end');
 needed([0,1,2,3,3,0].every((n,i)=>Object.values(results)[i][0]===n),'Puff timing/cleanup');
 needed(results.before[1]>0,'No WebGL calls observed');
 for(const [n,count,samePoseWithoutPuffs]of Object.values(results))needed(count-samePoseWithoutPuffs>=0&&count-samePoseWithoutPuffs<=n,'Unexpected draw overhead: '+count+' vs '+samePoseWithoutPuffs+' for '+n+' puffs');
 click(target);p.advance(60);frame('again');needed(results.again[0]===3,'Cannot replay burst');
 p.weather('heavy');frame('storm');p.advance(100);frame('cleared');
 needed(!results.cleared[0],'Smoke hung around');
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
 const child=spawn(shell,['--headless','--disable-background-networking','--disable-extensions','--no-first-run','--user-data-dir='+fs.mkdtempSync(path.join(output,'profile-')),'--enable-unsafe-swiftshader','--use-angle=swiftshader','--window-size=678,1428','--dump-dom','http://127.0.0.1:'+server.address().port+'/?quality=snowWall&native=1&preview=1&proof=1'+(process.argv.includes('--alpine')?'&world=alpine':'')],{windowsHide:true,timeout:100000});
 const chunks=[];child.stdout.on('data',v=>chunks.push(v));child.stderr.on('data',v=>process.stderr.write(v));
 await new Promise((ok,fail)=>{child.once('error',fail);child.once('close',ok);});
 const html=Buffer.concat(chunks).toString(),m=html.match(/<script type="application\/json" id="evidence">([^]*?)<\/script>/);
 assert.ok(m,'No WebGL interaction evidence');
 const {results,shots,error}=JSON.parse(m[1]);assert.ok(!error,error);
 for(const [k,v]of Object.entries(shots))fs.writeFileSync(path.join(output,k+'.png'),Buffer.from(v,'base64'));
 fs.writeFileSync(path.join(output,'trace.json'),JSON.stringify(results,null,2));
 console.log('PASS chimney/roof, cooldown, cleanup and draw bounds',results);
}finally{server.close();}
