import assert from 'node:assert/strict';
import * as T from 'three';
import {createSnowPerformance} from '../web/src/render/snow-performance.js';
import {createSnowAmbience} from '../web/src/planet/snow-ambience.js';

// Drive the real governor with a deterministic wall clock; never conflate
// the simulation's clamped timestep with the actual time between submissions.
const realClock=globalThis.performance;
let now=0;
const renderer={info:{autoReset:true,render:{calls:41,triangles:132463},reset(){}},domElement:{width:678,height:1428}};
const perf=createSnowPerformance({renderer,quality:'snowWall'});
function drive(hz,seconds,sleep=false,interacting=false){
 let draws=0;
 for(let i=0;i<Math.round(seconds*hz);i++){
  now+=1000/hz;
  if(!perf.shouldDraw(Math.min(.05,1/hz),sleep,interacting))continue;
  perf.begin();perf.end();draws++;
 }
 return draws;
}
try{
 globalThis.performance={now:()=>now};
 for(const hz of [30,60,90,120]){
  assert.equal(drive(hz,6),180);
  assert.equal(perf.snowBudget,1);
 }
 assert.equal(drive(60,6,true),120);
 assert.equal(perf.snowBudget,1);
 drive(20,1.7);
 assert.equal(perf.snowBudget,1);
 now+=3600000; // An hour hidden cannot count as pressure.
 drive(20,1.7);
 assert.equal(perf.snowBudget,1);
 drive(20,2);
 assert.equal(perf.snowBudget,.5);
 const pressure=perf.snapshot();
 assert.equal(pressure.target,30);
 assert.deepEqual(pressure.drawingBuffer,[678,1428]);
 drive(60,4);
 assert.equal(perf.snowBudget,.5);
 drive(60,3);
 assert.equal(perf.snowBudget,1);
 drive(12,4,true);
 assert.equal(perf.snowBudget,.5);
 assert.equal(drive(120,1/120,true,true),1,'tap must draw immediately');
 assert.equal(perf.snapshot().target,30);
 drive(120,7,false,true);
 assert.equal(perf.snowBudget,1);
 for(let i=0;i<120;i++){now+=60;perf.begin();perf.end();}
 assert.equal(perf.snowBudget,1,'unscheduled proof draws must not influence quality');
 perf.dispose();assert.equal(renderer.info.autoReset,true);
}finally{globalThis.performance=realClock;}

const oldDocument=globalThis.document;
try{
 const context={createRadialGradient:()=>({addColorStop(){}}),fillRect(){}};
 globalThis.document={createElement:()=>({getContext:()=>context})};
 const scene=new T.Scene(),air=createSnowAmbience(scene,'snowWall');
 const snow=scene.children[0].children.find(o=>o.isPoints);
 const geo=snow.geometry,extra=snow.material.uniforms.extra;
 assert.equal(geo.drawRange.count,264);
 for(let i=1;i<=30;i++)air.update(i/30,false,{snowBudget:.5});
 assert.ok(extra.value<.001);
 air.update(1.1,false,{snowBudget:.5});
 assert.equal(geo.drawRange.count,132);
 const lat=Array.from({length:132},(_,i)=>geo.attributes.position.getY(i));
 assert.ok(Math.max(...lat)>1.4&&Math.min(...lat)<-1.4);
 air.update(1.15,false,{snowBudget:1});
 assert.ok(extra.value>0&&extra.value<.1);
 for(let i=1;i<=30;i++)air.update(1.15+i/30);
 assert.equal(extra.value,1);assert.equal(geo.drawRange.count,264);
 for(const t of [124.99,125,125.01,3600*24*30]){
  const stats=air.update(t,true);
  assert.ok(stats.active>170&&stats.firstSnow.every(Number.isFinite));
  assert.ok(snow.material.uniforms.wind.value.toArray().every(x=>x>=0&&x<2*Math.PI));
 }
 assert.ok(Object.values(geo.attributes).every(a=>a.version===0),'no dynamic snow buffer uploads');
 console.log('PASS: 20/30 Hz cadence, immediate touch, pressure hysteresis, hidden gap, long uptime, 264→132→264, static snow buffers');
}finally{globalThis.document=oldDocument;}
