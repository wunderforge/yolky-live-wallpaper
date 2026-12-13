import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import * as T from 'three';
import {createAlpineView} from '../web/src/planet/alpine-lens.js';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {plantPlanet} from '../web/src/planet/paper-scene.js';
import {createAlpineFauna} from '../web/src/planet/alpine-fauna.js';
import {createAlpineTerrain} from '../web/src/planet/alpine-terrain-render.js';
import {villageSites} from '../web/src/planet/alpine-town-life.js';
import {travellerReserve} from '../web/src/planet/alpine-traveller.js';
import {calendarProfile} from '../web/src/planet/season-lab.js';

const A=makeAlpineAtlas(),scene=new T.Scene(),sites=villageSites(A),stops=travellerReserve(A);
const bytes=readFileSync(path.resolve(process.env.YOLKY_WEB_ROOT??'dist/web','alpine/terrain-v1.bin'));
const bake=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
const scenery=createAlpineTerrain(scene,A,{lab:true,sites,bake,exclude:(n,r)=>A.metres(n,A.nodes.home.n)<2.65+r||stops(n,r)});
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const land=plantPlanet(scene,A,{alpine:true,seasonPreview:true}),prior=land.obstacleClearance;
delete globalThis.document;
land.obstacleClearance=n=>Math.min(prior(n),scenery.obstacleClearance(n),...sites.map(h=>
  Math.min(A.metres(h.n,n)-h.margin,...h.garden.map(g=>A.metres(g.n,n)-g.margin))));
const F=createAlpineFauna(scene,A,land,scenery),sun=A.toN([1,27]);
const camera=new T.PerspectiveCamera(),q=new T.Quaternion(),lens=createAlpineView(camera,A,q);
const season=calendarProfile('summer'),t=1797102000;
function aim(n,zoom=.62){
  q.setFromRotationMatrix(new T.Matrix4().lookAt(n,new T.Vector3(),new T.Vector3(0,-1,0)));
  lens.update(zoom,.475);
}
aim(sun);
const totals={};
for(const name of ['winter','spring','autumn','summer']){
  F.update(.03,{camera,season:calendarProfile(name),seconds:t,sun});
  const world=F.worldState(camera);
  totals[name]=world.total;
  assert.equal(new Set(world.actors.map(a=>a.id)).size,world.actors.length,'stable actor identifiers');
  for(const a of world.actors)if(!a.enabled)assert.ok(!a.visible&&!F.tapIndex(a.index));
  assert.ok(world.visible>1,'empty cottage '+name);
}
assert.ok(totals.summer>totals.spring&&totals.spring>totals.autumn&&totals.autumn>totals.winter);
const live=F.residents.filter(a=>a.enabled);
const territories=new Set(live.map(a=>a.residence));
assert.ok(territories.size>35);
let gap=Infinity;
const surveyed=[...F.animals,...F.seasonal.filter(a=>a.range)];
for(const a of live){
  const corridor=a.range.samples;
  assert.ok(corridor.length>=6);
  for(const n of corridor){
    const sample=A.sample(n);
    assert.ok(sample.waterClearance>a.r&&sample.pathDistance>a.r+.28&&land.obstacleClearance(n)>a.r,a.id);
    if(a.kind==='deer')assert.ok(A.metres(n,A.nodes.home.n)>5);
  }
  for(const b of surveyed){
    if(A.metres(corridor[0],b.range.samples[0])>a.range.span+b.range.span+a.r+b.r+.1)continue;
    for(const n of corridor)for(const m of b.range.samples)gap=Math.min(gap,A.metres(n,m)-a.r-b.r);
  }
  surveyed.push(a);
}
assert.ok(gap>.069,'ranges overlap '+gap);
const actions=new Map(),trips=new Map(),tracks=new Map();
function sample(id){
  const a=live.find(a=>a.id===id);
  if(!tracks.has(id))tracks.set(id,new Set());
  tracks.get(id).add(a.state);
}
for(let i=0;i<1200;i++){
  F.update(.05,{seconds:t+i*.05,season,sun});
  for(const a of live){
    assert.ok(Number.isFinite(a.u)&&a.u>=0&&a.u<=1&&Math.abs(a.n.length()-1)<.00001,a.id);
    assert.ok(Math.abs(a.root.quaternion.length()-1)<.00001);
    if(i>0)assert.ok(Math.abs(a.u-a.prev)*a.range.span<.115,a.id+' skipped');
    if(!actions.has(a.kind))actions.set(a.kind,new Set());
    actions.get(a.kind).add(a.state);
    if(a.prev!=null)trips.set(a.id,(trips.get(a.id)??0)+Math.abs(a.u-a.prev)*a.range.span);
    a.prev=a.u;
  }
  for(const id of ['brook-0','brook-1','granary-0','gate-0'])sample(id);
}
for(const [k,list] of actions)assert.ok(list.size>=3,k);
for(const [id,list] of tracks)assert.ok(list.size>=2,id);
assert.ok(Math.abs(trips.get('brook-0')-trips.get('brook-1'))>.1,'marching in lockstep');
// Aim at the same individual after orbiting. Assert actual high-detail mesh
// picks still work with submission batching, not only debug-only tapIndex().
const ray=new T.Raycaster();
for(const id of ['brook-0','granary-0','mesa-0','gate-0']){
  const a=live.find(v=>v.id===id);
  aim(a.n,.78);F.update(.033,{seconds:t+60,season,sun,camera});
  scene.updateMatrixWorld(true);
  const part=a.root.children[0],p=new T.Vector3();
  const arr=part.geometry.attributes.position,idx=part.geometry.index;
  p.set(0,0,0);
  for(let i=0;i<3;i++)p.add(new T.Vector3().fromBufferAttribute(arr,idx?.getX(i)??i));
  p.multiplyScalar(1/3).applyMatrix4(part.matrixWorld);
  ray.set(p.clone().addScaledVector(a.n,1),a.n.clone().negate());
  assert.equal(F.pick(ray)?.index,a.index,'rendered actor '+id);
  assert.ok(F.tapIndex(a.index));
  assert.equal(a.family.members.filter(v=>v.alarm>0).length,1);
  aim(a.n.clone().negate());F.update(.033,{season,sun,camera,seconds:t+60.1});
  assert.equal(F.tapIndex(a.index),false);
}
aim(sun,0);F.update(.033,{season,camera,seconds:t+60.2});
assert.ok(live.every(a=>!a.root.visible));
assert.ok(live.some(a=>a.far));
assert.ok(F.group.children.filter(m=>m.name.startsWith('Far ')&&m.visible).length<=3);
F.dispose();scenery.dispose();
console.log('Populations PASS',{territories:territories.size,totals,gap,actions});
