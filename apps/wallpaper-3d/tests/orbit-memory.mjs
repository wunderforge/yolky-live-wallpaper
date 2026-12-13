
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from 'three';
import {keepSnowOrbit} from '../web/src/planet/snow-orbit-memory.js';
const params=new URLSearchParams('native=1&keepOrbit=1');
let now=0,writes=0,data=null,reads=0;
const mock={getItem(){reads++;return data;},setItem(k,v){writes++;data=v;}};
const o={storage:()=>mock,now:()=>now};
const axis=new Vector3(1,0,0), q=new Quaternion(), r=new Quaternion();
const a=keepSnowOrbit(q,params,o);
for(let i=1;i<=600;i++){now=1000*i/60;q.setFromAxisAngle(axis,i/30);a.changed();}
a.save();
assert.ok(writes<=43);
const saved=q.toArray().map(v=>v||0);
assert.equal(reads,0);
const b=keepSnowOrbit(r,params,o);assert.ok(b.restore());assert.deepEqual(r.toArray(),saved);
q.setFromAxisAngle(axis,-2);a.changed();a.save();assert.ok(b.restore());assert.deepEqual(r.toArray(),q.toArray().map(v=>v||0));
for(const suffix of ['', '&preview=1', '&review=owner']){
 const ctx=suffix?new URLSearchParams(params.toString()+suffix):new URLSearchParams('keepOrbit=1');
 const test=new Quaternion();const memory=keepSnowOrbit(test,ctx,o);
 assert.equal(memory.restore(),false);memory.changed();memory.save();assert.deepEqual(test.toArray(),[0,0,0,1]);
}
const prior=r.toArray();
for(const corrupt of ['{','[0,0,0,0]','[2,0,0,0]','["1",0,0,0]','[0,1]']){
 data=corrupt;assert.equal(b.restore(),false);assert.deepEqual(r.toArray(),prior);
}
console.log('PASS: rate-limited 600 moves, final gesture, cross-instance refresh, preview isolation, invalid pose safety.',{writes,reads});


