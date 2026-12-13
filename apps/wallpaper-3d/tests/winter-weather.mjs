import assert from 'node:assert/strict';
import {winterWeather as weather,winterWeatherPreset as preset} from '../web/src/planet/winter-weather.js';

const start=Date.UTC(2026,11,13)/1000;
const fields=['snow','wind','veil','clear','cloud'];
const out={};
for(const state of ['clear','flurry','light','heavy']){
  assert.equal(preset(state,out),out);
  assert.equal(out.state,state);
  for(const k of fields)assert.ok(out[k]>=0&&out[k]<=1);
}
assert.equal(preset('clear').snow,0);
assert.equal(preset('clear').veil,0);
assert.equal(preset('heavy').snow,1);
assert.equal(preset('heavy').cloud,1);
assert.throws(()=>preset('storm'),RangeError);

// Reuse an object through a preset, duplicate frames, days asleep and clock
// reversals. A fresh engine must render precisely the same air on return.
for(const t of [start+.75,start+.75,start+864000,start-12345,0,-10001.5,start]){
  assert.equal(weather(t,out),out);
  assert.deepEqual(out,weather(t));
}
for(const t of [NaN,Infinity,-Infinity])assert.deepEqual(weather(t),weather(0));

// Simulate a year of minute-spaced glances. Real dry windows, not merely
// smaller particles, should be common, and heavy showers should be rare.
const count={clear:0,flurry:0,light:0,heavy:0};
const minutes=365*1440;
let bright=0,dry=0,wet=0,dryRuns=0,heavyRun=0,maxHeavy=0;
for(let m=0;m<minutes;m++){
  const w=weather(start+60*m,out);
  count[w.state]++;
  if(w.clear===1)bright++;
  if(w.snow===0){
    assert.equal(w.veil,0);
    if(wet&&m>wet)assert.ok(wet>=42,'no brief on/off flicker');
    dry++;
    wet=0;
  }else{
    if(dry&&m>dry){
      assert.ok(dry>=22,'clear spells need time to breathe');
      dryRuns++;
    }
    dry=0;
    wet++;
  }
  heavyRun=w.state==='heavy'?heavyRun+1:0;
  maxHeavy=Math.max(maxHeavy,heavyRun);
}
assert.ok(dryRuns>1000);
assert.ok(bright/minutes>.28);
assert.ok(count.clear/minutes>.35&&count.clear/minutes<.53);
assert.ok(count.heavy/minutes>.06&&count.heavy/minutes<.16);
assert.ok(maxHeavy<=61);
assert.ok(count.flurry>count.heavy&&count.light>count.heavy);

// Sample every second for a week, including crossing-time jitter, slot seams
// and changes of wind. No single update should pop, even at 1 Hz.
let prev=weather(start-1),now={},gather=0,linger=0,maxStep=0,maxBend=0;
const velocity={};
for(let s=0;s<7*86400;s++){
  weather(start+s,now);
  for(const k of fields){
    assert.ok(now[k]>=0&&now[k]<=1,k);
    const step=now[k]-prev[k];
    maxStep=Math.max(maxStep,Math.abs(step));
    if(s)maxBend=Math.max(maxBend,Math.abs(step-velocity[k]));
    velocity[k]=step;
  }
  if(!prev.snow&&now.snow){
    const earlier=weather(start+s-300);
    assert.ok(!earlier.snow&&earlier.cloud<now.cloud&&now.cloud>.3);
    gather++;
  }
  if(prev.snow&&!now.snow){
    const later=weather(start+s+300);
    assert.ok(!later.snow&&later.cloud<now.cloud&&now.cloud>.3);
    linger++;
  }
  const tmp=prev;prev=now;now=tmp;
}
assert.ok(gather>20&&linger>20);
assert.ok(maxStep<.005);
assert.ok(maxBend<.00005);
console.log('PASS weather: annual minutes',count,{bright,dryRuns,maxHeavy,gather,linger,maxStep,maxBend});
