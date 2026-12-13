import * as T from 'three';
import {RADIUS as LEGACY_RADIUS} from './sphere-map.js';
// The approved route remains the main itinerary. These bounded snow-side arcs
// depart and rejoin tangentially, are oriented by heading and sampled by distance.
export function createDetourPlanner(map,obstacleClearance){
 const RADIUS=map.radius??LEGACY_RADIUS;
 const tangent=new T.Vector3(), local=new T.Vector3(), side=new T.Vector3();
 const from=new T.Vector3(),to=new T.Vector3(),p=new T.Vector3();
 let serial=0;
 const used=[];
 const spans=[1.72,1.95,1.48], offsets=[.68,.58,.55,.48];
 const limit=31;
 function build(s){
  const next=serial++;
  const sign=next%2===0?1:-1;
  let choice=null,best=-Infinity;
  for(const direction of [sign,-sign]){
   for(const along of spans){
    for(const amplitude of offsets){
     const samples=[], arc=[0];
     let minWater=Infinity,minProp=Infinity,valid=true;
     for(let k=0;k<=limit;k++){
      const u=k/limit,base=s+u*along;
      if(Math.abs(map.wrappedDelta(base,map.bridge))<1.0){valid=false;break;}
      map.loop.read(base,local);
      map.loop.read(base-.022,from);map.loop.read(base+.022,to);
      tangent.subVectors(to,from).normalize();side.crossVectors(local,tangent).normalize();
      const phase=Math.sin(Math.PI*u), lean=direction*amplitude*phase*phase;
      const node=local.clone().addScaledVector(side,lean/RADIUS).normalize();
      const water=map.waterClearance(node),prop=obstacleClearance?.(node)??Infinity;
      minWater=Math.min(minWater,water);minProp=Math.min(minProp,prop);
      if(water<.43||prop<.47){valid=false;break;}
      if(k)arc.push(arc.at(-1)+map.metres(node,samples[k-1]));
      samples.push(node);
     }
     if(!valid)continue;
     const dest=samples[Math.floor(limit/2)].clone();
     if(used.some(n=>map.metres(n,dest)<1.0))continue;
     const gap=obstacleClearance?.(dest)??.85;
     // A nearby tree/rock group is a better reason to pause than open snow.
     const score=amplitude-Math.abs(gap-.85)*.65+(direction===sign?.045:0)-Math.abs(along-1.72)*.05;
     if(score>best){best=score;choice={s,along,end:map.loop.trim(s+along),direction,amplitude,samples,arc,
       length:arc.at(-1),minWater,minProp,dest,id:next+1};}
    }
   }
  }
  if(choice){used.push(choice.dest);if(used.length>5)used.shift();}
  return choice;
 }
 function at(route,dist,out){
  const a=route.arc,d=Math.max(0,Math.min(route.length,dist));
  let i=0;while(i<limit-1&&a[i+1]<d)i++;
  return out.copy(route.samples[i]).lerp(route.samples[i+1],(d-a[i])/(a[i+1]-a[i]||1)).normalize();
 }
 function read(route,dist,n,pos,forward){
  at(route,dist,n);
  pos.copy(n).multiplyScalar(RADIUS+map.height(n));
  at(route,dist-.025,from);at(route,dist+.025,to);
  forward.subVectors(to,from).addScaledVector(n,-forward.dot(n)).normalize();
  
 }
 return {build,read};
}
