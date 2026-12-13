import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createWolfVisit} from '../web/src/planet/wolf-visit.js';
import {createNightOwl} from '../web/src/planet/night-owl.js';
import {createAlpineView} from '../web/src/planet/alpine-lens.js';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {plantPlanet} from '../web/src/planet/paper-scene.js';
import {createSnowAmbience} from '../web/src/planet/snow-ambience.js';
import {snowReactions} from '../web/src/planet/snow-reactions.js';
import {createAlpineFauna} from '../web/src/planet/alpine-fauna.js';
import {createAlpineTerrain} from '../web/src/planet/alpine-terrain-render.js';
import {villageSites} from '../web/src/planet/alpine-town-life.js';
import {travellerReserve} from '../web/src/planet/alpine-traveller.js';

const map=makeAlpineAtlas(),scene=new T.Scene(),sites=villageSites(map),stops=travellerReserve(map);
const bake=readFileSync(new URL('../public/alpine/terrain-v1.bin',import.meta.url)).buffer;
const scenery=createAlpineTerrain(scene,map,{sites,bake,exclude:(n,r)=>map.metres(n,map.nodes.home.n)<2.65+r||stops(n,r)});
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const landscape=plantPlanet(scene,map,{alpine:true}),prior=landscape.obstacleClearance;
landscape.obstacleClearance=n=>Math.min(prior(n),scenery.obstacleClearance(n),...sites.map(h=>map.metres(h.n,n)-h.margin));
const fauna=createAlpineFauna(scene,map,landscape),ambience=createSnowAmbience(scene,'low',{map,landscape});
delete globalThis.document;
const wolf=createWolfVisit(scene,map,landscape),owl=createNightOwl(scene,map,landscape);
const camera=new T.PerspectiveCamera(),orbit=new T.Quaternion(),lens=createAlpineView(camera,map,orbit),ray=new T.Raycaster();
const canvas={getBoundingClientRect:()=>({width:432,height:910})},rabbit={root:new T.Group()};
rabbit.root.visible=false;
const reactions=snowReactions({scene,canvas,map,ambience,landscape,rabbit,wolf,fauna,owl,scenery,
  groundMeshes:scenery.groundMeshes,waterMeshes:scenery.waterMeshes});
