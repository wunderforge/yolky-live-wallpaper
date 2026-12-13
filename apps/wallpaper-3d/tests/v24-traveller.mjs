import assert from 'node:assert/strict';
import * as T from 'three';
import {createAlpineTraveller,travellerReserve} from '../web/src/planet/alpine-traveller.js';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
const atlas=makeAlpineAtlas(),reserve=travellerReserve(atlas),storeMap=new Map();
const store={getItem:k=>storeMap.get(k),setItem:(k,v)=>storeMap.set(k,v)};
const instantiate=()=>createAlpineTraveller(new T.Scene(),atlas,{store});
const v=instantiate(),base=Date.parse('2026-12-13T02:00:00Z')/1000;
assert.equal(v.frame,null);assert(!v.root.visible);
assert.equal(v.clearance(atlas.nodes.home.n),Infinity);
const clock=new Intl.DateTimeFormat('en-AU',{timeZone:'Australia/Melbourne',hour:'2-digit',hourCycle:'h23'});
for(const t of [base,Date.parse('2026-04-05T00:00:00Z')/1000,Date.parse('2026-10-04T00:00:00Z')/1000]){
  for(const kind of ['camp','market','home','herbs','workshop','store','road']){
    const seconds=v.proofSeconds(kind,t);
    v.update(0,{seconds});
    const st=v.state();
    assert.equal(st.kind,kind);assert.deepEqual(JSON.parse(JSON.stringify(st)),st);
    assert.equal(!!v.frame,kind==='home');
    assert(v.look().every(Number.isFinite));
    if(kind!=='road')assert(reserve(v.cartN,.01),kind+' missed cart bay');
    if(kind==='camp'){
      assert(st.fire&&st.action==='warm');
      const horse=v.root.getObjectByName('Bay pony and blanket').parent;
      const shaft=v.horseN.clone().sub(v.cartN).normalize();
      assert(new T.Vector3(0,0,1).applyQuaternion(horse.quaternion).dot(shaft)>.99,'pony facing across shafts');
    }
    if(kind==='home')assert([12,13].includes(Number(clock.format(new Date(seconds*1000)))));
  }
}
const home=v.proofSeconds('home',base);
v.update(0,{seconds:home-18});assert(!v.frame);
v.update(0,{seconds:home});assert(v.frame.ready);
assert(v.frame.play(0));assert(v.frame.acceptTrade());assert(!v.frame.acceptTrade());
let maxTravel=0,minSpacing=Infinity;
const start=v.dogN.clone();
for(let i=1;i<=345;i++){
  v.update(.05,{seconds:home+i*.05});
  maxTravel=Math.max(maxTravel,atlas.metres(start,v.dogN));
  minSpacing=Math.min(minSpacing,atlas.metres(v.actorN,v.dogN));
}
assert(v.frame.played&&!v.frame.play(0));assert(maxTravel>3.95);assert(minSpacing>.62);
const cold=instantiate();cold.update(0,{seconds:home+210});
assert(cold.frame.played&&cold.frame.tradeDone&&!cold.frame.acceptTrade()&&!cold.frame.play(0));
assert.equal(storeMap.size,2);
v.update(0,{seconds:home+883});assert(v.frame);
v.update(1.1,{seconds:home+884.1});assert(!v.frame);
const next=cold.proofSeconds('home',home+3*86400);
assert(Math.abs(next-home-3*86400)<1700);
cold.update(0,{seconds:next+430});assert(!cold.frame.played&&!cold.frame.tradeDone);
assert(!cold.frame.ready&&!cold.frame.acceptTrade());assert(cold.frame.requestTrade());
for(let i=1;i<=120;i++)cold.update(.05,{seconds:next+430+i*.05});
assert(cold.frame.ready&&cold.frame.acceptTrade());
const late=instantiate();late.update(0,{seconds:next+450});
assert(!late.frame.played&&late.frame.tradeDone&&late.frame.play(0));
assert.equal(storeMap.size,2,'no growing travel log');

// Examine every journey in a complete three-day calendar, not just the
// preview. Coarse scan brackets real-time segments for a finer replay.
const seed=home-24*3600-13*3600;
const trips=new Set(),legs=new Map();
let herb=0,fire=0,travel=0,playable=0;
for(let i=0;i<3*86400;i+=5){
  const t=seed+i;
  v.update(5,{seconds:t});
  const st=v.state();
  if(st.kind==='road'){travel+=5;if(!legs.has(st.site))legs.set(st.site,t);}
  if(st.kind==='home'){trips.add(st.trip);playable+=5;}
  if(st.kind==='herbs')herb++;
  if(st.fire)fire++;
}
assert.equal(trips.size,1);assert.equal(playable,900);assert(herb>0&&fire>0);
assert.equal(legs.size,10);assert(travel>150);
let step=0,worstCart=Infinity,closestDog=Infinity,deckSamples=0;
for(const t of legs.values()){
  const prior=v.cartN.clone();
  for(let i=-55;i<=1400;i++){
    v.update(.05,{seconds:t+i*.05});const st=v.state();
    if(i>-55)step=Math.max(step,atlas.metres(v.cartN,prior));
    prior.copy(v.cartN);
    worstCart=Math.min(worstCart,atlas.metres(v.horseN,v.cartN));
    closestDog=Math.min(closestDog,atlas.metres(v.dogN,v.actorN));
    if(Math.abs(atlas.wrappedDelta(st.s,atlas.bridge))<atlas.span){
      assert(Math.abs(st.lane)<.003);deckSamples++;
    }
    if(i>50&&st.kind!=='road')break;
  }
}
assert(step<.063);assert(worstCart>.68);assert(closestDog>.4);assert(deckSamples>0);
const camera=new T.PerspectiveCamera(50,.54,.1,120);
camera.position.copy(v.cartN).multiplyScalar(-28);camera.lookAt(0,0,0);camera.updateMatrixWorld();
assert(!v.cull(camera));camera.position.negate();camera.lookAt(0,0,0);camera.updateMatrixWorld();
assert(v.cull(camera));
console.log('PASS traveller',{playable,travel,legs:[...legs.keys()],maxTravel,minSpacing,closestDog,step,worstCart,deckSamples});
