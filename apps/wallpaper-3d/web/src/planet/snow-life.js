import * as T from 'three';
import {RADIUS as LEGACY_RADIUS} from './sphere-map.js';
import {mountainHare} from './hare-coat.js';
const UP=new T.Vector3(0,1,0), Z=new T.Vector3(0,0,1), N=new T.Vector3(), P=new T.Vector3(), F=new T.Vector3(), SIDE=new T.Vector3(), NN=new T.Vector3(), Q=new T.Quaternion();
export function winterRabbit(){
 const {root}=mountainHare(undefined,'trail');root.name='White winter hare';root.visible=false;
 function hop(map,s,lane,t,gain){
  map.trailBed(map.loop,s,N,P,F);
  SIDE.crossVectors(N,F).normalize();
  const radius=map.radius??LEGACY_RADIUS;
  NN.copy(N).addScaledVector(SIDE,lane/radius).normalize();
  root.position.copy(NN).multiplyScalar(radius+map.height(NN)+.036+.075*Math.abs(Math.sin(t*15))*gain);
  root.quaternion.setFromUnitVectors(UP,NN);
  const face=F.clone().addScaledVector(SIDE,lane*.9).normalize();
  face.applyQuaternion(Q.copy(root.quaternion).invert());
  root.rotateY(Math.atan2(face.x,face.z));
  root.scale.set(1,1+.10*Math.sin(t*15)*gain,1+.09*Math.cos(t*15)*gain);
 }
 return {root,hop};
}
