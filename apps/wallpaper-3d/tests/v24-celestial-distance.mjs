import assert from 'node:assert/strict';
import * as T from 'three';
import {skyOrbit,placeSkyDisc} from '../web/src/planet/sky-window.js';
import {melbourneMoon,melbourneSun,melbourneBasis,skyDirection} from '../web/src/planet/sky-clock.js';
import {winterMoon} from '../web/src/planet/snow-moon.js';

const radius=16.05,at=iso=>Date.parse(iso)/1000;
const screenshot=at('2026-12-13T17:14:00+11:00');
const axes=melbourneBasis(new T.Vector3(.1,.3,.9));
const atTime=second=>{
 const solar=melbourneSun(second),lunar=melbourneMoon(second);
 return {second,solar,lunar,direction:skyDirection(solar,axes,new T.Vector3()),
   moonDirection:skyDirection(lunar,axes,new T.Vector3()),
   cycle:((lunar.longitude-solar.longitude)/(2*Math.PI)%1+1)%1};
};
const sky=atTime(screenshot),angle=sky.direction.angleTo(sky.moonDirection)*180/Math.PI;
assert.ok(angle>44&&angle<47);
assert.ok(sky.solar.altitude>36&&sky.lunar.altitude>68);
const full=atTime(at('2026-12-24T12:29:00+11:00'));
assert.ok(full.direction.angleTo(full.moonDirection)>Math.PI-.12);
for(const a of [.43,.47,.60,1,1.65])for(const f of [.36,.49,.52]){
 assert.equal(skyOrbit(radius,a,f,true),radius*3.15);
 assert.ok(skyOrbit(radius,a,f,true)>radius*2.1);
}
let pixels;
globalThis.document={createElement(){return {getContext(){return {
 createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};},putImageData(v){pixels=v.data;}
 };}};}};
const camera=new T.PerspectiveCamera(52,.455,.065,280);
const scene=new T.Group(),key=new T.DirectionalLight();
const moon=winterMoon(scene,{camera,key,radius});
camera.position.set(0,0,25);camera.lookAt(sky.moonDirection.clone().multiplyScalar(50.56));
camera.updateMatrixWorld();
const m=moon.update(true,sky);
assert.equal(m.visible,true);
assert.ok(m.illumination>.12&&m.illumination<.18);
assert.equal(m.earthshine,0);
assert.equal(pixels[(64*128+64)*4+3],0,'daytime unlit lunar center is sky, not an opaque disc');
assert.ok(Math.abs(new T.Vector3(...m.position).normalize().angleTo(sky.moonDirection))<1e-7);
assert.equal(m.orbit,skyOrbit(radius,.455,.49,true));
const night=atTime(at('2026-12-13T22:30:00+11:00'));
camera.lookAt(night.moonDirection.clone().multiplyScalar(50.56));camera.updateMatrixWorld();
const n=moon.update(true,night);
assert.equal(n.visible,true);
assert.ok(n.earthshine>=20);
assert.equal(n.orbit,m.orbit);
const disc=scene.children[0];
assert.ok(disc.material.depthTest&&!disc.material.depthWrite);
assert.equal(placeSkyDisc(disc,camera,new T.Vector3(),new T.Vector3(9,0,0),10,1),false);
console.log('PASS actual Melbourne screenshot time, near-full opposition, shared far shell, true daylight crescent alpha');
