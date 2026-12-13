import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {createWildlifeAttention} from '../web/src/planet/wildlife-attention.js';

const n=new Vector3(0,1,0),heading=new Vector3(0,0,1),radius=16;
const at=x=>new Vector3(Math.sin(x/radius),Math.cos(x/radius),.03).normalize();
const cue=(id,x,strength=.8)=>({id,n:at(x),kind:'hare',strength});
for(const hz of [20,30,60,120]){
 const a=createWildlifeAttention(radius),start=1797184800;
 assert.equal(a.notice(cue('outside',4),n,start),false);
 assert.equal(a.notice(cue('weak',1,.1),n,start),false);
 assert.equal(a.notice(cue('near',1),n,start),true);
 assert.equal(a.sample(start,n,heading).yaw,0);
 let max=0,previous=0,largest=0;
 for(let i=1;i<=hz*5;i++){
   const time=start+i/hz;
   assert.equal(a.notice(cue('near',1.2),n,time),false);
   const b=a.sample(time,n,heading),y=b?.yaw??0;
   assert(Number.isFinite(y));assert(y>=0&&y<=.46);
   max=Math.max(max,y);largest=Math.max(largest,Math.abs(y-previous));previous=y;
 }
 assert(max>.3&&largest<.07);assert.equal(a.active,null);
 for(let i=6;i<35;i++)assert.equal(a.notice(cue('near',1),n,start+i),false,'stationary animal restarted the same beat');
 assert.equal(a.notice(cue('different',-1),n,start+35),true);
 a.notice(cue('different',-1),n,start+35.55);
 assert(a.sample(start+35.55,n,heading).yaw<-.3);
 a.notice(cue('different',-1),n,start+35.6,true);
 assert.equal(a.sample(start+35.62,n,heading),null,'user action did not interrupt curiosity');
 assert.equal(a.notice(cue('sleep-gap',1),n,start+600),false,'rest or screen-off gap queued a reaction');
 assert.equal(a.notice(cue('sleep-gap',1),n,start+601.8),false);
 assert.equal(a.notice(cue('sleep-gap',1),n,start+602.1),true);
 a.notice(null,n,start+602.5);
 const early=a.sample(start+602.5,n,heading)?.yaw;
 assert(early>0);
 a.notice(null,n,start+603);
 assert.equal(a.sample(start+603,n,heading),null,'stale wildlife target');
 assert.equal(a.count,3);a.reset();assert.equal(a.count,0);
}
console.log('PASS bounded, directional wildlife noticing, no repeated cue, and sleep/user-action priority at 20–120 Hz');
