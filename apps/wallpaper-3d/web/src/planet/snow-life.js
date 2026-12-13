import * as T from 'three';
const UP=new T.Vector3(0,1,0), Z=new T.Vector3(0,0,1), N=new T.Vector3(), P=new T.Vector3(), F=new T.Vector3(), SIDE=new T.Vector3(), NN=new T.Vector3(), Q=new T.Quaternion();
export function winterRabbit(){
 const root=new T.Group();root.name='White winter hare';root.visible=false;
 const paper=color=>new T.MeshStandardMaterial({color,roughness:1,flatShading:false});
 const white=paper('#f0eadc'), sand=paper('#d5c5b4'), pink=paper('#ab8684'), eye=paper('#221b25');
 function part(x,y,z,w,h,l,mat,angle=0){
   const o=new T.Mesh(new T.SphereGeometry(1,7,5),mat);
   o.position.set(x,y,z);o.scale.set(w,h,l);o.rotation.x=angle;root.add(o);return o;
 }
 part(0,.068,0,.047,.060,.084,white);part(0,.113,.064,.039,.043,.035,white);
 part(0,.065,-.087,.024,.024,.022,sand);
 for(const k of [-1,1]){
  part(k*.022,.181,.055,.013,.052,.010,white,-.29);
  part(k*.022,.184,.064,.007,.037,.003,pink,-.29);
  part(k*.029,.123,.082,.005,.007,.006,eye);
  part(k*.030,.023,-.040,.027,.020,.042,sand);
  part(k*.017,.024,.055,.012,.019,.035,white);
 }
 function hop(map,s,lane,t,gain){
  map.trailBed(map.loop,s,N,P,F);
  SIDE.crossVectors(N,F).normalize();
  NN.copy(N).addScaledVector(SIDE,lane/5.35).normalize();
  root.position.copy(NN).multiplyScalar(5.35+map.height(NN)+.036+.075*Math.abs(Math.sin(t*15))*gain);
  root.quaternion.setFromUnitVectors(UP,NN);
  const face=F.clone().addScaledVector(SIDE,lane*.9).normalize();
  face.applyQuaternion(Q.copy(root.quaternion).invert());
  root.rotateY(Math.atan2(face.x,face.z));
  root.scale.set(1,1+.10*Math.sin(t*15)*gain,1+.09*Math.cos(t*15)*gain);
 }
 return {root,hop};
}
