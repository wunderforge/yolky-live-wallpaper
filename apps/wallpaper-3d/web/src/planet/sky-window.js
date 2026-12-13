// Keep the apparent orbit, but put each disc far down its viewing ray.
// Real scene depth, not a skyline mask, then occludes each pixel.
export const skySize=aspect=>Math.max(.58,Math.min(1,(.475/aspect)**3));
// On Alpine the legacy orbit runs through the skyline. Use a shared
// farther shell without changing either ephemeris direction.
export function skyOrbit(radius,aspect,fov,alpine){
 if(alpine)return radius*3.15;
 const k=Math.min(.53,.78*aspect)*2*fov;
 return radius*Math.sqrt(1+1/(k*k))*1.12*fov;
}
export function placeSkyDisc(disc,camera,orbitPoint,ndc,orbitDepth,orbitSize){
 if(orbitDepth<=camera.near||orbitSize<=0)return false;
 const m=camera.projectionMatrix.elements,extent=Math.SQRT1_2*orbitSize/orbitDepth;
 if(Math.abs(ndc.x)>1+extent*m[0]||Math.abs(ndc.y)>1+extent*m[5])return false;
 const distanceScale=camera.far*.8/orbitDepth;
 disc.position.copy(orbitPoint).sub(camera.position).multiplyScalar(distanceScale).add(camera.position);
 disc.scale.setScalar(orbitSize*distanceScale);
 return true;
}
