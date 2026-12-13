import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {plantPlanet} from '../web/src/planet/paper-scene.js';
import {createSnowFriend} from '../web/src/planet/snow-friend.js';
import {villageSites} from '../web/src/planet/alpine-town-life.js';
const map=makeAlpineAtlas(),scene=new Scene();
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const land=plantPlanet(scene,map,{alpine:true}),bed=land.home.bed;
delete globalThis.document;
const sites=villageSites(map),bakery=sites.find(site=>site.id==='bakery');
const foxes=[[-2.10,-1.99],[-2.35,-2.08],[-1.30,-2.31],[-1.24,-2.03]].map(p=>land.home.at(...p));
const old=new Vector3(),head=new Vector3();
let samples=0,minWater=Infinity,minSolid=Infinity,minFox=Infinity,minDog=Infinity,maxTravel=0,waterContact=Infinity,minDecor=Infinity;
let decor;
if(process.argv.includes('--full')){
  const {createAlpineTerrain}=await import('../web/src/planet/alpine-terrain-render.js');
  decor=createAlpineTerrain(scene,map,{sites});
}
function inspect(f,dt){
 assert.ok(f.visible&&Number.isFinite(f.s+f.lane+f.actor.quaternion.x));
 assert.ok(Math.abs(f.n.length()-1)<.00001);
 assert.ok(Math.abs(f.actor.position.length()-map.radius-map.height(f.n)+.001)<1e-5);
 minDog=Math.min(minDog,f.distance);
 minWater=Math.min(minWater,map.waterClearance(f.n));
 minSolid=Math.min(minSolid,land.obstacleClearance(f.n),...sites.map(h=>map.metres(f.n,h.n)-h.margin));
 minFox=Math.min(minFox,...foxes.map(x=>map.metres(f.n,x)));
 if(decor)minDecor=Math.min(minDecor,decor.obstacleClearance(f.n));
 if(old.lengthSq()>0)maxTravel=Math.max(maxTravel,old.distanceTo(f.actor.position)/dt);
 old.copy(f.actor.position);samples++;
 if(f.phase==='drink-bank'){
   f.actor.updateMatrixWorld();
   f.actor.children[1].localToWorld(head.set(0,-.052,.169));
   const h=head.length()-map.radius,s=map.sample(head.normalize());
   if(s.waterClearance<0)waterContact=Math.min(waterContact,Math.abs(h-s.waterHeight));
 }
}
const epoch=1797102000;
const fresh=(opts={})=>createSnowFriend({map,root:new Scene(),random:()=>.42,...opts});
for(const hz of [10,20,30,60,120]){
 for(const mode of ['bank','follow','greet','approach']){
   const x=fresh();x.reset('ramble');old.set(0,0,0);
   const dt=1/hz,phases=new Set();
   let started=false,greeted=false,dogS=.65;
   for(let i=0;i<hz*53;i++){
     const t=i*dt;
     const follows=mode==='follow',pass=mode==='approach';
     if(follows)dogS=Math.max(-5.1,.65-.67*t);
     if(pass)dogS=clamp(-7.7+(t-17)*.8,-7.7,.65);
     const f=x.tick(dt,{seconds:epoch+t,dogN:land.home.at(dogS),dogS,passing:pass||follows,
        awayCue:follows&&t>4?{n:bakery.n,kind:'freshBread'}:null});
     inspect(f,dt);phases.add(f.phase);
     if(!started&&f.phase==='drink-bank'){started=true;if(mode==='greet')greeted=x.greet(f.n.clone().multiplyScalar(21));}
     if(t>45&&mode!=='follow')assert.ok(!f.away,'never got home '+mode+' '+JSON.stringify(x.state()));
   }
   if(mode==='greet')assert.ok(greeted&&x.state().drinks===1);
   if(mode==='follow')assert.ok(phases.has('watch-together'));
   if(mode==='bank')for(const p of ['meadow-trot','meadow-sniff','bank-trail','drink-bank','shake-dry','bank-home'])assert.ok(phases.has(p),p);
 }
}
function clamp(z,a,b){return Math.min(b,Math.max(a,z));}
const cache=new Map(),store={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)};
const x=fresh({store});x.reset();
let current,latest;
for(let i=0;i<1600;i++){
 current=x.tick(.1,{seconds:epoch+i*.1,dogN:bed,dogS:.65,sleeping:true});
 if(current.s< -3.4&&JSON.parse([...cache.values()][0]).q< -4.35){latest=epoch+i*.1;break;}
}
assert.ok(latest>0);
const back=fresh({store});back.reset();
const resumed=back.tick(.01,{seconds:latest+3,dogN:bed,dogS:.65});
assert.ok(resumed.away&&map.metres(resumed.n,current.n)<.2);
const week=back.tick(.05,{seconds:latest+86400,dogN:bed,dogS:.65});
assert.equal(week.phase,'bank-home');
for(let i=1;i<200;i++)back.tick(.1,{seconds:latest+86400+.1*i,dogN:bed,dogS:.65});
assert.equal(back.state().away,false);
assert.equal(cache.size,0);
console.log({samples,minWater,minSolid,minFox,minDog,maxTravel,waterContact,minDecor});
assert.ok(minWater>.18&&minSolid>.31&&minFox>.8&&minDog>.754&&maxTravel<1.62&&waterContact<.022&&minDecor>.30);

// Sweep arrival time in half-second increments rather than depending on
// just the particular clock alignment of a natural day.
let crossings=0,worstWait=0;
for(const route of [map.routes.ridge,map.routes.valley]){
 for(const direction of [-1,1])for(let shift=0;shift<=30;shift+=.5){
   const f=fresh();f.reset('ramble');
   let s=direction===1?-.3:6,blocked=0;
   for(let i=0;i<1100;i++){
     const now=i*.05;
     const at=s=>s<0?map.loop.read(map.nodes.market.s+s):route.read(s);
     const n=at(s),onPath=s>=0;
     const x=f.tick(.05,{seconds:epoch+now,dogN:n,dogS:map.nodes.market.s+Math.min(0,s),dogPath:onPath?route:map.loop,passing:true});
     if(now<shift)continue;
     const proposed=s+direction*.043;
     const dist=map.metres(x.n,at(proposed));
     if(dist>.755||dist>=x.distance){blocked=0;s=proposed;}
     else {blocked+=.05;worstWait=Math.max(worstWait,blocked);}
     assert.ok(x.distance>.754);
     if(s>5.99&&direction===1||s<0&&direction===-1)break;
   }
   assert.ok(direction===1?s>=5.99:s<0,JSON.stringify({direction,shift,s,state:f.state()}));crossings++;
 }
}
console.log({crossings,worstWait});
