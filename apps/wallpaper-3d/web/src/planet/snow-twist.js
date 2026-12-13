import * as T from 'three';
import {MIN_ZOOM,MAX_ZOOM} from './snow-orbit-memory.js';

// q points down the camera's +Z. A right-handed + rotation of q about
// the local normal makes the land turn clockwise in y-down screen space.
// Keep the pivot station fixed against the sky without spinning the meshes.
export function beginLocalOrbit(q,axis){
  const initial=q.clone(), pole=axis.clone().normalize(), spin=new T.Quaternion(), tip=new T.Quaternion();
  const local=pole.clone().applyQuaternion(initial.clone().invert());
  const tilt=new T.Vector3(local.y,-local.x,0);
  // Looking straight down onto a roof gives a pure roll. Ease toward a
  // three-quarter view, only when needed. No camera distance/FOV changes.
  const oblique=Math.max(0,.51-Math.acos(T.MathUtils.clamp(local.z,-1,1)));
  if(tilt.lengthSq()<1e-8)tilt.set(1,0,0);else tilt.normalize();
  return angle=>{
    q.copy(initial).premultiply(spin.setFromAxisAngle(pole,angle));
    if(oblique>0)q.multiply(tip.setFromAxisAngle(tilt,oblique*T.MathUtils.smoothstep(Math.abs(angle),0,1.32)));
    q.normalize();
  };
}

export function twistController({q,camera,zoom,radius,lodgeN,updateCamera,groundAt,applyZoom,minZoom=MIN_ZOOM,maxZoom=MAX_ZOOM}){
  const fingers=new Map(), v=new T.Vector3(), eye=new T.Vector3(), projected=new T.Vector3();
  const vec=new T.Vector2(),prev=new T.Vector2();
  let orbit=null, multi=false, turning=false, angle=0;
  let span=0, pinching=false;
  function rebase(length){
    span=length;pinching=false;
  }
  function choosePivot(x,y){
    eye.copy(camera.position).normalize();
    projected.copy(lodgeN).multiplyScalar(radius+.43).project(camera);
    if(eye.dot(lodgeN)>.32 && Math.abs(projected.x)<1.03 && Math.abs(projected.y)<1.03)
      return lodgeN;
    // Else turn the patch under both fingers. In empty sky choose the
    // upper central patch of the visible hemisphere, never global north.
    const land=groundAt(x,y);
    if(land&&eye.dot(land)>.30)return land;
    return v.set(0,.54,.842).normalize().applyQuaternion(q);
  }
  function reset(){
    fingers.clear();multi=turning=false;orbit=null;angle=0;rebase(0);
  }
  function measure(){
    const [a,b]=fingers.values();
    return vec.set(b.x-a.x,b.y-a.y);
  }
  return {
    reset,
    get active(){return multi;},
    add(e){
      if(fingers.has(e.pointerId))return true;
      fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(fingers.size===1)return false;
      if(fingers.size!==2){orbit=null;return true;}
      multi=true;turning=false;angle=0;
      const [a,b]=fingers.values();
      orbit=beginLocalOrbit(q,choosePivot((a.x+b.x)/2,(a.y+b.y)/2));
      prev.copy(measure());rebase(prev.length());
      return true;
    },
    move(e){
      const point=fingers.get(e.pointerId);
      if(!point)return multi;
      point.x=e.clientX;point.y=e.clientY;
      if(!multi)return false;
      if(!orbit||fingers.size!==2)return true;
      measure();
      // Angle and radius have independent intent gates. Once a twist is
      // underway, tolerate more radial wobble (and vice versa for a pinch).
      const da=Math.atan2(prev.cross(vec),prev.dot(vec)),length=vec.length();
      const ok=prev.lengthSq()>=400&&length>=20&&Math.abs(da)<2.62;
      prev.copy(vec);
      if(!ok){rebase(length);return true;}
      angle+=da;
      let changed=false;
      if((turning&&da!==0)||(!turning&&Math.abs(angle)>=(pinching ? .085 : .040))){
        turning=true;orbit(angle);changed=true;
      }
      if(zoom){
        const drift=length-span;
        const slack=Math.max(5,span*(turning ? .075 : .035));
        if(!pinching&&Math.abs(drift)>slack){
          // Deduct initial finger slop rather than jumping when the gate opens.
          span+=Math.sign(drift)*slack;pinching=true;
        }
        if(pinching&&length!==span){
          const ratio=length/span;
          const next=T.MathUtils.clamp(applyZoom?zoom.value+Math.log(ratio)*.47:zoom.value*ratio,minZoom,maxZoom);
          if(next!==zoom.value){
            const [a,b]=fingers.values();
            if(applyZoom)applyZoom(next,(a.x+b.x)*.5,(a.y+b.y)*.5);
            else zoom.value=next;
            changed=true;
          }
          // Rebase at the stop too: reversing responds immediately, even
          // after spreading far beyond the supported camera range.
          span=length;
        }
      }
      if(changed)updateCamera();
      return true;
    },
    release(e){
      const wasMulti=multi;
      if(!fingers.delete(e.pointerId))return true;
      orbit=null;
      if(!fingers.size)reset();
      return wasMulti;
    },
    cancel(e){
      if(!fingers.has(e.pointerId))return false;
      reset();
      return true;
    }
  };
}
