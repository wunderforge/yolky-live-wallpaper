import assert from 'node:assert/strict';
import * as T from 'three';
import {createHearth} from '../web/src/planet/hearth-life.js';
import {woodRound as round} from '../web/src/planet/snow-household.js';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {createHome} from '../web/src/planet/snow-home.js';
import {createSnowDay} from '../web/src/planet/snow-day.js';

const random=()=>.5;
const stored=new Map(),store={setItem:(k,v)=>stored.set(k,v),getItem:k=>stored.get(k)};
const hearth=createHearth({random,store});
hearth.tick(100);
assert.equal(hearth.split(),false,'hot fire: replenish dry pile but leave burning logs alone');
assert.equal(hearth.tick(101).wood,2);
assert.equal(hearth.finish('tend'),false);
assert.equal(hearth.tick(8900).flame,0);
assert(hearth.split());
assert.equal(hearth.tick(8901).wood,2);
const reboot=createHearth({random,store});
assert.equal(reboot.tick(8901).fuel,0,'interruption before placement must not light the fire');
assert.equal(reboot.finish('tend'),false);
assert(hearth.finish('tend'));
assert.equal(hearth.tick(8901).wood,1);
assert(!hearth.finish('tend'));
assert.equal(hearth.tick(8901).flame,0);
assert(hearth.tick(8903).flame>.83);
hearth.tick(16000,{farmerAvailable:true});
assert(hearth.start('tend'));
assert(hearth.finish('tend'));
assert.equal(hearth.tick(26000,{farmerAvailable:true}).activity,'gather');
assert(hearth.start('gather'));assert(hearth.split());
assert.equal(hearth.tick(26001).wood,2);
assert(hearth.finish('tend'));assert.equal(hearth.tick(26001).wood,1);

const map=makeAlpineAtlas(),scene=new T.Group(),home=createHome(scene,map,()=>{});
const base=Date.parse('2026-12-13T14:00:00+11:00');
const day=createSnowDay({map,landscape:{home,obstacleClearance:()=>Infinity},ambience:{},
  planner:{build:()=>null},pouncePlanner:{plan:()=>null},proof:true,now:()=>new Date(base),
  yolky:{walkingSpeed:.158,trottingSpeed:.608,lieDuration:k=>k==='LieExit'?1.04:1.28,headWorld(){},mouthWorld(){}}});
const bundle=scene.getObjectByName('Three sticks for the stove');
for(const hz of [20,30,60,120]){
 let s=day.reset('chores'),n=home.bed.clone(),dt=1/hz;
 let last=null,head=null,before=null,changes=0,paused=0,frames=0,previousChips=false,chipEvents=0,work=false;
 let maxStep=0,maxTurn=0,lastWood=null,maxWood=0;
 const positions=new Set(),ring=home.campfire.root.position;
 for(let i=0;i<20*hz;i++){
   const frozen=i>=Math.floor(12.8*hz)&&i<Math.floor(13.8*hz);
   day.worldStep(dt,frozen,n,s);
   if(!frozen){
     const c=day.tick(dt,s,n,map.loop);
     const left=day.currentTarget===null?Infinity:Math.abs(map.wrappedDelta(day.currentTarget,c.s));
     s=map.loop.trim(c.s+c.dir*Math.min(left,dt*c.pace));day.at(s,c.lane,n);
   }
   day.afterPose(i/hz);
   home.updateFire(i/hz,day.fireLevel);
   const st=day.state(),h=st.hearth,actor=home.owner,t=st.farm.modeTime;
   if(st.farm.mode==='wood')positions.add(h.ownerActivity);
   if(frozen){assert.equal(h.fuel,0);paused++;}
   if(actor.visible&&last){
     maxStep=Math.max(maxStep,last.distanceTo(actor.position));
     maxTurn=Math.max(maxTurn,head.angleTo(actor.quaternion));
   }
   last=actor.visible?actor.position.clone():null;head=actor.quaternion.clone();
   if(bundle.visible&&lastWood)maxWood=Math.max(maxWood,bundle.position.distanceTo(lastWood));
   lastWood=bundle.visible?bundle.position.clone():null;
   if(actor.visible&&actor.userData.inDoorway&&t>round.leave)assert(!bundle.visible,'never carry wood inside');
   if(t>round.leave&&t<round.deposit&&actor.visible){assert(bundle.visible);frames++;}
   const tool=scene.getObjectByName('Splitting maul'),chips=!!scene.getObjectByName('Flying pine chips')?.visible;
   if(tool?.visible)work=true;
   if(chips&&!previousChips)chipEvents++;previousChips=chips;
   if(before!==null&&h.fuel>before+.45){
     assert.equal(h.ownerActivity,'tend');assert(actor.visible);
     assert(t>=round.deposit&&t<round.deposit+dt+.001);
     assert.equal(h.wood,1);
     assert(bundle.visible&&bundle.position.distanceTo(ring)<.13,'split pine must land on the ring before the fire changes');
     changes++;
   }
   before=h.fuel;
 }
 assert.deepEqual([...positions],['to-block','split','lift','carry','tend','return']);
 assert(work&&frames>hz*3&&paused>0);assert.equal(changes,1);assert.equal(chipEvents,2);
 assert.equal(day.state().farm.mode,'inside');assert(!home.owner.visible&&!bundle.visible);
 assert(day.fireLevel>.8);assert(maxStep<.055);assert(maxTurn<.65);assert(maxWood<.06);
 console.log({hz,changes,chipEvents,maxStep,maxTurn,maxWood});
}
// A hot fire needs no extra stick. Keep both the prop and the hands at
// the stack, then return empty. No props survive into another excursion.
for(let i=0;i<15*30;i++){
 const t=i/30;home.update({ownerMode:'wood',ownerTime:t,clock:t,carryBundle:false});
 if(t>round.leave)assert(!bundle.visible);
}
home.update({ownerMode:'inside'});assert(!bundle.visible);
console.log('PASS outdoor splitting, hot stock, interrupted handoff, low fire, one visible relight, empty-handed return');