const home=landscape.home.bed,opposite=home.clone().negate(),seconds=1797102000;
let now=0;
function view(n,zoom=.59){
  orbit.setFromRotationMatrix(new T.Matrix4().lookAt(n,new T.Vector3(),new T.Vector3(0,-1,0)));
  lens.update(zoom,.475);wolf.cull(camera);scenery.update(camera);
  fauna.update(0,{camera});scene.updateMatrixWorld(true);
}
function touch(p,key){
  const ptr=p.clone().project(camera);
  assert.ok(Math.max(Math.abs(ptr.x),Math.abs(ptr.y))<1,key+' outside viewport');
  now+=.22;
  assert.ok(reactions.tap(ptr,camera,now),key+' missed');
  assert.equal(reactions.evidence(camera,now).last,key);
}
// No preview flags: aim a regular phone lens at the antipode of the house.
// Both wolf draw batches and the ground/rock/tree blockers are active.
const v=wolf.update(seconds,.04,{sunDirection:opposite});
assert.equal(v.encounter,'den');assert.equal(v.count,5);
assert.equal(v.pack.filter(a=>a.pup).length,2);
view(home);assert.ok(!scene.children.find(o=>o.name.startsWith('Wolf family')).visible);
view(opposite);assert.ok(scene.children.find(o=>o.name.startsWith('Wolf family')).visible);
for(const i of [3,0,2,4,1]){
  const a=v.pack[i];
  touch(a.point.clone().addScaledVector(a.n,.15*a.size),'wolf:'+i);
  assert.equal(v.noticed,i);
  for(let f=0;f<10;f++)wolf.update(seconds,.05,{sunDirection:opposite});
  assert.ok(a.alert>.98);
  for(const b of v.pack)if(a!==b)assert.ok(b.alert<.14,'untouched wolf jumped up');
  for(let f=0;f<60;f++)wolf.update(seconds,.1,{sunDirection:opposite});
}
// Individual selection remains available to the next tap during a response.
assert.ok(wolf.tapIndex(0));assert.ok(wolf.tapIndex(1));assert.ok(!wolf.tapIndex(99));
for(let f=0;f<10;f++)wolf.update(seconds,.05,{sunDirection:opposite});
assert.equal(v.pack.filter(a=>a.alert>.9).length,2);
const all=fauna.animals;
for(const [index,a] of all.entries()){
  view(a.n,.93);
  touch(a.root.position.clone().addScaledVector(a.n,a.kind==='deer'?.23:.064),'wildlife:'+index);
  assert.deepEqual(all.filter(b=>b.alarm>0),[a]);
  assert.ok(a.family.members.filter(b=>Number.isFinite(b.lookAt)).length<=1);
  const start=a.n.clone();
  for(let f=0;f<30;f++)fauna.update(.04);
  assert.ok(map.metres(a.n,start)>.08,a.id+' did not move');
  for(let f=0;f<60;f++)fauna.update(.04);
  for(const b of all)b.lookAt=-Infinity;
}
assert.ok(!fauna.tapIndex(-1));
for(const [index,a] of fauna.squirrels.entries()){
  view(a.n,.86);
  const p=a.model.getWorldPosition(new T.Vector3());
  ray.setFromCamera(p.project(camera),camera);
  assert.equal(fauna.pick(ray)?.index,all.length+index);
  assert.ok(fauna.tapIndex(all.length+index));
  fauna.update(.05);assert.equal(a.state,'escape');
}
owl.update(seconds,.01,{dark:1});
const seat=new T.Vector3().fromArray(owl.state().position),normal=seat.clone().normalize();
view(normal,.86);touch(seat.addScaledVector(normal,.22),'owl:0');
for(let i=0;i<15;i++)owl.update(seconds,.05,{dark:1});
assert.equal(owl.state().phase,'launch');
for(let i=0;i<50;i++)owl.update(seconds,.05,{dark:0});
assert.equal(owl.pick(ray),null);
for(const index of [2,0,1,3,4]){
  const p=ambience.flockN[index];
  view(p.clone().normalize(),.51);
  touch(p,'goose:'+index);
  assert.equal(ambience.flockTap[index],now);
}
// Trigger ordinary local-night visit windows by clock, not review scenes.
// Tapping a visitor startles just that one. Its companion takes a separate
// beat to assess the interruption, then both can safely withdraw.
const exercised=new Set();
for(let slot=Math.floor(seconds/1380);slot<Math.floor(seconds/1380)+40&&exercised.size<3;slot++){
  const seed=(Math.imul(slot,2654435761)>>>0)/4294967296;
  const kind=seed<.61?'porch':seed<.83?'hare':'deer';
  if(exercised.has(kind))continue;
  const start=slot*1380+51+1090*seed;
  for(let j=-360;j<0;j++)wolf.update(start+j*.05,.05,{dark:0});
  for(let j=0;j<63;j++)wolf.update(start+j*.05,.05,{dark:1});
  assert.equal(v.encounter,kind);
  const who=kind==='porch'?1:0,actor=v.pack[who];
  now+=20;view(actor.n,.78);
  touch(actor.point.clone().addScaledVector(actor.n,.28*actor.size),'wolf:'+who);
  for(let j=63;j<68;j++)wolf.update(start+j*.05,.05,{dark:1});
  assert.ok(actor.jump>.4&&v.pack[1-who].jump===0,kind+' linked jumps');
  for(let j=68;j<190;j++)wolf.update(start+j*.05,.05,{dark:1});
  assert.equal(v.encounter,'den');
  exercised.add(kind);
}
assert.equal(exercised.size,3);
console.log('PASS: ordinary antipodal den, 5 posed wolves, 9 meadow animals, 4 squirrels, owl, 5 individual geese');
fauna.dispose();scenery.dispose();
