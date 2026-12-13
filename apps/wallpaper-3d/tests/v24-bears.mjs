import assert from 'node:assert/strict';
import * as T from 'three';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {createAlpineBears} from '../web/src/planet/alpine-bears.js';
import {createAlpineTerrain} from '../web/src/planet/alpine-terrain-render.js';
import {villageSites} from '../web/src/planet/alpine-town-life.js';
const A=makeAlpineAtlas(),scene=new T.Scene(),L=createAlpineTerrain(scene,A,{sites:villageSites(A)});
const bears=createAlpineBears(scene,A,L),[mother,one,two]=bears.actors;
const dogN=A.loop.read(63.67),friendN=A.loop.read(64.63);
const states=new Set();
let offender1,offender2;
let minProp=Infinity,minPair=Infinity,minWater=Infinity,minPath=Infinity,minDen=Infinity,maxStep=0;
const prior=bears.actors.map(a=>a.n.clone());
for(let i=0;i<20*384*4;i++){
  const seconds=i/20,frame=bears.update(.05,{seconds});
  states.add(frame.stage);
  for(const [j,a] of bears.actors.entries()){
    if(L.obstacleClearance(a.n)-a.r<minProp)offender1=[seconds,j,a.state,bears.state().depth];
    minProp=Math.min(minProp,L.obstacleClearance(a.n)-a.r);
    minPath=Math.min(minPath,A.nearPath(a.n)-a.r);
    minWater=Math.min(minWater,A.waterClearance(a.n)-a.r);
    minDen=Math.min(minDen,A.metres(A.nodes.den.n,a.n));
    for(let k=0;k<j;k++)if(A.metres(a.n,bears.actors[k].n)-a.r-bears.actors[k].r<minPair)offender2=[seconds,j,k,a.state,bears.state().depth];
    for(let k=0;k<j;k++)minPair=Math.min(minPair,A.metres(a.n,bears.actors[k].n)-a.r-bears.actors[k].r);
    maxStep=Math.max(maxStep,A.metres(a.n,prior[j]));prior[j].copy(a.n);
  }
}
console.log({offender1,offender2,minProp,minPair,minPath,minWater,minDen,maxStep,states});
assert.ok(minProp>0);assert.ok(minPair>0);assert.ok(minPath>.65);assert.ok(minWater>.25);assert.ok(minDen>12);assert.ok(maxStep<.125);
for(const key of ['cub-play','forage','sleep','amble'])assert.ok(states.has(key));
// A storm interrupts a game rather than resetting the family to the den.
for(let i=0;i<220;i++)bears.update(.05,{seconds:108+i/20});
assert.equal(bears.state().stage,'cub-play');
for(let i=0;i<180;i++){
  const before=mother.n.clone();bears.update(.05,{seconds:119+i/20,weather:{snow:.93}});
  assert.ok(A.metres(before,mother.n)<.06);
  for(const a of bears.actors)assert.ok(L.obstacleClearance(a.n)>a.r);
}
assert.equal(bears.state().stage,'sleep');
const camera=new T.PerspectiveCamera(52,.475,.06,220);
const home=A.nodes.home.n;
camera.position.copy(home).multiplyScalar(29);camera.lookAt(0,0,0);camera.updateMatrixWorld();
bears.update(.033,{camera});assert.equal(bears.group.visible,false);
camera.position.copy(mother.n).multiplyScalar(27);camera.lookAt(0,0,0);camera.updateMatrixWorld();
bears.update(.033,{camera});assert.equal(bears.group.visible,true);
const beforeReview=bears.state();
bears.review();bears.clearReview();bears.clearReview();
assert.deepEqual(bears.state(),beforeReview);
camera.position.copy(home).multiplyScalar(29);camera.lookAt(0,0,0);camera.updateMatrixWorld();
bears.cull(camera);assert.equal(bears.group.visible,false);
camera.position.copy(mother.n).multiplyScalar(29);camera.lookAt(0,0,0);camera.updateMatrixWorld();
bears.cull(camera);assert.deepEqual(bears.state(),beforeReview);
bears.review();
assert.equal(bears.tap(home),false);assert.equal(bears.tap(one.n),true);
assert.equal(bears.update(.05).stage,'notice');
for(let i=0;i<100;i++)assert.equal(bears.update(.05,{dogN}).barking,false);
for(let i=0;i<100;i++)assert.equal(bears.update(.05,{dogN,friendN:dogN}).barking,false);
for(let i=0;i<100;i++)assert.equal(bears.update(.05,{dogN,friendN:home}).barking,false);
assert.equal(bears.state().leaves,0);
const initial=A.metres(dogN,mother.n);
let beats=0,withdraw=false;
for(let i=0;i<360;i++){
  const f=bears.update(.05,{dogN,friendN});
  if(f.barking&&f.barkBeat>.32)beats++;
  if(f.stage==='lead-away')withdraw=true;
}
console.log({beats,initial,end:A.metres(dogN,mother.n),withdraw});
assert.ok(initial>1.10&&initial<3.3);
assert.ok(beats>5&&withdraw);
assert.ok(A.metres(dogN,mother.n)>initial+2.6);
assert.equal(bears.state().leaves,1);
assert.equal(bears.update(.05,{dogN,friendN}).barking,false);
bears.review();
for(let i=0;i<100;i++)assert.equal(bears.update(.05,{dogN:mother.n,friendN}).barking,false);
bears.update(1e8,{seconds:NaN});bears.update(NaN,{seconds:Infinity});
assert.ok(Number.isFinite(bears.state().depth));
bears.dispose();L.dispose();assert.equal(scene.children.length,0);
