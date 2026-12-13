import * as T from 'three';
import {RADIUS as LEGACY_RADIUS} from './sphere-map.js';
import {campfireSparks} from './campfire.js';

// Same space as the original snow globe. All picking, including the 9px
// accommodation for the smallest animals, happens on tap, not while orbiting.
const V=T.Vector3, ease=T.MathUtils.smoothstep, tau=2*Math.PI;
export function snowReactions({scene,canvas,globe,map,landscape,ambience,rabbit,wolf,onDoor,onBell,groundMeshes,waterMeshes,village,scenery,bears,fauna,traveller,owl}){
 const RADIUS=map.radius??LEGACY_RADIUS;
 const {firs,home,chimneys}=landscape;
 const {wildlife,geese,flockN,flockTap}=ambience;
 const {grazers,robins,cat,parts}=wildlife;
 const owner=home.owner,flue=chimneys[0],targets=[],tapMeshes=[],byMesh=new Map();
 const ray=new T.Raycaster(),local=new T.Matrix4(),temp=new V(),I=new T.Quaternion();
 const stamp=new Map();let hits=0,last=null,lastAt=-10,activeTree=null,burst=null,flight=null,groundContact=null;
 // Each target points at *one* transform, including each member of a batch.
 function track(kind,id,root,center,tolerance,run){
   const t={kind,id,root,center,tolerance,run,key:kind+':'+id};targets.push(t);
   if(root)root.traverse(o=>{if(o.isMesh){byMesh.set(o,()=>t);tapMeshes.push(o);}});
   return t;
 }
 const world=(o,h=0)=>()=>o.localToWorld(new V(0,h,0));
 const face=(root,cam)=>root.worldToLocal(cam.position.clone()).x<0?-1:1;
 const ownerTarget=track('owner',0,owner,world(owner,.66),8,(t,c)=>{owner.userData.hello=t;owner.userData.sign=face(owner,c);});
 const residents=wildlife.visitors;
 for(const [i,g] of grazers.entries())track('deer',i,g.root,world(g.root,.69),10,(t,c)=>{
   if(g===residents.young){residents.scare(t);return;}
   g.hail=t;g.sign=face(g.root,c);
 });
 for(const {key,animals,batches} of residents.species){
   const entries=animals.map(a=>{
     const entry=track(key,a.id,null,()=>new V(0,.35,0).applyMatrix4(a.root.matrix),9,()=>residents.nudge(a));
     entry.present=()=>batches[0]?.visible!==false;return entry;
   });
   for(const part of batches){tapMeshes.push(part);byMesh.set(part,h=>entries[h.instanceId]);}
 }
 if(cat)track('cat',0,cat.root,world(cat.root,.53),9,(t,c)=>{cat.hail=t;cat.sign=face(cat.root,c)});
 const birdTargets=robins.map((b,i)=>track('robin',i,null,()=>new V(0,.34,0).applyMatrix4(b.root.matrix),10,t=>{b.hail=t;}));
 for(const part of parts){tapMeshes.push(part);byMesh.set(part,h=>birdTargets[h.instanceId]);}
 const distant=flockN.map((p,i)=>track('goose',i,null,()=>p.clone(),8,t=>{flockTap[i]=t;}));
 tapMeshes.push(geese);byMesh.set(geese,h=>distant[Math.floor(h.faceIndex/geese.userData.facesPerBird)]);
 track('rabbit',0,rabbit.root,world(rabbit.root,.105),11,(t,c)=>{
   const r=rabbit.root,n=r.position.clone().normalize(),z=new V(0,0,1).applyQuaternion(r.quaternion);
   const side=new V().crossVectors(n,z).normalize();
   const start=r.position.clone(),q=r.quaternion.clone(),scale=r.scale.clone();
   // Keep the chosen lane on dry ground. Three quick, progressively lower hops.
   let best=-Infinity,dir;
   for(const a of [.78,-.78,.25,-.25,1.17,-1.17]){
    const d=z.clone().applyAxisAngle(n,a);let safety=Infinity;
    for(const j of [.26,.55,.83]){
      const foot=n.clone().addScaledVector(d,j/RADIUS).normalize();
      safety=Math.min(safety,landscape.obstacleClearance(foot),map.waterClearance(foot));
    }
    const score=Math.min(.23,safety)-.012*d.dot(side)*face(r,c);
    if(score>best){best=score;dir=d;}
   }
   flight={t,start,n,q,scale,dir,span:best<0?.47:.83};
 });
 function hare(t){
   if(!flight)return false;
   const {start,n,q,scale,dir,span}=flight,age=t-flight.t,r=rabbit.root;
   const u=Math.min(1,Math.max(0,(age-.21)/.94)),h=Math.abs(Math.sin(3*Math.PI*u))*(.15-.057*u);
   const p=n.clone().addScaledVector(dir,span*u/RADIUS).normalize();
   const f=dir.clone().addScaledVector(p,-dir.dot(p)).normalize(),right=new V().crossVectors(p,f);
   r.position.copy(start).lerp(p.clone().multiplyScalar(RADIUS+map.height(p)+.017+h),ease(age,.21,.33));
   r.quaternion.copy(q).slerp(I.setFromRotationMatrix(local.makeBasis(right,p,f)),ease(age,.12,.32));
   r.scale.copy(scale).multiplyScalar(1-ease(u,.79,1));r.scale.y*=1-.12*Math.sin(Math.PI*ease(age,0,.21));
   r.visible=u<1;
   if(!r.visible){flight=null;return true;}
   return false;
 }
 const {lodgeFaces,windowFaces,pitFrom,litFaces,lodge,bell}=home.taps;
 const chimney=track('chimney',0,null,()=>flue.p.clone().addScaledVector(flue.n,-.087),15,t=>{
   if(!burst){
    const texture=flue.puff[0].material.map;
    burst={puffs:[0,1,2].map(i=>{
      const m=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,toneMapped:false,depthWrite:false}));
      m.visible=false;m.name='Chimney puff '+i;scene.add(m);return m;
    })};
   }
   burst.start=t;
 });
 // These two non-clickable anchors exist only for proof. Real picking
 // below uses the full lodge silhouette from ANY angle, not anchor radii.
 track('house',0,null,()=>new V(.39,1.085,.17).applyMatrix4(lodge),0,chimney.run);
 track('house',1,null,()=>new V(-.372,.38,.53).applyMatrix4(lodge),0,chimney.run);
 const clickedDoor=new V(),doorWorldToLocal=lodge.clone().invert();
 const doorTarget=track('door',0,null,()=>new V(0,.44,.614).applyMatrix4(lodge),0,()=>onDoor?.());
 let bellTime=-Infinity;
 const bellTarget=bell&&track('bell',0,bell,()=>bell.localToWorld(new V(0,-.075,0)),12,(t)=>{
   bellTime=t;onBell?.();
 });
 const wolfTarget=track('wolf',0,null,()=>{const w=wolf?.state();return w?.n?new V().copy(w.n).multiplyScalar(RADIUS+map.height(w.n)+.34):new V();},0,()=>wolf?.tap?wolf.tap():wolf?.shoo());
 const sparks=campfireSparks(scene);
 const fires=[home.campfire,traveller?.campfire].filter(Boolean);
 const fireTargets=fires.map((fire,i)=>{
   const entry=track('fire',i,fire.root,fire.centre,17,t=>sparks.strike(fire,t));
   entry.present=()=>fire.lit();return entry;
 });
 const fire=fireTargets[0];
 tapMeshes.push(litFaces);byMesh.set(litFaces,h=>h.faceIndex<windowFaces?chimney:null);
 byMesh.set(home.cabin,h=>{
   if(h.faceIndex>=pitFrom)return fire;
   if(h.faceIndex>=lodgeFaces)return null;
   clickedDoor.copy(h.point).applyMatrix4(doorWorldToLocal);
   return Math.abs(clickedDoor.x)<.173&&clickedDoor.y>.12&&clickedDoor.y<.748&&clickedDoor.z>.526&&clickedDoor.z<.669?doorTarget:chimney;
 });
 const leafScale=new V();
 let flakes,leafSeason=null;
 function setSeason(profile){
   const next=profile?.lab&&profile.name!=='winter'?profile.name:null;
   if(next===leafSeason)return;
   if(activeTree)restore();
   leafSeason=next;
 }
 function shake(mesh,index,t,item=null){
   if(activeTree)restore();
   const rest=item?.transform.clone()??new T.Matrix4();if(!item)mesh.getMatrixAt(index,rest);
   activeTree={mesh,index,t,rest,item};
   if(!flakes){
    flakes=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xf3fbff}),19);
    flakes.frustumCulled=false;flakes.instanceMatrix.setUsage(T.DynamicDrawUsage);
    flakes.name='Loose powder';scene.add(flakes);
   }
   const leaf=!!leafSeason;
   flakes.count=leaf?(leafSeason==='autumn'&&item?.stand?13:6):19;
   flakes.name=leaf?'Drifting leaves':'Loose powder';
   flakes.material.color.set(!leaf?0xf3fbff:!item?.stand?0x84b655:
     leafSeason==='autumn'?0xf6ae36:leafSeason==='spring'?0xc2de66:0x98bd44);
   flakes.visible=true;
 }
 for(const [type,mesh] of firs.meshes.entries()){
   const perTree=[];
   for(let i=0;i<mesh.count;i++)perTree.push(track('fir',type+'-'+i,null,()=>{
     mesh.getMatrixAt(i,local);return new V(0,.55,0).applyMatrix4(local).applyMatrix4(mesh.matrixWorld);
   },0,t=>shake(mesh,i,t)));
   tapMeshes.push(mesh);byMesh.set(mesh,h=>perTree[h.instanceId]);
 }
 for(const mesh of scenery?.treeMeshes??[]){
   tapMeshes.push(mesh);byMesh.set(mesh,h=>{
     const item=scenery.treeAt(mesh,h.instanceId);
     return item&&{kind:'fir',key:'alpine-fir:'+item.pickId,run:t=>shake(mesh,h.instanceId,t,item)};
   });
 }
 function treeSlot(){
   const {item,mesh,index}=activeTree;
   if(!item)return {mesh,index};
   if(item.mesh.visible&&scenery.treeAt(item.mesh,item.index)===item)return item;
   return null;
 }
 function treeMatrix(matrix){
   const slot=treeSlot();
   if(slot){slot.mesh.setMatrixAt(slot.index,matrix);slot.mesh.instanceMatrix.needsUpdate=true;}
 }
 function restore(){
   treeMatrix(activeTree.rest);activeTree=null;flakes.visible=false;
 }
 function update(t){
   if(bell&&t-bellTime<1.85){
     const age=t-bellTime;
     bell.rotation.z=.66*Math.sin(age*17.3)*Math.exp(-2.85*age)*(1-ease(age,1.36,1.85));
     bell.rotation.x=.27*Math.sin(age*16.1)*Math.exp(-3.2*age)*(1-ease(age,1.36,1.85));
   }else if(bell&&(bell.rotation.z||bell.rotation.x)){bell.rotation.z=bell.rotation.x=0;}
   if(activeTree){
     const {rest}=activeTree,d=t-activeTree.t;
     if(d>=1.54)restore();
     else{
       const angle=.285*Math.sin(14*d)*Math.exp(-2.48*d);
       treeMatrix(local.makeRotationZ(angle).premultiply(rest));
       for(let i=0;i<flakes.count;i++){
         const a=i*2.39,u=(d-.087-.073*(i%5))/.92;
         if(leafSeason){
           // Drift and roll in the tree's frame, even on the far hemisphere.
           const drift=a+u*(i%2?2.7:-2.25),r=.136+.041*(i%3)+.197*u;
           temp.set(Math.sin(drift)*r,.61+.056*(i%6)-.812*u,Math.cos(drift)*r).applyMatrix4(rest);
           const size=(.026+.005*(i%4))*ease(u,0,.12)*(1-ease(u,.68,1));
           flakes.setMatrixAt(i,local.makeRotationY(a+6*u).scale(leafScale.set(size,.39*size,.24*size)).setPosition(temp));
           continue;
         }
         const r=.095+.044*(i%3)+.24*u;
         temp.set(Math.sin(a)*r,.43+.088*(i%6)-.95*u*u,Math.cos(a)*r).applyMatrix4(rest);
         const size=(.014+.005*(i%4))*ease(u,0,.091)*(1-ease(u,.61,.92));
         flakes.setMatrixAt(i,local.makeScale(size,size,size).setPosition(temp));
       }
       flakes.instanceMatrix.needsUpdate=true;
     }
   }
   if(burst&&Number.isFinite(burst.start)){
     burst.puffs.forEach((o,i)=>{
       const u=(t-burst.start-i*.355)/1.79;o.visible=u>=0&&u<1;
       if(!o.visible)return;
       o.position.copy(flue.p).addScaledVector(flue.n,.077+u*1.19).addScaledVector(flue.d,u*.43+u*u*.47+.055*Math.sin(8*u+i)*ease(u,0,.34));
       const w=(.255+.44*u)*(1+.074*Math.sin(i*4+u*7));
       o.scale.set(w,w*(.73+.11*Math.sin(5*u+i)),1);
       o.material.rotation=.53*Math.sin(i*2.1+u*3.6)-.16;
       o.material.opacity=.81*ease(u,0,.073)*(1-ease(u,.33,1));
     });
     if(t-burst.start>=2.51)burst.start=-Infinity;
   }
   sparks.update(t);
 }
 // Only hard opaque snow props block a hit. Moving robin instances and the
 // procedural goose triangles use a bounding sphere recomputed at tap time.
 const groundOwners=new Set(groundMeshes??[globe]);
 const blockers=[...groundOwners,...(waterMeshes??[]),home.cabin,...landscape.rocks,...(scenery?.rockMeshes??[])].filter(Boolean);
 const all=[...tapMeshes,...blockers];
 const extra=[['wolf',wolf],['bear',bears],['wildlife',fauna],['caravan',traveller],['owl',owl]].filter(([,p])=>p);
 function visiblePick(h){
   for(let o=h.object;o;o=o.parent)if(!o.visible)return false;
   if((!owner.visible||owner.userData.inDoorway)&&byMesh.get(h.object)?.(h)===ownerTarget)return false;
   return true;
 }
 function prepare(){
   scene.updateMatrixWorld(true);
   for(const part of parts)part.computeBoundingSphere();
   for(const g of residents.species)for(const part of g.batches)part.computeBoundingSphere();
   geese.geometry.computeBoundingSphere();
 }
 function pick(ptr,camera,limit){
   prepare();ray.setFromCamera(ptr,camera);
   const contact=ray.intersectObjects(all,false).find(h=>h.distance<limit&&visiblePick(h));
   blocked=!!contact;
   opaqueDistance=contact?.distance??limit;
   groundContact=groundOwners.has(contact?.object)?contact.point:null;
   let winner=null;
   for(const [kind,p] of extra){
     const hit=p.pick?.(ray);
     if(!hit||!Number.isFinite(hit.distance)||hit.distance>=opaqueDistance)continue;
     opaqueDistance=hit.distance;winner={kind,key:kind+':'+hit.index,run:(_,c)=>p.tapIndex(hit.index,c)};
   }
   if(winner)return winner;
   if(!wolf?.pick){
     const wolfDistance=wolf?.hit(ray.ray)??Infinity;
     if(Number.isFinite(wolfDistance)&&wolfDistance<opaqueDistance){opaqueDistance=wolfDistance;return wolfTarget;}
   }
   const exact=contact&&byMesh.get(contact.object)?.(contact);
   if(exact&&exact!==chimney)return exact;
   if(Number.isFinite(limit))return exact??null;
   // A low orbit can put the small flame in front of the house. Only
   // allow a nearby finger miss to override the house, not a pet/person.
   if(exact===chimney){
     if(bellTarget){
       const frame=canvas.getBoundingClientRect(),centre=bellTarget.center(),projected=centre.clone().project(camera);
       if(Math.hypot((projected.x-ptr.x)*frame.width*.5,(projected.y-ptr.y)*frame.height*.5)<=11&&
          centre.distanceTo(camera.position)<contact.distance+.13){
         ray.setFromCamera(projected,camera);
         const h=ray.intersectObjects(all,false).find(visiblePick);
         if(h&&byMesh.get(h.object)?.(h)===bellTarget)return bellTarget;
       }
     }
     const frame=canvas.getBoundingClientRect(),p=fire.center(),s=p.clone().project(camera);
     if(Math.hypot((s.x-ptr.x)*frame.width*.5,(s.y-ptr.y)*frame.height*.5)>14||p.distanceTo(camera.position)>contact.distance+.05)return chimney;
     ray.setFromCamera(s,camera);
     const h=ray.intersectObjects(all,false).find(visiblePick);
     return h&&byMesh.get(h.object)?.(h)===fire?fire:chimney;
   }
   const frame=canvas.getBoundingClientRect();
   let nearest=null,best=Infinity;
   for(const obj of targets){
     if(!obj.tolerance||obj.root?.visible===false||obj.present?.()===false||(obj===ownerTarget&&owner.userData.inDoorway))continue;
     const p=obj.center(),s=p.clone().project(camera);
     if(Math.abs(s.z)>1)continue;
     const distance=Math.hypot((s.x-ptr.x)*frame.width*.5,(s.y-ptr.y)*frame.height*.5);
     if(distance>=best||distance>obj.tolerance)continue;
     ray.setFromCamera(s,camera);
     const hit=ray.intersectObjects(all,false).find(visiblePick);
     if(hit&&byMesh.get(hit.object)?.(hit)!==obj&&hit.distance<p.distanceTo(camera.position)-(obj.kind==='chimney'?.22:.03))continue;
     best=distance;nearest=obj;
   }
   return nearest;
 }
 let opaqueDistance=Infinity,blocked=false;
 function tap(ptr,camera,t,limit=Infinity){
   const obj=pick(ptr,camera,limit);
   if(village){
     ray.setFromCamera(ptr,camera);
     if(village.tap(ray.ray,opaqueDistance))return true;
   }
   if(!obj)return false;
   // A real stone surface owns the tap, but a cold fire has not reacted.
   if(obj.kind==='fire'&&obj.present?.()===false)return true;
   if(t-lastAt<.16||t-(stamp.get(obj.key)??-10)<1.60)return true;
   stamp.set(obj.key,t);lastAt=t;hits++;last=obj.key;obj.run(t,camera);return true;
 }
 function evidence(camera,t,includeTargets=false){
   const out={hits,last,age:t-lastAt,bellAngle:bell?.rotation.z??0,tree:activeTree?.index??null,treeKey:activeTree?.item?.pickId??null,snow:!leafSeason&&!!flakes?.visible,leaves:!!leafSeason&&!!flakes?.visible,smoke:burst?.puffs.filter(o=>o.visible).length??0,sparks:sparks.count(fires[0]),fireAge:sparks.age(fires[0],t),
    fires:fires.map((f,i)=>({id:'fire:'+i,lit:f.lit(),level:f.level,sparks:sparks.count(f),age:sparks.age(f,t)})),
    hare:flight?t-flight.t:null,owner:owner.userData.hello??null,robin:robins.map(b=>b.hail??null),deer:grazers.map(g=>g.hail??null),goose:flockTap.map(v=>Number.isFinite(v)?v:null)};
   if(includeTargets){
     prepare();const frame=canvas.getBoundingClientRect();out.targets=[];
     const show=(key,p)=>{
       const s=p.clone().project(camera);
       if(Math.abs(s.x)>=1||Math.abs(s.y)>=1||Math.abs(s.z)>=1||p.dot(camera.position)<=0)return;
       out.targets.push({key,x:frame.left+(s.x+1)*frame.width*.5,y:frame.top+(1-s.y)*frame.height*.5});
     };
     for(const obj of targets){
       if(obj.root?.visible===false||obj.present?.()===false||(obj===ownerTarget&&owner.userData.inDoorway)||(obj===wolfTarget&&(wolf?.pick||!wolf?.state()?.targetable)))continue;
       show(obj.key,obj.center());
     }
     for(const item of scenery?.trees??[])if(item.mesh.visible&&scenery.treeAt(item.mesh,item.index)===item)
       show('alpine-fir:'+item.pickId,new V(0,.49,0).applyMatrix4(item.transform));
     if(traveller?.root.visible)for(const [id,p] of traveller.tapWitnesses())show('caravan:'+id,p);
     if(wolf?.pick)for(const [i,a] of (wolf.state()?.pack??[]).entries())if(a.visible)
       show('wolf:'+i,a.point.clone().addScaledVector(a.n,(.28-.13*a.down)*a.size));
   }
   return out;
 }
 // The V10 dog tap affordance is intentionally larger than his silhouette.
 // Do not steal exact hits on the firepit in that padding. The front-most
 // actual dog surface, or any other occluder, still owns the tap.
 function fireOverlap(ptr,camera,t,actor){
   const p=fire.center(),s=p.clone().project(camera),r=canvas.getBoundingClientRect();
   const pxPerUnit=r.height/(2*Math.tan(camera.fov*Math.PI/360)*Math.max(1,camera.position.distanceTo(p)-.45));
   if(Math.hypot((ptr.x-s.x)*r.width/2,(ptr.y-s.y)*r.height/2)>.36*pxPerUnit+3)return false;
   prepare();ray.setFromCamera(ptr,camera);
   const h=ray.intersectObjects(all,false).find(visiblePick);
   if(!h||byMesh.get(h.object)?.(h)!==fire)return false;
   const dogParts=[];
   actor.traverseVisible(o=>{
     if(!o.isMesh||o.material?.visible===false)return;
     if(o.isSkinnedMesh){o.computeBoundingSphere();if(o.boundingBox)o.computeBoundingBox();}
     dogParts.push(o);
   });
   const dog=ray.intersectObjects(dogParts,false)[0];
   if(dog&&dog.distance<=h.distance+.002)return false;
   return tap(ptr,camera,t);
 }
 function blockedByCabin(ptr,camera,centre){
   ray.setFromCamera(ptr,camera);
   const hit=ray.intersectObject(home.cabin,false)[0];
   return !!hit&&hit.faceIndex<lodgeFaces&&hit.distance<centre.distanceTo(camera.position)-.22;
 }
 function withoutPuffs(draw){
   if(!burst)return draw();
   const visible=burst.puffs.map(x=>x.visible);
   for(const x of burst.puffs)x.visible=false;
   try{return draw();}finally{burst.puffs.forEach((x,i)=>{x.visible=visible[i];});}
 }
 function resetFires(){
   sparks.clear();for(let i=0;i<fires.length;i++)stamp.delete('fire:'+i);
   if(last?.startsWith('fire:')){lastAt=-Infinity;last=null;}
 }
 return {setSeason,tap,fireOverlap,blockedByCabin,update,evidence,hare,withoutPuffs,resetFires,get ground(){return groundContact;},get blocked(){return blocked;},get fleeing(){return !!flight},endHare(){flight=null;}};
}

