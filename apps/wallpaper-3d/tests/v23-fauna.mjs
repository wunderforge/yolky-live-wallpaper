import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera,Vector3} from 'three';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {createAlpineFauna} from '../web/src/planet/alpine-fauna.js';
import {createAlpineTerrain} from '../web/src/planet/alpine-terrain-render.js';
import {villageSites} from '../web/src/planet/alpine-town-life.js';

const scene=new Scene(),A=makeAlpineAtlas(),sites=villageSites(A);
const terrain=createAlpineTerrain(scene,A,{sites});
const F=createAlpineFauna(scene,A,terrain),camera=new PerspectiveCamera(52,.475,.05,180);
assert.equal(F.animals.filter(a=>a.kind==='deer').length,5);
assert.equal(F.animals.filter(a=>a.kind==='hare').length,4);
assert.equal(F.animals.length,9);
assert.equal(F.tap(A.lake),false,'no ghost target on the frozen lake');
assert.equal(F.tap(A.pond),false,'no ghost target on the frozen tarn');
assert.equal(F.squirrels.length,4);
const actions=new Set(),gaps=[];
for(const a of F.animals){
  let min=Infinity;
  for(const n of a.range.samples){
    const q=A.sample(n);
    assert.ok(q.waterClearance>a.r);
    assert.ok(q.pathDistance>.27+a.r);
    min=Math.min(min,terrain.obstacleClearance(n)-a.r,...sites.map(h=>A.metres(n,h.n)-h.margin-a.r));
    for(const b of F.animals)if(b!==a)
      for(const m of b.range.samples)assert.ok(A.metres(n,m)>a.r+b.r+.07);
  }
  assert.ok(min>.02,a.id+' has no refuge');
  gaps.push([a.id,Number(min.toFixed(3))]);
}
assert.equal(F.tap(A.nodes.home.n),false);
for(const a of F.animals)assert.equal(F.tap(a.n),true);
for(let i=0;i<3600;i++){
  F.update(1/30,{seconds:i/30,dark:i>2600&&i<2800,weather:{intensity:i>=3200?1:0}});
  for(const a of F.animals){
    actions.add(a.state);
    assert.ok(Math.abs(a.n.length()-1)<1e-8);
    assert.ok(Math.abs(a.root.quaternion.length()-1)<1e-7);
    assert.ok(a.u>=0&&a.u<=1);
    if(i%10===0){
      const q=A.sample(a.n);
      const h=a.root.position.length()-A.radius;
      assert.ok(h>=q.height-.007,a.id+' below ground');
    }
  }
}
for(const action of ['bound','flee','watch','graze','walk','hop','crouch'])assert.ok(actions.has(action),action);
const stag=F.animals[0];
F.update(.033,{dogN:stag.n});assert.equal(stag.state,'startle');
F.update(.033,{pack:[{n:F.animals[1].n}]});assert.equal(F.animals[1].state,'startle');
for(const distance of [24,104]){
  for(const a of F.animals){
    camera.position.copy(a.n).multiplyScalar(distance);
    camera.lookAt(new Vector3());camera.updateMatrixWorld(true);
    F.update(1/30,{camera});assert.equal(a.root.visible,true,a.id);
    camera.position.negate();camera.lookAt(new Vector3());camera.updateMatrixWorld(true);
    F.update(1/30,{camera});assert.equal(a.root.visible,false,a.id);
  }
}
F.dispose();assert.equal(F.group.parent,null);terrain.dispose();
console.log({gaps,actions:[...actions]});
