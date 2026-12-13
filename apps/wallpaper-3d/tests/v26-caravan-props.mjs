// Three actual poses on land and a bridge pass. Verify the same cart can
// attach to a re-proportioned horse without guessing world-space coordinates.
import assert from 'node:assert/strict';
import * as T from 'three';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {createAlpineTraveller} from '../web/src/planet/alpine-traveller.js';
const atlas=makeAlpineAtlas(),epoch=1797127200;
for(const factory of ['legacy','mirrored','animated']){
  let rig,at,poses=0;
  const root=new T.Scene();
  const v=createAlpineTraveller(root,atlas,{horseFactory:(parent,mat)=>{
    assert(mat.isMaterial);
    if(factory==='legacy')return null;
    rig=new T.Group();parent.add(rig);rig.scale.set(.88,.92,1.08);
    at=new T.Vector3(.227,.47,.048);
    return {group:rig,hitch:factory==='mirrored'?at:(side,out)=>out.copy(at).setX(side*at.x),
      pose(t){poses++;if(factory==='animated')at.y=.49+.014*Math.sin(t);}};
  }});
  const traces=root.getObjectByName('Ash shafts and leather traces');
  assert.equal(traces.count,2);
  if(factory==='legacy'){
    rig=root.getObjectByName('Bay pony and blanket').parent;
    at=new T.Vector3(.201,.423,.086);
  }
  const frame=new T.Matrix4(),start=new T.Vector3(),end=new T.Vector3(),expect=new T.Vector3();
  let largest=0,crossings=0;
  for(const kind of ['camp','road','home','market']){
    const base=v.proofSeconds(kind,epoch);
    for(let i=kind==='market'?-710:0;i<=3;i++){
      v.update(.05,{seconds:base+i*.05});
      root.updateMatrixWorld(true);
      if(Math.abs(atlas.wrappedDelta(v.state().s,atlas.bridge))<atlas.span)crossings++;
      for(let j=0;j<2;j++){
        const sign=j?1:-1;
        traces.getMatrixAt(j,frame);
        start.set(0,0,0).applyMatrix4(frame);
        assert(start.distanceTo(expect.set(sign*.218,.285,.389))<1e-6);
        end.set(0,0,1).applyMatrix4(frame).applyMatrix4(traces.matrixWorld);
        expect.set(sign*at.x,at.y,at.z).applyMatrix4(rig.matrixWorld);
        largest=Math.max(largest,end.distanceTo(expect));
      }
    }
  }
  if(factory!=='legacy')assert(poses>700);
  assert(crossings>20);
  assert(largest<1e-6);
  console.log('PASS shafts',factory,{largest,crossings});
}
