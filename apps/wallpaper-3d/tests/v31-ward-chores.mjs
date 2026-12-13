import assert from 'node:assert/strict';
import * as T from 'three';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {createSnowDay} from '../web/src/planet/snow-day.js';
import {createHome} from '../web/src/planet/snow-home.js';

// Exercise the real wallpaper loader and timers. Proof mode bypasses storage.
// Feed slots use the device's local clock, so always start outside a meal.
const map=makeAlpineAtlas(),base=new Date(2026,11,13,13,20);
const epoch=base.getTime()/1000;
const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
try {
 for(const hz of [20,30,60,120])for(const before of [true,false]){
  const scene=new T.Group(),home=createHome(scene,map,()=>{});
  // Before: worker invited at wake +1.2, wolf reaches ward threshold +2.1,
  // before LieExit ends. Reverse: wolf visit begins before any invitation.
  const saved={deadline:epoch-1,rest:4200,logs:1,wake:epoch+(before?1.2:3.2),
    nap:25,lastDrink:epoch-11,excursions:0,outingDebt:0};
  const data=new Map([['yolky.snow.household.v12',JSON.stringify(saved)]]);
  Object.defineProperty(globalThis,'localStorage',{configurable:true,
    value:{setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)}});
  const day=createSnowDay({map,landscape:{home,obstacleClearance:()=>Infinity},
    ambience:{},random:()=>.98,planner:{build:()=>null},pouncePlanner:{plan:()=>null},
    proof:false,wallpaper:true,now:()=>base,yolky:{walkingSpeed:.158,trottingSpeed:.608,
      lieDuration:k=>k==='LieExit'?1.04:1.28,headWorld(){},mouthWorld(){}}});
  let s=day.reset(),n=home.bed.clone(),dt=1/hz,ward=false,wood=false;
  for(let i=0;i<19*hz;i++){
    day.observeWolf({visible:true,targetable:true,n:home.bed});
    day.worldStep(dt,false,n,s);
    const c=day.tick(dt,s,n,map.loop);
    const left=day.currentTarget===null?Infinity:Math.abs(map.wrappedDelta(day.currentTarget,c.s));
    s=map.loop.trim(c.s+c.dir*Math.min(left,dt*c.pace));day.at(s,c.lane,n);
    day.afterPose(i/hz);
    const a=day.state();
    ward||=a.cues.visit==='ward';wood||=a.farm.mode==='wood';
    assert(!(a.cues.visit==='ward'&&
      (a.farm.mode!=='inside'||['chores','owner'].includes(a.goal))),
      'Farmer double booked: '+[hz,i/hz,a.cues.visit,a.farm.mode,a.goal,a.activity].join(' '));
  }
  if(before)assert(wood,'Invitation must reach the block');
  else assert(ward,'Wolf-first case must reach the porch');
 }
} finally {
 if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage;
}
console.log('PASS wolf ward vs household work, both orders, 20/30/60/120 Hz');
