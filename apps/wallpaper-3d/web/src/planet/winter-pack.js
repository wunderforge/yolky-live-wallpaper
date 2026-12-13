import * as T from 'three';
import data from './wolf-shell.js';

// V25 adult companion bind mesh, reduced offline with the face locked.
// Each instance has a row of 25 bone matrices. The party shares a single
// skinned draw and one shadow draw; no per-wolf mixer, loader or skeleton.
let shared;
function shell(){
 if(shared)return shared;
 const read=(name,Type)=>new Type(Uint8Array.from(atob(data[name]),x=>x.charCodeAt(0)).buffer);
 const geometry=new T.BufferGeometry();
 geometry.setIndex(new T.BufferAttribute(read('index',Uint16Array),1));
 geometry.setAttribute('position',new T.BufferAttribute(Float32Array.from(read('xyz',Int16Array),x=>x/16000),3));
 geometry.setAttribute('normal',new T.BufferAttribute(read('normal',Int8Array),3,true));
 geometry.setAttribute('color',new T.BufferAttribute(read('tint',Uint8Array),3,true));
 geometry.setAttribute('jointIds',new T.BufferAttribute(read('joints',Uint8Array),4));
 geometry.setAttribute('strength',new T.BufferAttribute(read('weights',Uint8Array),4,true));
 const frames=Float32Array.from(read('frames',Int16Array),x=>x/8192);
 return shared={geometry,frames,disc:new T.CircleGeometry(1,12).rotateX(-Math.PI/2)};
}
function material(palette){
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 mat.onBeforeCompile=shader=>{
   shader.uniforms.packPose={value:palette};
   shader.vertexShader=shader.vertexShader.replace('#include <common>',`
     #include <common>
     attribute vec4 jointIds;
     attribute vec4 strength;
     uniform highp sampler2D packPose;
     mat4 joint(float id){
       ivec2 k=ivec2(4*int(id),gl_InstanceID);
       return mat4(texelFetch(packPose,k,0),texelFetch(packPose,k+ivec2(1,0),0),
          texelFetch(packPose,k+ivec2(2,0),0),texelFetch(packPose,k+ivec2(3,0),0));
     }
   `).replace('#include <beginnormal_vertex>',`
     vec4 w=strength/max(dot(strength,vec4(1.0)),0.001);
     mat4 skin=joint(jointIds.x)*w.x+joint(jointIds.y)*w.y;
     if(w.z>0.)skin+=joint(jointIds.z)*w.z;
     if(w.w>0.)skin+=joint(jointIds.w)*w.w;
     vec3 objectNormal=mat3(skin)*normal;
   `).replace('#include <begin_vertex>','vec3 transformed=(skin*vec4(position,1.)).xyz;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight+=diffuseColor.rgb*vec3(.12,.135,.16);\n#include <opaque_fragment>');
 };
 mat.customProgramCacheKey=()=>'river-wolf-v26';
 return mat;
}

export function winterPack(){
 const {geometry,frames,disc}=shell();
 const mx=new T.Matrix4(),turn=new T.Matrix4(),joint=new T.Matrix4(),e=new T.Euler();
 const pivot=new T.Vector3(),center=new T.Vector3(),s=new T.Vector3(),tint=new T.Color();
 const length=25*16;
 return function rig(name,actors){
   const root=new T.Group();root.name=name;
   const rows=new Float32Array(length*actors.length);
   const palette=new T.DataTexture(rows,100,actors.length,T.RGBAFormat,T.FloatType);
   palette.needsUpdate=true;
   const coat=material(palette),shade=new T.MeshBasicMaterial({color:0x253249,transparent:true,depthWrite:false,opacity:.24});
   const wolves=new T.InstancedMesh(geometry,coat,actors.length);
   const contact=new T.InstancedMesh(disc,shade,actors.length);
   wolves.name='Graphite pack | V25 companion skin';contact.name='Contact';
   for(const o of [wolves,contact]){
     o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.frustumCulled=false;root.add(o);
   }
   actors.forEach(({tone},i)=>wolves.setColorAt(i,tint.set(tone).lerp(new T.Color(0xe0e2e2),.42)));
   function pose(i,a,t){
     const base=i*length;
     const idle=(t*.54%1+1)%1*4,walk=((a.stride/(2*Math.PI))%1+1)%1*16;
     const f=Math.floor(idle),g=Math.floor(walk),f0=f*length,f1=((f+1)%4)*length;
     const w0=(8+g)*length,w1=(8+(g+1)%16)*length;
     const nap=a.down,move=a.gait*(1-nap),stay=1-move-nap;
     const u=idle-f,v=walk-g;
     const wa=(1-u)*stay,wb=u*stay,wc=(1-u)*nap,wd=u*nap,we=(1-v)*move,wf=v*move;
     for(let j=0;j<length;j++){
       rows[base+j]=frames[f0+j]*wa+frames[f1+j]*wb+
         frames[4*length+f0+j]*wc+frames[4*length+f1+j]*wd+
         frames[w0+j]*we+frames[w1+j]*wf;
     }
     // Offset the authored head in its posed space; ears inherit the same
     // pivot. The muzzle and eyes stay together through every greeting.
     pivot.set(0,1.34,.63).applyMatrix4(joint.fromArray(rows,base+64));
     const pitch=.46*a.lean-.20*a.listen-.63*a.alert;
     turn.makeRotationFromEuler(e.set(pitch,a.turn,.11*a.listen*Math.sin(t*1.9),'YXZ'));
     turn.setPosition(center.copy(pivot).applyMatrix4(turn).negate().add(pivot));
     for(let k=4;k<=6;k++)joint.fromArray(rows,base+16*k).premultiply(turn).toArray(rows,base+16*k);
     const size=a.size*.303,short=a.pup?.84:1;
     center.copy(a.point).addScaledVector(a.n,.004-.045*size*nap*short+.045*a.jump);
     wolves.setMatrixAt(i,mx.compose(center,a.rotation,s.set(size*(a.pup?1.06:1),size*short,size*short)));
     center.copy(a.point).addScaledVector(a.n,.006);
     contact.setMatrixAt(i,mx.compose(center,a.rotation,s.set(.151*a.size,1,.30*a.size*short)));
   }
   function write(t,alpha=1,count=actors.length){
     coat.opacity=alpha;coat.transparent=alpha<1;shade.opacity=.23*alpha;
     for(let i=0;i<count;i++)pose(i,actors[i],t+actors[i].offset);
     wolves.count=contact.count=count;
     wolves.instanceMatrix.needsUpdate=contact.instanceMatrix.needsUpdate=palette.needsUpdate=true;
   }
   return {root,write};
 };
}
