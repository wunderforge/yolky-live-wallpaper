import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Vector3,Scene} from 'three';
import {melbourneSeason,calendarProfile,seasonalWeather} from '../web/src/planet/season-lab.js';
import {makeSnowProbe} from '../web/src/planet/snow-probe.js';
import {melbourneCivil} from '../web/src/planet/sky-preview.js';
const boundaries=[
 ['2024-02-29T13:00Z','summer','autumn'],
 ['2026-02-28T13:00Z','summer','autumn'],
 ['2026-05-31T14:00Z','autumn','winter'],
 ['2026-08-31T14:00Z','winter','spring'],
 ['2026-11-30T13:00Z','spring','summer'],
 ['2026-12-31T13:00Z','summer','summer'],
 ['2026-04-04T16:00Z','autumn','autumn'],
 ['2026-10-03T16:00Z','spring','spring']
];
for(const tz of ['UTC','America/Los_Angeles','Asia/Tokyo','Australia/Melbourne']){
 process.env.TZ=tz;
 for(const [time,before,after] of boundaries){
   const ms=Date.parse(time);
   assert.equal(melbourneSeason(ms-1),before);
   assert.equal(melbourneSeason(ms),after);
   if(before!==after)assert.equal(melbourneCivil(ms).hour,0);
 }
}
const scene=new Scene(),probe=makeSnowProbe(scene,{height:()=>0,sample:()=>({grass:0,rock:0})});
let heavy=false,clear=false;const air={};
for(const season of ['summer','autumn','winter','spring']){
 const profile=calendarProfile(season);
 assert.equal(profile.calendar,true);assert.equal(profile.second,undefined);
 assert.equal(profile.waterIce>.8,season==='winter');
 assert.equal(profile.homeFire===0,season==='summer');
 probe.setSeason(profile);assert(!probe.state().visible);
 probe.trigger(new Vector3(0,0,1),0);assert(probe.state().visible);
 assert.equal(probe.state().surface==='snow',season==='winter');
 for(let i=0;i<4000;i++){
   seasonalWeather(season,1797156000+i*600,air);
   if(season!=='winter')assert.equal(air.snow,0);
   else{heavy||=air.snow>.76;clear||=air.snow===0;}
   for(const k of ['snow','veil','clear','cloud','wind'])assert(air[k]>=0&&air[k]<=1);
 }
}
assert(heavy&&clear);
assert.doesNotMatch(fs.readFileSync('android/AndroidManifest.xml','utf8'),/android.permission.(INTERNET|ACCESS_.*LOCATION)/);
assert.match(fs.readFileSync('android/SnowWebView.java','utf8'),/climate=melbourne/);
console.log('PASS 32 Melbourne calendar boundaries across time zones, seasons, dry taps, simulated weather and no network/location permissions');
