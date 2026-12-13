// Real map and shipping instance matrices. No screenshot, mock geometry or FPS proxy.
import assert from 'node:assert/strict';
import * as T from 'three';
import * as chart from '../public/map-review/map.mjs';
import {makeSphereMap,RADIUS} from '../web/src/planet/sphere-map.js';
import {plantPlanet} from '../web/src/planet/paper-scene.js';
import {createWolfVisit} from '../web/src/planet/wolf-visit.js';
import {createWildlife} from '../web/src/planet/snow-wildlife.js';
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const scene=new T.Scene(),camera=new T.PerspectiveCamera(),map=makeSphereMap(chart),landscape=plantPlanet(scene,map);
const w=createWildlife(scene,{map,landscape,camera}),home=landscape.home;
const V=T.Vector3, M=T.Matrix4;
delete globalThis.document;
const residents=w.visitors.species.flatMap(f=>f.animals);
assert.equal(residents.length,11);
const directions=[],actors=[...w.grazers,...w.robins,...residents];
const pos=new V(),axis=new V(),matrix=new M();
for(const g of w.grazers)directions.push({type:'deer',g,parts:g.root.children,span:1.12});
for(const b of w.robins)directions.push({type:'robin',g:b,parts:w.parts,index:w.robins.indexOf(b),span:.24});
for(const family of w.visitors.species)for(const a of family.animals)
 directions.push({type:family.key,g:a,parts:family.batches,index:a.id,span:a.size*(family.key==='fox'?1.34:1.02)});
function support(which,sign){
 let best=-Infinity;
 const {g,parts,index}=which;
 for(const part of parts){
   if(index!=null)part.getMatrixAt(index,matrix);
   else {g.root.updateMatrix();part.updateMatrix();matrix.multiplyMatrices(g.root.matrix,part.matrix);}
   const attr=part.geometry.attributes.position;
   for(let k=0;k<attr.count;k++){
     pos.fromBufferAttribute(attr,k).applyMatrix4(matrix).sub(g.root.position);
     best=Math.max(best,sign*pos.dot(axis));
   }
 }
 return best;
}
// Sweep the independent paths, including asynchronous hops and both directions.
// Capsule separation is conservative at tails; also check the rendered vertices.
const regions=[...w.grazers.slice(0,2).map((g,i)=>[g.lane.den,g.lane.refuge,i?.365:.465]),
 [...w.visitors.approach,.32],...w.robins.map(b=>[b.n,b.n,b.root.scale.x*.8]),
 ...residents.map(a=>[a.n,a.end,a.size*(a.key==='fox'?1.05:.57)])];
let minTerrain=Infinity,minSmall=Infinity;
for(const [i,[a,b,r]] of regions.entries())for(let k=0;k<=40;k++){
 const n=a.clone().lerp(b,k/40).normalize();
 minTerrain=Math.min(minTerrain,map.waterClearance(n),landscape.obstacleClearance(n));
 assert.ok(w.clearance(n)<=-r+.04,'unreserved corridor '+i);
 if(i<7)continue;
 const prev=regions.slice(7,i);
 for(const [p,q,R] of prev)for(let l=0;l<=40;l++){
   const d=map.metres(n,p.clone().lerp(q,l/40).normalize())-r-R;
   minSmall=Math.min(minSmall,d);
 }
}
assert.ok(minTerrain>.16,'water / prop '+minTerrain);
assert.ok(minSmall>.04,'families sharing escape lanes '+minSmall);
const prev=actors.map(g=>g.root.position.clone());
let minGap=Infinity,peak=0,checks=0,supports=0;
let limiting='';const dt=1/30;
let dogGap=Infinity,turnout=Infinity;
const ctx={actorN:new V(),friend:{visible:true,n:new V()},pack:[{n:[1,0,0],visible:false}]};
w.visitors.visit();
for(let frame=0;frame<=34*30;frame++){
 const t=frame*dt;
 if([1,13,48,270,289,664].includes(frame)){
   for(const [i,g] of w.grazers.slice(0,2).entries()){g.hail=t;g.sign=i?1:-1;}
   for(const a of residents)w.visitors.nudge(a);
   for(const b of w.robins)b.hail=t;
 }
 if(frame===188)w.visitors.scare(t);
 if(frame===318)w.visitors.visit();
 w.visitors.tick(dt,'inside');
 map.loop.read(t*.46-2.5,ctx.actorN);
 ctx.friend.n.copy(home.at(-1.36,-.98*Math.sin(t*.8)**2));
 w.update(t,false,ctx);
 dogGap=Math.min(dogGap,w.clearance(ctx.actorN));
 turnout=Math.min(turnout,w.clearance(ctx.friend.n));
 for(const [i,one] of directions.entries()){
   const p=one.g.root.position;
   assert.ok(Number.isFinite(p.lengthSq()));
   if(frame)peak=Math.max(peak,p.distanceTo(prev[i]));
   prev[i].copy(p);
   for(let j=0;j<i;j++){
     const two=directions[j],q=two.g.root.position;
     checks++;
     const distance=axis.subVectors(q,p).length();
     if(distance>one.span+two.span+.06)continue;
     axis.normalize();supports++;
     const gap=distance-support(one,1)-support(two,-1);
     if(gap<minGap){minGap=gap;limiting=[frame,i,j,one.type,two.type].join(':');}
   }
 }
}
for(const g of w.grazers.slice(0,2))assert.ok(g.root.position.distanceTo(g.den)<1e-6,'home after repeated disturbance');
console.log({peak,checks,supports,minGap,limiting,minTerrain,minSmall,dogGap,turnout});
assert.ok(dogGap>.37&&turnout>.40,'path or turnout encroaches on a resident');
assert.ok(minGap>.002,'animal contact '+limiting);
assert.ok(peak<.098,'motion discontinuity '+peak);
// A separate sweep varies both roaming wolf encounters and the residence
// window. It excludes the intentional quarry catch and internal pack poses.
const wolves=createWolfVisit(scene,map);
let wolfGap=Infinity,report='';
for(const mode of ['pack-den','wolf','wolf-hare','wolf-deer']){
 for(let i=0;i<30*12;i++){
  const frame=wolves.update(5500+i*dt,dt,{dark:1,preview:mode});
  for(const v of [...frame.pack,frame.quarry]){
   if(!v?.visible)continue;
   const dist=w.clearance(v.n);
   if(dist<wolfGap){wolfGap=dist;report=[mode,i,v.kind??'member',map.chart.ll(v.n.toArray())].join(':');}
  }
 }
}
console.log('Nearest resident boundary',wolfGap,report);
assert.ok(wolfGap>.47,'wolf crossed a resident corridor '+report);
