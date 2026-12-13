import {BufferGeometry,Float32BufferAttribute,Mesh,Group,Color,MeshLambertMaterial} from 'three';

// One pattern for a winter mountain hare, +Z towards the nose. Author in mm;
// leave the animation pivots, footprint and instance scales of each rig intact.
const milk=0xfffaed, snow=0xe9eeef, pearl=0xd4dcdf, shadow=0xa2b3c1;
class Coat {
  constructor(scale,offset=[0,0,0]){
    this.p=[];this.i=[];this.c=[];this.scale=scale;this.offset=offset;this.tint=new Color();
  }
  point(x,y,z,tone,gain=1){
    const a=this.offset,k=this.scale;
    this.p.push(k*(x-a[0]),k*(y-a[1]),k*(z-a[2]));
    this.tint.setHex(tone).multiplyScalar(gain);
    this.c.push(this.tint.r,this.tint.g,this.tint.b);
    return this.p.length/3-1;
  }
  // Close both ends. Share normals around each shoulder, paw and cheek.
  sleeve(rows,n,profile){
    let last;
    for(const row of rows){
      const ring=[];
      for(let j=0;j<n;j++)ring.push(this.point(...profile(row,j*2*Math.PI/n,j)));
      if(last){
        for(let j=0;j<n;j++){
          const k=(j+1)%n;
          this.i.push(last[j],last[k],ring[j],ring[j],last[k],ring[k]);
        }
      }else for(let j=2;j<n;j++)this.i.push(ring[0],ring[j],ring[j-1]);
      last=ring;
    }
    for(let j=2;j<n;j++)this.i.push(last[0],last[j-1],last[j]);
  }
  // z, half-width, underside, crest, saddle colour, optional lateral offset.
  shape(rows,n=10){
    this.sleeve(rows,n,([z,w,lo,hi,top,x=0],angle,j)=>{
      const s=Math.sin(angle);
      return [x+w*Math.cos(angle),(lo+hi+s*(hi-lo))*.5,z,s<-.38?milk:top,
        .91+.12*s+.037*Math.sin(37*j+z*.11)];
    });
  }
  // A short folded lock tapering into the coat. The crease catches light
  // from above; the underside is occluded even in flat night lighting.
  wisp(s,a,b,c,tone){
    const mid=[(a[0]+b[0]+c[0])/3+2,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3];
    const pos=([x,y,z],k)=>this.point(x*s,y,z,tone,k);
    const i=pos(a,.93),j=pos(b,1.05),l=pos(c,.76),m=pos(mid,1.02);
    const forward=(b[1]-a[1])*(c[2]-a[2])>(b[2]-a[2])*(c[1]-a[1]);
    const [u,v]=forward===(s>0)?[i,j]:[j,i];
    // Give the edge its own underside normal, otherwise the hidden back
    // face cancels the outer normal and leaves a metallic triangular seam.
    this.i.push(u,v,m,v,l,m,l,u,m);
    const ia=pos(a,.75),ib=pos(b,.79),ic=pos(c,.72);
    if(u===i)this.i.push(ia,ic,ib);else this.i.push(ib,ic,ia);
  }
  geometry(){
    const g=new BufferGeometry().setIndex(this.i);
    g.setAttribute('position',new Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new Float32BufferAttribute(this.c,3));
    g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  }
}

function saddle(b,kit){
  // Fold the haunch into the spine rather than attaching two ball thighs.
  const mantle=kit?0xc4b9ad:pearl,flank=kit?0xae9e94:0xb7c5cf;
  b.shape([[-123,14,53,96,flank],[-110,46,24,126,mantle],[-78,68,10,151,snow],
    [-47,73,8,154,mantle],[-18,63,17,142,flank],[10,56,23,143,mantle],
    [39,51,30,151,snow],[67,43,44,140,milk],[83,23,66,116,milk]],12);
  // A flick of white over a shaded root; long rear snowshoes and two
  // front mitts, not four identical peg legs.
  b.shape([[-152,6,114,128,milk],[-141,22,83,130,milk],[-120,26,67,121,snow],[-105,16,72,101,pearl]],6);
  for(const s of [-1,1]){
    // Tuck the ankles beneath the haunches. Short raised toes at the
    // front of the mitts read as paws even in a grazing, head-down pose.
    b.sleeve([[0,14,-37,43],[10,20,-39,56],[19,20,-42,57],[35,20,-53,43],[75,21,-57,38]],8,
      ([y,r,z,d],a)=>[s*(48+r*Math.cos(a)-Math.sin(a)*8),y,z-d*Math.sin(a)*s,
        y<30?milk:mantle,y<7?.77:.94]);
    b.sleeve([[0,11,61,18],[9,16,62,26],[19,16,58,26],[31,13,49,15],[75,18,45,21]],8,
      ([y,r,z,d],a)=>[s*26+r*Math.cos(a),y,z-d*Math.sin(a),y<30?milk:snow,y<7?.76:1]);
    b.wisp(s,[61,107,-79],[69,81,-51],[71,52,-66],mantle);
    b.wisp(s,[67,105,-45],[61,79,-15],[73,56,-43],pearl);
    b.wisp(s,[52,108,8],[48,82,37],[67,65,-18],mantle);
    b.wisp(s,[46,104,37],[37,82,66],[54,62,25],milk);
  }
}

