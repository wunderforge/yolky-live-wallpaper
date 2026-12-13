import assert from 'node:assert/strict';
import * as T from 'three';
import {createCampfire,campfireSparks} from '../web/src/planet/campfire.js';
import {Facets,card} from '../web/src/planet/winter-mesh.js';

const scene=new T.Scene(),staticSink=new Facets(),matter=card();
const houseFrame=new T.Matrix4().makeRotationX(.35).setPosition(2,10,-5);
const cottage=createCampfire(scene,{name:'Cottage',bodySink:staticSink,frame:houseFrame});
const caravan=new T.Group();caravan.position.set(-6,1,11);caravan.rotation.z=.84;scene.add(caravan);
const camp=createCampfire(caravan,{name:'Camp',size:.86,bodyMaterial:matter,heat:.67});
assert.equal(cottage.flame.geometry,camp.flame.geometry);
assert(staticSink.i.length>0&&cottage.root.children.length===1,'home ring should still be batched');
assert.equal(scene.getObjectByName('Shared campfire crackle'),undefined,'no sparks draw before a tap');
const fx=campfireSparks(scene);
assert(fx.strike(cottage,4)&&fx.strike(camp,4));
fx.update(4.48);
const count=fx.count(cottage),mesh=scene.getObjectByName('Shared campfire crackle');
assert(count>12&&count===fx.count(camp));
assert.equal(mesh.count,count*2);
let maxLocalError=0;
const loc=(f,i)=>{
  const m=new T.Matrix4();mesh.getMatrixAt(i,m);
  return m.premultiply(f.root.matrixWorld.clone().invert()).elements;
};
for(let j=0;j<count;j++){
  const a=loc(cottage,j),b=loc(camp,count+j);
  for(let k=0;k<a.length;k++)maxLocalError=Math.max(maxLocalError,Math.abs(a[k]-b[k]));
}
assert(maxLocalError<2e-6,'same spark pattern, offsets only reflect campsite transform/scale');
caravan.visible=false;
fx.update(4.53);
assert.equal(fx.count(camp),0);assert(fx.count(cottage)>0);
assert.equal(fx.strike(camp,4.55),false);
fx.update(5.4);
assert.equal(mesh.visible,false);assert.equal(mesh.count,0);
caravan.visible=true;camp.update(6,.12);
assert(!camp.lit()&&!fx.strike(camp,6),'cold embers do not throw sparks');
camp.update(6,1);assert(camp.lit()&&fx.strike(camp,6));
fx.update(6.48);assert(fx.count(camp)>0&&fx.count(cottage)===0);
assert.equal(scene.getObjectByName('Shared campfire crackle'),mesh,'same particle allocation reused');
caravan.position.x+=5;fx.update(6.49);
assert.equal(fx.count(camp),0,'a late frame after changing camp sites may not relocate a pending burst');
assert.equal(mesh.visible,false);assert(fx.strike(camp,8));fx.update(8.4);assert(fx.count(camp)>0);
fx.clear();assert.equal(mesh.visible,false);
console.log({fireGeometryShared:true,positionsCompared:count,maxLocalError,particleDrawsDuringBurst:1,particleDrawsAfter:0});
