import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {campRoutine} from '../web/src/planet/caravan-camp.js';
import {melbourneCivil} from '../web/src/planet/sky-preview.js';
import {labSeasons,seasonLabProfile,seasonLabWeather} from '../web/src/planet/season-lab.js';
const context=Date.parse('2026-12-13T08:00:00Z');
const [sp,su,a,w]=labSeasons.map(name=>seasonLabProfile(name,context));
assert.deepEqual(labSeasons.map(name=>melbourneCivil(seasonLabProfile(name,context).second*1000).hour),[15,15,15,15]);
assert.equal(su.homeFire,0);assert.equal(su.cover,0);assert.equal(su.waterIce,0);
assert.ok(sp.flower>su.flower&&a.autumn>.9&&w.waterIce>.9);
assert.ok(labSeasons.every(s=>s==='winter'||seasonLabWeather(s,{}).snow===0));
assert.equal(seasonLabProfile('nonsense'),null);
const bridge=readFileSync('android/SnowWebView.java','utf8');
const native=readFileSync('android/PreviewActivity.java','utf8');
for(const k of labSeasons){assert.ok(bridge.includes('case "season-'+k+'"'));assert.ok(native.includes('"season-'+k+'"'))}
assert.match(bridge,/forWallpaper\?"":"&preview=1"/);
assert.match(bridge,/&climate=melbourne&world=alpine/);
assert.doesNotMatch(bridge,/&seasonLab=/);
const camp=campRoutine(), arrival=18*3600,duration=14*3600;
for(const t of [0,4,8,15,300,18*3600-1,duration-8]){
 const x=camp(t,duration,arrival,true);assert.equal(x.heat,0);assert.equal(x.ring,0);assert.equal(x.pail,0);
}
assert.equal(camp(6,duration,arrival,true).action,'pitchTent');
assert.equal(camp(7*3600,duration,arrival,true).action,'sleep');
assert.equal(camp(duration-6,duration,arrival,true).action,'packTent');
assert.ok(camp(45,duration,arrival,false).heat>.8);
for(const at of [9,5*3600,12.8*3600,duration-16]){
 let previous;
 for(let t=at-2;t<at+4;t+=1/60){const x={...camp(t,duration,arrival,true)};
   if(previous){assert.ok(Math.hypot(x.x-previous.x,x.lane-previous.lane)<.045);assert.ok(Math.abs(x.yaw-previous.yaw)<.16);}
   previous=x;
 }
}
const app=readFileSync('web/src/planet/approved-main.js','utf8');
assert.match(app,/if\(!seasonPreview\|\|!alpine/);
console.log('PASS preview-only Melbourne seasons, DST, acceptance constants and native bridge.');
