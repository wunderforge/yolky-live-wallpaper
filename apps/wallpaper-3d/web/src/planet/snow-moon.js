import {placeSkyDisc,skySize,skyOrbit} from './sky-window.js';
import * as T from 'three';
import {RADIUS as LEGACY_RADIUS} from './sphere-map.js';
// U.S. Naval Observatory primary phase times, UTC minutes; see
// https://aa.usno.navy.mil/api/moon/phases/year?year=2026 and 2027.
// Interpolation supplies a readable wallpaper phase, not local moonrise or ephemeris.
const anchors=[[29457243,2],[29467668,3],[29479432,0],[29490047,1],[29499729,2],[29510683,3],[29522161,0],[29532267,1],[29542298,2],[29553698,3],[29564723,0],[29574438,1],[29584932,2],[29596611,3],[29607112,0],[29616632,1],[29627603,2],[29639350,3],[29649361,0],[29658911,1],[29670285,2],[29681880,3],[29691534,0],[29701315,1],[29712956,2],[29724209,3],[29733703,0],[29743865,1],[29755596,2],[29766381,3],[29775937,0],[29786566,1],[29798178,2],[29808471,3],[29818287,0],[29829404,1],[29840689,2],[29850565,3],[29860790,0],[29872332,1],[29883132,2],[29892748,3],[29903462,0],[29915268,1],[29925533,2],[29935088,3],[29946292,0],[29958102,1],[29967928,2],[29977619,3],[29989224,0],[30000754,1],[30010337,2],[30020335,3],[30032156,0],[30043198,1],[30052763,2],[30063196,3],[30074969,0],[30085465,1],[30095204,2],[30106134,3],[30117591,0],[30127616,1],[30137667,2],[30149058,3],[30160018,0],[30169724,1],[30180179,2],[30191878,3],[30202300,0],[30211856,1],[30222764,2],[30234534,3],[30244502,0],[30254079,1],[30265425,2],[30277015,3],[30286685,0],[30296454,1],[30308129,2],[30319347,3],[30328901,0],[30339031,1],[30350823,2],[30361580,3],[30371196,0],[30381827,1],[30393467,2],[30403769,3],[30413616,0],[30424800,1],[30436046,2],[30445968,3],[30456204,0],[30467842,1],[30478569,2],[30488231,3],[30498972,0]];
const synodic=29.530588853*1440,TAU=Math.PI*2;
const mod=x=>((x%1)+1)%1;
export function lunarCycle(ms){
 const minute=ms/60000,first=anchors[0],last=anchors.at(-1);
 if(minute<=first[0]||minute>=last[0]){
  const p=minute<=first[0]?first:last;
  return mod(p[1]/4+(minute-p[0])/synodic);
 }
 let a=0,b=anchors.length-1;
 while(b-a>1){const mid=(a+b)>>1;if(anchors[mid][0]<=minute)a=mid;else b=mid;}
 const start=anchors[a],end=anchors[b];
 return mod((start[1]+(minute-start[0])/(end[0]-start[0]))/4);
}
export function lunarLight(cycle){return (1-Math.cos(cycle*TAU))/2;}
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
export function winterMoon(root,{camera,key,radius:RADIUS=LEGACY_RADIUS}){
 const N=128,canvas=document.createElement('canvas');canvas.width=canvas.height=N;
 const g=canvas.getContext('2d'),img=g.createImageData(N,N);
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
 const material=new T.SpriteMaterial({map:tex,transparent:true,depthTest:true,depthWrite:false,toneMapped:false});
 const disc=new T.Sprite(material);disc.name='Paper moon';disc.renderOrder=-29;root.add(disc);
 const solar=key.position.clone().normalize();
 // Legacy no-clock proof scenes use a fixed opposition axis.
 const direction=solar.clone().negate(),local=new T.Vector3(),p=new T.Vector3(),ndc=new T.Vector3();
 const up=new T.Vector3(0,1,0),front=new T.Vector3(0,0,1);
 const east=new T.Vector3().crossVectors(up,direction);
 if(east.lengthSq()<1e-8)east.set(1,0,0);
 east.normalize();
 const eastLocal=new T.Vector3(),toFront=new T.Quaternion();
 const crater=[[-.34,.29,.15],[.30,.21,.12],[.32,-.24,.16],[-.28,-.34,.09],[.05,.52,.09],[-.51,.02,.08]];
 const alpine=RADIUS!==LEGACY_RADIUS;
 let cycle=0,illumination=0,tick=-1,previous=NaN,orbit=0,override=null,earthshine=34;
 function paint(){
  const daylight=Math.cos(cycle*TAU),tangent=Math.sin(cycle*TAU);
  for(let y=0,i=0;y<N;y++)for(let x=0;x<N;x++,i+=4){
   const u=(x+.5-N/2)/38,v=(N/2-y-.5)/38,r=Math.hypot(u,v);
   if(r>1.62){img.data[i+3]=0;continue;}
   if(r>1){
    img.data[i]=114;img.data[i+1]=159;img.data[i+2]=216;
    img.data[i+3]=Math.round(24*illumination*(1-ease((r-1)/.62)));continue;
   }
   const z=Math.sqrt(1-r*r);
   const light=ease((u*tangent-z*daylight+.024)/.053);
   let shade=10*z-4*v;
   for(const [cx,cy,d] of crater){
    const h=Math.hypot(cx-u,cy-v)/d;
    shade-=8*(1-ease(h));shade+=2.5*(1-ease(Math.abs(h-.94)*5));
   }
   const grain=(((x*971+y*283+x*y*131)%37)/36-.5)*7;
   const luminance=shade+grain;
   img.data[i]=34+(192+luminance)*light;
   img.data[i+1]=54+(182+luminance)*light;
   img.data[i+2]=82+(165+luminance)*light;
   img.data[i+3]=Math.round((earthshine+(253-earthshine)*light)*Math.min(1,(1-r)*38+.12));
  }
  g.putImageData(img,0,0);tex.needsUpdate=true;
 }
 function update(proof,sky){
  const now=override??(sky?sky.second*1000:Date.now()),bucket=Math.floor(now/600000);
  if(bucket!==tick||override!==previous){
   previous=override;tick=bucket;cycle=sky&&override===null?sky.cycle:lunarCycle(now);illumination=lunarLight(cycle);
   // In daylight, show the crescent against the sky, not a gray sticker.
   earthshine=alpine&&sky?Math.round(23*(1-ease((sky.solar.up+.1)/.25))):34;
   if(illumination>.012)paint();
  }
  if(sky){
   solar.copy(sky.direction);direction.copy(sky.moonDirection);
   // Project sunlight onto the lunar tangent plane. paint already accounts
   // for the waxing/waning sign, so reverse the axis on the second half.
   east.copy(solar).addScaledVector(direction,-solar.dot(direction)).normalize();
   if(cycle>.5)east.negate();
  }else{
   solar.copy(key.position).normalize();direction.copy(solar).negate();
   east.crossVectors(up,direction).normalize();
  }
  const distance=camera.position.length(),fov=Math.tan(camera.fov*Math.PI/360),ratio=camera.aspect;
  if(distance<=RADIUS+.05){disc.visible=false;return;}
  orbit=skyOrbit(RADIUS,ratio,fov,alpine);
  p.copy(direction).multiplyScalar(orbit);
  local.copy(direction).transformDirection(camera.matrixWorldInverse);ndc.copy(p).project(camera);
  const opacity=ease(illumination/.046);
  const depth=-disc.position.copy(p).applyMatrix4(camera.matrixWorldInverse).z;
  disc.visible=illumination>.012&&placeSkyDisc(disc,camera,p,ndc,depth,depth*fov*Math.min(ratio,.90)*(alpine?.173:.357)*skySize(ratio));
  // Transport the tangent into the sprite plane. No projected-pole
  // singularity: this shortest arc never faces backwards while visible.
  // The signed sine in paint() mirrors the light, not the crater pattern.
  if(disc.visible){
   toFront.setFromUnitVectors(local,front);
   eastLocal.copy(east).transformDirection(camera.matrixWorldInverse).applyQuaternion(toFront);
   material.rotation=Math.atan2(eastLocal.y,eastLocal.x);
  }
  material.opacity=opacity;
  return proof?{cycle,illumination,visible:disc.visible,ndc:ndc.toArray(),position:p.toArray(),sunDot:direction.dot(solar),opacity,orbit,earthshine}:undefined;
 }
 return {update,setProofDate:ms=>{override=ms;tick=NaN;}};
}



