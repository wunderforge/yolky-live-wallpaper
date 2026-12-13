import assert from 'node:assert/strict';
import {Matrix4,Scene,Vector3} from 'three';
import {alpinePollinators} from '../web/src/planet/alpine-pollinators.js';
const scene=new Scene(),anchor=new Vector3(0,0,1),sun=anchor.clone().negate(),camera={position:new Vector3(0,0,20)};
const patch=alpinePollinators(scene,{radius:16,height:()=>.02},{at:(_,__,out)=>out.copy(anchor)});
const summer={name:'summer'},winter={name:'winter'};
const first=1797150000,world={season:summer,camera,sun};
const m=new Matrix4(),p=new Vector3(),prior=new Vector3();
let maxStep=0,observed=new Set();
for(let i=0;i<600;i++){
 patch.update(first+i/30,world);
 assert.equal(patch.batch.count,6);assert.equal(scene.children.length,1);
 patch.batch.getMatrixAt(0,m);p.setFromMatrixPosition(m);
 if(i)maxStep=Math.max(maxStep,p.distanceTo(prior));
 prior.copy(p);
 for(const a of patch.state())observed.add(a.activity);
}
assert(maxStep<.13);assert(observed.has('orbit-light')&&observed.has('pause-at-eave'));
patch.update(first+20,{...world,dogN:anchor});assert(patch.state().some(a=>a.activity==='lift-away'));
const seen=patch.batch.instanceMatrix.version;
for(const hidden of [{season:winter},{sun:anchor},{camera:{position:new Vector3(0,0,50)}},{camera:{position:new Vector3(0,0,-20)}}]){
 patch.update(first+20,{...world,...hidden});
 assert.equal(patch.batch.count,0);assert.equal(patch.batch.visible,false);
 assert.equal(patch.batch.instanceMatrix.version,seen,'invisible layer uploaded instances');
}
console.log('PASS individual porch-moth activity, dog proximity, one instanced mesh and zero inactive uploads');
