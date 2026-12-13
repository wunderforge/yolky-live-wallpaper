import * as T from 'three';
import { RADIUS as R } from './sphere-map.js';
import { spun } from './winter-mesh.js';

// The map is unchanged. Widths refer to surface metres, not latitude-dependent
// UV strokes. All field work is one-shot, before uploading the 2048x1024 map.
const V=T.Vector3, up=new V(0,1,0);
const clamp=x=>Math.max(0,Math.min(1,x)), ease=x=>x*x*(3-2*x);
const soft=(a,b,x)=>ease(clamp((x-a)/(b-a)));
const flow=i=>.22+.046*Math.cos(i*.173)+.028*Math.sin(i*.42)+.024*Math.cos(i*.707);
function basin(a,big){
  // Long N/S headland, two broad scoops and a small western inlet.
  const u=a+(big?.57:1.37);
  return (big?1.04:.425)*(.945+.105*Math.cos(2*u)+.149*Math.sin(3*u-.7)+.055*Math.cos(5*u+.54)+.043*Math.sin(8*u));
}
function trailNodes(map,path){
 const n=new V(),p=new V(),f=new V(),side=new V();
 return path.ns.map((v,i)=>{
  const s=path.ss[i],delta=Math.abs(map.wrappedDelta(s,.65));
  if(!path.isLoop||delta>=1.28)return v;
  map.trailBed(path,s,n,p,f);
  return n.clone().addScaledVector(side.crossVectors(n,f),.373*(1-soft(.28,1.28,delta))/R).normalize();
 });
}
function random(seed){
 return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
}
export function carve(map,image){
 const {data:rgb,width:W,height:H}=image,k=H/(Math.PI*R),rad=map.chart.d;
 const stride=16, tile=W/stride, used=new Uint8Array(tile*(H/stride)),field=new Int16Array(W*H);
 const offsets=new Uint32Array(used.length);let count=0;
 const rng=random(607),table=Float32Array.from({length:65536},()=>2*rng()-1);
 // Periodic coherent noise is continuous across the anti-meridian.
 function noise(x,y){
  const x0=Math.floor(x),y0=Math.floor(y),u=ease(x-x0),v=ease(y-y0);
  const i=x0&255,j=(x0+1)&255,a=(y0&255)<<8,b=((y0+1)&255)<<8;
  return (table[a+i]*(1-u)+table[a+j]*u)*(1-v)+(table[b+i]*(1-u)+table[b+j]*u)*v;
 }
 function mark(x,y,depth){
  if(depth<-15)return;
  const xx=x&(W-1),idx=y*W+xx,t=(y>>4)*tile+(xx>>4);
  if(!used[t]){used[t]=1;offsets[count++]=t;}
  field[idx]=Math.max(field[idx],(depth+16)*64);
 }
 function xy(n){
  const [lon,lat]=map.chart.ll(n.toArray());
  return [(lon+180)*W/360,(90-lat)*H/180,Math.cos(lat*rad)];
 }
 function sweep(nodes,width){
   let [x,y,cs]=xy(nodes[0]),r=width(0)*k;
   for(let i=1;i<nodes.length;i++){
     const [X,Y,C]=xy(nodes[i]),w=width(i)*k,m=.5*(cs+C),pad=Math.max(w,r)+15;
     const x1=X+W*Math.round((x-X)/W),dx=(x1-x)*m,dy=Y-y;
     const inv=1/Math.max(.000001,dx*dx+dy*dy);
     for(let j=Math.floor(Math.min(y,Y)-pad);j<=Math.max(y,Y)+pad;j++){
       const b=j+.5-y;
       for(let l=Math.floor(Math.min(x,x1)-pad/m);l<=Math.max(x,x1)+pad/m;l++){
         const a=(l+.5-x)*m,t=clamp((a*dx+b*dy)*inv),u=a-t*dx,v=b-t*dy;
         mark(l,j,r+t*(w-r)-Math.sqrt(u*u+v*v));
       }
     }
     x=X;y=Y;cs=C;r=w;
   }
 }
 function hollow(n,big){
   const [x,y]=xy(n),pad=k*(big?1.45:.62)+16;
   for(let j=Math.floor(y-pad);j<y+pad;j++){
     const m=Math.sin((y+j+.5)*.5*Math.PI/H);
     for(let i=Math.floor(x-pad/m);i<x+pad/m;i++){
       const a=(i+.5-x)*m,b=y-j-.5;
       mark(i,j,basin(Math.atan2(b,a),big)*k-Math.sqrt(a*a+b*b));
     }
   }
 }
 function finish(ice){
   for(let ix=0;ix<count;ix++){
    const id=offsets[ix],ox=id%tile*16,oy=Math.floor(id/tile)*16;used[id]=0;
    for(let y=oy;y<oy+16;y++)for(let x=ox;x<ox+16;x++){
      const i=y*W+x;if(!field[i])continue;
      const z=field[i]/64-16;field[i]=0;
      const j=i*4,a=noise(x/16,y/15),b=noise(x/4,y/4),c=noise(x/2,y/2),wide=noise(x/32,y/24);
      if(ice){
       // A snow shelf can advance over the ice; pockets of compacted blue ice
       // connect at the centre. Wind streaks run THROUGH, not around, a basin.
       const bank=z+3.45*a+1.46*b+.69*c, tide=soft(-1.6,1.5,bank);
       const lee=soft(-12,-4,bank)*(1-soft(-4,1.5,bank));
       const gust=noise(x/32,y/5+x/32+a*.46),patch=noise(x/16,y/6+x/16);
       const frost=soft(.23,.78,.66*gust+.38*patch+.32*a+.11*b);
       const clear=soft(1,15,bank), depth=soft(-.6,.82,wide+.29*patch);
       const cut=(1-soft(0,6,bank))*(.47+.51*depth);
       const r=170+24*depth-51*cut+4*b, g=212+12*depth-36*cut+2*b, blue=223+9*depth-24*cut+2*b;
       const snow=clamp(.235*clear+.69*frost+.17*(1-depth)*clear);
       const rim=(8-20*soft(-.4,.7,a)) *lee;
       rgb[j]=rgb[j]*(1-tide)+rim+(r+(242-r)*snow)*tide;
       rgb[j+1]=rgb[j+1]*(1-tide)+rim+(g+(248-g)*snow)*tide;
       rgb[j+2]=rgb[j+2]*(1-tide)+rim*.51+(blue+(249-blue)*snow)*tide;
      }else{
       // Soft compression, exposed warm grains and wind-filled gaps. There is
       // no solid strip beneath the prints and no joins between polygons.
       const bank=z+1.9*a+1.13*b+.53*c,cover=soft(-.82,.78,wide+.41*b);
       const wear=soft(-4,3,bank)*(.15+.77*cover),speck=soft(.43,.85,c+.27*b);
       const h=soft(-9,-3,bank)*(1-soft(-3,1,bank))*(a*.75+.35);
       const q=wear*(27+10*b+15*speck)+9*h;
       rgb[j]-=q*.80;rgb[j+1]-=q*.98;rgb[j+2]-=q*1.25;
      }
    }
   }
   count=0;
 }
 for(const path of [map.loop,map.branch]){
   const nodes=trailNodes(map,path);
   sweep(nodes,i=>.083+.016*Math.sin(i*.43)+.013*Math.sin(i*1.13));finish(false);
   // Alternate offset, depth and stride; leave quiet gaps in the track.
   let s=.021,sign=1;
   for(let i=1;i<nodes.length;i++){
    const p=nodes[i-1],q=nodes[i],side=new V().crossVectors(p,q).normalize();
    while(s<path.ss[i]){
     const t=(s-path.ss[i-1])/(path.ss[i]-path.ss[i-1]);
     const n=p.clone().lerp(q,t).addScaledVector(side,sign*(.019+.022*rng())/R).normalize();
     const [x,y,m]=xy(n),[u,v]=xy(p),[U,D]=xy(q);
     const angle=Math.atan2(D-v,(U-u-W*Math.round((U-u)/W))*m)+.47*(rng()-.5);
     const co=Math.cos(angle),si=Math.sin(angle),k=.38+.62*rng();
     if(rng()>.25){
       for(let l=Math.floor(y)-4;l<=y+4;l++)for(let j=Math.floor(x)-6;j<=x+6;j++){
         const a=(j+.5-x)*m,b=l+.5-y,h=(a*co+b*si)/2.45, w=(-a*si+b*co)/1.52;
         const r=h*h+w*w, shade=k*(30*soft(1.43,.28,r)-12*soft(2.15,.54,r)*soft(.55,1.23,r));
         const ii=(l*W+(j&(W-1)))*4;
         rgb[ii]-=shade;rgb[ii+1]-=shade;rgb[ii+2]-=shade*.83;
       }
     }
     s+=.094+.053*rng();sign=-sign;
    }
   }
 }
 sweep(map.bands,flow);hollow(map.pond,false);hollow(map.lake,true);finish(true);
}

