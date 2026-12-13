import assert from 'node:assert/strict';
import * as T from 'three';
import * as chart from '../public/map-review/map.mjs';
import {RADIUS,makeSphereMap} from '../web/src/planet/sphere-map.js';
import {plantPlanet} from '../web/src/planet/paper-scene.js';
import {createNightOwl,OWL_VIEW} from '../web/src/planet/night-owl.js';
import {worldRhythm} from '../web/src/planet/world-rhythm.js';

globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const map=makeSphereMap(chart),scene=new T.Scene(),land=plantPlanet(scene,map);
delete globalThis.document;
const owl=createNightOwl(scene,map),mesh=scene.children.at(-1),g=mesh.geometry;
const V=T.Vector3,trees=[];
for(const batch of land.firs.meshes)for(let i=0;i<batch.count;i++){
 const m=new T.Matrix4();batch.getMatrixAt(i,m);
 const p=new V().setFromMatrixPosition(m),h=new V().setFromMatrixColumn(m,1).length();
 trees.push({p,h,r:new V().setFromMatrixColumn(m,0).length()*.35,n:p.clone().normalize()});
}
scene.updateMatrixWorld(true);
const camera=new T.PerspectiveCamera(52,678/1428,.08,100);
const framing=.78*camera.aspect*2*1.05*1.08;
camera.setViewOffset(678,1428,0,-.048*1428,678,1428);
camera.position.copy(map.toN(OWL_VIEW)).multiplyScalar(RADIUS/Math.sin(Math.atan(framing*Math.tan(26*chart.d))));
camera.lookAt(new V());camera.updateMatrixWorld();
const noon=new Date(2026,11,13,12).getTime()/1000,night=noon+12*3600;
for(let i=0;i<120;i++)owl.update(noon+i/30,1/30,worldRhythm(noon));
assert.equal(owl.state().draws,0);assert.equal(g.attributes.position.version,0);
const x=new V(),d=new V(),ray=new T.Raycaster(),prevQ=new T.Quaternion();
let clearance=Infinity,peak=0,peakTurn=0,minSpan=Infinity,maxSpan=0,prev;
const phases=new Set();
for(let i=0;i<=15*60;i++){
 owl.update(noon,i===0?0:1/60,{preview:true,dark:1});
 const s=owl.state(),p=mesh.position,n=p.clone().normalize();
 assert.equal(s.draws,1);assert.ok(s.triangles<1000);
 assert.ok(map.metres(n,land.home.lodgeN)>9);
 phases.add(s.phase);
 if(prev){peak=Math.max(peak,p.distanceTo(prev));peakTurn=Math.max(peakTurn,prevQ.angleTo(mesh.quaternion));}
 prev=p.clone();prevQ.copy(mesh.quaternion);
 if(!i||i===366){
   ray.set(n.clone().multiplyScalar(10),n.clone().negate());
   const seat=ray.intersectObjects(land.rocks)[0];
   assert.ok(seat&&seat.point.distanceTo(p)<.012,'feet not on real snow cap');
 }
 mesh.updateMatrixWorld();
 const close=trees.filter(t=>t.p.distanceTo(p)<2);
 let l=1,r=-1;
 for(let j=0;j<g.attributes.position.count;j++){
   x.fromBufferAttribute(g.attributes.position,j).applyMatrix4(mesh.matrixWorld);
   assert.ok(x.length()>RADIUS+.10);
   for(const t of close){
     d.subVectors(x,t.p);const h=d.dot(t.n);
     if(h<-.02||h>t.h+.08)continue;
     // Widened taper includes snow skirts and lateral sway.
     clearance=Math.min(clearance,d.addScaledVector(t.n,-h).length()-.08-t.r*Math.min(1,1.12*(1.13-h/t.h)));
   }
   x.project(camera);assert.ok(Math.abs(x.x)<.985&&Math.abs(x.y)<.92,'clipped owl');
   l=Math.min(l,x.x);r=Math.max(r,x.x);
 }
 minSpan=Math.min(minSpan,(r-l)*339);maxSpan=Math.max(maxSpan,(r-l)*339);
}
assert.ok(clearance>0&&peak<.04&&peakTurn<.14);
assert.ok(minSpan>40&&maxSpan>150);
assert.equal(owl.state().flights,2);
assert.deepEqual([...phases],['watch','turn','launch','glide','land']);
owl.resetPreview();owl.update(noon,0,{dark:1,preview:true});assert.equal(owl.state().flights,0);
for(let i=0;i<90*30;i++){
 owl.update(night+i/30,1/30,worldRhythm(night));
 if(owl.state().phase==='glide'){
   const before=owl.state();owl.update(night+3600,0,{dark:1});
   assert.deepEqual(owl.state(),before);
 }
}
assert.ok(owl.state().flights>=2&&owl.state().flights<=5);
for(let i=0;i<65;i++)owl.update(noon+i/30,1/30,worldRhythm(noon));
assert.equal(owl.state().draws,0);
console.log('PASS night owl on both real seats, 60 Hz return, wake gap, day off, portrait projected bounds', {clearance,peak,peakTurn,minSpan,maxSpan});
