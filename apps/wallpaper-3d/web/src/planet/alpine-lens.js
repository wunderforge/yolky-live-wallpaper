import * as T from 'three';

const RAD=Math.PI/180;
const clamp01=x=>Math.min(1,Math.max(0,Number.isFinite(x)?x:0));
export const ALPINE_DEFAULT_ZOOM=.59;
// Opening and true screen-off wake use the wider cottage composition.
// .59 remains the fixed optical stop for pinch, saved zooms and demos.
export const ALPINE_HOME_ZOOM=.38;
export function alpineHomeZoom(aspect){
  // Portrait gets the curved horizon; a wide display already frames more
  // scenery and needs the closer, oblique angle to keep the bell clear.
  return T.MathUtils.lerp(ALPINE_HOME_ZOOM,ALPINE_DEFAULT_ZOOM,T.MathUtils.smoothstep(aspect,.72,1.42));
}

// Screen coverage of a sphere is set by its tangent, not by the distance
// to its centre projected as if it were a flat disc.
export function overviewDistance(envelope,aspect,fov,fit=.82){
  const tangent=fit*Math.min(1,aspect)*Math.tan(fov*RAD/2);
  return envelope*Math.hypot(1,1/tangent);
}

export function alpineLens({radius,envelope,ground=0,aspect,zoom,bodySpan=.62}){
  const portrait=1-T.MathUtils.smoothstep(aspect,.5,.75);
  const fov=39+13*portrait,z=clamp01(zoom);
  const t=Math.min(1,aspect)*Math.tan(fov*RAD/2);
  const wide=overviewDistance(envelope,aspect,fov);
  // Build the centre of a normal local view over the familiar yard. As
  // the person zooms in, moving across a mountain leaves safe dolly room.
  const surface=radius+Math.max(0,ground);
  const viewDistance=bodySpan/(2*.41*t);
  const near=Math.max(surface+.63,surface+viewDistance+.22);
  const middle=Math.max(near+.4,surface+Math.min(13,Math.max(5.2,bodySpan/(2*.108*t)+.11)));
  const u=z<=ALPINE_DEFAULT_ZOOM?z/ALPINE_DEFAULT_ZOOM:(z-ALPINE_DEFAULT_ZOOM)/(1-ALPINE_DEFAULT_ZOOM);
  const nearEnd=z>ALPINE_DEFAULT_ZOOM;
  const from=(nearEnd?middle:wide)-surface,to=(nearEnd?near:middle)-surface;
  const distance=surface+Math.exp(T.MathUtils.lerp(Math.log(from),Math.log(to),u));
  const drag=2*Math.atan(t)*T.MathUtils.lerp(.92,1.48,Math.sin(Math.min(1,distance/envelope/4)*Math.PI/2));
  return {fov,distance,dragScale:drag,near:.06,far:Math.max(280,distance+envelope+135)};
}

export function createAlpineView(camera,atlas,q){
  const normal=new T.Vector3(),before=new T.Vector3(),after=new T.Vector3(),spin=new T.Quaternion(),ptr=new T.Vector2();
  const tangent=new T.Vector3(),focus=new T.Vector3(),basis=new T.Matrix4();
  const ray=new T.Raycaster(),shell=new T.Sphere(new T.Vector3(),atlas.radius);
  let current,aspect=1;
  function update(zoom,viewportAspect=aspect){
    aspect=viewportAspect;
    normal.set(0,0,1).applyQuaternion(q);
    const ground=atlas.height(normal);
    current=alpineLens({radius:atlas.radius,envelope:atlas.envelope,ground,aspect,zoom});
    camera.aspect=aspect;camera.fov=current.fov;camera.near=current.near;camera.far=current.far;
    const tilt=.245*T.MathUtils.smoothstep(zoom,.28,.72)+.315*T.MathUtils.smoothstep(zoom,.64,1);
    if(tilt>.0001){
      // Dolly toward the spot the person chose, not toward an actor.
      // The oblique lens reveals the muzzle, doors and the mountain profile.
      tangent.set(0,1,0).applyQuaternion(q);
      const surface=atlas.radius+Math.max(0,ground),travel=current.distance-surface;
      focus.copy(normal).multiplyScalar(surface+.10);
      camera.position.copy(focus).addScaledVector(normal,travel*Math.cos(tilt)).addScaledVector(tangent,-travel*Math.sin(tilt));
      camera.quaternion.setFromRotationMatrix(basis.lookAt(camera.position,focus,tangent));
    }else{
      camera.position.copy(normal).multiplyScalar(current.distance);camera.quaternion.copy(q);
    }
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    return current;
  }
  function groundAt(x,y,out){
    ptr.set(x,y);ray.setFromCamera(ptr,camera);
    const hit=ray.ray.intersectSphere(shell,out);
    if(!hit)return null;
    // A fixed number of local projections only on demand, not a terrain
    // ray scan each frame. Leave ambiguous horizon hits unanchored.
    const p=out.normalize(),initial=p.dot(camera.position);
    if(initial<atlas.radius*1.15)return null;
    for(let i=0;i<2;i++){
      shell.radius=atlas.radius+atlas.height(p);
      if(!ray.ray.intersectSphere(shell,out)){shell.radius=atlas.radius;return null;}
      out.normalize();
    }
    shell.radius=atlas.radius;
    return out;
  }
  function anchoredZoom(x,y,newZoom){
    const anchored=groundAt(x,y,before);
    update(newZoom);
    if(!anchored)return update(newZoom);
    for(let i=0;i<2;i++){
      if(!groundAt(x,y,after))break;
      if(before.distanceToSquared(after)<1e-10)break;
      q.premultiply(spin.setFromUnitVectors(after,before)).normalize();
      update(newZoom);
    }
    return current;
  }
  return {update,groundAt,anchoredZoom,get current(){return current}};
}
