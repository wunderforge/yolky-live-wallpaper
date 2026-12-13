import assert from 'node:assert/strict';
import {createWolfVisit} from '../web/src/planet/wolf-visit.js';
import {createAlpineView} from '../web/src/planet/alpine-lens.js';
import * as T from 'three';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {plantPlanet} from '../web/src/planet/paper-scene.js';
import {createWildlife} from '../web/src/planet/snow-wildlife.js';
import {createAlpineFauna} from '../web/src/planet/alpine-fauna.js';
import {createAlpineTerrain} from '../web/src/planet/alpine-terrain-render.js';
import {villageSites} from '../web/src/planet/alpine-town-life.js';
const A=makeAlpineAtlas(),R=A.radius,scene=new T.Scene(),sites=villageSites(A);
const env=createAlpineTerrain(scene,A,{sites,exclude:(n,r)=>A.metres(n,A.nodes.home.n)<2.65+r});
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const land=plantPlanet(scene,A,{alpine:true});const prior=land.obstacleClearance;
land.obstacleClearance=n=>Math.min(prior(n),env.obstacleClearance(n),...sites.map(h=>A.metres(h.n,n)-h.margin));
const f=createAlpineFauna(scene,A,land),wild=createWildlife(scene,{map:A,landscape:land});
const clearance=n=>Math.min(land.obstacleClearance(n),A.nearPath(n)-.25,A.waterClearance(n),wild.clearance(n),...f.animals.flatMap(a=>a.range.samples.map(p=>A.metres(n,p)-a.r)));

delete globalThis.document;
const wolves=createWolfVisit(scene,A,land);
const cam=new T.PerspectiveCamera(),orbit=new T.Quaternion(),lens=createAlpineView(cam,A,orbit);
let samples=0,minGap=Infinity,minAdult=Infinity,near=Infinity,far=0,extent=0;
const timestamp=1797102000,dt=1/20;
function inspect(v,review){
 for(let i=0;i<5;i++){
   const a=v.pack[i];
   if(!a.visible)continue;
   assert.ok(Math.abs(a.point.length()-R-A.height(a.n)+.002)<1e-6);
   minGap=Math.min(minGap,clearance(a.n));
   if(i>1||v.encounter==='den')assert.ok(A.metres(a.n,land.home.bed.clone().negate())<3.75);
   else if(v.encounter==='porch'){
     const d=A.metres(a.n,land.home.bed);
     near=Math.min(near,d);far=Math.max(far,d);
   }
   if(!a.pup)for(let j=0;j<i;j++)if(v.pack[j].visible)
     minAdult=Math.min(minAdult,A.metres(a.n,v.pack[j].n));
   if(review&&(review==='pack-den'||i<=1)){
      const p=a.point.clone().addScaledVector(a.n,.28).project(cam);
      extent=Math.max(extent,Math.abs(p.x),Math.abs(p.y));
   }
   samples++;
 }
 if(v.quarry?.visible)minGap=Math.min(minGap,clearance(v.quarry.n));
}
for(const preview of ['pack-den','wolf','wolf-deer','wolf-hare']){
 const aim=wolves.reviewView(preview);
 orbit.setFromRotationMatrix(new T.Matrix4().lookAt(aim,new T.Vector3(),new T.Vector3(0,preview==='pack-den'?-1:1,0)));
 lens.update(.59,.475);
 const stages=new Set();
 for(let j=0;j<210;j++){
   const v=wolves.update(timestamp+j*dt,dt,{preview,dark:1});wolves.cull(cam);stages.add(v.stage);
   if(j%3===0)inspect(v,preview);
   if(j===45&&preview==='wolf')assert.ok(wolves.shoo('dogs'));
   if(j===10&&preview==='pack-den'){
      const member=v.pack[3],p=member.point.clone().addScaledVector(member.n,.15);
      assert.ok(Number.isFinite(wolves.hit(new T.Ray(cam.position,p.sub(cam.position).normalize()))));
      assert.ok(wolves.interact());assert.equal(v.noticed,3);
   }
 }
 assert.ok(stages.has(preview==='pack-den'?'notice':preview==='wolf'?'startle':'catch'));
}
// No preview override: the ordinary yard threshold must still work.
for(const t of [0,1,2,3]){
 const slot=Math.floor(timestamp/1380)+t;
 const seed=(Math.imul(slot,2654435761)>>>0)/4294967296,now=slot*1380+51+1090*seed;
 for(let j=0;j<330;j++){
   const v=wolves.update(now+j*dt,dt,{dark:1});
   if(j%3===0)inspect(v);
   if(v.encounter==='porch'&&v.targetable){
     assert.ok(A.metres(v.n,land.home.bed)<4.6);
     assert.ok(wolves.shoo('owner'));
   }
 }
 assert.equal(wolves.state().stage,'rest');
}
// Real illumination is local: midday at the house means night at the den.
const cave=scene.children.find(o=>o.name.startsWith('River den:'));
assert.ok(cave&&cave.geometry.index.count/3<800);
for(const night of [true,false]){
 const sunDirection=land.home.bed.clone().multiplyScalar(night?1:-1);
 const w=createWolfVisit(scene,A,land);
 const initial=w.update(timestamp,dt,{sunDirection,dark:night?0:1});
 const pts=initial.pack.map(a=>a.n.clone());
 let range=0;
 for(let i=0;i<300;i++){
   const v=w.update(timestamp,dt,{sunDirection,dark:night?0:1});
   assert.equal(v.denNight,night?1:0);
   range=Math.max(range,A.metres(pts[0],v.pack[0].n));
 }
 assert.ok(night?range>.93:range<.01);
}
console.log({samples,minGap,minAdult,near,far,extent,caveTriangles:cave.geometry.index.count/3});
assert.ok(minGap>.45&&minAdult>.86&&near>=3&&far<4.6&&extent<.96);
env.dispose();f.dispose();


