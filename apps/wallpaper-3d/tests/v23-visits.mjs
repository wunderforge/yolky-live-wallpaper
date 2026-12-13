// Exercise the production selectors, town, body commands and named junctions.
// The stride integrator is a deterministic stand-in, not a device FPS test.
import assert from 'node:assert/strict';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {createTownLife,villageSites} from '../web/src/planet/alpine-town-life.js';
import {createSnowDay} from '../web/src/planet/snow-day.js';
process.env.TZ='Australia/Melbourne';
const map=makeAlpineAtlas(),sites=villageSites(map),home={gateS:.65,bed:map.loop.read(.65)};
const secondWave=process.argv.includes('--second-wave');
const stats={seconds:0,quiet:0,away:0,glances:0,openingAway:0,trips:{},outcomes:{},meals:0};
function simulate({kind='',seed=12,hour=12,storm=0,cancel='',sparse=false,restore=false,date=0}={}){
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 const life=createTownLife(map,sites),village={sites,people:life.people,cues:life.cues,consume:life.consume,
   get facts(){return life.facts;},weather:{snow:storm}};
 const midnight=Date.parse('2026-12-15T00:00:00+11:00')+date*86400000;
 let ms=midnight+hour*3600000;
 const now=()=>new Date(ms);
 const boot=()=>createSnowDay({map,village,landscape:{home,obstacleClearance:()=>Infinity},ambience:{},
   planner:{build:()=>null},pouncePlanner:{plan:()=>null},random,now,wallpaper:restore,
   yolky:{walkingSpeed:.405,trottingSpeed:.97,lieDuration:k=>k==='LieExit'?1.04:1.28,headWorld(){},mouthWorld(){}}});
 const data=new Map();
 if(restore)globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 let day=boot(),s=day.reset(kind),path=map.loop,n=path.read(s),last=day.step,restored=false;
 const dt=secondWave?.05:.1,seen=new Set(),steps=new Set();
 let blocked=0;
 for(let j=0;j<(sparse?68:1);j++){
   if(sparse&&j)ms+=Math.round((160+random()*1160)*1000);
   const duration=sparse?5+15*random():kind?190:2200;
   for(let i=0;i<duration/dt;i++){
     ms+=dt*1000;
     day.worldStep(dt,false,n,s);
     const c=day.tick(dt,s,n,path);
     path=c.route??path;s=c.s;
     const gap=day.currentTarget==null?Infinity:Math.abs(path.isLoop?map.wrappedDelta(day.currentTarget,s):day.currentTarget-s);
     s=path.trim(s+c.dir*Math.min(gap,c.pace*dt));
     const trial=path===map.loop?day.at(s,c.lane,n.clone()):path.read(s);
     assert.ok(map.metres(n,trial)<dt*1.04,'teleport: '+day.step);
     const f=day.friendFrame;
     const blocks=(other,gap)=>other.distanceToSquared(trial)<(gap/map.radius)**2&&other.distanceToSquared(trial)<other.distanceToSquared(n)-1e-9;
     const at=path===map.loop?map.wrappedDelta(c.s,0):Infinity;
     const yieldBay=f?.visible&&!f.away&&c.dir>0&&at>=-2.43&&at<=-2.22&&f.lane>-.82&&f.n.distanceToSquared(n)<.09;
     if((yieldBay&&c.pace>0)||life.people.some(p=>p.index>=0&&p.action!=='knocking'&&blocks(p.actorN,.49))||
       (f?.visible&&blocks(f.n,.755))){
       s=c.s;blocked+=dt;
       if(blocked>24)assert.fail(JSON.stringify({stuck:day.step,s,dir:c.dir,f:[f?.phase,f?.s,f?.lane,map.metres(n,f.n)],p:life.people.map(p=>[p.id,p.action,p.positionS,p.shift,map.metres(n,p.actorN)])}));
     }else{blocked=0;n.copy(trial);}
     if(c.signal)day.finishSignal();
     life.update(dt,{seconds:day.wallSeconds,civilHour:((ms-midnight)/3600000)%24,weather:village.weather,dogN:n,friendN:f?.n,
       bridgeOccupied:path===map.loop&&Math.abs(map.wrappedDelta(s,map.bridge))<map.span+.14});
     const d=map.metres(n,home.bed);
     if(day.step==='sleep')assert.ok(d<.01&&path===map.loop,'slept away');
     if(day.step==='eat'){assert.ok(d<.85&&path===map.loop,'ate away');if(last!==day.step)stats.meals++;}
     if(restore&&!restored&&path!==map.loop&&s>4&&day.onVisit){
       const was=n.clone();day=boot();s=day.reset();path=day.cmd.route??map.loop;path.read(s,n);
       assert.ok(day.onVisit&&map.metres(was,n)<2.1,'lost visit after engine restart');restored=true;
     }
     if(kind){
       const route=Object.keys(map.routes).find(k=>map.routes[k]===path);
       seen.add(route);steps.add(day.step);
       if(route===cancel&&s>1.4)day.cancelVisit();
       if(day.step==='sleep')return {seen,steps,...day.state().outing.last};
     }else{
       if(i===0){stats.glances++;if(d>2)stats.openingAway++;}
       stats.seconds+=dt;if(d>2)stats.away+=dt;
       if(day.sleeping||day.step==='window-watch')stats.quiet+=dt;
       if(day.step==='catch-scent'&&last!==day.step)stats.trips[day.goal]=(stats.trips[day.goal]??0)+1;
       if(day.step==='nest'&&last==='homeward'&&day.state().outing.last?.kind===day.goal){
         const k=day.state().outing.last.outcome;stats.outcomes[k]=(stats.outcomes[k]??0)+1;
       }
     }
     last=day.step;
   }
 }
 assert.ok(!kind,'did not get home '+kind+' '+day.step);
 if(restore){delete globalThis.localStorage;assert.ok(restored);}
}
const fresh=simulate({kind:'bakery'});
assert.ok(fresh.steps.has('neighbour-hello')&&fresh.outcome==='freshBread');
const closed=simulate({kind:'bakery',hour:23});
assert.ok(closed.steps.has('empty-door')&&closed.outcome==='shut');
for(const kind of ['workshop','store','shore-visit','alpine-walk']){
 const result=simulate({kind});
 console.log(kind,result.outcome,[...result.seen]);
 if(kind==='shore-visit')assert.ok(result.seen.has('branch'));
 if(kind==='alpine-walk')assert.ok(result.seen.has('ridge')&&result.seen.has('valley'));
}
const lee=simulate({kind:'alpine-walk',storm:.64});
assert.ok(lee.seen.has('valley')&&!lee.seen.has('ridge'));
for(const cancel of ['ridge','branch'])assert.equal(simulate({kind:cancel==='ridge'?'alpine-walk':'shore-visit',cancel}).outcome,'recalled');
simulate({restore:true,seed:721});
for(let i=0;i<7;i++)for(const sparse of [false,true])simulate(secondWave?
 {seed:i*2711+956,hour:8.4+i*.92,sparse,date:i+7,storm:i%3*.26}:
 {seed:i*805+110,hour:6.95+i*.34,sparse,date:i});
console.log({...stats,quiet:stats.quiet/stats.seconds,away:stats.away/stats.seconds});
assert.ok(stats.quiet/stats.seconds>.4&&stats.quiet/stats.seconds<.66);
assert.ok(stats.openingAway>32&&stats.meals>6);
for(const kind of ['bakery','workshop','store','shore-visit','alpine-walk'])assert.ok(stats.trips[kind]>0,kind);
