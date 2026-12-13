// Production SnowDay with a fixed clock, controlled locomotion stand-in and the real map/clearance.
// Character pose/velocity dimensions are checked separately by the WebGL gate.
import assert from 'node:assert/strict';
import * as T from 'three';
import * as chart from '../public/map-review/map.mjs';
import {makeSphereMap} from '../web/src/planet/sphere-map.js';
import {plantPlanet} from '../web/src/planet/paper-scene.js';
import {createWildlife} from '../web/src/planet/snow-wildlife.js';
import {createSnowDay} from '../web/src/planet/snow-day.js';
import {createDetourPlanner} from '../web/src/planet/snow-roam.js';
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const scene=new T.Scene(),camera=new T.PerspectiveCamera(),map=makeSphereMap(chart),landscape=plantPlanet(scene,map);
const w=createWildlife(scene,{map,landscape,camera}),home=landscape.home;
delete globalThis.document;
const sites=new Set(),epochs=[729,19285,803860,43];
function play(seed,sparse,kind=''){
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 let ms=+new Date(2026,11,17,6,57),clock=0;
 const now=()=>new Date(ms),day=createSnowDay({map,landscape,ambience:{wildlife:w,interests:w.interests},
   planner:createDetourPlanner(map,n=>Math.min(landscape.obstacleClearance(n),w.clearance(n))),
   pouncePlanner:{plan:()=>null},pounceDistance:.68,
   yolky:{walkingSpeed:.405,trottingSpeed:.97,lieDuration:key=>key==='LieExit'?1.04:1.28,
     headWorld(){},mouthWorld(){}},proof:false,wallpaper:false,random,now});
 let s=day.reset(kind),n=map.loop.read(s,new T.Vector3()),step=day.step;
 day.tick(0,s,n);day.updateCompanionPose(n,s);
 const stats={seconds:0,quiet:0,sleep:0,yard:0,far:0,field:0,meals:0,rests:0,glances:0,atOpeningFar:0,atOpeningQuiet:0};
 const dt=1/20;
 let number=0,fieldTime=0;
 for(let j=0;j<(kind?1:sparse?64:1);j++){
   if(sparse&&j)ms+=Math.round(1000*(240+random()*1140));
   const duration=kind?65:sparse?5+Math.floor(14*random()):1900;
   for(let k=0;k<duration/dt;k++){
     ms+=dt*1000;clock+=dt;
     day.worldStep(dt,false,n,s,false);
     const c=day.tick(dt,s,n);
     const d=map.metres(n,home.bed),quiet=day.step==='sleep'||day.step==='window-watch'||day.step==='field-rest';
     if(k===0){stats.glances++;if(d>2.2)stats.atOpeningFar++;if(quiet)stats.atOpeningQuiet++;}
     stats.seconds+=dt;if(d>2.2)stats.far+=dt;
     if(d<1.0)stats.yard+=dt;
     if(quiet)stats.quiet+=dt;
     if(day.step==='field-rest'){
       if(step!==day.step)stats.rests++;
       sites.add(s.toFixed(2));fieldTime+=dt;stats.field+=dt;
       assert.ok(d>4&&fieldTime<18.15);
       if(step===day.step){assert.equal(c.mood.lie,'LieIdle');assert.equal(c.pace,0);}
       assert.ok(map.waterClearance(n)>.45&&landscape.obstacleClearance(n)>.45&&w.clearance(n)>.42);
       if(kind==='ramble'&&fieldTime>1&&number===0){
         day.startWake();assert.equal(day.step,'field-rise');number++;
       }
     }else fieldTime=0;
     if(day.step==='sleep'){stats.sleep+=dt;assert.ok(d<.01,'outside overnight');}
     if(day.step==='eat'){assert.ok(d<.87,'meal away from bowl');if(step!==day.step)stats.meals++;}
     if(c.signal)day.finishSignal();
     step=day.step;
     const gap=day.currentTarget==null?Infinity:Math.abs(map.wrappedDelta(day.currentTarget,s));
     const next=map.loop.trim(c.s+c.dir*Math.min(gap,c.pace*dt));
     const trial=day.at(next,c.lane,new T.Vector3()),friend=day.friendFrame;
     if(!friend?.visible||map.metres(trial,friend.n)>.756||map.metres(trial,friend.n)>=map.metres(n,friend.n)){
       s=next;n.copy(trial);
     }
     assert.ok(Number.isFinite(s));
   }
 }
 if(kind){assert.ok(number===1&&stats.rests===1&&stats.sleep>1);return;}
 return stats;
}
play(47,false,'ramble');
for(const sparse of [false,true]){
 const all=epochs.map(seed=>play(seed,sparse));
 const total=k=>all.reduce((sum,v)=>sum+v[k],0), ratio=k=>+(total(k)/total('seconds')).toFixed(3);
 console.log({sparse,seconds:Math.round(total('seconds')),quiet:ratio('quiet'),sleep:ratio('sleep'),far:ratio('far'),field:ratio('field'),meals:total('meals'),rests:total('rests'),sites:[...sites],openings:total('glances'),alreadyFar:total('atOpeningFar'),openingQuiet:total('atOpeningQuiet')});
 assert.ok(total('rests')>3&&total('meals')>=4&&ratio('far')>.14);
 assert.ok(ratio('quiet')>.4&&ratio('quiet')<.67);
 if(sparse)assert.ok(total('atOpeningFar')>total('glances')*.12);
}
assert.ok(sites.size>=3);

