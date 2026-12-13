import assert from 'node:assert/strict';
import * as T from 'three';
import {createAlpineTraveller} from '../web/src/planet/alpine-traveller.js';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';

const atlas=makeAlpineAtlas(),scene=new T.Scene(),v=createAlpineTraveller(scene,atlas);
const dog=scene.getObjectByName('Copper | travelling spitz'),mesh=dog.children[0];
const shader={uniforms:{},vertexShader:'',fragmentShader:''};
mesh.material.onBeforeCompile(shader);
const rows=shader.uniforms.packPose.value.image.data;
const paw=()=>[9,12,20,24].flatMap(j=>Array.from(rows.slice(j*16,j*16+16)));
// Measure final, weighted skin against the root's ground plane, not
// just the rig's nominal down/standing state.
function skin(){
  const {position,jointIds,strength}=mesh.geometry.attributes;
  const matrix=new T.Matrix4(),joint=new T.Matrix4(),bind=new T.Vector3(),p=new T.Vector3(),v=new T.Vector3();
  const bounds=Array.from({length:25},()=>new T.Box3());
  mesh.getMatrixAt(0,matrix);
  for(let i=0;i<position.count;i++){
    bind.fromBufferAttribute(position,i);p.set(0,0,0);
    for(let k=0;k<4;k++){
      const w=strength.getComponent(i,k);if(!w)continue;
      joint.fromArray(rows,jointIds.getComponent(i,k)*16);
      p.addScaledVector(v.copy(bind).applyMatrix4(joint),w);
    }
    bounds[jointIds.getX(i)].expandByPoint(p.applyMatrix4(matrix));
  }
  return bounds;
}
const dt=1/30,base=1797127200,at=kind=>v.proofSeconds(kind,base);
function tick(seconds,bridgeOccupied=false){
  v.update(dt,{seconds,bridgeOccupied});
  assert(rows.every(Number.isFinite));
  return v.state();
}
let maxDrift=0,maxStep=0,moving=0,nap=0;
for(const kind of ['camp','market','home','herbs','workshop','store']){
  const t=at(kind);v.reset();const init=tick(t);
  const anchor=dog.position.clone(),feet=paw();
  for(let i=1;i<=450;i++){
    const st=tick(t+i*dt);
    maxDrift=Math.max(maxDrift,anchor.distanceTo(dog.position));
    assert.equal(st.scout.gait,0);assert.equal(st.scout.stride,init.scout.stride);
    assert.deepEqual(paw(),feet);
    if(kind==='camp'){assert.equal(st.scout.down,1);nap++;}
  }
  assert(v.tapIndex('dog'));assert(!v.tapIndex('dog'));
  for(let i=1;i<=300;i++){
    const st=tick(t+15+i*dt);
    assert.equal(st.scout.gait,0);
    if(i===9)assert.equal(st.attention.dog,1);
    if(kind==='camp'&&(i%3===0||i===10)){
      const b=skin();
      assert(b.every(m=>m.min.y>-.001),'body through ground');
      for(const j of [9,12,20,24])assert(b[j].min.y<.009,'paw above ground');
      if(st.scout.down===1){
        for(const j of [1,2,9,12,20,24])assert(b[j].min.y<.002,'gap at belly or feet');
        assert(b[9].max.x<.045&&b[12].min.x>-.045,'splayed forepaws');
      }
      if(i===10)assert(st.scout.down===1&&st.scout.chin<.01&&b[4].min.y>.08,'head first');
      if(i===30)assert(st.scout.down===0&&b[4].min.y>.19,'stood up');
      if(i===90)assert(st.scout.down===1&&st.scout.chin===0&&b[4].min.y>.07,'listening');
      if(i===300)assert(st.scout.chin===1&&b[4].min.y>.01&&b[4].min.y<b[9].max.y,'chin near paws');
    }
    maxDrift=Math.max(maxDrift,anchor.distanceTo(dog.position));
  }
  assert.deepEqual(paw(),feet);
}
assert.equal(maxDrift,0);
// Replay an evening arrival, the dawn wake and an actual departure.
const evening=1797055673,road=at('road'),home=at('home');
function follow(start,count,{play=false,bridge=false}={}){
  v.reset();let prior=tick(start),wait=0,walkingFeet=0;
  if(play)assert(v.frame.play());
  for(let i=1;i<=count;i++){
    const p=dog.position.clone(),q=dog.quaternion.clone(),feet=paw();
    const hold=bridge&&wait<30;
    const st=tick(start+i*dt,hold),step=p.distanceTo(dog.position);
    maxStep=Math.max(maxStep,step);
    assert(step<.078,'teleport '+step);
    assert(q.angleTo(dog.quaternion)<.201,'heading snapped');
    assert(Math.abs(st.scout.down-prior.scout.down)<.05,'nap snapped');
    if(st.scout.down>0||prior.scout.down>0)assert(step<1e-8,'sliding asleep');
    if(st.action==='yield'){wait++;assert(step<1e-6);assert.equal(st.scout.gait,0);}
    if(step>.0001){
      moving++;assert(st.scout.gait>0&&st.scout.stride>prior.scout.stride);
      const updated=paw();
      if(feet.some((a,j)=>Math.abs(a-updated[j])>.0001))walkingFeet++;
    }
    prior=st;
  }
  if(bridge)assert.equal(wait,30);
  if(play)assert(prior.played);
  return walkingFeet;
}
assert(follow(evening,30*25)>200);assert.equal(v.state().scout.down,1);
follow(Date.parse('2026-12-13T07:17:58+11:00')/1000,150);
assert.equal(v.state().scout.down,0);
assert(follow(road-20,30*40)>300);
assert(follow(home,30*16,{play:true})>160);
assert(follow(home+876,30*16)>180);
assert(follow(1797117490,30*20,{bridge:true})>100);
// Backward/forward calendar seeks must restore the same settled pose.
const before=tick(at('camp'));const feet=paw();tick(home);tick(road);
assert.deepEqual(tick(at('camp')).scout,before.scout);
assert.deepEqual(paw(),feet);
console.log('PASS grounded scout',{nap,moving,maxDrift,maxStep});
