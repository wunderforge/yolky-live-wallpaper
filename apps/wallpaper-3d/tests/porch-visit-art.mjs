import assert from 'node:assert/strict';
import * as T from 'three';
import {makeOwner} from '../web/src/planet/snow-owner.js';
import {createHearthVisit} from '../web/src/planet/hearth-visit.js';

const root=new T.Group(), owner=makeOwner(root,{height:()=>0},new T.MeshBasicMaterial());
const rig=owner.actor, mittens=[-1,1].map(sign=>rig.getObjectByName('Leather mitten '+sign));
const n=new T.Vector3(0,1,0), facing=new T.Vector3(0,0,1);
const poses=(kind,t,blend)=>{
  owner.update({clock:t,ownerN:n,ownerFacing:facing,activity:kind,ownerTime:t,activityBlend:blend});
  return mittens.map(m=>{m.updateMatrix();return new T.Vector3(0,-.188,0).applyMatrix4(m.matrix);});
};
const baseline=poses('none',0,0), meshes=rig.children[0].children.length;
for(const hz of [20,30,60,90,120]){
  const v=createHearthVisit();
  for(const kind of ['door','ward']){
    assert.ok(v.begin(kind));assert.ok(!v.begin('tend')&&!v.begin('door')&&!v.reading);
    const seen=new Set();let previous=baseline,peak=0,sweeps=0,forward=false,paused=false,firstExit;
    for(let k=0;k<13*hz;k++){
      const m=v.tick(1/hz);
      seen.add(m.phase);
      assert.equal(m.arrive,false);
      assert.equal(m.kind,m.phase==='inside'?'none':kind);
      assert.deepEqual([m.s,m.lane,m.walking],[.12,-.39,0]);
      if(m.phase==='knock'){
        assert.ok(!v.begin('door'));
        assert.deepEqual(v.tick(120,true),{...m});
      }
      if(m.phase==='exit'&&firstExit===undefined)firstExit=(k+1)/hz;
      if(m.phase!=='work')continue;
      if(!paused&&m.age>.85){
        const snapshot={...m};assert.deepEqual(v.tick(120,true),snapshot);
        assert.ok(m.blend>.99);paused=true;
      }
      const hands=poses(kind,m.age,m.blend);
      for(let i=0;i<2;i++){
        assert.ok(hands[i].distanceTo(previous[i])*hz<3.6,'continuous hand arcs');
        assert.ok(Math.abs(hands[i].x)>.19,'clear of coat');
        assert.ok(mittens[i].scale.y<1.11,'no stretched arm');
      }
      if(kind==='door')assert.deepEqual(hands[0],baseline[0]);
      else {
        assert.ok(Math.abs(hands[0].x+hands[1].x)<1e-6);
        if(!forward&&hands[1].z>.24)sweeps++;
        forward=hands[1].z>.24;
      }
      peak=Math.max(peak,hands[1].y);previous=hands;
    }
    assert.deepEqual([...seen],kind==='door'?['knock','exit','work','enter','inside']:['exit','work','enter','inside']);
    if(kind==='door')assert.ok(firstExit>=1.42&&firstExit<=1.42+1/hz+1e-6);
    assert.ok(paused&&!v.busy);
    assert.ok(previous[1].distanceTo(baseline[1])<.03);
    if(kind==='door')assert.ok(peak>.52);else assert.equal(sweeps,2);
    assert.equal(rig.children[0].children.length,meshes,'no extra prop meshes');
  }
}
console.log('PASS door and ward: porch-only turn round, wave / two sweeps, pause, no fuel, no new meshes, 20–120 Hz');
