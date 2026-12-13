import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';

const root=path.resolve(process.env.YOLKY_WEB_ROOT??'dist/web');
const finalArt=false,tapProof=false,bellProof=false,fireProof=false;
const output=path.resolve('dist/v31-camp-preview');fs.mkdirSync(output,{recursive:true});
function test(p){
 const results={failures:[],samples:[]},shots={};
 p.weather('clear');
 for(const [suffix,at] of [['setup',[[5.6,'pitchTent'],[12,'gatherBranches'],[14.9,'carryBranches'],[16.8,'stack'],[18.8,'ignite'],[23,'warm']]],['tend',[[2.9,'gatherBranches'],[7.8,'stack'],[12.3,'warm']]],['pack',[[5.4,'douse'],[11,'packTent'],[19,'travel']]]]){
  p.review('traveller-camp-'+suffix);let last=0;
  for(const [t,name] of at){
   p.advanceAt(Math.round((t-last)*30),30);last=t;
   shots[suffix+'-'+name]=p.draw().split(',')[1];
   const st=p.travellerState();
   results.samples.push([name,st.action,st.camp?.heat,st.visible]);
   if(st.action!==name||!st.visible)results.failures.push([suffix,t,name,st.action,st.visible]);
  }
 }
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
 console.log('PASS built-in camp previews',results.samples);
}finally{server.close();}