// Long axes follow the shoreline. One broken capstone with satellite chips
// reads as a moraine; broad areas between them are deliberately left untouched.
export function sculptBanks(map,batch,shade,home,forest,bands){
 const rng=random(259),{metres,nearPath}=map, bank=map.bands;
 const stone=[0,1,2].map(i=>spun([
   [-.46,0,0x445970],[.02,.97,0x4d6575,.05,.14],
   [.48,.79,0x74909c,.122,.146,.084],[.525,.81,0xb2ccd2,.126,.12,.071],
   [.73,.69,0xe8f4f4,.083,.08,.14],[.93,.39,0xf7faf6,.033,.089,.18],
   [1,0,0xf8fbfa,0,0,.26]
 ],6,i*2.16));
 const snow=spun([[-.76,0,0x95afc5],[.021,1,0xb4cfde,.065,.11],[.68,.73,0xeaf4f5,.087,.07,.16],[1,0,0xf9faf8,0,0,.21]],7,2);
 const robins=[[-9.8,11.7],[-5.2,12.3]].map(map.toN), axes=new T.Matrix4();
 function cluster(n,out,w,h,drift=false,trail=false){
   const x=new V().crossVectors(n,out).normalize(),z=new V().crossVectors(x,n).normalize();
   if(nearPath(n)<w+.49||robins.some(p=>metres(n,p)<w+.182)||
      forest.some(t=>metres(n,t.n)<w*.65+.071))return;
   const foot=n.clone().multiplyScalar(R+map.height(n)-.007);
   batch.set(axes.makeBasis(x,n,z).setPosition(foot));
   const spin=.48*(rng()-.5);
   if(drift){
    batch.add(snow,0xffffff,0,0,0,w,h,.53*w,[0,spin,.054]);
    batch.add(snow,0xffffff,-.48*w,-.005,.36*w,w*.65,h*.76,.44*w,[0,spin-.33,-.08]);
   }else{
    batch.add(stone[Math.floor(3*rng())],0xffffff,0,0,0,w,h,.76*w,[-.30,spin,.13]);
    batch.add(stone[Math.floor(3*rng())],0xffffff,-.85*w,-.005,.28*w,.62*w,.54*h,.52*w,[.10,spin+.83,-.21]);
    batch.chip(0x637986,1.15*w,.10*h,-.16*w,.62*w,.61*h,.53*w,[.1,spin,-.09]);
    batch.chip(0xe7f2f1,1.18*w,.31*h,-.16*w,.56*w,.28*h,.44*w);
    batch.chip(0x8ca1ab,.63*w,.052*h,-.75*w,.29*w,.30*h,.33*w);
    if(!trail)batch.add(snow,0xffffff,.34*w,-.006,.72*w,w*1.09,h*.56,.69*w,[0,-spin,.02]);
   }
   shade(n,w*1.99,'54,90,119',drift?.25:.51);
   if(!drift)bands.push({base:n,margin:w*1.42});
 }
 const offset=(n,u,d)=>n.clone().addScaledVector(u,d/R).normalize();
 for(const [big,arcs] of [
  [true,[[.72,.255,.235],[1.06,.126,.083],[1.39,.20,.089,1],[1.90,.21,.069,1],
     [3.38,.147,.148],[3.68,.26,.192],[3.98,.146,.087],[4.60,.27,.068,1],[5.33,.142,.123]]],
  [false,[[.93,.161,.179],[1.52,.105,.068],[2.26,.173,.061,1],[5.83,.108,.108]]]
 ]){
  const n=big?map.lake:map.pond,east=new V().crossVectors(up,n).normalize(),north=new V().crossVectors(n,east);
  for(const [a,w,h,drift] of arcs){
   const out=east.clone().multiplyScalar(Math.cos(a)).addScaledVector(north,Math.sin(a));
   cluster(offset(n,out,basin(a,big)+w*.26),out,w,h,drift);
  }
 }
 for(const [i,side,w,h,drift] of [
  [9,1,.195,.115],[16,-1,.226,.076,1],[21,-1,.142,.168],[23,-1,.106,.068],
  [34,1,.235,.076,1],[42,1,.203,.174],[49,-1,.24,.083,1],[53,-1,.132,.123],
  [74,1,.137,.104],[80,1,.235,.071,1],[83,-1,.155,.118],[90,1,.226,.177],
  [93,1,.126,.084],[96,-1,.237,.065,1],[101,-1,.148,.155],[115,1,.181,.135],
  [119,1,.251,.074,1],[133,-1,.135,.091],[142,1,.215,.146],[144,1,.118,.096],
  [156,-1,.242,.081,1],[167,1,.194,.117],[185,-1,.185,.145],[187,-1,.222,.073,1],
  [200,1,.236,.076,1],[211,-1,.18,.17],[213,-1,.121,.081]
 ]){
   const n=bank[i],out=new V().crossVectors(n,bank[i+1]).normalize().multiplyScalar(side);
   cluster(offset(n,out,flow(i)+.27*w),out,w,h,drift);
 }
 // Far from the yard. Leave the gate and both wildlife approaches unchanged.
 for(const [s,d,w] of [[5.28,-.78,.121],
  [18.3,-.87,.175],[25.12,.84,.14]]){
  const n=map.loop.read(s,new V()),out=new V().crossVectors(n,map.loop.read(s+.032,new V())).normalize().multiplyScalar(Math.sign(d));
  const p=offset(n,out,Math.abs(d));
  if(map.waterClearance(p)>.46&&metres(p,home.bed)>3.6)cluster(p,out,w,w*.68,false,true);
 }
}

