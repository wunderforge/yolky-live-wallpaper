import assert from 'node:assert/strict';
import {createWolfVisit,DEN_VIEW,WOLF_VIEW,HUNT_VIEW} from '../web/src/planet/wolf-visit.js';
import * as T from 'three';
import {makeSphereMap,RADIUS} from '../web/src/planet/sphere-map.js';
import * as chart from '../public/map-review/map.mjs';
import {plantPlanet} from '../web/src/planet/paper-scene.js';
import {createWildlife} from '../web/src/planet/snow-wildlife.js';
const map=makeSphereMap(chart);
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const land=plantPlanet(new T.Scene(),map),wild=createWildlife(new T.Scene(),{map,landscape:land});
const ll=n=>chart.ll(n.toArray()).map(v=>v.toFixed(2));
const normals=[...wild.grazers,...wild.robins,...wild.visitors.species.flatMap(g=>g.animals)].map(g=>g.root.position.clone().normalize());
const at=land.home.at;for(let j=0;j<=20;j++)normals.push(at(3.54,-.41).lerp(at(2.385,-.45),j/20).normalize());
const clearance=n=>[land.obstacleClearance(n),map.waterClearance(n),map.nearPath(n),Math.min(...normals.map(g=>map.metres(g,n)))];
delete globalThis.document;
const seconds=1797102000,scene=new T.Scene(),wolves=createWolfVisit(scene,map);
const eye=p=>map.toN(p).multiplyScalar(14);
const count=point=>{
  wolves.cull({position:eye(point)});
  let calls=0,tris=0;
  scene.traverseVisible(o=>{if(o.isMesh){
     calls++;tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.count??1);
     if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite));
  }});
  return {calls,tris};
};
let v=wolves.update(seconds,.01,{preview:'pack-den',dark:1});
assert.equal(v.visualId,'v25-husky-graphite');assert.equal(v.pack.length,5);assert.equal(v.pack.filter(a=>a.pup).length,2);
const den=count(DEN_VIEW),front=count([-1,19]);
assert.ok(den.calls===2&&den.tris<22000);assert.equal(front.calls,0);
let minPair=Infinity,minAdult=Infinity,minStatic=Infinity,minDeer=Infinity,minQuarry=Infinity,samples=0;
function inspect(){
  const animals=v.pack.filter(a=>a.visible);
  for(const a of animals){
    assert.ok(Math.abs(a.n.length()-1)<1e-6&&Math.abs(a.rotation.length()-1)<1e-6);
    assert.ok(Math.abs(a.point.length()-RADIUS-map.height(a.n)+.002)<.00001);
    const [prop,water,path,resident]=clearance(a.n);
    minStatic=Math.min(minStatic,prop,water,path);minDeer=Math.min(minDeer,resident);
    for(const b of animals)if(b!==a){
       const d=map.metres(a.n,b.n);minPair=Math.min(minPair,d);
       if(!a.pup&&!b.pup)minAdult=Math.min(minAdult,d);
    }
    if(v.quarry?.visible){
      const [o,w,p,r]=clearance(v.quarry.n);
      assert.ok(Math.min(o,w,p,r)>.34);
      minQuarry=Math.min(minQuarry,map.metres(v.quarry.n,a.n));
    }
    samples++;
  }
}
function tap(i,where){
  const a=v.pack[i],camera=eye(where),target=a.point.clone().addScaledVector(a.n,.17*a.size);
  assert.ok(Number.isFinite(wolves.hit(new T.Ray(camera,target.sub(camera).normalize()))));assert.ok(wolves.tap());
}
for(let i=0;i<5;i++){
   tap(i,DEN_VIEW);assert.equal(v.noticed,i);assert.equal(v.stage,'notice');assert.ok(!wolves.shoo('dogs'));
   for(let j=0;j<61;j++){
     wolves.update(seconds,.1,{dark:1,preview:'pack-den'});
     if(j===9)assert.ok(v.pack[i].down<.02&&v.pack[i].alert>.98);
     inspect();
   }
   assert.equal(v.stage,'rest');
}
let peak=0,walks=0;
for(const hz of [20,30,60])for(const kind of ['deer','hare'])for(const interrupt of [false,true]){
   const preview='wolf-'+kind;wolves.resetPreview();
   const stages=new Set();
   for(let j=0;j<12*hz;j++){
      v=wolves.update(seconds+j/hz,1/hz,{preview,dark:1});
      if(j===hz*2&&interrupt)tap(1,HUNT_VIEW);
      if(j%6===0){inspect();peak=Math.max(peak,count(HUNT_VIEW).calls);}
      if(v.quarry)stages.add(v.quarry.stage);
   }
   assert.equal(v.stage,'away');assert.equal(v.quarry,null);assert.equal(v.count,3);
   assert.ok(stages.has('run'));assert.equal(stages.has('escape'),interrupt);
   assert.equal(stages.has('still'),!interrupt);assert.equal(stages.has('fall'),!interrupt);
   walks++;
}
assert.ok(peak<=8);
for(const who of ['dogs','owner','tap']){
  wolves.resetPreview();
  for(let j=0;j<150;j++){
    v=wolves.update(seconds+j*.05,.05,{preview:'wolf',dark:1});
    if(j===50){if(who==='tap')tap(1,WOLF_VIEW);else assert.ok(wolves.shoo(who));}
    inspect();
  }
  assert.equal(v.stage,'away');assert.equal(v.departedBy,who);
}
assert.ok(minPair>.49&&minAdult>.77&&minStatic>.24&&minDeer>.76&&minQuarry>.52,
 JSON.stringify({minPair,minAdult,minStatic,minDeer,minQuarry}));
// Auto mode must restore the same adults and respond to large clock jumps without
// replaying overdue pursuits. Work without a persisted storage permission as well.
Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('blocked');}});
const normal=createWolfVisit(new T.Scene(),map),types=new Set();
for(let i=0;i<48;i++){
 const slot=Math.floor(seconds/1380)+i,seed=(Math.imul(slot,2654435761)>>>0)/4294967296;
 const t=slot*1380+51+1090*seed;
 for(let j=0;j<500;j++){
    v=normal.update(t+j*.1,.1,{dark:1});
    types.add(v.encounter);
    if(j<25||j%40===0)inspect();
 }
 assert.equal(v.stage,'rest');assert.equal(v.count,5);
}
assert.equal(types.size,4);
delete globalThis.localStorage;
console.log({den,front,peak,walks,types:[...types],samples,minPair,minAdult,minStatic,minDeer,minQuarry});
