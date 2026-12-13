import assert from 'node:assert/strict';
import {Scene,Vector3,Ray} from 'three';
import {makeSphereMap,RADIUS} from '../web/src/planet/sphere-map.js';
import * as chart from '../public/map-review/map.mjs';
import {plantPlanet} from '../web/src/planet/paper-scene.js';
import {createWolfVisit,WOLF_VIEW} from '../web/src/planet/wolf-visit.js';

const map=makeSphereMap(chart);
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const land=plantPlanet(new Scene(),map);
delete globalThis.document;
import {createWildlife} from '../web/src/planet/snow-wildlife.js';
const anchors=createWildlife(new Scene(),{map,landscape:land}).grazers.map(g=>g.root.position.clone().normalize());
const at=land.home.at;
// Include the moving lodge calf's entire crossing, not only its rest point.
for(let j=0;j<=30;j++)anchors.push(at(3.54,-.41).lerp(at(2.385,-.45),j/30).normalize());
let deerGap=Infinity;
const memo=new Map();
let writes=0;
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
 getItem:k=>memo.get(k),setItem(k,v){writes++;memo.set(k,v);}
}});
const epoch=1797102000,preview={preview:'wolf'},night={dark:1};
let draws=0,triangles=0,propGap=Infinity,trailGap=Infinity,maxStep=0;
for(const hz of [20,30,60,120]){
 const scene=new Scene(),wolf=createWolfVisit(scene,map),dt=1/hz;
 const v=wolf.update(epoch,0,preview);
 assert.equal(wolf.state(),v);assert.ok(v.targetable);
 const root=scene.children[1],eye=map.toN(WOLF_VIEW).multiplyScalar(14);
 const point=v.pack[0].point.clone().addScaledVector(v.n,.24);
 const touch=new Ray(eye,point.clone().sub(eye).normalize());
 assert.ok(Number.isFinite(wolf.hit(touch)));
 const backside=eye.clone().negate();
 assert.equal(wolf.hit(new Ray(backside,point.clone().sub(backside).normalize())),Infinity);
 if(!draws)root.traverse(m=>{if(m.isMesh){draws++;triangles+=m.geometry.index.count/3*(m.count||1);}});
 let prior=v.n.clone(),flinch=0;
 const stages=new Set();
 for(let i=1;i<=hz*30;i++){
   wolf.update(epoch+i*dt,dt,preview);
   stages.add(v.stage);
   if(i===hz*3&&hz!==120){
     assert.ok(wolf.shoo());assert.ok(!wolf.shoo());assert.equal(wolf.hit(touch),Infinity);
     assert.equal(v.stage,'startle');assert.ok(v.visible);
   }
   if(!v.visible)break;
   if(v.stage==='startle')flinch=Math.max(flinch,new Vector3().fromArray(root.children[0].instanceMatrix.array,12).distanceTo(v.pack[0].point));
   assert.ok(Math.abs(v.pack[0].rotation.length()-1)<1e-6);
   assert.ok(Math.abs(v.pack[0].point.length()-(RADIUS+map.height(v.n)-.002))<1e-6);
   maxStep=Math.max(maxStep,map.metres(prior,v.n)*hz);prior.copy(v.n);
   if(i%4===1){
     assert.ok(map.waterClearance(v.n)>.55);
     for(const deer of anchors)deerGap=Math.min(deerGap,map.metres(v.n,deer));
     propGap=Math.min(propGap,land.obstacleClearance(v.n));
     trailGap=Math.min(trailGap,map.nearPath(v.n));
     assert.ok(map.metres(v.n,land.home.bed)<3.6);
   }
 }
 for(const stage of ['approach','listen','retreat','away'])assert.ok(stages.has(stage));
 // The skinned shell origin is at the paws, not .262 m up the chest.
 if(hz!==120)assert.ok(flinch>.04&&flinch<.051);
 assert.equal(root.visible,false);assert.ok(!wolf.shoo());
 assert.ok(!wolf.update(epoch+70,.1,preview).visible);
 wolf.resetPreview();assert.ok(wolf.update(epoch+72,0,preview).targetable);wolf.resetPreview();
}
assert.equal(writes,0);
assert.ok(deerGap>1&&draws===2&&triangles<9000&&propGap>.35&&trailGap>.57&&maxStep<.7);
let wolf=createWolfVisit(new Scene(),map),first;
for(let i=0;i<3200;i++)assert.equal(wolf.update(epoch+i,.1,{dark:.1}).stage,'rest');
for(let i=0;i<3200;i++)if(wolf.update(epoch+i,.1,night).stage==='depart'){first=epoch+i;break;}
assert.ok(first);assert.equal(writes,1);
for(let i=1;i<=34;i++)wolf.update(first+i*.1,.1,night);
assert.notEqual(wolf.state().encounter,'den');
assert.equal(wolf.update(first+3.5,.1,{dark:0}).stage,'startle');
for(let i=1;i<68;i++)wolf.update(first+3.5+i*.1,.1,night);
assert.equal(wolf.state().stage,'rest');
wolf=createWolfVisit(new Scene(),map);
assert.equal(wolf.update(first+30,.1,night).stage,'rest');assert.equal(writes,1);
let visits=0;
for(let i=1;i<=150;i++){
 const now=first+1800*i;
 if(wolf.update(now,.1,night).stage==='depart')visits++;
}
assert.ok(visits>2&&visits<30);
assert.equal(wolf.update(first+400000,.1,{dark:.2}).stage,'rest');
delete globalThis.localStorage;
console.log({draws,triangles,deerGap,propGap,trailGap,maxStep,nightGlances:150,visits});


