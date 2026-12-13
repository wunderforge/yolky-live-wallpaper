import assert from 'node:assert/strict';
import * as T from 'three';
import {createAlpineTraveller} from '../web/src/planet/alpine-traveller.js';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
const atlas=makeAlpineAtlas(),scene=new T.Scene(),v=createAlpineTraveller(scene,atlas);
const obj=name=>scene.getObjectByName(name);
const traveller=obj('The apothecary'),tent=obj('Ochre ridge tent'),sticks=obj('Gathered windfall');
const water=obj('Quenching the embers'),fire=v.campfire;
const base=1797127200,from=name=>v.proofSeconds('camp-'+name,base);
function sample(seconds,step=0,snow=0){
 v.update(step,{seconds,weather:{snow}});return v.state();
}
let maxStep=0,maxAngle=0,maxFlame=0,minDog=Infinity,minHearth=Infinity,maxLoad=0;
const campSites=new Set();
function check(seconds,frames,hz=30){
 let prev,orient,pt;
 for(let i=0;i<=frames;i++){
  const st=sample(seconds+i/hz,1/hz);
  const c=st.camp;
  if(c){
   campSites.add(st.site);
   if(c.tent>.99)assert.ok(tent.visible);
   assert.equal(traveller.visible,!c.sheltered);
   assert.equal(fire.lit(),c.heat>=.13);
   if(c.sheltered){
     assert.equal(c.heat,0);
     assert.equal(v.tapIndex('traveller'),false);
   }
   if(c.heat>0){
     assert(c.ring===1&&c.tent===1);
     minHearth=Math.min(minHearth,tent.position.distanceTo(fire.root.position));
   }
   if(c.water===1)assert.ok(water.visible);
   if(c.bundle>.98)assert.ok(sticks.visible);
   if(prev){
    const df=Math.abs(c.heat-prev.heat);
    maxFlame=Math.max(maxFlame,df*hz);
    const stride=pt.distanceTo(traveller.position),angle=orient.angleTo(traveller.quaternion);
    maxStep=Math.max(maxStep,stride*hz);
    if(traveller.visible&&!prev.sheltered)maxAngle=Math.max(maxAngle,angle*hz);
    assert(stride*hz<1.56,[st.action,st.site,st.age,stride*hz]);
    assert(df*hz<1.6,[st.action,st.site,st.age,df*hz]);
   }
   pt=traveller.position.clone();orient=traveller.quaternion.clone();
   minDog=Math.min(minDog,atlas.metres(v.actorN,v.dogN));
   maxLoad=Math.max(maxLoad,c.load);
  }else{
    assert(!tent.visible&&!sticks.visible&&!water.visible&&!fire.root.visible&&!fire.lit());
  }
  prev=c;
 }
}
for(const hz of [20,30,60,120]){
 check(from('setup')-1,25*hz,hz);check(from('tend')-2,16*hz,hz);check(from('pack')-2,22*hz,hz);
}
const setup=from('setup'),tend=from('tend'),pack=from('pack');
assert.equal(sample(setup+7.7).camp.tent,1);
assert(sample(setup+7.7).lane>0,'leave the whole negative verge for the deer');
assert.equal(sample(setup+12).action,'gatherBranches');
assert.equal(sample(setup+14.3).action,'carryBranches');
assert.equal(sample(setup+17).action,'stack');
assert.equal(sample(setup+18.6).action,'ignite');
assert.equal(sample(setup+18.9).camp.heat,0);
assert(sample(setup+22).camp.heat>.90);
assert(sample(tend).camp.heat<.5);
assert(sample(tend+9).camp.heat<.5);
assert(sample(tend+12).camp.heat>.95);
assert.equal(sample(pack+5).action,'douse');
assert.equal(sample(pack+6).camp.heat,0);
assert.equal(sample(pack+12).action,'packTent');
assert.equal(sample(pack+14).camp.tent,0);
assert.equal(sample(pack+19).kind,'road');
const step=120;
let lastName='',arrivals=0;
for(let i=0;i<3*86400;i+=step){
 const t=setup-5+i,st=sample(t);
 if(st.kind==='camp'&&st.site!==lastName){
   arrivals++;lastName=st.site;const start=t-st.age;
   check(start-.5,750);
   const approx=Math.floor((start+39600)/86400)*86400-39600;
   const sleep=approx+23*3600,morning=approx+86400+6.8*3600;
   check(sleep-13,450);check(sleep+3599,90);check(morning-1,750);
   assert(sample(sleep+1).camp.sheltered);
   assert.equal(sample(morning+2).camp.heat,0);
   assert(sample(morning+24).camp.heat>.9);
 }
}
assert.equal(arrivals,3);assert.equal(campSites.size,3);
for(const day of ['2026-04-05T02:40:00+11:00','2026-10-04T01:59:59+10:00']){
 const t=Date.parse(day)/1000;
 for(const when of [t-2,t,t+3600]){
   const state=sample(when);assert(state.camp.sheltered&&!state.fire);
 }
}
const parked=sample(setup+24).camp;
sample(pack+30);v.reset();
assert.deepEqual(sample(setup+24).camp,parked);
assert(sample(setup+24,0,1).camp.heat<parked.heat);
assert(maxAngle<4.6,'no hairpin heading snaps');
assert(minDog>.39&&minHearth>1.2&&maxLoad>=10);
console.log('PASS camp progression, nights, DST, cold starts, weather, disabled taps, 20–120 Hz',{campSites,maxStep,maxAngle,maxFlame,minDog,minHearth,maxLoad});
