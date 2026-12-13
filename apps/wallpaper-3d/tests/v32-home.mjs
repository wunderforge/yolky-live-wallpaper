import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {plantPlanet} from '../web/src/planet/paper-scene.js';
import {createAlpineTerrain} from '../web/src/planet/alpine-terrain-render.js';
import {villageSites} from '../web/src/planet/alpine-town-life.js';
import {travellerReserve} from '../web/src/planet/alpine-traveller.js';
import {createSnowDay} from '../web/src/planet/snow-day.js';
import {seasonLabProfile,calendarProfile} from '../web/src/planet/season-lab.js';
import {createHearth} from '../web/src/planet/hearth-life.js';

const map=makeAlpineAtlas(),scene=new T.Scene(),sites=villageSites(map),stops=travellerReserve(map);
const bake=readFileSync(new URL('../public/alpine/terrain-v1.bin',import.meta.url)).buffer;
const scenery=createAlpineTerrain(scene,map,{sites,lab:true,bake,exclude:(n,r)=>map.metres(n,map.nodes.home.n)<2.65+r||stops(n,r)});
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const landscape=plantPlanet(scene,map,{alpine:true,seasonPreview:true}),prior=landscape.obstacleClearance;
landscape.obstacleClearance=n=>Math.min(prior(n),scenery.obstacleClearance(n),...sites.map(h=>map.metres(h.n,n)-h.margin));
delete globalThis.document;
const now=new Date(2026,11,15,13,20),summer=seasonLabProfile('summer',+now),winter=seasonLabProfile('winter',+now);
function start({hz=30,proof=true,season=summer,kind='',overrides={}}={}){
 const day=createSnowDay({map,landscape,trees:scenery.trees,ambience:{},planner:{build:()=>null},
   pouncePlanner:{plan:()=>null},proof,random:()=>.5,now:()=>now,seasonPreview:true,wallpaper:true,
   yolky:{walkingSpeed:.158,trottingSpeed:.608,lieDuration:k=>k==='LieExit'?1.04:1.28,headWorld(){},mouthWorld(){}},
   ...overrides});
 assert(day.setSeason(season));
 let s=day.reset(kind),n=map.loop.read(s,new T.Vector3()),time=0;
 const dt=1/hz,home=landscape.home;
 function run(frozen=false){
   day.worldStep(dt,frozen,n,s);
   if(!frozen){
     const c=day.tick(dt,s,n,map.loop);
     if(c.signal)day.finishSignal();
     const left=day.currentTarget==null?Infinity:Math.abs(map.wrappedDelta(day.currentTarget,c.s));
     s=map.loop.trim(c.s+c.dir*Math.min(left,dt*c.pace));day.at(s,c.lane,n);
   }
   time+=dt;day.afterPose(time);home.updateFire(time,day.fireLevel);
   const state=day.state();
   assert(n.lengthSq()>.99);
   if(state.season==='summer'){
     assert.equal(day.fireLevel,0);assert.equal(state.hearth.heat,0);assert.equal(state.hearth.fuel,0);
     assert(!home.campfire.lit()&&!home.campfire.flame.visible);
     assert.equal(state.hearth.cue,'none');assert.equal(state.hearth.activity,'none');
   }
   return state;
 }
 return {day,run,n};
}

// No reads OR writes from the manual seasonal laboratory, even in the real
// wallpaper code path. The date switch cannot reset a nap or age a journey.
const priorStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
try{
 let io=0;
 Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){io++;return null;}});
 const {day,run}=start({proof:false,season:null});
 const original=day.fireLevel;assert(original>.7);
 for(let i=0;i<8;i++){
   for(const name of ['summer','winter','spring','autumn']){
     const before=day.state(),seconds=day.wallSeconds;
     assert(day.setSeason(seasonLabProfile(name,+now)));
     assert.equal(day.wallSeconds,seconds);assert.equal(day.step,before.activity);
     assert.equal(day.state().hearth.wood,before.hearth.wood);
     assert.equal(day.state().napRemaining,before.napRemaining);
     if(name==='summer')assert.equal(day.fireLevel,0);
     else if(name==='spring')assert(day.fireLevel>0&&day.fireLevel<=.7);
     else assert(day.fireLevel>.7);
     run();
   }
 }
 assert.equal(day.setSeason({name:'bogus'}),false);assert.equal(day.state().season,'autumn');
 assert(day.setSeason(null));assert.equal(day.state().season,null);
 assert.equal(io,0);
}finally{
 if(priorStorage)Object.defineProperty(globalThis,'localStorage',priorStorage);else delete globalThis.localStorage;
}

