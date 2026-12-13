import assert from 'node:assert/strict';
import * as T from 'three';
import {alpineLens,createAlpineView,ALPINE_DEFAULT_ZOOM} from '../web/src/planet/alpine-lens.js';
import {keepSnowOrbit} from '../web/src/planet/snow-orbit-memory.js';

const R=16.05,envelope=20.35,ground=.32;
const aspectCases=[.42,.475,.55,1,1.7778];
for(const aspect of aspectCases){
  let prev=Infinity;
  for(let i=0;i<=100;i++){
    const f=alpineLens({radius:R,envelope,ground,aspect,zoom:i/100});
    assert.ok(f.distance<=prev);
    assert.ok(f.distance>R+ground+.60&&f.far>f.distance+envelope+100);
    prev=f.distance;
  }
  const q=new T.Quaternion(),cam=new T.PerspectiveCamera(),view=createAlpineView(cam,{radius:R,envelope,height:()=>ground},q);
  view.update(0,aspect);
  const tangentZ=envelope*envelope/cam.position.z;
  const tangentX=Math.sqrt(envelope*envelope-tangentZ*tangentZ);
  const edge=new T.Vector3(aspect<1?tangentX:0,aspect<1?0:tangentX,tangentZ).project(cam);
  assert.ok(Math.abs(Math.max(edge.x,edge.y)-.82)<1e-8);
  view.update(1,aspect);
  const lhs=new T.Vector3(-.36,0,R+ground+.22).project(cam),rhs=new T.Vector3(.36,0,R+ground+.22).project(cam);
  const coverage=(rhs.x-lhs.x)*Math.max(1,aspect)*.5;
  assert.ok(coverage>=.33&&coverage<=.50);
  view.update(ALPINE_DEFAULT_ZOOM,aspect);
  const g=new T.Vector3();assert.ok(view.groundAt(.1,-.1,g));
  view.anchoredZoom(.1,-.1,.83);
  const after=new T.Vector3();assert.ok(view.groundAt(.1,-.1,after));
  assert.ok(after.angleTo(g)<.0001,'pinch dragged the ground');
  assert.ok(Math.abs(q.length()-1)<1e-9);
}
const originalKey='yolky.snow.applied.orbit.v1',key='yolky.snow.applied.orbit.alpine.v1';
const savedQ=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),.61);
const old=JSON.stringify({q:savedQ.toArray(),zoom:1.2}),items=new Map([[originalKey,old]]);
const storage=()=>({getItem:k=>items.get(k)??null,setItem:(k,v)=>items.set(k,v)});
const params=new URLSearchParams('native=1&keepOrbit=1');
const q=new T.Quaternion(),zoom={value:0},opts={zoom,storage,key,minZoom:0,maxZoom:1,legacyScale:x=>ALPINE_DEFAULT_ZOOM+(x-1)*.29};
const lens=keepSnowOrbit(q,params,opts);
assert.ok(lens.restore());
assert.ok(q.angleTo(savedQ)<1e-7&&Math.abs(zoom.value-.648)<1e-9);
zoom.value=1;lens.changed();lens.finish();
assert.equal(items.get(originalKey),old);
assert.equal(JSON.parse(items.get(key)).zoom,1);
const peerZoom={value:0},peer=keepSnowOrbit(new T.Quaternion(),params,{...opts,zoom:peerZoom});
assert.ok(peer.restore());assert.equal(peerZoom.value,1);
console.log('PASS long/short portrait and tablet lenses: whole globe, dog span, continuous zoom and pinch ground anchor');
