import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {Scene,Vector3,PerspectiveCamera} from 'three';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {createEncounters} from '../web/src/planet/alpine-encounters.js';
import {createAlpineFauna} from '../web/src/planet/alpine-fauna.js';
import {createAlpineTerrain} from '../web/src/planet/alpine-terrain-render.js';
import {plantPlanet} from '../web/src/planet/paper-scene.js';
import {villageSites,createTownLife} from '../web/src/planet/alpine-town-life.js';
import {travellerReserve} from '../web/src/planet/alpine-traveller.js';
import {calendarProfile} from '../web/src/planet/season-lab.js';

const A=makeAlpineAtlas(),R=A.radius,summer=calendarProfile('summer');
const v=(x,z)=>new Vector3(x,R,z).normalize();
function make(id,kind,x,z,u){
  return {id,kind,phase:x+z,r:kind==='fox'?.335:.18,u,n:v(x+u*2,z),ready:true,
    range:{samples:[v(x,z),v(x+2,z)],span:2}};
}
function setup(){
  const fox=make('oak','fox',0,0,.04),hare=make('kit','hare',0,.8,.48);
  const robin=make('pip','robin',-5,2,.48),deer=make('doe','deer',-6,-4,.36);
  const actors=[fox,hare,robin,deer],E=createEncounters(A,actors);
  let t=0;
  function tick(duration,options={}){
    for(let i=0;i<Math.round(duration*30);i++){
      t+=1/30;
      E.update(1/30,{seconds:t,season:summer,dark:.65,...options});
      for(const a of actors){
        if(!a.intent)continue;
        const step=(a.intent.mode==='track'?.6:1.4)/30/a.range.span;
        a.u+=Math.max(-step,Math.min(step,a.intent.u-a.u));
        a.n.copy(a.range.samples[0]).lerp(a.range.samples[1],a.u).normalize();
      }
    }
  }
  return {fox,hare,robin,deer,E,tick};
}
for(const interrupted of ['tap','removed','resume','weather','dog','cull']){
  const {fox,hare,E,tick}=setup();
  if(interrupted==='weather'){
    tick(6,{storm:1});assert.equal(fox.intent,null);continue;
  }
  tick(2.3);
  assert.equal(fox.quarry,hare);assert.equal(fox.intent.mode,'chase');
  assert.equal(hare.intent.mode,'bound');
  if(interrupted==='tap')hare.alarm=3;
  if(interrupted==='removed')hare.enabled=false;
  if(interrupted==='cull'){
    hare.family={culled:true};tick(.03);
    assert.ok(!fox.quarry&&!hare.intent&&!fox.intent);continue;
  }
  if(interrupted==='resume'){
    tick(.25,{seconds:86442});tick(6,{seconds:86443});
    assert.ok(!E.sighting&&!fox.quarry&&!hare.intent);continue;
  }
  if(interrupted==='dog'){
    tick(.24,{dogN:v(1,-1.1),friendN:v(1,-1.6)});
    assert.equal(fox.intent.source.kind,'dog');
    assert.ok(E.sighting);assert.ok(!fox.quarry);continue;
  }
  tick(.23);assert.ok(!fox.quarry&&!fox.intent&&!hare.intent);
}
for(const kind of ['dog','friend','person','owner','wolf']){
  const {E,deer,robin,tick}=setup();
  const pos=v(-6,-5),owner={visible:true,position:pos.clone().multiplyScalar(R)};
  tick(2.7,{people:[{index:-1,actorN:pos}],pack:[{pup:true,n:pos},{n:pos,down:1}]});
  assert.ok(!deer.intent&&!E.humanSighting);
  const opts={dog:{dogN:pos},friend:{friendN:pos.toArray()},person:{people:[{actorN:pos,index:1}]},
    owner:{owner},wolf:{pack:[{n:pos}]}}[kind];
  const before=deer.u;
  tick(.2,opts);
  assert.equal(deer.intent.source.kind,kind);
  assert.ok(!robin.intent);
  if(kind==='owner')assert.equal(E.humanSighting.id,deer.id);
  if(kind==='dog')assert.equal(E.sighting.id,deer.id);
  tick(1.4,opts);assert.ok(deer.u-before>.25);
  tick(16,opts);assert.ok(!deer.intent,'lingering visitor loops an alarm');
  tick(.25);assert.ok(!E.humanSighting&&!E.sighting);
}

