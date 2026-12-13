import {Vector3} from 'three';
import * as defaultChart from '../../../public/map-review/map.mjs';
import {makeLandform} from './alpine-landform.js';

export const ALPINE_RADIUS=16.05;
const R=ALPINE_RADIUS;
const clamp=t=>Math.max(0,Math.min(1,t));
const metres=(a,b)=>2*R*Math.asin(Math.min(1,a.distanceTo(b)*.5));

// Chord-space bounding boxes work across the dateline and poles. Project to
// segments, never snap to the nearest knot (especially visible on river banks).
function path(ns,isLoop=false) {
  const ss=[0], segments=[];
  for(let i=1;i<ns.length;i++) {
    const a=ns[i-1], b=ns[i], d=b.clone().sub(a), len=metres(a,b);
    ss.push(ss[i-1]+len);
    if(len>1e-8)segments.push({a,b,d,i:i-1,inv:1/d.lengthSq()});
  }
  const length=ss.at(-1);
  const trim=s=>isLoop?(s%length+length)%length:Math.max(0,Math.min(length,s));
  function read(s,out=new Vector3()){
    s=trim(s);
    let lo=0,hi=ss.length-1;
    while(hi-lo>1){const k=(hi+lo)>>1;if(ss[k]<=s)lo=k;else hi=k;}
    return out.copy(ns[lo]).lerp(ns[hi],(s-ss[lo])/(ss[hi]-ss[lo]||1)).normalize();
  }
  function build(start,end){
    const low=new Vector3(Infinity,Infinity,Infinity), high=low.clone().negate();
    for(let i=start;i<end;i++){
      const {a,b}=segments[i]; low.min(a).min(b); high.max(a).max(b);
    }
    const box={low,high,start,end};
    if(end-start>5){
      const mid=(start+end)>>1;
      box.left=build(start,mid);box.right=build(mid,end);
    }
    return box;
  }
  const root=build(0,segments.length);
  function bound(n,{low,high}){
    const x=Math.max(0,low.x-n.x,n.x-high.x), y=Math.max(0,low.y-n.y,n.y-high.y), z=Math.max(0,low.z-n.z,n.z-high.z);
    return x*x+y*y+z*z;
  }
  function search(n,box,out){
    if(box.left){
      const l=bound(n,box.left),r=bound(n,box.right);
      if(Math.min(l,r)<out.m)search(n,l<=r?box.left:box.right,out);
      if(Math.max(l,r)<out.m)search(n,l<=r?box.right:box.left,out);
      return;
    }
    for(let i=box.start;i<box.end;i++){
      const {a,d,inv,i:k}=segments[i];
      const x=n.x-a.x,y=n.y-a.y,z=n.z-a.z;
      const t=clamp((x*d.x+y*d.y+z*d.z)*inv);
      const dx=x-t*d.x,dy=y-t*d.y,dz=z-t*d.z;
      const m=dx*dx+dy*dy+dz*dz;
      if(m<out.m){out.m=m;out.i=k;out.t=t;}
    }
  }
  const projected=new Vector3();
  function nearest(n,out={},limit=Infinity){
    // Height-only queries need no precise nearest result beyond the apron.
    out.m=(limit/R)**2;out.i=-1;
    if(bound(n,root)<out.m)search(n,root,out);
    if(out.i<0){out.m=Infinity;out.s=0;out.t=0;return out;}
    const {i,t}=out;
    out.s=ss[i]+t*(ss[i+1]-ss[i]);
    out.m=metres(n,projected.copy(ns[i]).lerp(ns[i+1],t).normalize());
    return out;
  }
  return {ns,ss,length,isLoop,trim,read,nearest};
}

export function makeAlpineAtlas(chart=defaultChart){
  const toN=p=>new Vector3(...chart.rad(p));
  const line=(points,loop=false)=>path(chart.smooth(points,loop).map(toN),loop);
  const loop=line(chart.trail,true),branch=line([...chart.spurs[0],[-209,-20],[-206,-23]]);
  const junction=loop.nearest(branch.ns[0]).s;
  const hubs=chart.landmarks.map(h=>({...h,n:toN(h.p)}));
  const bridge=loop.nearest(hubs.find(h=>h.type==='bridge').n).s,span=.47;
  const market=bridge+1;
  const start=chart.ll(loop.read(market).toArray());
  const ridge=line([start,[20,27],[28,41],[43,56],[65,64]]);
  const valley=line([start,[24,23],[33,25],[34,32],[30,34],[38,41],[41,47],[49,50],[50,56],[61,59],[65,64]]);
  const routes={loop,branch,ridge,valley};
  const node=(path,s)=>({path,s,n:path.read(s)});
  const nodes={
    home:node(loop,0),bridge:node(loop,bridge),market:node(loop,market),
    west:node(loop,loop.nearest(toN([-52,44])).s),den:node(loop,loop.nearest(toN([-145,31])).s),fork:node(loop,junction),
    boathouse:node(branch,branch.length-.5),pasture:node(loop,loop.nearest(toN([78,-13])).s),
    lookout:node(ridge,ridge.length)
  };
  const river=line(chart.river),bands=river.ns,pond=bands[0],lake=bands.at(-1);
  const anchors={
    "home.yard":nodes.home,"town.bridge":nodes.bridge,"valley.source":node(river,0),
    "valley.saddle":nodes.lookout,"forest.store":nodes.west,"pack.glade":nodes.den,
    "lake.fork":nodes.fork,"lake.outlet":node(river,river.length),"pasture.wall":nodes.pasture
  };
  const rills=[line([[93,58],[78,54],[70,52],[59,51]]),
    line([[-104,-55],[-101,-50],[-95,-46],[-85,-40]])];
  // Closed upper bound: .108 + .048 + .04 + 1.04 + 3.28; plus one metre for crowns.
  const maxHeight=4.516;
  const atlas={radius:R,maxHeight,envelope:R+maxHeight+1,chart,toN,metres,bands,pond,lake,hubs,river,rills,routes,nodes,anchors,
    loop,branch,junction,bridge,span};
  const {sample,height,nearPath,waterClearance}=makeLandform(atlas);
  const wrappedDelta=(a,b)=>((a-b+loop.length*1.5)%loop.length)-loop.length*.5;
  const bridgeLevel=sample(nodes.bridge.n).waterHeight+.098;
  const deckN=new Vector3();
  function deckAt(s){
    const u=Math.abs(wrappedDelta(s,bridge));
    if(u>=span)return 0;
    return Math.max(0,bridgeLevel-.055*(u/span)**2-height(loop.read(s,deckN)));
  }
  function readSurface(p,s,out,n){
    p.read(s,n);return out.copy(n).multiplyScalar(R+height(n)+(p===loop?deckAt(s):0));
  }
  const tmp=new Vector3(),other=new Vector3();
  function trailBed(p,s,n,out,forward){
    readSurface(p,s,out,n);
    p.read(s-.025,tmp);p.read(s+.025,other);
    forward.subVectors(other,tmp).addScaledVector(n,-forward.dot(n)).normalize();
  }
  return Object.assign(atlas,{sample,height,nearPath,waterClearance,wrappedDelta,deckAt,readSurface,trailBed});
}
