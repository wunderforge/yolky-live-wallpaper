import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';

const TAU=Math.PI*2;
const clamp=(x,a=0,b=1)=>T.MathUtils.clamp(x,a,b);
const cycle=x=>((x%1)+1)%1;

// This is the same route/intent interface as the old low-poly companion.
// The route machine never changes the asset's bind geometry.
export async function loadRiggedCompanion(base,{
  url='models/companion.glb',modelName='Sable | skinned Lapphund',height=.493,yaw=0,sitGround=-.012,lieGround=-.009,
  clips:{idle='Idle',walk='Walk',sit='SitIdle',lie='LieIdle',tail='TailWag'}={}
}={}){
  const decoder=new DRACOLoader().setDecoderPath(base+'models/yolky-draco/');
  let asset;
  try{asset=await new GLTFLoader().setDRACOLoader(decoder).loadAsync(base+url);}
  finally{decoder.dispose();}
  const hasSkin=asset.scene.getObjectsByProperty('isSkinnedMesh',true).length>0;
  const poses=new Map(asset.animations.map(clip=>[clip.name,clip]));
  if(!hasSkin||!poses.has(idle)||!poses.has(walk))throw Error('Companion must have actual skin, Idle and Walk');
  const floor=new T.Box3().setFromObject(asset.scene,true),h=floor.max.y-floor.min.y;
  if(!(h>.0001))throw Error('Companion bounds are empty');
  const size=height/h;
  const uniqueMaterials=new Set();
  asset.scene.traverse(o=>{
    if(!o.isMesh)return;
    // Contact shadows are already authored by the wallpaper; avoid a
    // second skinned shadow pass while the two dogs share the yard.
    o.castShadow=false;
    o.receiveShadow=true;
    for(const m of (Array.isArray(o.material)?o.material:[o.material])){
      if(!m?.isMeshStandardMaterial||uniqueMaterials.has(m))continue;
      uniqueMaterials.add(m);const previous=m.onBeforeCompile;
      m.onBeforeCompile=function(shader,renderer){
        previous.call(this,shader,renderer);
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
          'outgoingLight+=diffuseColor.rgb*vec3(.22,.24,.27);\n#include <opaque_fragment>');
      };
    }
  });
  return root=>{
    const actor=new T.Group(),visual=new T.Group(),mesh=clone(asset.scene);
    actor.name=modelName;
    visual.rotation.y=yaw;
    actor.add(visual);visual.add(mesh);root.add(actor);
    visual.scale.setScalar(size);
    visual.position.y=.004-floor.min.y*size;
    const mixer=new T.AnimationMixer(mesh);
    const action=name=>{
      const c=poses.get(name);
      return c?mixer.clipAction(c).play().setEffectiveWeight(0):null;
    };
    const standing=action(idle),step=action(walk),settle=action(sit),rest=action(lie);
    let tailAction=null;
    if(poses.has(tail)){
      const c=poses.get(tail).clone();
      c.tracks=c.tracks.filter(t=>/Tail[123]\./i.test(t.name));
      if(c.tracks.length){T.AnimationUtils.makeClipAdditive(c,0,c,24);tailAction=mixer.clipAction(c).play();}
    }
    const head=mesh.getObjectByName('Head'),neck=mesh.getObjectByName('Neck');
    const ears=['Ear.L','Ear.R'].map(k=>mesh.getObjectByName(k)).filter(Boolean);
    const pieces=[head,neck,...ears].filter(Boolean),basePose=pieces.map(()=>new T.Quaternion());
    const jaw=mesh.getObjectByName('Jaw')??null,jawBase=jaw?.quaternion.clone();
    const headTurn=new T.Vector3(0,1,0),jawHinge=new T.Vector3(1,0,0),q=new T.Quaternion();
    let prev=0,restoring=false;
    function bark(beat,turn){
      if(!head)return;
      const b=clamp(beat);
      head.quaternion.multiply(q.setFromAxisAngle(headTurn,clamp(turn,-.62,.62)*.72));
      head.rotateX(-.11*b);neck?.rotateX(-.065*b);
      if(jaw&&jawBase)jaw.quaternion.copy(jawBase).multiply(q.setFromAxisAngle(jawHinge,.15*b));
    }
    function pose(clock,gait,motion,bow,sniff,look,wag,tilt,seat,lift,nap,spring){
      if(restoring)pieces.forEach((p,i)=>p.quaternion.copy(basePose[i]));
      if(jaw&&jawBase)jaw.quaternion.copy(jawBase);
      const dt=clamp(clock-prev,0,.14);prev=clock;
      const doze=rest?clamp(nap):0,down=settle?clamp(seat)*(1-doze):0,go=clamp(motion)*(1-doze-down);
      standing.setEffectiveWeight(1-doze-down-go);
      step.setEffectiveWeight(go);step.time=step.getClip().duration*cycle(gait/TAU);step.paused=true;
      settle?.setEffectiveWeight(down);rest?.setEffectiveWeight(doze);
      if(tailAction){
        tailAction.setEffectiveWeight(clamp(.14+.83*wag)*(1-.87*doze));
        tailAction.setEffectiveTimeScale(.72+1.05*wag);
      }
      mixer.update(dt);
      pieces.forEach((p,i)=>basePose[i].copy(p.quaternion));restoring=true;
      // Resting pose offsets are measured on the particular asset;
      // follow their blend instead of snapping paws to a new floor.
      visual.position.y=.004-(floor.min.y+sitGround*down+lieGround*doze)*size+.32*spring;
      if(head){
        head.rotateX(clamp(.39*sniff+.27*bow-.89*lift,-.81,.56));
        head.quaternion.multiply(q.setFromAxisAngle(headTurn,clamp(look,-.62,.62)));
        head.rotateZ(.64*tilt);
      }
      neck?.rotateX(.33*sniff+.22*bow-.26*lift);
      ears.forEach((ear,i)=>{
        const perk=clamp(wag*(1-nap));
        ear.rotateZ((i?1:-1)*(.04+.13*perk)*Math.sin(clock*8.6+i*.66));
      });
    }
    return {actor,pose,bark};
  };
}