for(const hz of [20,60,120]){
 const {day,run,n}=start({hz});
 let settled=0,read=false,returned=false;
 for(let i=0;i<75*hz;i++){
   const st=run();
   assert.notEqual(st.farm.mode,'wood');
   if(st.hearth.ownerActivity==='read')read=true;
   if(st.byTrees&&st.activity==='field-rest'){
     assert(st.homeDistance>2&&day.cmd.pace===0);
     assert(scenery.trees.some(tree=>tree.n===day.cmd.target&&map.metres(n,tree.n)<1.36));
     assert(landscape.obstacleClearance(n)>.49&&map.waterClearance(n)>.47);
     settled++;
     if(settled===hz&&hz===60){
       const here=n.clone();
       day.setSeason(winter);run(true);
       assert(n.equals(here));assert.equal(day.step,'field-rest');
       day.setSeason(summer);assert(day.callYolkyHome(map.loop,n));assert.equal(day.step,'field-rise');
     }
   }
   if(settled&&st.sleeping&&st.homeDistance<.04)returned=true;
 }
 assert(read&&returned&&settled>=hz,JSON.stringify({hz,read,returned,settled}));
 const seen=day.rhythm.second;
 day.skipRest(8600);
 for(let i=0;i<hz*40;i++){
   const st=run();assert.notEqual(st.farm.mode,'wood');assert.notEqual(st.cues.visit,'tend');
   assert(day.rhythm.second-seen<=42,'preview clock must not jump on resume');
 }
 console.log({hz,restSeconds:settled/hz,read,returned});
}

// The tree line is a choice, not a scripted warp. Darkness, blocked
// clearings and missing props all fall back to another safe activity.
for(const [label,opts] of [
 ['night',{season:{...summer,second:summer.second+9*3600}}],
 ['no trees',{overrides:{trees:[]}}],
 ['unsafe',{overrides:{landscape:{...landscape,obstacleClearance:()=>0}}}]
]){
 const {day,run}=start({...opts,kind:'ramble'});
 for(let i=0;i<40*30;i++)assert(!run().byTrees,label);
 if(label==='night')assert(day.dark>.9);
}

// Mid-trip changes may finish the original movement, never ignite a cold
// summer hearth or strand the worker outside.
for(const at of [4.5,8.5,12.9]){
 const {day,run}=start({season:winter,kind:'chores'});
 for(let i=0;i<30*19;i++){
   if(i===Math.round(at*30))day.setSeason(summer);
   run();
 }
 assert.equal(day.state().farm.mode,'inside');assert.equal(day.state().hearth.wood,2);
 assert.equal(day.fireLevel,0);
}
// Unlike manual previews, installed calendar mode must preserve real saves
// and the actual Melbourne day/night clock, even across a season boundary.
try{
 const store=new Map();
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}});
 const {day,run}=start({proof:false,season:calendarProfile('summer'),overrides:{seasonPreview:false}});
 run();assert(store.has('yolky.snow.household.v12'));
 assert.equal(day.rhythm.second,Math.floor(+now/1000));
 assert.equal(day.setSeason(winter),false);assert.equal(day.setSeason(null),false);
 assert.equal(day.setSeason({...calendarProfile('winter'),second:0}),false);
 const saved=Array.from(store),prev=day.state(),stamp=day.wallSeconds;
 assert(day.setSeason(calendarProfile('winter')));
 assert.equal(day.wallSeconds,stamp);assert.equal(day.state().napRemaining,prev.napRemaining);
 assert.equal(day.rhythm.second,Math.floor(stamp));assert.deepEqual(Array.from(store),saved);
 assert.equal(day.state().season,'winter');assert(day.fireLevel>0);
}finally{
 if(priorStorage)Object.defineProperty(globalThis,'localStorage',priorStorage);else delete globalThis.localStorage;
}
const fire=createHearth({random:()=>.5});
fire.tick(0);fire.tick(10000,{farmerAvailable:true});assert(fire.start('tend'));
fire.setDemand(0);assert(!fire.finish('tend'));assert.equal(fire.tick(15000).wood,1);
fire.setDemand(1);assert.equal(fire.tick(15001,{farmerAvailable:true}).activity,'tend');
assert(fire.start('tend'));assert(fire.finish('tend'));assert(fire.tick(15004).heat>.75);
console.log('PASS four-season household, near-tree stop, recall, warm reading, cold hearth, paused deliveries and store isolation');
