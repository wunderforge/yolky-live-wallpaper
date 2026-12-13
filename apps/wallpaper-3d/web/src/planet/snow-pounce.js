import * as T from 'three';
import {RADIUS as LEGACY_RADIUS} from './sphere-map.js';
export function createPouncePlanner(map,clearance){
 const RADIUS=map.radius??LEGACY_RADIUS;
 const base=new T.Vector3(), b=new T.Vector3(), c=new T.Vector3(), side=new T.Vector3();
 const minBank=.86,minProp=.52;
 function poseAt(route,d,n,pos,ahead){
   const k=d/RADIUS;
   n.copy(route.base).multiplyScalar(Math.cos(k)).addScaledVector(route.heading,Math.sin(k));
   if(pos)pos.copy(n).multiplyScalar(RADIUS+map.height(n));
   if(ahead)ahead.copy(route.heading).multiplyScalar(Math.cos(k)).addScaledVector(route.base,-Math.sin(k)).normalize();
 }
 function returning(route,u,n,pos,ahead){
   const target=n.set(0,0,0), curve=route.returns, a=Math.max(0,Math.min(1,u));
   target.addScaledVector(curve[0],(1-a)**2).addScaledVector(curve[1],2*(1-a)*a).addScaledVector(curve[2],a*a).normalize();
   if(pos)pos.copy(target).multiplyScalar(RADIUS+map.height(target));
   if(ahead)ahead.subVectors(curve[1],curve[0]).multiplyScalar(2*(1-a)).addScaledVector(c.subVectors(curve[2],curve[1]),2*a).addScaledVector(target,-ahead.dot(target)).normalize();
 }
 function handback(s,distance,heading){
   const v=new T.Vector3(),mid=new T.Vector3();
   const route={s,start:s,kind:heading===0?'rabbit':'snow-edge',base:base.clone(),heading:b.clone().applyAxisAngle(base,heading),headingAngle:heading,distance,returnEnd:map.loop.trim(s+distance+(heading?.66:0))};
   if(!heading)return route;
   poseAt(route,distance,v,null,mid);
   const end=map.loop.read(route.returnEnd,new T.Vector3());
   // Land in a clearing beside low plants, then point the returning walk back
   // along the path so the blend to autonomous roaming has no reverse step.
   const back=map.loop.read(route.returnEnd-.16,new T.Vector3());
   route.returns=[v,back,end];
   route.returnLength=0;
   const temp=new T.Vector3(),prev=new T.Vector3();returning(route,0,prev);
   for(let i=1;i<=22;i++){returning(route,i/22,temp);route.returnLength+=map.metres(prev,temp);prev.copy(temp);}
   return route;
 }
 function plan(s,distance,kind){
   if(!clearance||Math.abs(map.wrappedDelta(s,map.bridge))<2.3)return null;
   map.trailBed(map.loop,s,base,c,b);
   for(const h of (kind==='rabbit'?[0]:[.66,-.66,.53,-.53])){
    const route=handback(s,distance,h), p=new T.Vector3();let water=Infinity,obstacle=Infinity,pass=true;
    for(let i=0;i<=34;i++){
      const u=i/34;
      if(!h)map.loop.read(s+distance*u,p);
      else if(i<=17)poseAt(route,u*2*distance,p);
      else returning(route,(u-.5)*2,p);
      water=Math.min(water,map.waterClearance(p));obstacle=Math.min(obstacle,clearance(p));
      if(water<minBank||obstacle<minProp){pass=false;break;}
    }
    if(!pass)continue;
    if(h){poseAt(route,distance,p);if(clearance(p)>1.12)continue;} // soft nearby brush, not mid-clearing or within props
    route.minWater=water;route.minProp=obstacle;
    return route;
   }
   return null;
 }
 return {plan,poseAt,returning};
}
