import assert from 'node:assert/strict';
import * as T from 'three';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {createAlpineView,ALPINE_HOME_ZOOM,alpineHomeZoom} from '../web/src/planet/alpine-lens.js';
import {createHome} from '../web/src/planet/snow-home.js';
import {keepSnowOrbit} from '../web/src/planet/snow-orbit-memory.js';

const scene=new T.Group(),atlas=makeAlpineAtlas(),house=createHome(scene,atlas,()=>{});
scene.updateMatrixWorld(true);
const V=T.Vector3, Q=T.Quaternion;
const initial=new Q().setFromRotationMatrix(new T.Matrix4().lookAt(atlas.toN([1,25]),new V(),new V(0,1,0)))
 .multiply(new Q().setFromAxisAngle(new V(0,0,1),-Math.PI/18));
const items=new Map();
let writes=0;
const store={getItem:key=>items.get(key)??null,setItem(key,val){writes++;items.set(key,val);}};
function engine({wake=2,session=81,aspect=.474,pending=0,preview=false,storage=()=>store}={}){
 const env=globalThis.window={innerWidth:aspect*1000,innerHeight:1000,__snowCycle:pending};
 const params=new URLSearchParams({native:1,keepOrbit:1,wake,session});
 if(preview)params.set('preview','1');
 const q=initial.clone(),zoom={value:alpineHomeZoom(aspect)};
 const camera=new T.PerspectiveCamera(),lens=createAlpineView(camera,atlas,q);
 const orbit=keepSnowOrbit(q,params,{zoom,storage,minZoom:0,maxZoom:1,now:()=>1});
 let frames=0,gestures=0;
 function render(){
   frames++;const ratio=env.innerWidth/env.innerHeight;
   const offset=.048*(1-T.MathUtils.smoothstep(ratio,.5,.67));
   camera.setViewOffset(env.innerWidth,env.innerHeight,0,-offset*1000,env.innerWidth,env.innerHeight);
   lens.update(zoom.value,ratio);
 }
 function cancel(){gestures++;orbit.finish();}
 orbit.bindHome(cancel,render,house.lodgeN,alpineHomeZoom);orbit.restore();render();
 return {env,camera,orbit,q,zoom,get frames(){return frames;},get cancelled(){return gestures;},
   drag(y,z){q.setFromAxisAngle(new V(0,1,0),y);zoom.value=z;orbit.changed();}};
}
const projections=[];
for(const aspect of [.42,.474,.5,.58,.67,.76,1,1.78]){
 const {camera}=engine({aspect});
 const bell=house.taps.bell.localToWorld(new V(0,-.07,0)).project(camera);
 const x=(1+bell.x)/2,y=(1-bell.y)/2;
 projections.push([aspect,+x.toFixed(3),+y.toFixed(3)]);
 assert.ok(x>.31&&x<.69&&y>.21&&y<.59,JSON.stringify(projections));
 const ray=new T.Raycaster();
 if(aspect<=.5){
   ray.setFromCamera(new T.Vector2(0,.94),camera);
   assert.ok(!ray.ray.intersectsSphere(new T.Sphere(new V(),atlas.radius+.45)),'portrait opening lost its sky margin');
 }
 ray.setFromCamera(bell,camera);
 const front=ray.intersectObjects([house.cabin,house.taps.bell],true)[0];
 assert.equal(front?.object.parent.name,house.taps.bell.name,'roof blocks bell at '+aspect);
}
const a=engine(),b=engine(),home=a.q.clone();
function centered(e){assert.ok(e.q.angleTo(home)<1e-6);assert.equal(e.zoom.value,ALPINE_HOME_ZOOM);}
assert.equal(writes,0);
a.drag(.7,.94);a.drag(.8,1);
assert.ok(engine().q.angleTo(home)>.5);
const before=writes;
a.env.__snowHome(3);centered(a);assert.equal(writes,before);assert.equal(a.cancelled,1);
for(const bad of [0,1,2,3,NaN,null,Infinity,4.5,'7'])a.env.__snowHome(bad);
assert.equal(a.frames,2);assert.equal(a.cancelled,1);
a.drag(.6,.1);a.orbit.finish();
b.drag(.2,.9);b.orbit.finish(); // retiring engine mustn't overwrite a newer gesture
assert.equal(engine({wake:3}).zoom.value,.1);
b.env.__snowHome(3);assert.equal(b.zoom.value,.1);
centered(engine({pending:4}));centered(engine({wake:3,session:80}));
const preview=engine({preview:true});assert.equal(preview.env.__snowHome,undefined);
assert.ok(preview.q.angleTo(initial)<1e-6);
const denied=engine({storage(){throw Error('denied');}});
denied.drag(.7,.9);denied.env.__snowHome(4);centered(denied);
const last=writes;
for(let i=4;i<=104;i++){a.env.__snowHome(i);a.env.__snowHome(i);centered(a);}
assert.equal(a.frames,103);assert.equal(writes,last);assert.equal(items.size,1);
const rotated=engine({session:91}),wide=engine({session:92,aspect:1.78});
globalThis.window=rotated.env;
rotated.env.innerWidth=1780;
rotated.env.__snowHome(3);
assert.equal(rotated.zoom.value,wide.zoom.value);
assert.ok(rotated.q.angleTo(wide.q)<1e-6);
rotated.env.innerWidth=474;rotated.env.__snowHome(4);centered(rotated);
console.log('PASS: power/overlay, stale generations, pending startup, session, preview, denied storage, 101 repeated cycles; projected bell x/y',projections);
