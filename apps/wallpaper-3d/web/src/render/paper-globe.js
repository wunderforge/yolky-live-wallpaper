import * as T from 'three';
import { createPaperBack } from './paper-back.js';

// Keep the original flat simulation and paper hinges. Map their WORLD vertices
// onto a sphere before perspective/depth/shadow, not after compositing a frame.
const R = 4.65;
const VIEW_ZOOM = 1.85;
const START_YAW = -126*Math.PI/180;
const CUTOFF = R * 2.95;
const VERT = `
uniform float uGlobe;
uniform vec2 uGlobeOrigin;
varying vec2 vGlobeOffset;
const float globeR = ${R.toFixed(2)};
vec3 globePoint(vec3 p) {
  vec2 d = p.xz-uGlobeOrigin;
  float l=length(d), a=min(l/globeR,3.12);
  vec3 n=vec3(d.x/max(l,1e-6)*sin(a),cos(a),d.y/max(l,1e-6)*sin(a));
  return vec3(uGlobeOrigin.x,-globeR,uGlobeOrigin.y)+n*(globeR+p.y);
}
vec3 globeNormal(vec3 n,vec2 d) {
  float l=length(d), a=min(l/globeR,3.12);
  vec3 k=vec3(d.y,0.,-d.x)/max(l,1e-6);
  return n*cos(a)+cross(k,n)*sin(a)+k*dot(k,n)*(1.-cos(a));
}
`;
const WORLD = `
vec4 globeW = vec4(transformed,1.);
#ifdef USE_BATCHING
  globeW=batchingMatrix*globeW;
#endif
#ifdef USE_INSTANCING
  globeW=instanceMatrix*globeW;
#endif
globeW=modelMatrix*globeW;
vGlobeOffset=globeW.xz-uGlobeOrigin;
if(uGlobe>.5) {
  globeW.xyz=globePoint(globeW.xyz);
  mvPosition=viewMatrix*globeW;
  gl_Position=projectionMatrix*mvPosition;
}
`;
const NORMAL = `
#ifndef FLAT_SHADED
if(uGlobe>.5) {
  vNormal=normalize(mat3(viewMatrix)*globeNormal(transpose(mat3(viewMatrix))*vNormal,vGlobeOffset));
  #ifdef USE_TANGENT
    vTangent=normalize(mat3(viewMatrix)*globeNormal(transpose(mat3(viewMatrix))*vTangent,vGlobeOffset));
    vBitangent=normalize(mat3(viewMatrix)*globeNormal(transpose(mat3(viewMatrix))*vBitangent,vGlobeOffset));
  #endif
}
#endif
`;

