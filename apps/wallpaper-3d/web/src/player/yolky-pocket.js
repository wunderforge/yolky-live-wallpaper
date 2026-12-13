import * as T from 'three';
import { makePaperTongue } from './yolky-mouth.js';
import {winterCoat} from './yolky-winter-coat.js';
import TROT from './yolky-trot-clip.json';
import POUNCE from './yolky-pounce-clip.json';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

// Keep upstream collision, terrain height, heading, camera target and world reveal.
// Only the visible character and its animations are replaced.
export async function installYolky(traveller, world, base, camera=null, proof=false) {
 const draco=new DRACOLoader().setDecoderPath(base+'models/yolky-draco/');
 const glb=await new GLTFLoader().setDRACOLoader(draco).loadAsync(base+'models/yolky.glb');
 draco.dispose();
 const doll=glb.scene;
 const rawBounds=new T.Box3().setFromObject(doll,true);
 const rawHeight=rawBounds.max.y-rawBounds.min.y;
 const initialScale=doll.scale.x;
 const uniformRoot=!doll.parent && initialScale>0 && doll.scale.y===initialScale && doll.scale.z===initialScale;
 // Upstream standing dog card: 236 / 1123.81 * 1.5 * 1.35 = .425 world units.
 const scale=.510/rawHeight; // 1.20x mobile readability trial; the camera is unchanged.
 doll.name='Yolky';
 doll.scale.setScalar(scale);
 doll.updateMatrixWorld(true);
 // Same pose, same pivot. A positive uniform rescale maps the lowest
 // point to the new floor, even with morphs and skinning. Don't reskin
 // every vertex twice at startup. Keep the exact path for other roots.
 const floorY=uniformRoot
   ? doll.position.y+(rawBounds.min.y-doll.position.y)*(scale/initialScale)
   : new T.Box3().setFromObject(doll,true).min.y;
 doll.position.y=-floorY+.004;
 const lit=new Set();
 doll.traverse(o=>{
   if(!o.isMesh)return;
   o.castShadow=true;
   o.receiveShadow=true;
   for(const m of Array.isArray(o.material)?o.material:[o.material]){
     if(!m.isMeshStandardMaterial || lit.has(m))continue;
     lit.add(m);
     const prev=m.onBeforeCompile;
     m.onBeforeCompile=function(shader,renderer){
       prev.call(this,shader,renderer);
       winterCoat(shader);
       // Dog-only, neutral camera fill mixed with its existing paper colors.
       shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
         float ylFill=0.42+0.18*max(0.0,dot(normal,normalize(vec3(-0.35,0.32,1.0))));
         outgoingLight+=ylFill*(diffuseColor.rgb*vec3(.98,1.,1.06)+vec3(.016,.018,.023));
         #include <opaque_fragment>
       `);
     };
   }
 });
 traveller.rig.visible=false;
 traveller.group.add(doll);
 const mouth=makePaperTongue(doll), head=doll.getObjectByName('Head');
 const gazeAxis=new T.Vector3(1,0,0), headTurn=new T.Vector3(0,1,0), gazeTilt=new T.Quaternion();
 const mixer=new T.AnimationMixer(doll);
 const clips=Object.fromEntries(glb.animations.map(c=>[c.name,c]));
 const rootKeys=POUNCE.tracks.find(t=>t.name==='Root'&&t.type==='translation');
 function keyedClip(source,extractTravel=false){
 const tracks=source.tracks.map(({name,type,t,v,interpolation})=>{
   const path=T.PropertyBinding.sanitizeNodeName(name)+'.'+({translation:'position',rotation:'quaternion',scale:'scale'}[type]);
   // Keep authored Y bob for the exact crouch, air and land. External path owns +Z root travel.
   const vals=extractTravel&&name==='Root'&&type==='translation'?v.map((value,i)=>i%3===2?v[2]:value):v;
   const Track=type==='rotation'?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack;
   return new Track(path,t,vals,interpolation==='STEP'?T.InterpolateDiscrete:T.InterpolateLinear);
 });
 return new T.AnimationClip(source.name,source.duration,tracks);
 }
 const pounceClip=keyedClip(POUNCE,true), trotClip=keyedClip(TROT);
 const trot=mixer.clipAction(trotClip).play().setEffectiveWeight(0);trot.paused=true;
 // The actual travel in these two authored gaits, before the character is scaled.
 // Walk starts left fore planted; the reviewed trot starts with right fore down.
 const slowStride=.516*scale, trotStride=TROT.stride*scale;
 const walkingSpeed=slowStride/clips.Walk.duration, trottingSpeed=trotStride/trotClip.duration;
 let trotWeight=0, slowWeight=0;
 const lie={};
 for(const name of ['LieEnter','LieIdle','LieExit']){
   const a=lie[name]=mixer.clipAction(clips[name]);a.paused=true;
   a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.setEffectiveWeight(0);
 }
 let lyingAction=null;
 function updateLying(name,t){
   const next=lie[name]??null;
   if(next!==lyingAction){
     lyingAction?.stop();
     lyingAction=next;
     if(next){next.reset().play(); next.paused=true;}
   }
   if(!next)return 0;
   const duration=clips[name].duration;
   next.time=name==='LieIdle'?t%duration:Math.min(t,duration);
   const w=name==='LieIdle'?1:name==='LieEnter'?T.MathUtils.smoothstep(t,0,.14):T.MathUtils.smoothstep(duration-t,0,.14);
   next.setEffectiveWeight(w); return w;
 }
 // Local-space landmarks measured on the accepted GLB head. Don't rotate an
 // already adjusted pose: AnimationMixer skips unchanged channels on cache hits.
 const neck=doll.getObjectByName('Neck'), nq=new T.Quaternion(), hq=new T.Quaternion(), np=new T.Vector3();
 const ears=['Ear.L','Ear.R'].map(name=>doll.getObjectByName(name)).filter(Boolean);
 const earBase=ears.map(()=>new T.Quaternion());
 const down=new T.Vector3(0,-.176,.165).applyQuaternion(neck.parent.getWorldQuaternion(new T.Quaternion()).invert());
 const crown=new T.Vector3(0,.069,-.272), muzzle=new T.Vector3(0,.384,.141);
 let restore=false,bend=0,interest=0,interestAge=6,motionClock=0,earKick=0,warmTail=0;

 // V10: let the existing route actor handle the turn. Its local +Y is
 // the surface normal, +Z is the dog facing. The fixed viewer sits just
 // above the lens, NOT at the finger. Optical bias, not a physical tracker.
 const eyeTarget=new T.Vector3(), aimOrigin=new T.Vector3(), invActor=new T.Quaternion();
 const skullUp=new T.Vector3(0,1,0).applyQuaternion(head.getWorldQuaternion(new T.Quaternion()).invert());
 const nod=new T.Quaternion();
 let pitchBias=0,sideBias=0;
 function viewerLook(dt,m){
   if(!camera||(proof&&globalThis.__snowGazeProof===false)||resting||sitStage==='none'||m?.pat>0||m?.lie||pounceOn){
     pitchBias=sideBias=0; return false;
   }
   // Head joint is behind the eyes. +Y in this particular head bone
   // points down the snout, not up in actor coordinates.
   head.localToWorld(aimOrigin.set(0,.205,-.018));
   const actor=traveller.group;
   actor.getWorldQuaternion(invActor).invert();
   eyeTarget.set(0,1,0).applyQuaternion(camera.quaternion)
     .multiplyScalar(Math.max(0,camera.position.length()-5.35)*.065)
     .add(camera.position).sub(aimOrigin).normalize().applyQuaternion(invActor);
   // Avoid azimuth singularity on the pole. Actor is already rotating
   // towards the lens. No attempt to track horizontally behind his back.
   const ease=T.MathUtils.smoothstep;
   const weight=ease(expressiveTime,.10,.58)*(sitStage==='exit'?0:ease(2.7-sitTime,0,.32));
   const elevation=T.MathUtils.clamp(Math.atan2(eyeTarget.y,Math.max(0,eyeTarget.z)),.105,1.26);
   const azimuth=T.MathUtils.clamp(Math.atan2(eyeTarget.x,Math.max(.32,eyeTarget.z)),-.155,.155);
   const follow=(x,y,limit)=>x+T.MathUtils.clamp((y-x)*(1-Math.exp(-dt*22)),-dt*limit,dt*limit);
   pitchBias=follow(pitchBias,weight*elevation*((proof&&globalThis.__snowGazeProof)||1),4.65);
   sideBias=follow(sideBias,weight*azimuth,1.35);
   // Additive, not absolute: keep the clip's small head motion. Always
   // applied after the mixer and reversed by the same cleanPose as V9.
   neck.rotateX(-pitchBias*.32);
   head.quaternion.multiply(nod.setFromAxisAngle(skullUp,sideBias));
   head.rotateX(-pitchBias*.68);
   return true;
 }
 function cleanPose(){
   if(restore){
     head.quaternion.copy(hq);neck.quaternion.copy(nq);neck.position.copy(np);
     ears.forEach((ear,i)=>ear.quaternion.copy(earBase[i]));
     restore=false;
   }
 }
 function addExpression(m,dt){
   hq.copy(head.quaternion);nq.copy(neck.quaternion);np.copy(neck.position);restore=true;
   ears.forEach((ear,i)=>earBase[i].copy(ear.quaternion));
   // A tap can interrupt a drink. Let the muzzle come back up before
   // the seated greeting, then ease down to resume, never pop.
   bend+=T.MathUtils.clamp((m?.bow||0)-bend,-dt*5.5,dt*3.8);
   if(bend>0){
     // The forepaws stay on the snow while the neck reaches down into the bowl.
     const bow=bend;neck.rotateX(.87*bow);head.rotateX(.395*bow);
     neck.position.addScaledVector(down,bow);
   }
   if(m?.lift){neck.rotateX(-.10*m.lift);head.rotateX(-.16*m.lift);}
   if(m?.yaw)head.rotateY(m.yaw);
   const viewing=viewerLook(dt,m);
   if(!viewing&&open>.001){gazeTilt.setFromAxisAngle(gazeAxis,-.56*open);head.quaternion.multiply(gazeTilt);}
   if(!pounceOn){
     // The earlier ear starts the response, the second follows after a beat.
     // Quiet states retain breathing; this isn't a constant happiness loop.
     const step=(1-bend)*walkMix*(m?.lie?0:1);
     const buoyancy=Math.sin(phase*4*Math.PI);
     if(!viewing){neck.rotateX(-.029*step*buoyancy);head.rotateZ(.035*step*Math.sin(phase*2*Math.PI));}
     ears.forEach((ear,i)=>{
       const a=Math.max(0,interestAge-.09*i);
       const play=m?.lie?0:Math.exp(-a*3.6)*Math.sin(a*11.8)*earKick;
       const idle=.019*Math.sin(motionClock*1.37+i*1.31);
       ear.rotateX(idle-(.16*play+.018*step*buoyancy));
       ear.rotateZ((i?-1:1)*(.12*play+.018*step*Math.cos(phase*2*Math.PI+.45*i)));
     });
   }
 }
 const pounce=mixer.clipAction(pounceClip).setLoop(T.LoopOnce,1);
 let pounceOn=false,pounceWeight=0;
 function pounceDistance(time){
   const t=rootKeys.t,v=rootKeys.v;let i=0;while(i<t.length-2&&t[i+1]<time)i++;
   const a=T.MathUtils.clamp((time-t[i])/(t[i+1]-t[i]),0,1);
   return (T.MathUtils.lerp(v[i*3+2],v[(i+1)*3+2],a)-v[2])*scale;
 }
 if(!clips.Walk||!clips.Idle)throw Error('Expected reviewed Yolky Idle and Walk clips');
 const idle=mixer.clipAction(clips.Idle).play();
 const walk=mixer.clipAction(clips.Walk).play().setEffectiveWeight(0);
 const wagClip=clips.TailWag.clone();
 wagClip.tracks=wagClip.tracks.filter(t=>/Tail[123]\./.test(t.name));
 T.AnimationUtils.makeClipAdditive(wagClip,0,wagClip,24);
 const wag=mixer.clipAction(wagClip).play().setEffectiveWeight(0);
 const SIT_DOWN=.43;
 let cue=0, cueClock=0, resting=false,hareCue=0;
 let sit=null, sitPrev=null, sitStage='none', sitTime=0, prevWeight=0, greetingSerial=0, open=0, expressiveTime=0;
 function setSit(name,stage){
   if(sitPrev)sitPrev.stop();
   sitPrev=sit;prevWeight=sit?.getEffectiveWeight()??0;
   sit=mixer.clipAction(clips[name]);
   sit.reset().setLoop(stage==='hold'?T.LoopRepeat:T.LoopOnce,stage==='hold'?Infinity:1);
   sit.clampWhenFinished=true;sit.setEffectiveTimeScale(stage==='enter'?clips[name].duration/(resting?.78:SIT_DOWN):1);
   sit.setEffectiveWeight(0).play();sitStage=stage;sitTime=0;
 }
 function updateSit(dt){
   if(cue>0){cue=Math.max(0,cue-dt);cueClock+=dt;}
   const twitch=cue>0?T.MathUtils.smoothstep(cueClock,0,.07):0;
   hareCue=Math.max(0,hareCue-dt);
   const curiosity=T.MathUtils.smoothstep(2.36-hareCue,0,.16)*T.MathUtils.smoothstep(hareCue,0,.32);
   if(sitStage==='none'){wag.setEffectiveWeight(Math.max(.74*twitch,.97*curiosity));return 0;}
   sitTime+=dt;expressiveTime+=dt;
   if(sitStage==='enter'&&sitTime>=(resting?.78:SIT_DOWN))setSit('SitIdle','hold');
   else if(sitStage==='hold'&&sitTime>=(resting?3.7:2.7))setSit('SitExit','exit');
   else if(sitStage==='exit'&&sitTime>=clips.SitExit.duration){
     sit?.stop();sitPrev?.stop();sit=sitPrev=null;sitStage='none';
   }
   const blend=T.MathUtils.smoothstep(sitTime,0,sitStage==='enter'?.075:.115);
   const tail=sitStage==='hold'&&!resting?blend*T.MathUtils.smoothstep(2.7-sitTime,0,.25):0;
   wag.setEffectiveWeight(Math.max(tail*.88,.74*twitch));
   open+=(tail-open)*(1-Math.exp(-dt*15));mouth?.set(open,expressiveTime);
   let w=sitStage==='exit'?blend*T.MathUtils.smoothstep(clips.SitExit.duration-sitTime,0,.16):blend;
   if(sitStage==='none')w=0;
   sit?.setEffectiveWeight(w);
   const prior=sitPrev? (1-blend)*prevWeight:0;
   sitPrev?.setEffectiveWeight(prior);
   if(sitPrev&&prior<.002){sitPrev.stop();sitPrev=null;}
   return Math.min(1,w+prior);
 }
 let gesture=null, gestureWeight=0, gestureTTL=0, gestureName=null;
 let walkMix=0, phase=0, aim=null, serial=0, timeout=0;
 const input={x:0,z:0};
 // Small heartland walk: local waypoints are scored by the original walkability and road queries.
 const origin=traveller.position.clone();
 function pick(p) {
   let best=null;let score=-Infinity;
   const h=serial<2?Math.PI:traveller.heading;serial++;
   for(let i=0;i<20;i++){
    const theta=h+(i===0?0:(i%2?1:-1)*Math.ceil(i/2)*Math.PI/10);
    for(const length of [2.0,1.4,.90,.56]){
     const x=p.x+Math.sin(theta)*length,z=p.z+Math.cos(theta)*length;
     let okay=true,lane=0;
     for(let j=1;j<=8;j++){
      const t=j/8,sx=p.x+(x-p.x)*t,sz=p.z+(z-p.z)*t;
      if(!traveller.canPass(sx,sz)){okay=false;break;}
      if(world.surfaceAt(sx,sz)==='path')lane++;
     }
     if(!okay||world.biomeAt(x,z)!=='heartland')continue;
     const home=Math.hypot(x-origin.x,z-origin.z);
     const near=Math.hypot(p.x-origin.x,p.z-origin.z);
     const val=length*.55+lane*.22+Math.cos(theta-h)*.85-Math.max(0,home-4)*1.9-(near>5?home*.48:0);
     if(val>score){score=val;best={x,z};}
    }
   }
   return best;
 }
 return {
   height:rawHeight*scale,
   clips:[...glb.animations.map(c=>c.name),pounceClip.name,trotClip.name],
   walkingSpeed,trottingSpeed,
   get gait(){return {walk:slowWeight, trot:trotWeight, walkingSpeed,trottingSpeed,slowStride,trotStride,scale,source:TROT.sourceSha256,phase,lying:lyingAction?.getClip().name??null};},
   headWorld(out){return head.localToWorld(out.copy(crown));},
   mouthWorld(out){return head.localToWorld(out.copy(muzzle));},
   lieDuration(name){return clips[name].duration;},
   pounceSource:POUNCE.sourceSha256,pounceDuration:POUNCE.duration,pounceDistance,
   startPounce(){hareCue=0;pounceOn=true;pounce.reset().setEffectiveWeight(0).play();pounce.paused=true;},
   seekPounce(t,w=1){pounce.time=Math.min(t,POUNCE.duration);pounceWeight=w;},
   stopPounce(){pounceOn=false;pounceWeight=0;pounce.stop();},
   shakeAfterPounce(t){if(head){const u=T.MathUtils.clamp(t/.54,0,1);gazeTilt.setFromAxisAngle(headTurn,.19*Math.sin(t*36)*Math.sin(Math.PI*u));head.quaternion.multiply(gazeTilt);}},
   resetAim(){aim=null;},
   playGesture(name){
     if(!clips[name])return false;
     if(gesture)gesture.stop();
     gesture=mixer.clipAction(clips[name]);
     gesture.reset().setLoop(T.LoopOnce,1).setEffectiveWeight(0);
     gesture.clampWhenFinished=true;gesture.play();
     gestureTTL=clips[name].duration;gestureName=name;gestureWeight=0;
     return true;
   },
   cancelGesture(){gesture?.stop();gesture=null;gestureTTL=0;gestureWeight=0;gestureName=null;},
   cueHare(){hareCue=2.36;wag.reset().play();},
   lookAtHare(yaw,gain){if(head){gazeTilt.setFromAxisAngle(headTurn,T.MathUtils.clamp(yaw,-.42,.42)*gain);head.quaternion.multiply(gazeTilt);}},
   bearBark(focus,beat,time){
     if(!focus||pounceOn||sitStage!=='none')return;
     traveller.group.getWorldQuaternion(invActor).invert();
     eyeTarget.copy(focus).applyQuaternion(invActor);
     const side=T.MathUtils.clamp(Math.atan2(eyeTarget.x,Math.max(.012,eyeTarget.z)),-.6,.6);
     const beat01=T.MathUtils.clamp(beat,0,1);
     head.quaternion.multiply(nod.setFromAxisAngle(skullUp,side));
     neck.rotateX(-.08*beat01);head.rotateX(-.12*beat01);
     mouth?.set(.28*beat01,time);
   },
   cueGreeting(){cue=1.0;cueClock=0;wag.reset().play();},
   beginGreeting(){
     if(sitStage!=='none')return false;
     resting=false;greetingSerial++;open=0;expressiveTime=0;
     setSit('SitEnter','enter');return true;
   },
   beginRest(){
     if(sitStage!=='none')return false;
     resting=true;cue=0;setSit('SitEnter','enter');return true;
   },
   acknowledgeRest(){
     if(!resting||sitStage==='none')return false;
     if(sitStage==='enter'){
       const old=sit?.time??0;sit.setEffectiveTimeScale(clips.SitEnter.duration/SIT_DOWN);
       sitTime=Math.min(SIT_DOWN*.95,old/clips.SitEnter.duration*SIT_DOWN);
     }
     if(sitStage==='hold')sitTime=0;
     resting=false;greetingSerial++;return true;
   },
   get greeting(){return sitStage!=='none';},
   get greetingStatus(){return {stage:sitStage,tongue:open,wagTracks:wagClip.tracks.length,wagWeight:wag.getEffectiveWeight(),resting:resting&&sitStage!=='none',count:greetingSerial};},
   get gesture(){return sitStage==='hold'?(resting?'RestSit':'SitAndWag'):gestureName;},
   input(dt){
     const p=traveller.position;
     timeout-=dt;
     if(!aim||Math.hypot(aim.x-p.x,aim.z-p.z)<.055||timeout<=0){aim=pick(p);timeout=8;}
     if(aim){
       const dx=aim.x-p.x,dz=aim.z-p.z,d=Math.hypot(dx,dz)||1;
       const throttle=.17*T.MathUtils.smoothstep(d,.055,.32)+.055;
       input.x=throttle*dx/d;input.z=throttle*dz/d;
     }else {input.x=0;input.z=0;}
     return input;
   },
   update(dt,mood=null){
     cleanPose();
     const speed=Math.max(0,traveller.speed);
     motionClock=(motionClock+dt)%1200;
     interestAge+=dt;
     const attention=mood?.lie?0:Math.min(1,Math.max(cue*.87,mood?.pat??0,(mood?.lift??0)*.76));
     if(attention>interest+.025&&interestAge>.57){interestAge=0;earKick=attention;}
     interest+=(attention-interest)*(1-Math.exp(-dt*5.2));
     warmTail+=((mood?.lie?0:Math.max((mood?.pat??0)*.89,cue*.68))-warmTail)*(1-Math.exp(-dt*(warmTail<attention?8:3.1)));
     // Measure travelled metres, not FPS or a timer. Blend support only across a
     // short speed band; at either cruise speed the chosen motion is 100% authored.
     const fast=T.MathUtils.smoothstep(speed,1.41*walkingSpeed,.86*trottingSpeed);
     const stride=T.MathUtils.lerp(slowStride,trotStride,fast);
     walkMix=T.MathUtils.smoothstep(speed,0,.72*walkingSpeed);
     phase=(phase+speed*dt/stride)%1;
     walk.time=phase*clips.Walk.duration;walk.paused=true;
     trot.time=((phase+.5)%1)*trotClip.duration;
     gestureTTL=Math.max(0,gestureTTL-dt);
     const goal=gesture&&speed<.05?T.MathUtils.smoothstep(gestureTTL,0,.24):0;
     gestureWeight+=(goal-gestureWeight)*(1-Math.exp(-dt*14));
     if(gesture){gesture.setEffectiveWeight(gestureWeight);if(goal===0&&gestureWeight<.006){gesture.stop();gesture=null;gestureName=null;}}
     const seated=updateSit(dt);
     const lying=updateLying(mood?.lie,mood?.lieTime||0);
     const body=(1-gestureWeight)*(1-seated)*(1-lying)*(1-pounceWeight);
     slowWeight=walkMix*(1-fast)*body;trotWeight=walkMix*fast*body;
     walk.setEffectiveWeight(slowWeight);trot.setEffectiveWeight(trotWeight);idle.setEffectiveWeight((1-walkMix)*body);
     wag.setEffectiveTimeScale(1+warmTail*(.67+.15*Math.sin(motionClock*5.2)));
     if(warmTail>.001)wag.setEffectiveWeight(Math.max(wag.getEffectiveWeight(),warmTail));
     if(pounceOn){wag.setEffectiveWeight(0);pounce.setEffectiveWeight(pounceWeight);}
     mixer.update(dt);
     addExpression(mood,dt);
   },
   get phase(){return phase;},
   get groundedY(){return doll.getWorldPosition(new T.Vector3()).y;},
 };
}



