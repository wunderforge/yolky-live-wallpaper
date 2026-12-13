import {Vector3} from 'three';

// A fixed observer at the cottage: Melbourne CBD, not a phone location.
// Approximate solar coordinates and mean sidereal time (UTC for UT1):
// https://aa.usno.navy.mil/faq/sun_approx, /faq/GAST and /faq/alt_az.
const RAD=Math.PI/180,TAU=2*Math.PI,latitude=-37.8136*RAD,longitude=144.9631*RAD;
const sinLat=Math.sin(latitude),cosLat=Math.cos(latitude),J2000=946728000;
export function melbourneBasis(origin){
 const up=origin.clone().normalize(),east=new Vector3(up.z,0,-up.x);
 if(east.lengthSq()<1e-10)east.set(1,0,0);
 east.normalize();
 return {east,north:new Vector3().crossVectors(up,east).normalize(),up};
}
export function melbourneSidereal(seconds){
 const d=(seconds-J2000)/86400;
 const theta=((18.697375+24.065709824279*d)%24)*Math.PI/12+longitude;
 return (theta%TAU+TAU)%TAU;
}
export function melbourneSun(seconds,out={}){
 const d=(seconds-J2000)/86400;
 const g=(357.529+.98560028*d)*RAD;
 const l=(280.459+.98564736*d+1.915*Math.sin(g)+.020*Math.sin(2*g))*RAD;
 const e=(23.439-.00000036*d)*RAD;
 const x=Math.cos(l),y=Math.sin(l)*Math.cos(e),z=Math.sin(l)*Math.sin(e);
 out.longitude=l;
 return horizontal(seconds,x,y,z,0,out);
}
function horizontal(seconds,x,y,z,parallax,out){
 const lst=melbourneSidereal(seconds),onMeridian=x*Math.cos(lst)+y*Math.sin(lst);
 out.east=y*Math.cos(lst)-x*Math.sin(lst);
 out.north=cosLat*z-sinLat*onMeridian;
 out.up=sinLat*z+cosLat*onMeridian-parallax;
 if(parallax){
   const r=Math.hypot(out.east,out.north,out.up);
   out.east/=r;out.north/=r;out.up/=r;
 }
 out.altitude=Math.asin(out.up)/RAD;
 out.azimuth=(Math.atan2(out.east,out.north)/RAD+360)%360;
 return out;
}
export function darkness(up){
 const x=Math.max(0,Math.min(1,.5-up/(2*Math.sin(6*RAD))));
 return x*x*(3-2*x);
}

// Low-precision lunar orbital elements and principal perturbations:
// https://www.stjarnhimlen.se/comp/ppcomp.html §§7–9. UTC, geometric
// altitudes, spherical observer, no atmospheric refraction or GPS.
export function melbourneMoon(seconds,out={}){
 const d=(seconds-J2000)/86400+1.5,{sin,cos}=Math;
 const node=(125.1228-.0529538083*d)*RAD,i=5.1454*RAD;
 const w=(318.0634+.1643573223*d)*RAD,e=.0549,m=(115.3654+13.0649929509*d)*RAD;
 const sunM=(356.0470+.9856002585*d)*RAD,sunW=(282.9404+.0000470935*d)*RAD;
 const f=m+w,delta=f+node-sunM-sunW;
 let E=m;
 for(let j=0;j<3;j++)E-=(E-e*sin(E)-m)/(1-e*cos(E));
 const v=w+Math.atan2(Math.sqrt(1-e*e)*sin(E),cos(E)-e);
 const l=node+Math.atan2(sin(v)*cos(i),cos(v))+RAD*(
   -1.274*sin(m-2*delta)+.658*sin(2*delta)-.186*sin(sunM)-.059*sin(2*m-2*delta)
   -.057*sin(m-2*delta+sunM)+.053*sin(m+2*delta)+.046*sin(2*delta-sunM)
   +.041*sin(m-sunM)-.035*sin(delta)-.031*sin(m+sunM)-.015*sin(2*f-2*delta)+.011*sin(m-4*delta));
 const b=Math.asin(sin(v)*sin(i))+RAD*(-.173*sin(f-2*delta)-.055*sin(m-f-2*delta)
   -.046*sin(m+f-2*delta)+.033*sin(f+2*delta)+.017*sin(2*m+f));
 const distance=60.2666*(1-e*cos(E))-.58*cos(m-2*delta)-.46*cos(2*delta);
 const tilt=(23.4393-.0000003563*d)*RAD,y=cos(b)*sin(l),z=sin(b);
 out.longitude=l;
 return horizontal(seconds,cos(b)*cos(l),y*cos(tilt)-z*sin(tilt),y*sin(tilt)+z*cos(tilt),1/distance,out);
}
export function skyDirection(position,axes,out){
 return out.copy(axes.east).multiplyScalar(position.east)
   .addScaledVector(axes.north,position.north).addScaledVector(axes.up,position.up).normalize();
}

// The disc is sampled once per visible second. A one-quarter-degree shadow
// step is imperceptible at phone size and avoids a depth pass on every frame.
export function createSkyClock({lodgeN,renderer,key,fill,direction,keyRange=17.74}){
 const axes=melbourneBasis(lodgeN),defaultDir=direction.clone(),solar={},lunar={};
 const sky={solar,lunar,direction,moonDirection:new Vector3()};
 let last=NaN,shadowMinute=NaN;
 return function syncSky(rhythm){
   const second=Number.isFinite(rhythm?.second)?Math.floor(rhythm.second):null;
   if(last===second)return second===null?null:sky;
   last=second;
   if(second===null)direction.copy(defaultDir);
   else {
     sky.second=second;
     skyDirection(melbourneSun(second,solar),axes,direction);
     skyDirection(melbourneMoon(second,lunar),axes,sky.moonDirection);
     sky.cycle=((lunar.longitude-solar.longitude)/TAU%1+1)%1;
   }
   const minute=second===null?null:Math.floor(second/60);
   if(shadowMinute!==minute){
     shadowMinute=minute;
     key.position.copy(direction).multiplyScalar(keyRange);
     if(fill){
       // Retain a cool wrap light on moonless nights. Only the unshadowed
       // fill leans toward the Moon; never flip the Sun's depth pass.
       fill.position.copy(direction).negate();
       if(second!==null){
         const night=darkness(solar.up),lit=(1-Math.cos(TAU*sky.cycle))*.5;
         fill.position.addScaledVector(axes.up,.28*night)
           .addScaledVector(sky.moonDirection,night*lit*Math.max(0,lunar.up));
       }
       fill.position.setLength(13);
     }
     const cache=renderer?.shadowMap;
     if(cache?.enabled&&!cache.autoUpdate)cache.needsUpdate=true;
   }
   return second===null?null:sky;
 };
}
