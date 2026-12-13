
import assert from 'node:assert/strict';
import {createHearthVisit} from '../web/src/planet/hearth-visit.js';
for(const hz of [20,30,60,90,120]){
 const v=createHearthVisit(),seen=new Set();let contact=0,max=0;
 assert.equal(v.tick(6).phase,'inside');assert.equal(v.begin('tend'),true);assert.equal(v.begin('read'),false);
 for(let k=0;k<30*hz;k++){
  const m=v.tick(1/hz);seen.add(m.phase);max=Math.max(max,m.s);
  if(m.arrive){contact++;assert.equal(m.phase,'work');assert.ok(m.age>=1.62);}
 }
 assert.deepEqual([...seen],['exit','approach','work','back','enter','inside']);
 assert.equal(max,.26);assert.equal(contact,1);
 assert.ok(v.begin('read'));let didRead=false;
 for(let k=0;k<32*hz;k++){
  const m=v.tick(1/hz);assert.equal(m.arrive,false);didRead||=m.kind==='read'&&m.blend>.95;
 }
 assert.ok(didRead&&!v.busy);
}
const v=createHearthVisit();v.begin('tend');for(let k=0;k<300;k++)v.tick(.01,true);
assert.equal(v.tick(0,true).age,0);
console.log('PASS visit: familiar porch path, hand arrives once, book never deposits fuel, no offscreen catch-up, 20–120 Hz');


const r=createHearthVisit();r.begin('read');
let entered=false;for(let k=0;k<310;k++){const m=r.tick(.02);entered||=m.phase==='work'&&m.blend>.95;}
assert.ok(entered&&r.reading);
r.finishReading();let closed=false;
for(let k=0;k<67;k++){const m=r.tick(.02);closed||=m.phase==='back';assert.equal(m.arrive,false);}
assert.ok(closed,'a book is closed when the fire goes out, without adding wood');
const cold=createHearthVisit();cold.begin('read');cold.finishReading();
for(let k=0;k<450;k++){const m=cold.tick(.02);assert.notEqual(m.kind,'read');assert.equal(m.arrive,false);}
console.log('PASS cold reading deferral and visible finish without a magical light source.');

