import assert from 'node:assert/strict';
import {Scene,Vector3 as V,PerspectiveCamera,Raycaster} from 'three';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {createAlpineTerrain} from '../web/src/planet/alpine-terrain-render.js';
import {villageSites} from '../web/src/planet/alpine-town-life.js';
import {createAlpineFauna} from '../web/src/planet/alpine-fauna.js';
import {seasonLabProfile} from '../web/src/planet/season-lab.js';

const A=makeAlpineAtlas(),scene=new Scene(),terrain=createAlpineTerrain(scene,A,{sites:villageSites(A)});
const F=createAlpineFauna(scene,A,terrain),camera=new PerspectiveCamera(46,.5,.03,200);
const summer=seasonLabProfile('summer'),winter=seasonLabProfile('winter');
const live=()=>F.seasonalState().map(a=>a.id);
let seconds=summer.second;
function step(season,dt=1/30,extra={}){
  seconds+=dt;F.update(dt,{season,seconds,...extra});
}
assert.deepEqual(live(),[]);
step({...summer,lab:false});assert.equal(F.seasonal.length,0);
step(winter);assert.equal(F.seasonal.length,0,'winter/live startup does not build summer assets');
step(summer);
const ducks=F.seasonal.filter(a=>a.kind==='duck'),foxes=F.seasonal.filter(a=>a.kind==='fox');
assert.equal(ducks.length,3);assert.equal(foxes.length,2);
const all=live(),wake=F.group.getObjectByName('Reed pool | wake');
assert.equal(wake.count,3);
const pier=A.branch.read(A.branch.length),end=pier.clone().lerp(A.lake,1.07/A.metres(pier,A.lake)).normalize();
const across=A.lake.clone().cross(pier).normalize();
const edgeL=end.clone().addScaledVector(across,.28/A.radius).normalize();
const edgeR=end.clone().addScaledVector(across,-.28/A.radius).normalize();
const tmp=new V(),bar=edgeR.clone().sub(edgeL),ray=new Raycaster();
const previous=ducks.map(a=>a.n.clone()),direction=new V();
let shore=Infinity,separation=Infinity,landing=Infinity;
for(let frame=0;frame<2700;frame++){
  if(frame%65===0)F.tapIndex(ducks[Math.floor(frame/65)%3].index);
  step(summer);
  for(const [j,a] of ducks.entries()){
    const q=A.sample(a.n);
    direction.set(0,0,1).applyQuaternion(a.root.quaternion);
    const distance=tmp.subVectors(a.n,previous[j]).dot(direction)*A.radius;
    assert.ok(distance>=0&&distance<.018,'tap caused backsliding or a jump: '+distance);
    previous[j].copy(a.n);
    shore=Math.min(shore,-q.waterClearance-a.r);
    const u=Math.min(1,Math.max(0,tmp.subVectors(a.n,edgeL).dot(bar)/bar.lengthSq()));
    landing=Math.min(landing,A.metres(a.n,tmp.copy(edgeL).lerp(edgeR,u).normalize())-a.r);
    assert.ok(Math.abs(a.root.position.length()-A.radius-q.waterHeight)<.001,'floating or sunken bird');
    for(const b of ducks)if(a!==b)separation=Math.min(separation,A.metres(a.n,b.n)-a.r-b.r);
  }
}
assert.ok(shore>.015&&landing>.015&&separation>.01,JSON.stringify({shore,landing,separation}));
for(const a of foxes){
  for(const n of a.range.samples){
    assert.ok(A.nearPath(n)>a.r+.27&&A.waterClearance(n)>a.r&&terrain.obstacleClearance(n)>a.r);
  }
}
step(summer,5);
scene.updateMatrixWorld(true);
for(const a of F.seasonal){
  ray.set(a.root.position.clone().addScaledVector(a.n,1),a.n.clone().negate());
  assert.equal(F.pick(ray)?.index,a.index,'real mesh '+a.id);
  assert.ok(F.tapIndex(a.index));step(summer,.06);
  assert.equal(a.state,a.kind==='duck'?'startle':'listen');
  if(a.kind==='duck')assert.equal(ducks.filter(d=>d.state==='startle').length,1);
  for(let n=0;n<130;n++)step(summer);
  scene.updateMatrixWorld(true);
}
for(const distance of [22,95]){
  camera.position.copy(A.lake).multiplyScalar(distance);
  camera.lookAt(0,0,0);camera.updateMatrixWorld(true);step(summer,.03,{camera});
  assert.ok(ducks.every(a=>a.root.visible));
  assert.equal(wake.visible,distance===22);
  camera.position.negate();camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
  step(summer,.03,{camera});
  for(const a of ducks){assert.equal(a.root.visible,false);assert.equal(F.tapIndex(a.index),false);}
  assert.equal(wake.visible,false);
}
step(seasonLabProfile('autumn'));assert.deepEqual(live(),['lake-hen','lake-drake','woodlot-fox']);
step(seasonLabProfile('spring'));assert.deepEqual(live(),all);
for(const waterIce of [NaN,undefined,.12,.4,1]){
  step({...summer,waterIce});assert.ok(ducks.every(a=>!a.root.visible));assert.equal(wake.visible,false);
}
const size=F.group.children.length;
for(let i=0;i<60;i++){
  step(summer);assert.deepEqual(live(),all);
  step(i%2?winter:null);assert.deepEqual(live(),[]);
  for(const a of F.seasonal)assert.equal(F.tapIndex(a.index),false);
  assert.equal(wake.visible,false);assert.equal(F.group.children.length,size);
}
function activity(dark){
  let travel=0;
  const a=foxes[0];
  for(let i=0;i<2700;i++){
    const before=a.u;
    step(summer,.05,{dark});
    if(i>=300)travel+=Math.abs(a.u-before)*a.range.span;
  }
  return travel;
}
const noon=activity(0),dusk=activity(.7);
assert.ok(dusk>noon*2,JSON.stringify({noon,dusk}));
F.dispose();terrain.dispose();assert.equal(F.group.parent,null);
console.log('Seasonal shoreline PASS',{shore,landing,separation,noon,dusk});
