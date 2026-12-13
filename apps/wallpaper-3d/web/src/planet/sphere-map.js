import * as T from 'three';
export const RADIUS=5.35;
const tmp=new T.Vector3(), other=new T.Vector3();
const clamp=(x)=>Math.max(-1,Math.min(1,x));
export function makeSphereMap(chart){
 const {rad,smooth,trail,river,spurs,landmarks,d}=chart;
 const toN=p=>new T.Vector3(...rad(p));
 const bands=smooth(river).map(toN);
 const pond=bands[0],lake=bands.at(-1);
 const hubs=landmarks.map(m=>({...m,n:toN(m.p)}));
 const ridge=[[77,63,.19],[-88,40,.19],[-136,-67,.16],[45,-44,.13]].map(([x,y,a])=>[toN([x,y]),a]);
 const metres=(a,b)=>RADIUS*Math.acos(clamp(a.dot(b)));
 function height(n){
   let h=0;
   for(const [axis,a] of ridge)h+=a*Math.pow(Math.max(0,axis.dot(n)),24);
   return h;
 }
 function path(points,isLoop){
   const ns=smooth(points,isLoop).map(toN), ss=[0];
   for(let i=1;i<ns.length;i++)ss[i]=ss[i-1]+metres(ns[i-1],ns[i]);
   const length=ss.at(-1), trim=(s)=>isLoop?(s%length+length)%length:Math.max(0,Math.min(length,s));
   function read(s,out){
    s=trim(s);
    let lo=0,hi=ss.length-1;
    while(hi-lo>1){const mid=(hi+lo)>>1;if(s>=ss[mid])lo=mid;else hi=mid;}
    return out.copy(ns[lo]).lerp(ns[hi],(s-ss[lo])/(ss[hi]-ss[lo]||1)).normalize();
   }
   function nearest(n){let hit=0,high=-2;for(let i=0;i<ns.length;i++){const a=n.dot(ns[i]);if(a>high){hit=i;high=a;}}return {s:ss[hit],m:RADIUS*Math.acos(clamp(high))};}
   return {ns,ss,length,trim,read,nearest,isLoop};
 }
 const loop=path(trail,true),branch=path(spurs[0],false),junction=loop.nearest(branch.ns[0]).s;
 const bridgeN=hubs.find(m=>m.type==='bridge').n;
 const bridge=loop.nearest(bridgeN).s, span=.47;
 const wrappedDelta=(a,b)=>((a-b+loop.length*1.5)%loop.length)-loop.length*.5;
 function deckAt(s){const u=Math.abs(wrappedDelta(s,bridge));return u>span?0:.086*Math.pow(Math.cos(u/span*Math.PI/2),1.4);}
 function readSurface(path,s,out,n){
   path.read(s,n);return out.copy(n).multiplyScalar(RADIUS+height(n)+(path===loop?deckAt(s):0));
 }
 function nearPath(n){return Math.min(loop.nearest(n).m,branch.nearest(n).m);}
 function waterClearance(n){
   let a=-1;for(const b of bands)a=Math.max(a,n.dot(b));
   return Math.min(RADIUS*Math.acos(clamp(a))-.32,metres(n,pond)-RADIUS*5.7*d,metres(n,lake)-RADIUS*13.15*d);
 }
 function trailBed(path,s,n,out,forward){
   readSurface(path,s,out,n);
   path.read(s-.025,tmp);path.read(s+.025,other);
   if(!path.isLoop&&s<.025)path.read(s, tmp);
   forward.subVectors(other,tmp).addScaledVector(n,-forward.dot(n)).normalize();
 }
 return {chart,bands,lake,pond,hubs,height,readSurface,trailBed,metres,nearPath,waterClearance,loop,branch,junction,bridge,span,deckAt,wrappedDelta,toN};
}
