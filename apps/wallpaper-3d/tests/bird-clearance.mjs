// Real map and shipping instance matrices. No screenshot, mock geometry or FPS proxy.
import assert from 'node:assert/strict';
import {createSnowAmbience} from '../web/src/planet/snow-ambience.js';
import * as T from 'three';
import * as chart from '../public/map-review/map.mjs';
import {makeSphereMap,RADIUS} from '../web/src/planet/sphere-map.js';
import {plantPlanet} from '../web/src/planet/paper-scene.js';
import {createWildlife} from '../web/src/planet/snow-wildlife.js';
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const scene=new T.Scene(),camera=new T.PerspectiveCamera(),map=makeSphereMap(chart),landscape=plantPlanet(scene,map);
const w=createWildlife(scene,{map,landscape,camera}),home=landscape.home;
const V=T.Vector3, M=T.Matrix4;
const v=new V(),mat=new M(),trees=[];

const air=createSnowAmbience(scene,'low');
delete globalThis.document;
const topOf=m=>{
 let top=0;
 for(let i=0;i<m.geometry.attributes.position.count;i++)
  top=Math.max(top,v.fromBufferAttribute(m.geometry.attributes.position,i).length());
 return top;
};
// Circumscribe even a windblown fir shaken by a tap. In local space the
// shake can rotate Z by <= .285 rad; wind is quadratic in the original Y.
let highest=topOf(home.cabin);
for(const mesh of landscape.firs.meshes){
 const pos=mesh.geometry.attributes.position;
 for(let i=0;i<mesh.count;i++){
  mesh.getMatrixAt(i,mat);
  const p=new V().setFromMatrixPosition(mat),scale=new V().setFromMatrixScale(mat);
  let r=0,h=0;
  for(let j=0;j<pos.count;j++){
   const x=Math.abs(pos.getX(j)),y=Math.abs(pos.getY(j)),z=Math.abs(pos.getZ(j));
   const wind=.028*1.42*1.03*Math.max(scale.x,scale.y)*y*y;
   r=Math.max(r,(Math.hypot(x+.285*y,z)+wind)*scale.x);
   h=Math.max(h,(y+.285*(x+wind))*scale.y);
  }
  highest=Math.max(highest,Math.hypot(p.length()+h,r));
  trees.push({p,n:p.clone().normalize(),r,h});
 }
}

// First V20 regression: at t=8 the lead goose penetrated lodge face 2062.
// Project ALL vertices onto the bird's outward axis so the minimum also
// bounds the interior of every triangle. Test through a complete orbit.
const gp=air.geese.geometry.attributes.position,axis=new V();
const stride=gp.count/air.flockN.length;
assert.ok(Number.isInteger(stride)&&stride>27);
assert.equal(air.geese.geometry.index.count,air.flockN.length*3*air.geese.userData.facesPerBird);
let peakGooseHeight=0,low=Infinity;
function flockPass(t){
 air.update(t);
 for(let k=0;k<air.flockN.length;k++){
  axis.copy(air.flockN[k]).normalize();
  for(let i=k*stride;i<(k+1)*stride;i++){
   v.fromBufferAttribute(gp,i);
   low=Math.min(low,v.dot(axis)-highest);
   peakGooseHeight=Math.max(peakGooseHeight,v.length()-RADIUS);
  }
 }
}
flockPass(8);
assert.ok(low>.01,'V20 roof regression: '+low);
for(let i=0;i<=82*60;i++){
 const t=i/60;
 if(i===360||i===1800||i===3900)air.flockTap.fill(t);
 flockPass(t);
}
assert.ok(low>.01,'geese must clear the cabin and every fir: '+low);
assert.equal(air.flockN.length,5);

// One run starts with a dog visit at t=7.9; the second pair leaves the
// bank at t=9 and t=10.05. Sweep taps before, during and after both arcs.
const ctx={actorN:map.loop.read(w.interests[1].s,new V()),goal:'birds'};
w.update(7.9,false,ctx);
const local=w.robins.map(b=>{
 assert.ok(map.waterClearance(b.n)>.07&&landscape.obstacleClearance(b.n)>.17,'perch');
 return trees.filter(t=>t.p.distanceTo(b.home)<5);
});
const cabin=new T.Box3().setFromObject(home.cabin);
const previous=w.robins.map(b=>b.home.clone()),peak=[0,0,0,0],min=[9,9,9,9];
let step=0,checks=0;
// Norm is invariant under rotation. Include the actual animated wing pivot
// and its farthest vertex so every bank angle and every flap is covered.
const bounds=w.parts.map(topOf),pivot=new V();
for(let delay=-40;delay<=94;delay+=2){
 for(const b of w.robins){b.launch=undefined;b.hail=9+delay/10;}
 for(let frame=0;frame<=14*30;frame++){
  const t=9+frame/30;
  if(delay===0&&frame===51)for(const b of w.robins)b.hail=t;
  w.update(t,false,ctx);
  for(let i=0;i<4;i++){
   const b=w.robins[i],p=b.root.position;
   if(frame)step=Math.max(step,p.distanceTo(previous[i]));
   previous[i].copy(p);
   let radius=0;
   for(let j=0;j<w.parts.length;j++){
    w.parts[j].getMatrixAt(i,mat);
    radius=Math.max(radius,pivot.setFromMatrixPosition(mat).distanceTo(p)+bounds[j]*mat.getMaxScaleOnAxis());
   }
   peak[i]=Math.max(peak[i],p.distanceTo(b.home));
   min[i]=Math.min(min[i],cabin.distanceToPoint(p)-radius);
   for(const tree of local[i]){
    v.copy(p).sub(tree.p);const h=tree.n.dot(v);
    const dy=Math.max(0,h-tree.h);
    const dx=Math.max(0,Math.sqrt(Math.max(0,v.lengthSq()-h*h))-tree.r);
    min[i]=Math.min(min[i],Math.sqrt(dx*dx+dy*dy)-radius);
   }
   checks++;
  }
 }
}
assert.ok(peak.every(p=>p>1.6&&p<3.4),'full excursions');
assert.ok(min.every(d=>d>.025),'wing clearance: '+min);
assert.ok(step<.085,'teleport on overlap: '+step);
assert.equal(w.parts.length,3);
console.log({trees:trees.length,gooseGap:low,peakGooseHeight,checks,robinGap:min,peak,step});
