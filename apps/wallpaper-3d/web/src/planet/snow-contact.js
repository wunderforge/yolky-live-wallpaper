import * as T from 'three';
const V=T.Vector3;
// One batch for the three moving actors (the static depth map deliberately
// excludes them). The shadow centres follow the feet; their long axes
// follow the projected sun. All vectors and buffers are retained.
export function contactShadows(scene,key,dog,owner){
 const c=document.createElement('canvas'); c.width=c.height=64;
 const g=c.getContext('2d'),grad=g.createRadialGradient(32,32,0,32,32,32);
 for (const [at,a] of [[0,.92],[.35,.8],[.68,.43],[1,0]])grad.addColorStop(at,'rgba(255,255,255,'+a+')');
 g.fillStyle=grad;g.fillRect(0,0,64,64);
 const tex=new T.CanvasTexture(c);
 const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(72),3).setUsage(T.DynamicDrawUsage),color=new T.BufferAttribute(new Float32Array(96),4).setUsage(T.DynamicDrawUsage);
 const uv=[],idx=[];
 for(let i=0;i<6;i++){const k=i*4;uv.push(0,0,1,0,1,1,0,1);idx.push(k,k+1,k+2,k,k+2,k+3);}
 geo.setAttribute('position',pos);geo.setAttribute('color',color);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
 const material=new T.MeshBasicMaterial({map:tex,vertexColors:true,transparent:true,depthWrite:false,toneMapped:false});
 const mesh=new T.Mesh(geo,material); mesh.name='Blue snow at their feet';mesh.frustumCulled=false;mesh.renderOrder=-1;scene.add(mesh);
 const axis=new V(),across=new V(),pt=new V(),centre=new V(),normal=new V(),away=new V(),sun=new V();
 function soft(k,along,width,len,opacity){
   across.crossVectors(along,normal).normalize();
   for(let i=0;i<4;i++){
     pt.copy(centre).addScaledVector(across,i===1||i===2?width:-width).addScaledVector(along,i>1?len:-len);
     pos.setXYZ(k+i,pt.x,pt.y,pt.z);color.setXYZW(k+i,.034,.071,.142,opacity);
   }
 }
 function draw(a,k,canine,sleeping,jumping){
   normal.copy(a.position).normalize();axis.set(0,0,1).applyQuaternion(a.quaternion);
   axis.addScaledVector(normal,-axis.dot(normal)).normalize();
   const dot=normal.dot(sun);
   away.copy(sun).multiplyScalar(-1).addScaledVector(normal,dot).normalize();
   const lift=canine&&sleeping?.014:.005;
   centre.copy(a.position).addScaledVector(normal,lift);
   soft(k,axis,canine?.164:.172,canine?.355:.142,jumping?.13:.48);
   const height=canine?(sleeping?.092:.23):.49;
   const travel=Math.min(canine?.39:.70,height*Math.sqrt(Math.max(0,1-dot*dot))/Math.max(.24,dot));
   centre.addScaledVector(away,travel*.48);
   soft(k+4,away,canine?.21:.159,travel*.58+(canine?.178:.075),.28*T.MathUtils.smoothstep(dot,.04,.54));
 }
 return (sleeping,jumping,friend)=>{
   sun.copy(key.position).normalize();
   draw(dog,0,true,sleeping,jumping);if(owner.visible&&!owner.userData.inDoorway)draw(owner,8,false,false,false);else for(let i=8;i<16;i++)color.setW(i,0);
   if(friend?.visible&&friend.actor)draw(friend.actor,16,true,friend.phase==='nap',false);else for(let i=16;i<24;i++)color.setW(i,0);
   pos.needsUpdate=color.needsUpdate=true;
 };
}
