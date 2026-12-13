import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera,Vector3 as V} from 'three';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {createAlpineTerrain} from '../web/src/planet/alpine-terrain-render.js';
import {createAlpineFauna} from '../web/src/planet/alpine-fauna.js';
import {createWildlife} from '../web/src/planet/snow-wildlife.js';
import {villageSites} from '../web/src/planet/alpine-town-life.js';
import {plantPlanet} from '../web/src/planet/paper-scene.js';

const scene=new Scene(),A=makeAlpineAtlas(),terrain=createAlpineTerrain(scene,A,{sites:villageSites(A)});
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const land=plantPlanet(scene,A,{alpine:true});delete globalThis.document;
const prior=land.obstacleClearance;
land.obstacleClearance=n=>Math.min(prior(n),terrain.obstacleClearance(n));
const W=createWildlife(scene,{map:A,landscape:land});
const F=createAlpineFauna(scene,A,land,terrain);
assert.equal(W.grazers.length,0);assert.equal(W.visitors.houseFox,null);
for(let i=0;i<1500;i++)W.visitors.tick(.1,'inside');
assert.equal(W.visitors.young.root.visible,false);
assert.equal(W.visitors.state().visits,0);
for(const family of W.visitors.species){
  for(const a of family.animals)assert.ok(A.metres(a.n,A.nodes.home.n)>5);
}
const herd=F.animals.filter(a=>a.kind==='deer');
assert.equal(herd.length,5);assert.equal(F.squirrels.length,4);
for(const a of herd){
  assert.equal(a.family,herd[0].family);
  for(const n of a.range.samples){
    assert.ok(A.metres(A.toN([105,-6]),n)>3.1,'bear valley');
    assert.ok(A.metres(A.nodes.home.n,n)>15);
    assert.ok(land.obstacleClearance(n)>a.r);
  }
}
const families=new Set(F.animals.filter(a=>a.kind==='hare').map(a=>a.family));
assert.equal(families.size,2);
for(const family of families)assert.equal(family.members.length,2);
const walker={index:0,actorN:A.loop.read(68.46)},people=[walker];
let alarmed=new Set(),observed=new Set(),nearest=Infinity,diameter=0,start=A.metres(herd[0].n,walker.actorN);
for(let i=0;i<900;i++){
  F.update(1/30,{seconds:i/30,people});
  for(const member of herd){
    if(member.state==='flee')alarmed.add(member.id);
    for(const b of herd)if(b!==member){
      const separation=A.metres(member.n,b.n);
      nearest=Math.min(nearest,separation);diameter=Math.max(diameter,separation);
    }
    if(i>120)assert.equal(member.state,'watch','linger: no repeated runs');
  }
  for(const a of F.squirrels)observed.add(a.state);
}
assert.equal(alarmed.size,5);
assert.ok(nearest>.9&&diameter<5.6);
assert.ok(A.metres(herd[0].n,walker.actorN)>start+1.75);
for(const phase of ['forage','climb','peek','descend'])assert.ok(observed.has(phase));
walker.index=-1;
for(let i=0;i<300;i++)F.update(1/30,{seconds:30+i/30,people});
assert.ok(herd.some(a=>a.state!=='watch'));
const squirrel=F.squirrels[1],camera=new PerspectiveCamera(42,.5,.03,190);
assert.ok(F.tap(squirrel.n));F.update(.05);assert.equal(squirrel.state,'escape');
camera.position.copy(squirrel.n).multiplyScalar(-25);camera.lookAt(new V());camera.updateMatrixWorld(true);
const frozen=squirrel.casts;
for(let i=0;i<120;i++)F.update(.033,{camera});
assert.equal(squirrel.casts,frozen);assert.equal(squirrel.root.visible,false);
console.log({nearest,diameter,alarmed:[...alarmed],observed:[...observed],castsWhileHidden:squirrel.casts-frozen});
