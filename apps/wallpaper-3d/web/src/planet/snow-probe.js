
// Seven crumbs from the exact snow patch. No mesh exists until tapped.
import * as T from 'three';
import {RADIUS as LEGACY_RADIUS} from './sphere-map.js';
const N=7;
export function makeSnowProbe(scene,map){
 const RADIUS=map.radius??LEGACY_RADIUS;
 const p=new T.Vector3(),n=new T.Vector3(),right=new T.Vector3(),front=new T.Vector3(),tmp=new T.Vector3();
 const matrix=new T.Matrix4(),basis=new T.Matrix4(),q=new T.Quaternion(),s=new T.Vector3();
 const north=new T.Vector3(0,1,0),east=new T.Vector3(1,0,0);
 let burst,started=-Infinity,count=0,surface='snow',season=null;
 const biome={};
 const cap=(x)=>Math.min(1,Math.max(0,x));
 function trigger(ground,t){
   n.copy(ground).normalize();
   if(map.sample){const b=map.sample(n,biome);surface=b.grass>.54?'grass':b.rock>.64?'gravel':'snow';}
   if(season&&season!=='winter'&&surface==='snow')surface='grass';
   p.copy(n).multiplyScalar(RADIUS+map.height(n)+.012);
   right.crossVectors(Math.abs(n.dot(north))>.96?east:north,n).normalize();
   front.crossVectors(n,right);
   if(!burst){
     burst=new T.InstancedMesh(new T.OctahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xdcedfc,toneMapped:false}),N);
     burst.name='A little puff where you touched';burst.frustumCulled=false;
     burst.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(burst);
   }
   if(map.sample)burst.material.color.setHex(surface==='grass'?(season==='autumn'?0xd68a48:season==='summer'?0xb9af6a:0x8da160):surface==='gravel'?0xb3a191:0xdcedfc);
   started=t;count++;burst.visible=true;update(t);return true;
 }
 function update(t){
   if(!burst?.visible)return;
   const u=(t-started)/(map.sample?1.04:.80);
   if(u>=1){burst.visible=false;return;}
   const fade=cap(u/.12)*cap((1-u)/.30),hop=Math.max(0,4*u*(1-u));
   for(let i=0;i<N;i++){
     const angle=i*2.39+i*.19,d=(.10+i*.014)*u;
     tmp.copy(p).addScaledVector(n,hop*(.085+.018*(i%4))*(surface==='snow'?1:.48)).addScaledVector(right,d*Math.cos(angle)).addScaledVector(front,d*Math.sin(angle));
     const r=(.015+.004*(i%3))*fade*(map.sample?1.48:1);
     q.setFromRotationMatrix(basis.makeBasis(right,n,front));
     matrix.compose(tmp,q,s.set(r,r*(surface==='grass'?2.45:1.45),r));burst.setMatrixAt(i,matrix);
   }
   burst.instanceMatrix.needsUpdate=true;
 }
 function reset(){if(burst)burst.visible=false;}
 function setSeason(profile){season=profile?.name??null;reset();}
 return {trigger,update,reset,setSeason,state:()=>({visible:!!burst?.visible,count,surface})};
}

