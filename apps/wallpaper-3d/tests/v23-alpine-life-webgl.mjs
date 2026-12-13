
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const bench=process.argv.find(s=>s.startsWith('--bench='))?.slice(8);
const web=path.resolve(bench||process.env.YOLKY_WEB_ROOT||'dist/web'),output=path.resolve('dist/v23-life');
fs.mkdirSync(output,{recursive:true});
function run(p){
 const shots={},results={failures:[]};
 const need=(a,b)=>{if(!a)results.failures.push(b);};
 const picture=k=>{shots[k]=p.draw().split(',')[1];};
 const geo=p.atlas();
 if(!geo||geo.radius<16)throw Error('Not the Alpine build');
 p.civilClock(Date.parse('2026-12-13T10:15:00+11:00'));
 p.weather('clear');
 const watch=(kind,duration)=>{
   p.review(kind);
   const seen=[],routes=new Set(),activities=new Set();let previous='',gap=0,hasReturned=false,farthest=0,routeChange=0;
   let priorPosition=p.state().position,prevPath=p.activeRoute();
   for(let i=0;i<duration*5;i++){
      p.advanceAt(4,20);
      const st=p.state(),act=st.action,route=p.activeRoute();
      activities.add(act);routes.add(route);
      const d=Math.hypot(...st.position.map((v,i)=>v-priorPosition[i]));
      if(route!==prevPath)routeChange=Math.max(d,routeChange);
      gap=Math.max(d,gap);prevPath=route;priorPosition=st.position;
      farthest=Math.max(farthest,st.day.homeDistance);
      if(previous!==act){
        seen.push({time:i/5,act,route,dist:st.day.homeDistance,visit:st.day.visit??st.day.outings??null});
        if(['threshold-sniff','neighbour-hello','empty-door','field-rest','check-door'].includes(act)){
          const [x,y,z]=st.position;
          p.angle(Math.atan2(x,z)*180/Math.PI,Math.asin(y/Math.hypot(x,y,z))*180/Math.PI);
          p.zoom(.69);picture(kind+'-'+act);
        }
      }
      previous=act;
      if(farthest>2.5&&act==='sleep'&&st.day.homeDistance<.10){hasReturned=true;break;}
   }
   need(hasReturned,kind+' did not come home');
   need(gap<.40&&routeChange<.33,kind+' visible jump '+[gap,routeChange]);
   return {routes:[...routes],activities:[...activities],gap,routeChange,hasReturned,farthest,seen};
 };
 results.bakery=watch('bakery',80);
 need(results.bakery.activities.includes('threshold-sniff')&&results.bakery.farthest>3,'Bakery visit never read as an approach');
 results.ridge=watch('alpine-walk',175);
 need(results.ridge.routes.includes('ridge')||results.ridge.routes.includes('valley'),'Never used actual hills path');
 need(results.ridge.activities.includes('field-rest'),'Yolky never had a short rest away from home');
 results.shore=watch('shore-visit',280);
 need(results.shore.routes.includes('branch'),'Lake visit never crossed the actual fork');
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
 console.log('PASS verified continuous real renderer town, ridge, shore, home return');
}finally{server.close();}

