// Cross sections in millimetres. A solid scalloped silhouette is more useful
// at wallpaper scale than lots of separate round parts. Everything here bakes
// into the existing torso, mitten and boot draws; no extra scene graph nodes.
import * as T from 'three';
import {Facets} from './winter-mesh.js';

function carve(dest,rows,n=10,shape=null){
  const g=new T.BufferGeometry(),p=[],c=[],ix=[],paint=new T.Color();
  let prev=0,count=0;
  for(const [i,[y,w,d,z,color,x=0]] of rows.entries()){
    const start=p.length/3,k=w?n:1;
    for(let a=0;a<k;a++){
      const t=a*Math.PI*2/n,u=Math.sin(t),v=Math.cos(t);
      const pt=[x+w*u,y,z+d*v];
      if(shape)shape(pt,u,v,i);
      p.push(...pt);
      paint.set(color);
      c.push(paint.r,paint.g,paint.b);
    }
    if(i)for(let j=0;j<n;j++){
      const a=prev+j%count,b=prev+(j+1)%count,q=start+j%k,r=start+(j+1)%k;
      if(a!==b)ix.push(a,b,q);
      if(q!==r)ix.push(q,b,r);
    }
    prev=start;count=k;
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  g.setIndex(ix);
  g.computeVertexNormals();
  dest.add(g,0xffffff,0,0,0,.001,.001,.001);
}

const dark=0x362232,shoe=0x583125,sole=0x321f24,skin=0xe9a06b,rose=0xc9674a,
  gold=0xeab156,ochre=0x9b532f,hair=0x683426,shadow=0x432128,
  felt=0x854528,brim=0x542933,plum=0x793656,wine=0x54213f,
  teal=0x1f7378,lagoon=0x409990,deep=0x17404f;

export function dressMerchant(){
  const b=new Facets(),arm=new Facets(),foot=new Facets();
  // Fitted travelling coat with a turned hem, cloth folds, belt and clasp.
  carve(b,[[-47,0,0,0,dark],[-44,155,113,0,dark],[-36,164,118,0,plum],
    [-24,164,117,0,0xad5263],[-17,160,115,0,plum],[48,137,102,0,wine],
    [72,136,99,0,wine],[109,149,111,0,plum],[184,151,101,-4,0x8e4260],
    [221,139,87,-5,plum],[245,96,72,0,wine],[246,0,0,0,wine]],16,
    (p,u,v,i)=>{if(i<5)p[1]+=5*Math.sin(u*6+v);p[2]-=i<6?Math.cos(u*9)*v*4:0;});
  carve(b,[[40,130,91,0,shoe],[45,146,111,0,shoe],[74,144,107,0,0x442335],[78,131,93,0,shoe]],14);
  carve(b,[[45,0,0,111,shoe],[49,24,6,110,ochre],[69,24,6,110,gold],[74,0,0,110,gold]],8);
  for(const y of [117,163])carve(b,[[y-7,0,0,109,ochre,-14],[y,8,5,109,gold,-14],[y+7,0,0,109,gold,-14]],6);
  // Sea-green knitted scarf, tapered fringe and the wrap tucked under his beard.
  carve(b,[[114,0,0,118,deep,62],[125,28,9,114,teal,65],[137,29,10,113,gold,65],
    [145,29,10,113,teal,64],[196,30,12,103,teal,55],[247,32,15,101,lagoon,50],[263,0,0,99,teal,50]],8);
  carve(b,[[197,0,0,0,deep],[207,108,90,0,deep],[220,140,116,0,teal],
    [235,142,115,0,lagoon],[239,132,111,0,teal],[253,134,110,0,teal],
    [268,116,100,0,lagoon],[276,0,0,0,teal]],14,(p,u,v)=>p[1]+=12*u+7*v);
  // Face, cropped hair and a weather-warmed nose. Slim, sloped painted eye
  // shapes follow the cheek surface; no floating eyeballs or black beads.
  carve(b,[[272,0,0,22,hair],[301,75,74,18,hair],[331,96,94,20,rose],
    [349,100,98,20,skin],[373,100,96,20,0xffbe8a],[398,99,94,19,skin],
    [423,84,75,18,0xcb7454],[432,0,0,16,shadow]],16);
  carve(b,[[256,0,0,-29,hair],[280,85,70,-32,hair],[342,109,86,-30,shadow],
    [398,109,91,-21,hair],[435,97,77,-17,hair],[436,0,0,0,hair]],14);
  for(const s of [-1,1]){
    carve(b,[[305,0,0,15,hair,s*97],[332,15,22,23,rose,s*102],[358,17,22,20,skin,s*104],[368,0,0,14,hair,s*95]],7);
    carve(b,[[300,0,0,74,hair,s*83],[340,17,18,61,hair,s*89],[390,21,29,53,hair,s*88],[423,0,0,40,hair,s*70]],7);
    carve(b,[[351,0,0,108,shadow,s*41],[354,7,3,109,0x2c1a22,s*41],[366,8,3,109,0x231822,s*41],[370,0,0,108,shadow,s*41]],7,
      (p,u)=>p[2]-=s*u*3);
    carve(b,[[377,0,0,109,shadow,s*43],[380,22,4,108,hair,s*43],[387,19,4,107,shadow,s*43],[389,0,0,106,hair,s*43]],8,
      (p,u)=>{p[1]-=s*u*3;p[2]-=s*u*10;});
  }
  carve(b,[[324,0,0,118,rose],[332,20,13,123,rose],[341,20,16,123,0xf5a06b],[348,13,13,118,skin],[369,0,0,112,skin]],9);
  // Beard scallops flow downward from the cheeks; split moustache above.
  carve(b,[[228,0,0,104,hair],[246,39,30,94,0x99533a],[274,70,49,77,hair],
    [297,87,58,58,hair],[321,99,60,35,hair],[342,96,67,21,shadow],[352,0,0,0,shadow]],14);
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const x=15+30*i;
      carve(b,[[226+i*18,0,0,121-i*18,hair,s*(x-6)],[260+i*14,20,15,119-i*17,i===1?0x905036:hair,s*x],
        [293+i*9,21,16,107-i*14,hair,s*x],[322+i*4,0,0,94-i*12,shadow,s*x]],6);
    }
    carve(b,[[288,0,0,105,hair,64*s],[301,18,13,117,hair,47*s],[319,27,17,125,0xa45c39,28*s],
      [329,20,12,121,0x925036,18*s],[333,0,0,120,hair,11*s]],8);
  }
  // Asymmetric felt brim and a single teal jay feather, not a flat cylinder.
  const bend=(p,u,v,i)=>p[1]+=u*9+(i<5?13*u*u-5*v:0);
  carve(b,[[403,0,0,0,shadow],[398,120,131,0,brim],[397,176,163,-1,brim],
    [402,184,169,0,ochre],[410,179,163,0,0xbc7040],[421,122,119,0,felt],
    [444,112,108,-4,felt],[493,102,94,-12,0xaf6336,-8],[512,87,75,-12,0xbe7547,-15],
    [506,61,56,-12,0x8f4729,-17],[503,0,0,-12,felt,-15]],18,bend);
  carve(b,[[421,122,119,0,shoe],[427,124,119,0,shoe],[449,116,112,-3,shoe],[453,112,108,-4,gold]],16,
    (p,u)=>p[1]+=u*9);
  carve(b,[[435,0,0,23,deep,108],[471,15,13,10,teal,123],[506,21,12,-17,lagoon,139],
    [539,14,10,-47,teal,147],[573,0,0,-77,deep,145]],7);
  carve(b,[[440,0,0,26,ochre,115],[451,13,12,26,gold,115],[463,0,0,26,gold,115]],7);
  // Sleeves bend into leather mittens. A gaiter folds over each boot sole.
  carve(arm,[[-252,0,0,30,shoe],[-242,34,37,24,ochre],[-217,42,46,18,0xc47841],
    [-190,35,36,16,shoe],[-185,46,48,14,0x6e313d],[-173,49,51,13,0xb65c5f],
    [-161,48,54,10,plum],[-106,46,51,-5,wine],[-78,52,54,-5,plum],
    [-23,54,60,0,plum],[11,45,47,0,0x964861],[30,0,0,0,plum]],10);
  carve(arm,[[-226,0,0,40,shoe],[-212,19,22,51,ochre],[-194,16,18,53,0xc47841],[-187,0,0,42,ochre]],7);
  carve(foot,[[-254,0,0,17,sole],[-251,57,88,28,sole],[-237,58,91,28,sole],
    [-225,57,91,28,shoe],[-207,55,82,22,0x784130],[-190,49,58,0,shoe],
    [-153,48,53,0,shoe],[-136,54,58,0,shoe],[-130,57,62,0,ochre],
    [-113,56,55,0,shoe],[-107,48,49,0,dark],[-83,56,62,0,0x343446],
    [-29,58,62,0,dark],[8,48,54,0,dark],[10,0,0,0,dark]],10);
  return {b,arm,foot};
}
