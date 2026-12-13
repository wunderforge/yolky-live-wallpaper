import assert from 'node:assert/strict';
import * as T from 'three';
import * as chart from '../public/map-review/map.mjs';
import {makeSphereMap} from '../web/src/planet/sphere-map.js';
import {plantPlanet} from '../web/src/planet/paper-scene.js';
import {createWildlife} from '../web/src/planet/snow-wildlife.js';
import {worldRhythm,wildlifePulse} from '../web/src/planet/world-rhythm.js';
// Only needed for the unrelated chimney smoke texture, never rendered here.
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const scene=new T.Scene(),camera=new T.PerspectiveCamera(),map=makeSphereMap(chart),landscape=plantPlanet(scene,map);
const wildlife=createWildlife(scene,{map,landscape,camera}),g=wildlife.visitors;
delete globalThis.document;
// Melbourne is on AEDT (+11) in December, independent of the CI timezone.
const at=(hour,day=13)=>Date.UTC(2026,11,day,hour-11,0,0)/1000;
const cached={};
for(let i=-1;i<=86401;i++){
 const s=at(0)+i,prev=cached.dark,w=worldRhythm(s,cached);
 for(const k of ['dark','twilight','hare','fox','deer','bird'])assert.ok(w[k]>=0&&w[k]<=1,k);
 assert.ok(w.wind>=.16&&w.wind<=.42);
 if(i>=0)assert.ok(Math.abs(w.dark-prev)<.0005);
 assert.equal(worldRhythm(s+.1,cached),cached);
}
assert.equal(worldRhythm(at(12)).dark,0);
assert.equal(worldRhythm(at(0)).dark,1);
assert.equal(worldRhythm(at(0)).bird,0);
const dusk=at(20)+30*60;
assert.ok(worldRhythm(dusk).deer>worldRhythm(at(12)).deer);
assert.ok(worldRhythm(dusk).hare>worldRhythm(at(12)).hare);
assert.ok(worldRhythm(at(1)).fox>worldRhythm(at(12)).fox);
assert.deepEqual(worldRhythm(at(13)),worldRhythm(at(13),cached));
assert.notEqual(worldRhythm(at(13)).wind,worldRhythm(at(13,14)).wind);

// Civil wake jumps, duplicate frames and backwards clock changes never replay
// a burst. An hour viewed uninterrupted has the same cues on every device.
const series=(start,stride)=>{
 const roll=wildlifePulse(43,3157),p=[];
 for(let i=0;i<=3600;i+=stride){
   const sample=roll(start+i,.63);
   if(sample>=0)p.push(sample);
   assert.equal(roll(start+i,.63),-1);
 }
 assert.equal(roll(start+10800,1),-1);
 assert.equal(roll(start-276,1),-1);
 return p;
};
const first=series(at(19),1);
assert.deepEqual(first,series(at(19),3));
assert.notDeepEqual(first,series(at(19,14),1));
assert.ok(first.length>30&&first.length<80);

// Use the shipping map, placement, rigs, and instanced-mesh update path.
// Simulation only; no render, no substitute GPU/FPS claims.
camera.position.z=13;
camera.updateMatrixWorld();
const original=wildlife.update(0,true);
const creatures=g.species.flatMap(x=>x.animals);
const before=creatures.map(a=>a.root.position.clone());
let t=0,peak=0;
function sample(dt,seconds,mode='inside'){
  t+=dt;
  g.tick(dt,mode,worldRhythm(seconds,cached));
  wildlife.update(t,false);
  for(let i=0;i<creatures.length;i++){
    const a=creatures[i],p=a.root.position;
    assert.ok(Number.isFinite(p.lengthSq()));
    assert.ok(p.distanceTo(a.base)<.50);
    peak=Math.max(peak,p.distanceTo(before[i]));
    before[i].copy(p);
  }
}
sample(0,at(6));
for(let i=1;i<=12*30;i++){
  if(i===2||i===113||i===207)for(const a of creatures)g.nudge(a);
  sample(1/30,at(6)+i/30+(i>=112?10800:0));
}
const peak30=peak;assert.ok(peak30<.064,'no jump during tap / 3-hour resume: '+peak);
for(const a of creatures)assert.ok(a.root.position.distanceTo(a.base)<1e-7);
g.visit(.55,5);
for(let i=0;i<27;i++)sample(.1,at(12)+i/10);
assert.equal(g.phase,'browse');
assert.equal(g.nearby,false);
sample(.02,at(12)+3,'outside');
assert.equal(g.phase,'retreat');
for(let i=0;i<30;i++)sample(.1,at(12)+3+i/10,'outside');
assert.equal(g.phase,'edge');
g.visit();assert.ok(g.nearby);
g.scare(t);assert.equal(g.aborted,true);
for(let i=0;i<30;i++)sample(.1,at(12)+7+i/10,'outside');
assert.equal(g.phase,'edge');
const counts=[];
for(const hour of [0,6,12,18]){
 const start=at(hour,14),s=wildlife.update(t,true);
 for(let i=0;i<3600*4;i++)sample(.25,start+i*.25);
 const e=wildlife.update(t,true);
 const [fox,hare]=e.visitors.forays.map((n,i)=>n-s.visitors.forays[i]);
 counts.push({hour,fox,hare,flights:e.bankTrips-s.bankTrips,
   deer:e.visitors.visits-s.visitors.visits,browse:e.visitors.browses-s.visitors.browses});
 assert.equal(e.draws,original.draws);
 assert.equal(e.triangles,original.triangles);
}
assert.equal(counts[0].flights,0);
assert.ok(counts[2].flights>50);
assert.ok(counts[0].fox>counts[2].fox*2);
assert.ok(counts[3].hare>counts[0].hare);
assert.ok(counts[1].browse>0&&counts[3].deer>0);
console.log('PASS civil habits, sleep gaps, tap continuity, departure, daylight vs night wildlife. Max per-frame distance at 30Hz:',peak30);
console.table(counts);