export function createPaperGlobe(scene, camera, assets) {
  const active={value:0}, origin={value:new T.Vector2()};
  const hooked=new WeakSet(), objects=new WeakMap();
  const depth=new T.MeshDepthMaterial();
  const core=new T.Mesh(new T.SphereGeometry(R-.085,72,48),
    new T.MeshStandardMaterial({color:'#807341',roughness:1}));
  const back=createPaperBack(assets,R);
  scene.add(back.group);
  back.group.visible=false;
  core.name='paper-globe-core';
  core.visible=false;
  scene.add(core);
  const globePage=new T.PlaneGeometry(46,46,208,208).rotateX(-Math.PI/2);
  const hidden=new Set(['page-block','cover','table']);
  const target=new T.Vector3();
  const orbit=new T.Quaternion(), delta=new T.Quaternion(), orbitPos=new T.Vector3();
  const orbitX=new T.Vector3(1,0,0),orbitY=new T.Vector3(0,1,0);
  const initialPitch=T.MathUtils.degToRad(24);
  orbit.setFromRotationMatrix(new T.Matrix4().lookAt(new T.Vector3(Math.sin(START_YAW)*Math.cos(initialPitch),Math.sin(initialPitch),Math.cos(START_YAW)*Math.cos(initialPitch)),new T.Vector3(),orbitY));
  const focus=new T.Vector3(), screen=new T.Vector3(), dogPoint=new T.Vector3(), centre=new T.Vector3();
  const sightline=new T.Ray(), globeBody=new T.Sphere(centre,R-.014), obstacle=new T.Vector3();
  const localA=new T.Vector3(), localX=new T.Vector3(), localZ=new T.Vector3(), toEye=new T.Vector3(), heading=new T.Vector2();
  function map(x,z,y,out){
    const dx=x-centre.x,dz=z-centre.z,len=Math.hypot(dx,dz),a=Math.min(len/R,3.12),r=R+y;
    const k=Math.sin(a)*r/Math.max(len,1e-6);
    return out.set(centre.x+dx*k,centre.y+Math.cos(a)*r,centre.z+dz*k);
  }
  let anchored=false;
  let lastMode;
  function patch(m) {
    if (!m || hooked.has(m) || m.isShaderMaterial) return;
    hooked.add(m);
    const prev=m.onBeforeCompile, key=m.customProgramCacheKey.call(m);
    m.customProgramCacheKey=()=>key+'|paper-globe-v1';
    m.onBeforeCompile=function(s,r) {
      prev?.call(this,s,r);
      if(!s.vertexShader.includes('#include <project_vertex>'))return;
      s.uniforms.uGlobe=active;
      s.uniforms.uGlobeOrigin=origin;
      s.vertexShader=s.vertexShader
        .replace('#include <common>','#include <common>\n'+VERT)
        .replace('#include <project_vertex>','#include <project_vertex>\n'+WORLD+(s.vertexShader.includes('#include <normal_vertex>')?NORMAL:''))
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#if defined(USE_ENVMAP) || defined(DISTANCE) || defined(USE_SHADOWMAP) || defined(USE_TRANSMISSION) || NUM_SPOT_LIGHT_COORDS > 0\nif(uGlobe>.5)worldPosition=globeW;\n#endif');
      s.fragmentShader=s.fragmentShader
        .replace('float tw = max(d.b, uCrease.w);','float tw = uGlobe>.5 ? 0.0 : max(d.b, uCrease.w);')
        .replace('float w = uCrease.x;', 'float w = uCrease.x * (uGlobe>.5 ? .35 : 1.);')
        .replaceAll('uGnd.z *', 'uGnd.z * (uGlobe>.5 ? .13 : 1.) *')
        .replaceAll('GK *', 'GK * (uGlobe>.5 ? .16 : 1.) *')
        .replace('#include <common>','#include <common>\nuniform float uGlobe;\nvarying vec2 vGlobeOffset;')
        .replace('void main() {','void main() {\nif(uGlobe>.5 && length(vGlobeOffset)>'+CUTOFF.toFixed(4)+')discard;');
    };
    m.needsUpdate=true;
  }
  function prepare(on) {
    scene.traverse(o=>{
      if ((!o.isMesh && !o.isPoints) || o===core || o.userData.globeNative) return;
      if(!objects.has(o)) {
        objects.set(o,{geometry:o.name==='page'?o.geometry:null, visible:o.visible, cull:o.frustumCulled, batch:o.perObjectFrustumCulled});
        if(o.name==='page') {
          const before=o.onBeforeRender;
          o.onBeforeRender=function(...args) {
            // The page can lazily bake the print atlas with the same materials.
            // Atlas rasterization is flat even when its final display is spherical.
            const was=active.value; active.value=0;
            try { before?.apply(this,args); } finally { active.value=was; }
          };
        }
      }
      const start=objects.get(o);
      if (hidden.has(o.name)) {o.visible=on?false:start.visible; return;}
      if (start.geometry) o.geometry=on?globePage:start.geometry;
      if (o.isMesh) {
        for (const m of Array.isArray(o.material)?o.material:[o.material]) patch(m);
        if(o.castShadow){
          if(!o.customDepthMaterial)o.customDepthMaterial=depth;
          patch(o.customDepthMaterial);
        }
      }
      o.frustumCulled=on?false:start.cull;
      if(o.isBatchedMesh)o.perObjectFrustumCulled=on?false:start.batch;
    });
  }
  const api={
    focus, screen, radius:R, camera, center:centre, yawOffset:0, pitchOffset:0,
    reviewZoom:1, backPropCount:back.count, backDrawBatches:back.drawBatches,
    spin(dYaw,dPitch){
      if(dYaw)orbit.multiply(delta.setFromAxisAngle(orbitY,dYaw));
      if(dPitch)orbit.multiply(delta.setFromAxisAngle(orbitX,-dPitch));
      if(dYaw||dPitch)orbit.normalize();
    }, dogVisible:false, projectedDogRadius:10, projectedGlobeRadius:0,
    faceViewer(p){
      map(p.x,p.z,p.y,localA);map(p.x+.01,p.z,p.y,localX).sub(localA);map(p.x,p.z+.01,p.y,localZ).sub(localA);
      toEye.subVectors(camera.position,localA);
      const a=localX.dot(localX),b=localX.dot(localZ),c=localZ.dot(localZ),det=Math.max(1e-12,a*c-b*b);
      const x=localX.dot(toEye),z=localZ.dot(toEye);
      return heading.set((c*x-b*z)/det,(a*z-b*x)/det).normalize();
    },
    place(p,aspect,on,scan=false){
      if(lastMode!==on||scan){prepare(on);lastMode=on;}
      active.value=on?1:0;
      core.visible=on;back.group.visible=on;
      if(!on)return;

      if(!anchored){
        // Put the spawn on the front face once. From then on the map, sphere,
        // and view are independent of the dog; only drag or resizing moves the lens.
        const startArc=.60;
        origin.value.set(p.x-Math.sin(START_YAW)*R*startArc,p.z-Math.cos(START_YAW)*R*startArc);
        centre.set(origin.value.x,-R,origin.value.y);
        core.position.copy(centre);back.group.position.copy(centre);
        anchored=true;
      }
      const fov=T.MathUtils.degToRad(39);
      const viewRadius=Math.min(aspect*.440,.353)*2;
      const half=Math.atan(viewRadius*Math.tan(fov/2));
      const d=R/Math.sin(half);
      orbitPos.set(0,0,d).applyQuaternion(orbit);
      camera.position.copy(centre).add(orbitPos);
      camera.quaternion.copy(orbit);
      target.copy(centre);
      if(api.reviewZoom>1)map(p.x,p.z,p.y+.24,target);
      camera.fov=39;
      camera.zoom=api.reviewZoom>1?api.reviewZoom:VIEW_ZOOM;
      camera.aspect=aspect;
      if(api.reviewZoom>1)camera.lookAt(target);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);

      // Focus the front of the globe, not the dog. The post pass must not
      // refocus or pulse as Yolky passes behind the planet.
      sightline.origin.copy(camera.position);
      sightline.direction.subVectors(centre,camera.position).normalize();
      focus.copy(centre).addScaledVector(sightline.direction,-R);
      const dx=p.x-centre.x,dz=p.z-centre.z;
      const len=Math.hypot(dx,dz);
      const angle=Math.min(len/R,3.12), r=R+p.y+.235;
      const side=Math.sin(angle)*r/Math.max(len,1e-6);
      dogPoint.set(centre.x+dx*side,centre.y+Math.cos(angle)*r,centre.z+dz*side);
      screen.copy(dogPoint).project(camera);
      sightline.direction.subVectors(dogPoint,camera.position).normalize();
      const dogDistance=camera.position.distanceTo(dogPoint);
      const ground=sightline.intersectSphere(globeBody,obstacle);
      api.dogVisible=screen.z>=-1&&screen.z<=1&&Math.abs(screen.x)<1.06&&Math.abs(screen.y)<1.06
        &&(!ground||camera.position.distanceTo(ground)>dogDistance-.02);
      api.projectedDogRadius=.26*camera.zoom*(window.innerHeight/2)/(dogDistance*Math.tan(fov/2));
      api.projectedGlobeRadius=viewRadius;
    },
  };
  return api;
}
