import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3} from 'three';
import {createSkyClock,melbourneSun,melbourneMoon,darkness,melbourneBasis} from '../web/src/planet/sky-clock.js';
import {worldRhythm} from '../web/src/planet/world-rhythm.js';

const at=iso=>Date.parse(iso)/1000;
const noon=at('2026-12-13T12:00:00+11:00'),night=at('2026-12-13T22:30:00+11:00');
const winter=at('2026-06-21T12:00:00+10:00');
const lodgeN=new Vector3(.31,.56,.47).normalize();
const {north,up,east}=melbourneBasis(lodgeN);
assert.ok(east.clone().cross(north).distanceTo(up)<1e-10);
const shadowMap={enabled:true,autoUpdate:false,needsUpdate:false};
const key={position:new Vector3()},fill={position:new Vector3()},direction=up.clone();
const sync=createSkyClock({lodgeN,renderer:{shadowMap},key,fill,direction});
const sky=sync({second:noon});
assert.ok(shadowMap.needsUpdate);
shadowMap.needsUpdate=false;
const first=direction.clone();
for(let frame=0;frame<1800;frame++)assert.equal(sky,sync({second:noon+frame/30}));
assert.ok(direction.distanceTo(first)>.003);
assert.equal(shadowMap.needsUpdate,false);
sync({second:noon+60});
assert.ok(shadowMap.needsUpdate);
assert.ok(key.position.clone().normalize().distanceTo(direction)<1e-10);
sync({second:night});
assert.ok(sky.lunar.altitude>11&&sky.lunar.altitude<14);
assert.ok(sky.solar.altitude< -15);
assert.ok(sky.moonDirection.dot(lodgeN)>0);
assert.ok(fill.position.dot(lodgeN)>0);
sync({second:noon});
assert.ok(direction.distanceTo(first)<1e-10);
assert.ok(sky.solar.altitude>67&&sky.solar.altitude<70);
assert.ok(sky.solar.azimuth>0&&sky.solar.azimuth<55);
assert.ok(melbourneSun(winter).altitude>28&&melbourneSun(winter).altitude<30);
assert.equal(worldRhythm(noon+7*3600).dark,0);
assert.equal(worldRhythm(winter+7*3600).dark,1);
for(let i=0;i<367*24;i++){
 const second=winter+i*3600;
 const s=sync({second});
 assert.ok(Math.abs(worldRhythm(second).dark-darkness(s.solar.up))<1e-10);
 for(const [p,d] of [[s.solar,s.direction],[s.lunar,s.moonDirection]]){
   assert.ok(Math.abs(d.dot(lodgeN)-p.up)<1e-10);
   assert.ok(p.azimuth>=0&&p.azimuth<360);
   assert.ok(Math.abs(d.length()-1)<1e-10);
 }
}
// Independently tabulated USNO quarter phases, not used by the orbital calculation.
const source=readFileSync(new URL('../web/src/planet/snow-moon.js',import.meta.url),'utf8');
const anchors=JSON.parse(source.match(/const anchors=(.*);/)[1]);
assert.ok(anchors.length>=98);
const errors=anchors.map(([minute,quarter])=>{
 const a=melbourneMoon(minute*60).longitude-melbourneSun(minute*60).longitude-quarter*Math.PI/2;
 return Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))*180/Math.PI;
});
assert.ok(Math.max(...errors)<.15);
console.log('PASS Melbourne orbits, twilight, shadow cache, wake, USNO phase anchors:',errors.length,'max phase error (deg)',Math.max(...errors));
