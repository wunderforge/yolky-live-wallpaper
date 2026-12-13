// Exercise the production selectors, town, body commands and named junctions.
// The stride integrator is a deterministic stand-in, not a device FPS test.
import assert from 'node:assert/strict';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {createTownLife,villageSites} from '../web/src/planet/alpine-town-life.js';
import {createSnowDay} from '../web/src/planet/snow-day.js';
process.env.TZ='Australia/Melbourne';
const map=makeAlpineAtlas(),sites=villageSites(map),home={gateS:.65,bed:map.loop.read(.65)};
import {createSnowFriend} from '../web/src/planet/snow-friend.js';
function simulate(dt,seed){
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 const life=createTownLife(map,sites),village={sites,people:life.people,cues:life.cues,consume:life.consume,
   get facts(){return life.facts;},weather:{snow:0}};
 const midnight=Date.parse('2026-12-15T00:00:00+11:00');
 let ms=midnight+12*3600000;
 const now=()=>new Date(ms);
 const boot=()=>createSnowDay({map,village,landscape:{home,obstacleClearance:()=>Infinity},ambience:{},
   planner:{build:()=>null},pouncePlanner:{plan:()=>null},random,now,wallpaper:false,
   yolky:{walkingSpeed:.405,trottingSpeed:.97,lieDuration:k=>k==='LieExit'?1.04:1.28,headWorld(){},mouthWorld(){}}});
 const day=boot();
 let s=day.reset('shore-visit'),path=map.loop,n=path.read(s),blocked=0,last=null,minGap=Infinity,maxTravel=0,arrived=false,returned=false,barked=false;
 for(let i=0;i<154/dt;i++){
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
     minGap=Math.min(minGap,map.metres(n,f.n));
     if(last)maxTravel=Math.max(maxTravel,map.metres(last,f.n)/dt);
     last=f.n.clone();
     if(path===map.loop&&Math.abs(s-63.67)<.22&&Math.abs(map.loop.trim(f.s)-64.63)<.4){
       arrived=true;
       const head=f.actor.children.find(a=>a.name.includes('mask'));
       const saved=head.geometry.attributes.position.array.slice();
       day.bearBark(map.loop.read(63.1),1);
       assert.notDeepEqual(head.geometry.attributes.position.array,saved);
       for(let j=0;j<40;j++)day.bearBark(map.loop.read(63.1),1);
       day.bearBark(map.loop.read(63.1),0);
       assert.deepEqual(head.geometry.attributes.position.array,saved);
       barked=true;
     }
     if(arrived&&!f.away&&f.s> -1.3)returned=true;
 }
 assert.ok(minGap>=.75&&maxTravel<2.3&&arrived&&barked&&returned,JSON.stringify({minGap,maxTravel,arrived,barked,returned}));
 console.log({dt,minGap,maxTravel,arrived,barked,returned});
}
for(const dt of [.1,.05,1/30])simulate(dt,12);
// An interrupted join cannot jump across the turnout. Check arbitration
// with a greeting while heading back, and re-entry with no stale agenda.
for(const at of [3.8,4.3,4.55,4.8,5.15,7,9]){
 const friend=createSnowFriend({map,random:()=>.46});
 friend.reset('shore-visit');
 let last=null,f;
 for(let i=0;i<600;i++){
   const seconds=i*.05,dogS=.65-.95*seconds;
   f=friend.tick(.05,{seconds,dogS,dogN:map.loop.read(dogS),shore:seconds<at});
   if(i===120)friend.greet(map.loop.read(.65));
   if(last)assert.ok(map.metres(last,f.n)<.12,'cancel snap '+at+' '+seconds);
   last=f.n.clone();
 }
 assert.ok(!f.away&&f.s>=-1.4);
}
for(const end of [6.0,7.5,14]){
 const friend=createSnowFriend({map,random:()=>.43});
 friend.reset();
 let f,last,maxS=-2,bowed=false;
 for(let i=0;i<390;i++){
   const t=i*.05-1,dogS=.65+Math.max(0,Math.min(1.84,(t-5.5)*.97,(13-t)*.97));
   const traveler=t<end?{id:1,dogN:map.loop.read(1.8),playAge:t}:null;
   f=friend.tick(.05,{seconds:t+1,dogS,dogN:map.loop.read(dogS),traveler});
   if(last)assert.ok(map.metres(last,f.n)<.11,'guest snap '+t);
   last=f.n.clone();
   assert.ok(f.distance>.75);
   if(f.phase==='guest-bow'&&friend.state().bow>.7)bowed=true;
   maxS=Math.max(maxS,f.s);
 }
 assert.ok(bowed&&f.s<-.44&&(end<14||maxS>1.25),JSON.stringify({end,bowed,maxS,s:f.s}));
}
console.log('forest return, interruption, traveler play passed');
