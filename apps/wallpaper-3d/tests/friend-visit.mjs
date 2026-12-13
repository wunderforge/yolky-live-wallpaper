import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {makeSphereMap,RADIUS} from '../web/src/planet/sphere-map.js';
import * as chart from '../public/map-review/map.mjs';
import {plantPlanet} from '../web/src/planet/paper-scene.js';
import {createSnowFriend} from '../web/src/planet/snow-friend.js';

const map=makeSphereMap(chart),scene=new Scene();
// Only the chimney needs a canvas for this geometry-only route audit.
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const land=plantPlanet(scene,map),bed=land.home.bed;
delete globalThis.document;
const rng=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
const epoch=1797102000,root=new Scene();
const traces=new Set();
let minGap=Infinity,triangles=0,draws=0;
for(const hz of [20,30,60,120]){
 const friend=createSnowFriend({map,root,random:rng(73)});
 friend.reset('friend');
 let dt=1/hz,accepted=false,maxBow=0,playTime=0;
 const phases=new Set(),dogN=bed.clone();
 for(let i=0;i<50*hz;i++){
   const f=friend.tick(dt,{seconds:epoch+i*dt,dogN});
   phases.add(f.phase);
   if(!f.visible)break;
   if(!accepted&&i>=1.8*hz){
     assert.ok(f.invite);assert.ok(friend.accept());accepted=true;assert.equal(friend.accept(),false);
   }
   if(f.playing){
     playTime+=dt;
     map.loop.read(f.s+.65,dogN);
   }
   if(f.leaving)assert.ok(!f.nearby&&!f.invite);
   maxBow=Math.max(maxBow,friend.state().bow);
   const actor=root.children[0];
   assert.ok(Math.abs(actor.position.length()-(RADIUS+map.height(f.n)+map.deckAt(f.s)-.001))<1e-6);
   assert.ok(Math.abs(actor.quaternion.length()-1)<1e-6);
   assert.ok(Math.abs(f.n.length()-1)<1e-6);
   if(i%5===0){
     minGap=Math.min(minGap,land.obstacleClearance(f.n));
     if(Math.abs(map.wrappedDelta(f.s,map.bridge))<=map.span)assert.equal(Math.abs(f.lane),0);
   }
   if(!draws)actor.traverse(o=>{if(o.isMesh){draws++;triangles+=o.geometry.index.count/3*(o.count||1);}});
 }
 for(const phase of ['arrive','bow','dart','look-back','leave','away'])assert.ok(phases.has(phase),phase);
 assert.ok(accepted&&playTime>=12.9&&playTime<=18.1&&maxBow>.92);
 assert.equal(root.children.length,0);
}
assert.ok(draws<=5&&triangles<1700&&minGap>.23);
for(let seed=1;seed<=18;seed++){
 const friend=createSnowFriend({map,root,random:rng(seed)});
 friend.reset('friend');
 const phases=[];
 for(let j=0;j<720;j++){
   const f=friend.tick(.1,{seconds:epoch+j*.1,dogN:bed,sleeping:true});
   if(!f.visible)break;
   if(phases.at(-1)!==f.phase)phases.push(f.phase);
   assert.equal(f.invite,false);assert.equal(friend.accept(),false);assert.equal(f.playing,false);
   assert.ok(f.distance>.59);
 }
 traces.add(phases.join(' '));assert.equal(root.children.length,0);
}
assert.ok(traces.size>5);
const db=new Map(),writes=[];
const store={getItem:k=>db.get(k),setItem(k,v){writes.push(v);db.set(k,v);}};
const clockRng=rng(89);
const fresh=()=>{const x=createSnowFriend({map,root,random:clockRng,store});x.reset();return x;};
let friend=fresh();
const tick=(seconds,extra={})=>friend.tick(.1,{seconds,dogN:bed,...extra});
assert.ok(!tick(epoch).visible);
const due=friend.state().next;
assert.ok(due>=epoch+240&&due<=epoch+1140);
friend=fresh();assert.ok(!tick(due-1).visible);assert.equal(writes.length,1);
assert.ok(tick(due+480).visible);assert.equal(writes.length,2);assert.ok(friend.state().s> -1.22);
const next=friend.state().next;
assert.ok(!tick(due+681).visible);
friend=fresh();assert.ok(!tick(due+682).visible);assert.equal(friend.state().next,next);
assert.ok(!tick(next+511).visible);assert.equal(writes.length,3);
assert.ok(!tick(friend.state().next,{night:true}).visible);assert.equal(writes.length,4);
const afterDark=friend.state().next;
friend.reset('friend');assert.equal(tick(afterDark,{busy:true}).invite,false);
assert.equal(tick(afterDark,{dogN:new Vector3().copy(bed).negate()}).nearby,false);
friend.reset('food');assert.equal(tick(afterDark).visible,false);
assert.equal(writes.length,4);
friend.reset();assert.ok(tick(afterDark).visible);assert.equal(writes.length,5);
tick(afterDark+86400);assert.equal(writes.length,6);assert.ok(friend.state().next>afterDark+86400);friend.reset("food");
assert.equal(root.children.length,0);
let openings=0,arrivals=0,contacts=0;
for(const interval of [1200,1800,2700,3600]){
 let at=epoch;
 db.clear();
 for(let j=0;j<50;j++){
   friend=fresh();openings++;
   if(tick(at).visible)arrivals++;
   for(let k=0;k<40;k++){
     const f=tick(at+k*.1,{sleeping:j%4!==1});
     if(f.invite&&friend.accept())contacts++;
   }
   friend.reset('food');at+=interval;
 }
}
assert.ok(arrivals>0&&arrivals<openings/2&&contacts>0);
console.log({draws,triangles,minGap,quietPaths:traces.size,arrivals,openings,contacts});
