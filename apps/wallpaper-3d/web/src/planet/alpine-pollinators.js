import * as T from 'three';

// Small seasonal movement in a near lens. The whole layer is a single
// instanced draw and does no wing/buffer work outside the local lens.
const seed=(i,n)=>{let x=Math.imul((n|0)^Math.imul(i+19,0x66d7335f),0x45d9f3b);x=Math.imul(x^(x>>>16),0x45d9f3b);return ((x^(x>>>16))>>>0)/4294967296;};
const ease=T.MathUtils.smoothstep,rot=new T.Vector3(0,0,1),north=new T.Vector3(0,1,0);
function wing(){
 const p=[0,0,-.006, .024,0,.051, .100,0,.065, .102,0,.014, .067,0,-.047, .026,0,-.038, .032,0,.010];
 const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3));
 geo.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6]);
 const c=[.36,.74,.91,1,.80,.62,1].flatMap(v=>[v,v,v]);
 geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
 return geo;
}
export function alpinePollinators(scene,map,home){
 const geo=wing(),mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:true});
 const batch=new T.InstancedMesh(geo,mat,6);
 batch.instanceMatrix.setUsage(T.DynamicDrawUsage);batch.frustumCulled=false;batch.visible=false;
 batch.name='Alpine life | cottage moths';scene.add(batch);
 const R=map.radius,poses=[],pos=new T.Vector3(),n=new T.Vector3(),x=new T.Vector3(),z=new T.Vector3();
 const basis=new T.Matrix4(),matrix=new T.Matrix4(),q=new T.Quaternion(),hinge=new T.Quaternion(),size=new T.Vector3();
 const moths=[0xcdb795,0xdcc8a8,0xbfb09e];
 function patch(centre,count){
   if(!centre)return;const up=centre.clone().normalize(),right=new T.Vector3().crossVectors(north,up).normalize();
   if(right.lengthSq()<.1)right.set(1,0,0);
   const forward=new T.Vector3().crossVectors(up,right);
   for(let i=0;i<count;i++){
     const id=poses.length,tint=new T.Color(moths[i%moths.length]);
     const anchor=up.clone().addScaledVector(right,(seed(id,2)-.5)*.35/R)
       .addScaledVector(forward,(seed(id,6)-.5)*.18/R).normalize();
     poses.push({id,kind:'moth',anchor,right,forward,ground:anchor.clone().multiplyScalar(R+map.height(anchor)),
       size:.64+seed(id,7)*.25,tint,visible:false,activity:'roost'});
   }
 }
 patch(home.at(.62,-.59,new T.Vector3()),3);
 function update(second,{season,camera,sun,dogN}={}){
   let used=0;
   for(const a of poses){
     a.visible=false;
     const warm=['spring','summer','autumn'].includes(season?.name);
     if(!warm||season.name!=='summer'&&a.id===2)continue;
     if(camera&&(camera.position.distanceToSquared(a.ground)>14.8**2||a.anchor.dot(camera.position)<R-.4))continue;
     const light=sun?a.anchor.dot(sun):.65,reveal=1-ease(light,.02,.14);
     if(reveal<.01)continue;
     const spooked=dogN?1-ease(dogN.distanceToSquared(a.anchor),(.31/R)**2,(.67/R)**2):0;
     const clock=second+(59*a.id%41),span=10+seed(a.id,1)*4;
     const slot=Math.floor(clock/span),age=clock-slot*span,visit=seed(a.id,slot);
     const t=age/span,take=.14+visit*.18;
     const flight=ease(t,take*.48,take)*(1-ease(t,.86,1));
     const spanX=.19*(.75+visit*.45),spanY=.16;
     // Close the trajectory before picking the next angle around the light.
     const heading=visit*Math.PI*2,phase=t*Math.PI*6+heading;
     const wave=Math.sin(phase)*spanX*flight,drift=Math.cos(phase*.83)*spanY*flight;
     n.copy(a.anchor).addScaledVector(a.right,wave/R).addScaledVector(a.forward,drift/R).normalize();
     const height=.33+flight*(.12+.077*Math.sin(phase*1.7));
     pos.copy(n).multiplyScalar(R+map.height(n)+height+spooked*.19);
     z.copy(a.forward).multiplyScalar(Math.cos(phase+1)).addScaledVector(a.right,Math.sin(phase+1));
     z.addScaledVector(n,-n.dot(z)).normalize();
     x.crossVectors(n,z).normalize();z.crossVectors(x,n).normalize();
     q.setFromRotationMatrix(basis.makeBasis(x,n,z));
     const flap=.62*flight*Math.sin(second*46+a.id*3.37)+(1-flight)*.63;
     for(const side of [-1,1]){
       hinge.setFromAxisAngle(rot,flap*side).premultiply(q);
       // A negative axis is safe for a double-sided, unlit instanced mesh.
       size.set(a.size*side*reveal,a.size*reveal,a.size*reveal);
       batch.setMatrixAt(used,matrix.compose(pos,hinge,size));
       if(batch.instanceColor===null||batch.instanceColor.getX(used)!==Math.fround(a.tint.r)||
          batch.instanceColor.getY(used)!==Math.fround(a.tint.g)||batch.instanceColor.getZ(used)!==Math.fround(a.tint.b)){
         batch.setColorAt(used,a.tint);batch.instanceColor.needsUpdate=true;
       }
       used++;
     }
     a.visible=true;a.activity=spooked>.2?'lift-away':flight>.18?'orbit-light':'pause-at-eave';
   }
   batch.count=used;batch.visible=used>0;
   if(used){
     batch.instanceMatrix.clearUpdateRanges();batch.instanceMatrix.addUpdateRange(0,used*16);
     batch.instanceMatrix.needsUpdate=true;
   }
 }
 return {update,batch,state:()=>poses.map(({id,kind,visible,activity})=>({id,kind,visible,activity}))};
}
