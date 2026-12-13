
import * as T from 'three';
const LIFE=38,MAX=26;
const clamp=(x)=>Math.max(0,Math.min(1,x));
export function createSnowTracks(scene,map,radius){
 const sites=new Array(MAX),up=new T.Vector3(),forward=new T.Vector3(),side=new T.Vector3(),anchor=new T.Vector3();
 const basis=new T.Matrix4(),rot=new T.Quaternion(),scale=new T.Vector3();
 const cursors=[{p:new T.Vector3(),side:1},{p:new T.Vector3(),side:-1}];
 const alpine=typeof map.sample==='function',biome={};
 const marks=[new T.Color(0x516d90),new T.Color(0x535831),new T.Color(0x665b4b)];
 let mesh=null,weight=null,next=0,painted=0,lastDraw=-1,lastPrune=-1,layoutDirty=true,thawed=false;
 function build(){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=48;
   const c=canvas.getContext('2d');
   c.fillStyle='#fff';
   const pad=(x,y,a,b,r=0)=>{c.beginPath();c.ellipse(x,y,a,b,r,0,2*Math.PI);c.fill();};
   pad(24,29,9,6);pad(11,17,3.8,4.4,.2);pad(20,11,3.6,4.9,.1);pad(29,11,3.6,4.9,-.1);pad(37,17,3.6,4.4,-.3);
   const tex=new T.CanvasTexture(canvas);
   const g=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
   weight=new T.InstancedBufferAttribute(new Float32Array(MAX),1).setUsage(T.DynamicDrawUsage);
   g.setAttribute('trackFade',weight);
   const material=new T.MeshBasicMaterial({map:tex,color:alpine?0xffffff:0x516d90,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,toneMapped:false});
   material.onBeforeCompile=shader=>{
     shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float trackFade; varying float traceOpacity;').replace('#include <begin_vertex>','#include <begin_vertex>\ntraceOpacity=trackFade;');
     shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float traceOpacity;').replace('#include <alphamap_fragment>','#include <alphamap_fragment>\ndiffuseColor.a*=traceOpacity;');
   };
   mesh=new T.InstancedMesh(g,material,MAX);mesh.name='Brief pawprints in the snow';mesh.frustumCulled=false;mesh.renderOrder=2;
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;mesh.visible=false;scene.add(mesh);
 }
 function sample(index,p,now,{allowed=true,small=false}={}){
   const c=cursors[index];if(!c||!p||!allowed)return;
   if(!c.p.lengthSq()){c.p.copy(p);return;}
   const d=c.p.distanceTo(p);
   if(d>.95){c.p.copy(p);return;} // don't draw through teleports, resets or long gaps
   if(d<.18)return;
   up.copy(p).normalize();
   anchor.copy(p);
   forward.subVectors(p,c.p).addScaledVector(up,-forward.dot(up)).normalize();
   c.p.copy(p);if(forward.lengthSq()<.5||map.waterClearance(up)<.11)return;
   side.crossVectors(up,forward).normalize();
   // Center each step just to one side of the travelled line.
   c.side=-c.side;anchor.addScaledVector(side,c.side*(small?.036:.049)).normalize();
   const h=radius+map.height(anchor)+.007;
   if(!mesh)build();
   const cell=sites[next]??(sites[next]={matrix:new T.Matrix4(),at:0});
   if(alpine){const b=map.sample(anchor,biome);cell.cover=b.grass>.54?1:b.rock>.64?2:thawed?1:0;}
   const size=small?.118:.138;
   rot.setFromRotationMatrix(basis.makeBasis(side,anchor,forward));
   cell.matrix.compose(anchor.multiplyScalar(h),rot,scale.set(size,1,size*.89));
   cell.at=now;next=(next+1)%MAX;lastDraw=-1;layoutDirty=true;
 }
 function tick(now){
   // Sample fade under a sub-frame budget. A still/empty world commits nothing.
   if(!mesh||!painted&&!layoutDirty||now-lastDraw<.18&&lastDraw>=0)return;
   lastDraw=now;let i=0;
   let active=0;for(const cell of sites)if(cell&&now-cell.at>=0&&now-cell.at<LIFE)active++;
   const moved=layoutDirty||active!==painted;
   for(const cell of sites){
     if(!cell)continue;
     const age=now-cell.at;
     if(age<0||age>=LIFE)continue;
     if(moved){mesh.setMatrixAt(i,cell.matrix);if(alpine)mesh.setColorAt(i,marks[cell.cover]);}
     weight.setX(i,(cell.cover===1?.18:cell.cover===2?.15:.30)*clamp(age/.15)*clamp((LIFE-age)/13));i++;
   }
   mesh.visible=i>0;mesh.count=i;painted=i;
   if(i){if(moved){mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}weight.needsUpdate=true;layoutDirty=false;}
   else if(now-lastPrune>1){sites.fill(undefined);lastPrune=now;}
 }
 function reset(){
   for(const c of cursors)c.p.set(0,0,0);
   sites.fill(undefined);next=painted=0;lastDraw=-1;layoutDirty=true;
   if(mesh){mesh.count=0;mesh.visible=false;}
 }
 function setSeason(profile){thawed=!!profile&&profile.name!=='winter';reset();}
 return {sample,tick,reset,setSeason,get count(){return painted;}};
}