function face(b,kit){
  const crown=kit?0xd7cbbc:snow;
  b.shape([[14,15,112,149,pearl],[31,40,90,170,crown],[54,53,82,178,crown],
    [75,52,79,173,snow],[91,43,84,159,milk],[108,32,89,144,milk],
    [126,21,94,129,snow],[133,11,99,119,milk]],12);
  for(const s of [-1,1]){
    b.wisp(s,[47,131,58],[45,111,78],[53,103,42],snow);
    b.wisp(s,[45,119,72],[33,101,89],[43,85,51],milk);
    // Fitted sockets. The brow, dark almond and tiny catchlight lie along
    // the same sloped cheek plane, not on protruding spherical eyes.
    function oval(y,z,r,h,depth,tone){
      const at=(dy,dz)=>{
        const zz=z+dz,yy=y+dy,t=zz<91?(zz-75)/16:(zz-91)/17;
        const w=zz<91?52-9*t:43-11*t,center=zz<91?126-4.5*t:121.5-5*t;
        const height=zz<91?47-9.5*t:37.5-10*t;
        return b.point(s*(w*(1-.268*Math.abs(yy-center)/height)+depth),yy,zz,tone);
      };
      const center=at(0,0),outline=[];
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4;
        outline.push(at(Math.cos(a)*h-s*Math.sin(a)*r*.18,s*Math.sin(a)*r));
      }
      for(let j=0;j<8;j++)b.i.push(center,outline[j],outline[(j+1)%8]);
    }
    oval(131,90,11.5,10.6,.32,kit?0xb59477:0xc7b8a3);
    oval(130,90,8,8.7,.55,0x352735);
    oval(132.7,93.3,2.1,2.1,.88,0xfffbee);
    // Short split from the nose into the white whisker pad.
    const a=b.point(0,111,133.6,0x64444c),f=b.point(s*1.4,105,133.5,0x7c6061);
    const c=b.point(s*8,105,133.45,0x775863),d=b.point(0,103,133.45,0x9c7572);
    if(s>0)b.i.push(a,d,f,d,c,f);else b.i.push(a,f,d,d,f,c);
  }
  b.shape([[126,10,111,124,0xa97474],[134,8,110,121,0x895559],[137,4,110,117,0x634147]],6);
}

function ears(b,kit){
  // Cross section traverses the warm hollow, pale rim and blue-grey
  // back of each blade. One ear listens slightly behind the other.
  const section=[[-1,0],[-.60,1],[0,.50],[.60,1],[1,0],[0,-1]];
  for(const s of [-1,1]){
    const length=(s>0?1:.92)*(kit?.82:1);
    b.sleeve([[0,10,6,pearl],[34,16,9,snow],[76,20,9,snow],[108,15,8,pearl],
      [118,12,6,0x554f54],[130,3,2,0x34323b]],6,([h,w,d,color],angle,j)=>{
      const [u,v]=section[j];
      const x=18+h*(s>0?.21:.31);
      const y=145+h*length;
      const z=52-h*(s>0?.23:.43)-h*h*.00057;
      const tint=j===2&&h<118?(h<100?0xac625c:0xcc9588):color;
      return [s*x+w*u,y,z+d*v-s*w*u*.25,tint,j===5?.83:1];
    });
  }
}

// Rigid partitions are baked once per role, not rebuilt for hops or taps.
const cache=new Map();
function cuts(role){
  if(!cache.has(role)){
    const kit=role==='kit',legacy=role==='colony',scale=legacy?.00318:role==='trail'?.00078:.001;
    const pivot=legacy?[0,145,52]:[0,123,63];
    const b=new Coat(scale),h=new Coat(scale,pivot);
    saddle(b,kit);face(legacy?b:h,kit);ears(h,kit);
    cache.set(role,[b.geometry(),h.geometry(),pivot.map(v=>v*scale)]);
  }
  return cache.get(role);
}
const cloth=new MeshLambertMaterial({vertexColors:true});
export function mountainHare(material=cloth,role='adult'){
  const [body,headShape,pivot]=cuts(role);
  const root=new Group(),fur=new Mesh(body,material),head=new Mesh(headShape,material);
  fur.name='Blue winter coat';head.name='Listening ears';head.position.set(...pivot);
  root.add(fur,head);
  return {root,head};
}
export function hare(){
  const [body,earShape,pivot]=cuts('colony');
  const coat=new Mesh(body,cloth),tips=new Mesh(earShape,cloth);
  coat.name='Mountain hares';tips.name='Black-tipped ears';
  return [coat,tips,pivot];
}
