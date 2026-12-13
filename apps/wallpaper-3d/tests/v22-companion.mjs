import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {makeSphereMap,RADIUS} from '../web/src/planet/sphere-map.js';
import * as chart from '../public/map-review/map.mjs';
import {plantPlanet} from '../web/src/planet/paper-scene.js';
import {createSnowFriend} from '../web/src/planet/snow-friend.js';

const map=makeSphereMap(chart),scene=new Scene();
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const land=plantPlanet(scene,map),bed=land.home.bed;
delete globalThis.document;
const rng=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
const epoch=1797102000,root=new Scene();
const paths=new Set(),states=new Set();
let minOwner=Infinity,minGap=Infinity,minProp=Infinity,triangles=0,draws=0,frames=0,passes=0;
const ownerLane=[-.39,-.21,-.1,0,.1,.23,.27].map(lane=>land.home.at(.12,lane));
const check=o=>{
  frames++;
  assert.ok(o.visible&&o.actor.visible);
  assert.ok(Math.abs(o.actor.position.length()-(RADIUS+map.height(o.n)-.001))<1e-6);
  assert.ok(Math.abs(o.actor.quaternion.length()-1)<1e-6);
  assert.ok(Math.abs(o.n.length()-1)<1e-6);
  if(frames%6===0)minProp=Math.min(minProp,land.obstacleClearance(o.n),map.waterClearance(o.n));
  if(!draws)o.actor.traverse(m=>{if(m.isMesh){draws++;triangles+=m.geometry.index.count/3*(m.count||1);}});
  minGap=Math.min(minGap,o.distance);
  for(const point of ownerLane)minOwner=Math.min(minOwner,map.metres(o.n,point));
  assert.ok(o.distance>.754,`contact: ${o.phase} ${o.distance}`);
};
for(const hz of [10,20,30,60,120]){
 for(const seed of [4,73,1627]){
   const friend=createSnowFriend({map,root,random:rng(seed)});
   friend.reset('friend');
   let s=.65,accepted=false,maxBow=0,minS=Infinity;
   const phases=new Set(),dogN=bed.clone();
   const advance=(i,extra={})=>{
     map.loop.read(s,dogN);
     return friend.tick(1/hz,{seconds:epoch+i/hz,dogN,dogS:s,...extra});
   };
   for(let i=0;i<16*hz;i++){
     const f=advance(i,{meeting:true});check(f);
     phases.add(f.phase);
     if(!accepted&&i>=hz){
       assert.ok(f.invite);assert.ok(friend.accept());accepted=true;assert.equal(friend.accept(),false);
     }
     if(f.playing){
       const next=s+Math.sign(f.targetS-s)*Math.min(.69/hz,Math.abs(f.targetS-s));
       if(map.metres(map.loop.read(next,new Vector3()),f.n)>.756)s=next;
       minS=Math.min(minS,s);
     }
     maxBow=Math.max(maxBow,friend.state().bow);
   }
   for(const phase of ['invite','bow','dart','look-back','feint','chase','pause','pant'])assert.ok(phases.has(phase),phase);
   assert.ok(accepted&&maxBow>.9&&minS<.1);
   assert.ok(friend.greet(bed.clone().multiplyScalar(9)));
   assert.equal(friend.greet(bed),false);
   for(let i=16*hz;i<18*hz;i++){const f=advance(i,{busy:true});check(f);assert.ok(!f.playing&&!f.invite);}
   assert.ok(friend.state().sit>.97&&friend.state().lift>.65);
   check(advance(900*hz,{night:true}));assert.notEqual(friend.state().phase,'greet');
   friend.reset('sleep');check(advance(0,{sleeping:true}));assert.equal(friend.accept(),false);
   check(advance(1,{cueN:land.home.fire}));assert.equal(friend.state().phase,'listen-cue');
   check(advance(2,{alert:true,cueN:land.home.fire}));assert.equal(friend.state().phase,'alarm');
   assert.equal(friend.accept(),false);
   friend.reset('life-auto');assert.equal(advance(3).visible,false);
   friend.reset();s=.65;
   // Both directions, including turning back from the bridge. Model the
   // same no-closing step check as approved-main; waiting cannot deadlock.
   let i=0;
   for(const target of [-3.2,.65,-5.4,.65]){
     const sign=Math.sign(target-s);
     for(let j=0;j<14*hz&&Math.abs(target-s)>.001;j++){
       const f=advance(++i,{passing:true});check(f);
       const next=s+sign*Math.min(.98/hz,Math.abs(target-s));
       const trial=map.metres(map.loop.read(next,new Vector3()),f.n);
       if(trial>.756||trial>=f.distance)s=next;
     }
     assert.ok(Math.abs(target-s)<.001,`blocked at ${s} hz ${hz} seed ${seed} ${JSON.stringify(friend.state())}`);
     passes++;
   }
   friend.reset();
   const path=[];
   for(let i=0;i<86*hz;i++){
     const f=advance(i,{sleeping:true,night:i>46*hz});check(f);
     if(path.at(-1)!==f.phase)path.push(f.phase);
     states.add(f.phase);
     assert.ok(!f.playing);
   }
   paths.add(path.join(' '));
   friend.reset('life-auto');
 }
}
assert.ok(minOwner>.56);assert.ok(draws<=5&&triangles<1700&&minProp>.26);
assert.ok(paths.size>=3&&states.has('sniff')&&states.has('nap')&&states.has('invite'));
console.log({frames,passes,draws,triangles,minGap,minOwner,minProp,paths:paths.size,states:[...states]});
