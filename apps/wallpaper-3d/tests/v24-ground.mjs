import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {planInspection} from '../web/src/planet/snow-inspection.js';

const r=16.05,origin=new Vector3(0,0,1);
const at=d=>new Vector3(Math.sin(d/r),0,Math.cos(d/r));
const metres=(a,b)=>2*r*Math.asin(a.distanceTo(b)/2);
const clear=()=>Infinity,free=()=>false;
const map={metres,height:()=>0,waterClearance:clear};
for(const d of [0,.12,1.93])assert.equal(planInspection(map,origin,at(d),clear,free),null);
assert.equal(planInspection({...map,waterClearance:()=>0},origin,at(1),clear,free),null);
function trial(p,{max=Infinity,goal=0,delay=0}={}){
 const n=origin.clone(),before=n.clone();
 let peak=0,turns=0;
 for(let i=0;i<800&&p.phase!=='done';i++){
   before.copy(n);
   const pose=p.advance(1/30,n,i>=delay,.525);
   if(i<delay)assert.equal(p.distance,0);
   assert.ok(metres(before,n)<.018);
   if(p.phase==='snow-return')turns++;
   peak=Math.max(peak,p.distance);
   assert.ok(Number.isFinite(pose.bow)&&p.distance<=max);
 }
 assert.equal(p.phase,'done');assert.ok(peak>=goal);
 assert.ok(metres(n,origin)<1e-5);
 if(goal>0)assert.ok(turns>0);
}
trial(planInspection(map,origin,at(1.8),clear,free),{goal:1.47,delay:12});
trial(planInspection(map,origin,at(.29),clear,free),{max:0});
trial(planInspection(map,origin,at(1.4),n=>.9-metres(origin,n),free),{max:.68,goal:.58});
trial(planInspection({...map,height:n=>metres(origin,n)>.7?.5:0},origin,at(1.5),clear,free),{max:.7});
trial(planInspection({...map,waterClearance:n=>Math.abs(.85-metres(origin,n))},origin,at(1.5),clear,free),{max:.65});
let obstruction=false;
const p=planInspection(map,origin,at(1.45),clear,n=>obstruction&&metres(origin,n)>.53);
obstruction=true;trial(p,{goal:.45,max:.53});
let waits=0,returning;
returning=planInspection(map,origin,at(1.25),clear,()=>returning?.phase==='snow-return'&&waits++<22);
trial(returning,{goal:.92});
console.log('PASS near and far limits, nose gap, heading, slope, prop, water, moving obstacle and return');
