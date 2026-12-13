import assert from 'node:assert/strict';
import {alpineSeason} from '../web/src/planet/alpine-season.js';
const at=date=>alpineSeason(Date.parse(date+'T12:00:00+11:00')/1000);
const [summer,autumn,winter,spring]=['2026-12-21','2027-03-21','2027-06-21','2027-09-21'].map(at);
assert.ok(summer.meadowWarmth>winter.meadowWarmth&&winter.groundFrost>summer.groundFrost);
assert.ok(autumn.autumn>.85&&spring.green>.95);
const all=new Set();
let peak=0;
for(let i=0;i<737;i++){
 const t=Date.parse('2026-01-01')/1000+86400*i;
 const a=alpineSeason(t),b=alpineSeason(t+86400);
 all.add(a.name);peak=Math.max(peak,Math.abs(a.green-b.green),Math.abs(a.autumn-b.autumn));
}
assert.equal(all.size,4);assert.ok(peak<.025,'calendar change jumped');
console.log('PASS four Melbourne-aligned landscape seasons; no discontinuity at New Year or midsummer');