// Actual summer calendar, baked terrain, garden/house/caravan exclusions, and
// production actor gait. No taps, scripted encounter or hand-positioned prey.
const scene=new Scene(),sites=villageSites(A),stops=travellerReserve(A);
const bytes=readFileSync(path.resolve(process.env.YOLKY_WEB_ROOT??'dist/web','alpine/terrain-v1.bin'));
const bake=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
const scenery=createAlpineTerrain(scene,A,{lab:true,sites,bake,exclude:(n,r)=>A.metres(n,A.nodes.home.n)<2.65+r||stops(n,r)});
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const landscape=plantPlanet(scene,A,{alpine:true,seasonPreview:true}),prior=landscape.obstacleClearance;
landscape.obstacleClearance=n=>Math.min(prior(n),scenery.obstacleClearance(n),
  ...sites.map(h=>Math.min(A.metres(h.n,n)-h.margin,...h.garden.map(g=>A.metres(g.n,n)-g.margin))));
const F=createAlpineFauna(scene,A,landscape,scenery);
let seconds=1797102000;
const update=(dt,extra={})=>F.update(dt,{seconds:seconds+=dt,season:summer,dark:.65,...extra});
update(.01);
const foxes=F.seasonal.filter(a=>a.kind==='fox');
assert.equal(foxes.length,2);
const episodes=[],ongoing=new Map(),busy=new Map();
let clearance=Infinity;
for(let i=0;i<300*20;i++){
  update(.05);
  for(const fox of foxes){
    let e=ongoing.get(fox);
    if(!fox.quarry){
      if(e){
        assert.ok(seconds-e.started<6.5);
        e.released=true;ongoing.delete(fox);
      }
      continue;
    }
    const a=fox.quarry;
    const d=A.metres(fox.n,a.n);
    clearance=Math.min(clearance,d-a.r-fox.r);
    busy.set(fox,(busy.get(fox)??0)+1);
    if(!e){
      e={id:fox.id,prey:a.id,started:seconds,foxU:fox.u,hareU:a.u,foxTravel:0,hareTravel:0,chase:0};
      ongoing.set(fox,e);episodes.push(e);
    }
    assert.equal(a.id,e.prey);assert.equal(a.intent.source,fox);assert.equal(fox.intent.source,a);
    if(fox.intent.mode==='chase'){
      assert.equal(a.intent.mode,'bound');
      e.chase++;
    }
    e.foxTravel=Math.max(e.foxTravel,Math.abs(fox.u-e.foxU)*fox.range.span);
    e.hareTravel=Math.max(e.hareTravel,Math.abs(a.u-e.hareU)*a.range.span);
  }
}
assert.ok(clearance>.045,'predator/prey overlap');
for(const fox of foxes){
  const caught=episodes.filter(e=>e.id===fox.id&&e.released&&e.chase&&e.foxTravel>.24&&e.hareTravel>.27);
  assert.ok(caught.length>0,JSON.stringify(episodes.filter(e=>e.id===fox.id)));
  assert.ok(busy.get(fox)<300*20*.2,'not enough quiet time');
}
console.log('Live encounters PASS', {episodes:episodes.length,chases:episodes.filter(e=>e.chase>0).length,clearance,
  busyPercent:[...busy.values()].map(n=>+(n/60).toFixed(1))});
// Walk a probe along the actual dog path. Townspeople use their normal
// workday routes. Turning away must invalidate the last cue immediately.
const town=createTownLife(A,sites),events={dog:new Set(),person:new Set()},noticed=new Set();
const actors=[...F.residents,...F.animals],camera=new PerspectiveCamera(46,.5,.03,200);
let testedCut=false;
for(let i=0;i<=1500;i++){
  const dogN=A.loop.read(i*A.loop.length/1500);
  town.update(.1,{seconds,civilHour:11,dogN});
  update(.1,{dogN,people:town.people});
  if(F.sighting){
    noticed.add(F.sighting.id);
    if(!testedCut){
      camera.position.copy(F.sighting.n).multiplyScalar(-R-6);camera.lookAt(0,0,0);camera.updateMatrixWorld();
      update(0,{camera,dogN,people:town.people});
      assert.equal(F.sighting,null);testedCut=true;
    }
  }
  for(const a of actors)if(a.intent?.source.guest)events[a.intent.source.kind].add(a.id);
}
assert.ok(testedCut&&events.dog.size>5&&events.person.size>2&&noticed.size>4);
console.log('Route responses PASS',{dog:events.dog.size,people:events.person.size,cues:noticed.size});
F.dispose();scenery.dispose();
