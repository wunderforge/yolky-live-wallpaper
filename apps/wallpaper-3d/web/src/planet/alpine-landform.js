// Distances are world metres measured from the unit-sphere chart.
// All levels are offsets from the reference radius, including river water.
const sat=x=>Math.max(0,Math.min(1,x));
function ease(a,b,x){const t=sat((x-a)/(b-a));return t*t*(3-2*t);}
const mix=(a,b,t)=>a+(b-a)*t;

export function makeLandform({radius:R,toN,metres,pond,lake,river,rills,routes,nodes}){
  const {home,bridge,west,boathouse}=nodes;
  const paths=Object.values(routes);
  const near={},hit={};
  function nearPath(n,limit=Infinity){
    let d=Infinity;
    for(const p of paths)d=Math.min(d,p.nearest(n,near,limit).m);
    return d;
  }
  const at=point=>river.nearest(toN(point)).s;
  const ledge=at([59,51]), lower=at([-85,-40]), town=at([22,16]);
  // A broad, level-enough reach through the village; two sudden drops on
  // exposed ledges. The pool and lake don't tilt with the channel tangent.
  function level(s){
    return 1.04-.20*ease(.77,ledge-2.1,s)-.46*ease(ledge-2.1,ledge-1.35,s)
      -.29*ease(ledge+.1,town-2,s)-.06*ease(town+2,lower-5,s)
      -.10*ease(lower-5,lower-4,s)-.08*ease(lower+.9,river.length-1.7,s);
  }
  const feeders=rills.map(p=>({p,base:level(river.nearest(p.ns.at(-1)).s)}));
  const poolLevel=level(0),lakeLevel=level(river.length);
  // Glacial basins with a long axis and two eroded coves. Keep the surveyed
  // landing sector fixed; taper the perturbation to avoid a pole at the centre.
  function basin(axis,radius,direction,fixedLanding){
    const side=axis.clone().cross(direction).normalize(),along=side.clone().cross(axis);
    return n=>{
      const distance=metres(n,axis);
      if(distance>radius*3)return distance-radius;
      const a=Math.atan2(n.dot(side),n.dot(along));
      const shelf=fixedLanding?ease(.34,.9,Math.abs(a)):1;
      const bays=.24*Math.cos(2*a+.55)+.16*Math.sin(3*a-.6)+.07*Math.cos(5*a+.7);
      return distance-radius*(1+shelf*bays*ease(0,.5,distance/radius)*ease(3,1.5,distance/radius));
    };
  }
  const tarn=basin(pond,.425,toN([83,59]),false),outlet=basin(lake,1.04,boathouse.n,true);
  const wet={};
  function hydro(n,out,limit=Infinity){
    river.nearest(n,hit,limit);
    const s=hit.s;
    const flood=ease(ledge+.6,town-4,s)*ease(town-1,town-4,s);
    const width=.193+.13*flood+.075*ease(town+3,lower,s)+.14*ease(river.length-4,river.length,s);
    let d=hit.m-width, z=level(s);
    const a=tarn(n),b=outlet(n);
    if(a<d){d=a;z=poolLevel;}
    if(b<d){d=b;z=lakeLevel;}
    for(const {p,base} of feeders){
      p.nearest(n,hit,limit);
      const r=hit.m-.104;
      if(r<d+1.42){
        // In the dry wedge between two banks, interpolate drainage levels
        // across their bisector. The actual water line always wins at d=0.
        const side=base+.51*ease(p.length-.7,.2,hit.s);
        const nearest=Math.min(d,r);
        const blend=nearest>0? .5*ease(nearest,0,Math.abs(r-d)) : 0;
        z=mix(z,side,r<d?1-blend:blend);d=nearest;
      }
    }
    out.waterClearance=d;out.waterHeight=z;
    return d;
  }
  function waterClearance(n){return hydro(n,wet);}
  // Curved spines: max-union of anisotropic horns, not independent cones.
  // Each summit has its own strike; overlapping aprons form traversable cols.
  const peaks=[
    [28,69,2.47,4.6,2.6,-.5],[45,73,3.02,4.1,3.1,-.3],
    [73,74,1.97,3.4,2.5,.2],[94,68,3.28,5.2,3.4,.6],
    [107,59,2.84,4.4,2.9,.9],[105,49,1.61,4.3,2.8,1.3],
    [-57,57,1.72,4.3,2.6,-.3],[-86,60,2.54,5.4,3.1,.4],
    [-105,57,2.25,4.1,2.8,.5],[-120,51,1.58,4.7,2.4,.6],
    [-92,32,1.64,4.4,2.2,.1],[-123,25,1.28,3.6,2.6,.2],
    [-153,-59,1.78,4.6,3.7,-.6],[-136,-67,2.82,5.6,3.9,-.3],
    [-99,-66,2.04,5.1,2.8,.3],[-72,-59,1.98,5.6,3,.4],
    [27,-52,1.55,5.7,3.2,.6],[45,-44,2.38,5.4,3.6,.36],
    [64,-40,1.53,4.9,2.9,.2],[121,15,1.64,5.4,3.1,-.7],
    [143,24,2.19,4.5,3.4,-.4],[169,-54,1.54,4,3.2,-.1],
    [-25,-21,1.17,3.2,2.7,.9],[-61,-9,1.93,5,3.2,.6]
  ].map(([lon,lat,z,w,h,theta])=>{
    const axis=toN([lon,lat]),east=toN([lon+90,0]),north=axis.clone().cross(east);
    const u=east.clone().multiplyScalar(Math.cos(theta)).addScaledVector(north,Math.sin(theta));
    const v=axis.clone().cross(u);
    return {axis,z,u:u.multiplyScalar(R/w),v:v.multiplyScalar(R/h),min:Math.cos(1.18*w/R)};
  });
  function relief(n){
    let h=0;
    for(let i=0;i<peaks.length;i++){
      const p=peaks[i];if(n.dot(p.axis)<p.min)continue;
      const x=n.dot(p.u), y=n.dot(p.v);
      const dist=Math.max(Math.abs(x),Math.abs(y),Math.abs(.68*x+.71*y),Math.abs(.62*x-.83*y));
      const q=Math.max(0,1-dist);
      h=Math.max(h,p.z*q*q*(1.82-.82*q));
    }
    return h;
  }
  const source=toN([77,66]);
  function terrain(n,out,paint){
    const d=hydro(n,out,paint?Infinity:3),z=out.waterHeight;
    const horn=relief(n);
    const m=paint?nearPath(n):(horn>0||d<1.42?nearPath(n,1.7):Infinity);
    const {x,y,z:w}=n;
    const patch=Math.sin(8*x+5*y-4*w)*Math.cos(9*w-4*y+2*x);
    const shoulder=ease(11,0,metres(n,source));
    const yard=ease(2.8,1.2,metres(n,home.n));
    const village=ease(3.3,2.45,metres(n,bridge.n));
    const store=ease(1.7,.95,metres(n,west.n));
    const dock=ease(2.45,.9,metres(n,boathouse.n));
    const base=.108+.048*patch+.04*y+1.04*shoulder;
    let h=base+horn*ease(.35,1.65,m);
    h=mix(h,.14,village);
    h=mix(h,.156,Math.max(yard,store));
    h=mix(h,lakeLevel+.086,dock);
    // The bed dips below water, then eases through a real shoreline to a
    // gravel shelf. At bridge approaches the shelf meets the deck in grade.
    const bank=z+.058*sat(d/.22);
    if(d<0)h=z-.085*ease(0,-.16,d);
    else if(d<1.42){
      const apron=mix(.64,1.42,ease(.32,1.16,m)*ease(1.2,.55,z));
      h=mix(bank,h,ease(.12,apron,d));
    }
    out.height=h;out.pathDistance=m;
    if(!paint)return h;
    const drift=.33*Math.sin(17*x+11*y+3*w)*Math.sin(12*w-13*y)+.18*Math.cos(23*y-9*x);
    const lee=.45*patch+.35*Math.sin(7*w+2*x)+.18*Math.cos(13*x-5*y);
    const pasture=1.07*ease(7,1,metres(n,nodes.pasture.n))+.7*store+.68*village;
    const thaw=.17+lee+.33*drift+pasture-.56*Math.abs(y)-.88*horn-.28*shoulder;
    const grass=ease(.03,.39,thaw)*(1-yard)*ease(.04,.38,d);
    const crag=ease(.23,.84,horn+.26*drift)*ease(2.42,1.36,horn+.31*drift)*ease(.32,.97,m);
    const rock=Math.max(.86*crag,.73*ease(.22,.015,d))*(1-grass);
    out.grass=grass;out.rock=rock;out.snow=1-grass-rock;
    out.kind=d<=0?'water':m<.12?'path':rock>Math.max(grass,out.snow)?'rock':grass>out.snow?'meadow':'snow';
    return out;
  }
  const sample=(n,out={})=>terrain(n,out,true);
  const height=n=>terrain(n,wet,false);
  return {sample,height,nearPath,waterClearance};
}
