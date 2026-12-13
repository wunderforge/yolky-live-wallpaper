import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';

const wrap=(x,span)=>((x%span)+span)%span;
const norm=x=>T.MathUtils.clamp(x,0,1);

// Horse is placed and steered by the existing traveller. The art asset
// supplies the pose only: it must not animate itself along the route.
export async function loadTravellerHorse(base,{
  file='models/traveller-horse.glb',height=.953,yaw=0,hitch={x:.139,y:.479,z:.107},
  idle='Idle',walk='Walk',graze='Graze',neck='Neck',head='Head',stridePeriod=.92,strideModel=1.05,centerZ=0,
}={}){
  const decoder=new DRACOLoader().setDecoderPath(base+'models/yolky-draco/');
  let asset;
  try{asset=await new GLTFLoader().setDRACOLoader(decoder).loadAsync(base+file);}
  finally{decoder.dispose();}
  const clips=new Map(asset.animations.map(c=>[c.name,c]));
  if(!clips.has(walk))throw new Error('Traveller horse requires a real stationary walk clip');
  const ext=new T.Box3().setFromObject(asset.scene,true),span=ext.max.y-ext.min.y;
  if(!Number.isFinite(span)||span<.01)throw new Error('Empty traveller horse');
  const scale=height/span;
  const middle=ext.getCenter(new T.Vector3()),mount=new T.Vector3(hitch.x,hitch.y,hitch.z);
  const girthGeometry=new T.TorusGeometry(1,.041,6,24);
  const girthMaterial=new T.MeshStandardMaterial({color:0x3e3025,roughness:.91});
  return root=>{
    const group=new T.Group(),model=new T.Group(),body=clone(asset.scene);
    group.name='Traveller horse | authored model';group.add(model);model.add(body);root.add(group);
    model.rotation.y=yaw;
    model.scale.setScalar(scale);
    body.position.x-=middle.x;body.position.z-=centerZ??middle.z;
    model.position.y=.003-ext.min.y*scale;
    model.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true;}});
    // Use the same dark leather as the short traces on the cart.
    const girth=new T.Mesh(girthGeometry,girthMaterial);girth.name='Working leather girth';
    girth.position.copy(mount);girth.position.x=0;girth.position.y+=.019;
    girth.scale.set(mount.x,.158,.325);group.add(girth);
    const mixer=new T.AnimationMixer(body);
    const make=name=>{
      const c=clips.get(name);
      if(!c)return null;
      const a=mixer.clipAction(c).play().setEffectiveWeight(0);
      a.paused=true;return a;
    };
    const atRest=make(idle),inWalk=make(walk),atGrass=make(graze);
    const neckBone=body.getObjectByName(neck),headBone=body.getObjectByName(head);
    const neckPose=new T.Quaternion(),headPose=new T.Quaternion();
    let ownPose=false,speed=0,grazeWeight=0,phase=0,last=null,lastRoad=null;
    function pose(seconds,pace,bow,_rest,_excited,road,attention=0){
      if(ownPose){if(neckBone)neckBone.quaternion.copy(neckPose);if(headBone)headBone.quaternion.copy(headPose);}
      const dt=last===null?0:T.MathUtils.clamp(seconds-last,0,.1);
      last=seconds;
      const blend=dt>0?1-Math.exp(-dt*9):1;
      speed+=(norm(pace)-speed)*blend;
      grazeWeight+=(norm(bow)*(1-speed)-grazeWeight)*blend;
      if(Number.isFinite(road)){
        const travelled=lastRoad===null?0:road-lastRoad;
        lastRoad=road;
        if(travelled>=0&&travelled<.8)phase=wrap(phase+travelled/(strideModel*scale),1);
      }else phase=wrap(phase+dt*speed/stridePeriod,1);
      const down=atGrass?grazeWeight:0,gait=speed*(1-down);
      function clip(a,time,w){if(a){a.time=time*a.getClip().duration;a.setEffectiveWeight(w);}}
      clip(atRest,wrap(seconds*.28,1),1-gait-down);
      clip(inWalk,phase,atRest?gait:1-down);
      clip(atGrass,wrap(seconds*.29,1),down);
      mixer.update(0);
      if(neckBone)neckPose.copy(neckBone.quaternion);
      if(headBone)headPose.copy(headBone.quaternion);
      ownPose=true;
      if(!atGrass&&grazeWeight>.001){
        neckBone?.rotateX(.44*grazeWeight);
        headBone?.rotateX(.18*grazeWeight);
      }
      // Signed attention turns towards the viewer, additive to the walk.
      // Sirocco was rigged Z-up, so local Z is the turn, X is the nod.
      if(attention){
        const turn=T.MathUtils.clamp(attention,-1,1),perk=Math.abs(turn);
        neckBone?.rotateX(-(.108+.26*grazeWeight)*perk);
        headBone?.rotateX(-(.169+.12*grazeWeight)*perk);
        neckBone?.rotateZ(.15*turn);
        headBone?.rotateZ(.275*turn);
      }
    }
    const left=body.getObjectByName('Hitch.L'),right=body.getObjectByName('Hitch.R');
    return {group,pose,hitch(side,out){
      const anchor=side<0?left:right;
      if(anchor)return group.worldToLocal(anchor.getWorldPosition(out));
      return out.set(side*mount.x,mount.y,mount.z);
    }};
  };
}
