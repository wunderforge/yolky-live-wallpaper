import * as T from 'three';
import {Facets} from './winter-mesh.js';

// One draw. The snow surface stays uncut: an outcrop rises from the existing
// slope and folds over a short, recessed chamber. No billboard or screen decal.
export function makeRiverDen(scene,map,territory){
 const up=territory.mouth,forward=territory.bank(1,-2.53).sub(up).normalize();
 const right=new T.Vector3().crossVectors(up,forward).normalize();
 forward.crossVectors(right,up);
 const b=new Facets(),p=(...a)=>new T.Vector3(...a);
 const sill=map.radius+map.height(up);
 b.set(new T.Matrix4().makeBasis(right,up,forward).setPosition(up.clone().multiplyScalar(sill)));
 // Rings follow the opening from west foot to crown to east foot. Recess the
 // lintel relative to the threshold: read the hollow both side-on and from above.
 const lip=[[-.65,-.19,.59],[-.60,.32,.48],[-.44,.63,.18],[-.16,.78,.07],
   [.24,.80,.03],[.52,.63,.21],[.65,.32,.42],[.70,-.19,.60]].map(a=>p(...a));
 const brow=[[-1.20,-.2,.34],[-1.09,.52,.44],[-.82,.88,.16],[-.44,1.21,-.11],
   [.31,1.26,-.13],[.80,1.02,.09],[1.05,.56,.26],[1.16,-.20,.44]].map(a=>p(...a));
 const ridge=brow.map((v,i)=>p(v.x*1.02,v.y*(1+.16*Math.cos(i*1.48))-.023,-.55+.09*Math.sin(i)));
 const heel=brow.map((v,i)=>p(v.x*.89,-.23,-1.06+.09*Math.cos(i)));
 const deep=lip.map(v=>p(v.x*.76,v.y*.78,-.74));
 const middle=lip.map(v=>p(v.x*.93,v.y*.93,-.25+.17*v.z));
 function strip(a,c,colors){
   for(let i=0;i<a.length-1;i++)b.face(colors[i%colors.length],a[i],a[i+1],c[i+1],c[i]);
 }
 // Side facets, crown, snow cap and the tunnel lining all use real depth.
 strip(lip,brow,[0x515f73,0x788395,0x637086,0x9aa6b2,0x53647c,0x71829a,0x48586e]);
 strip(brow,ridge,[0x62748e,0x96b2ca,0xe8f1f9,0xfbfdff,0xe9f2f9,0xb5cfdd,0x52627a]);
 strip(ridge,heel,[0x536582,0x91a2b9,0x99b3c9,0xacc8d9,0x97b5c9,0x627890]);
 strip(middle,lip,[0x2b3852,0x3b4355,0x24334a,0x313b52]);
 strip(deep,middle,[0x162234,0x101c2c,0x112032]);
 for(let i=0;i<deep.length-1;i++)b.face(0x0b1322,deep[i],deep[i+1],p(.04,.24,-.84));
 b.face(0x0c1726,deep.at(-1),deep[0],p(.04,.24,-.84));
 // A sloped apron blends cold bounced light at the lip to darkness inside.
 for(const [a,c,h,k,col] of [[-.79,-.30,.143,.097,0x101b2c],[-.30,.18,.097,.067,0x1d2b40],
    [.18,.45,.067,.048,0x39495e],[.45,.66,.048,.032,0x586982]]){
   b.face(col,p(-.57,h,a),p(-.66,k,c),p(.62,k,c),p(.56,h,a));
 }
 for(const [x,y,z,w,h,d,rx] of [[-.91,.17,.17,.61,.93,.85,.22],[.93,.15,.19,.60,1.05,.73,-.23],
     [-.67,.78,-.22,.63,.49,.76,.30],[.42,1.05,-.34,.78,.35,.77,-.16],[-.29,1.12,-.34,.88,.27,.84,.14]]){
    b.chip(0x65798f,x,y,z,w,h,d,[.1,.11,rx]);
    b.chip(0xe3edf9,x,y+h*.375,z+.013,w*.93,h*.36,d*1.03,[.06,.08,rx]);
 }
 b.chip(0x5e718a,.76,.08,.68,.32,.33,.32);
 b.chip(0x8699b2,-.77,.06,.71,.38,.27,.38);
 // Paw-shaped compressions in the same batch. Two scales converge from the
 // water's edge; leave breaks where crust or moss won't hold an impression.
 const prints=[[-2.34,-.30],[-2.09,-.36],[-1.86,-.37],[-1.63,-.39],[-1.29,-.42],
    [-1.08,-.43],[-.88,-.48],[-.65,-.51],[-.42,-.56],[-.21,-.7],[-.11,-.88],[0,-1.08],
    [.08,-1.35],[.11,-1.57],[.2,-1.75],[.30,-1.94],[.45,-2.14],[.61,-2.31],[.68,-2.5],
    [.85,-2.72],[.93,-2.93],[1,-3.15]];
 for(let i=0;i<prints.length-1;i++){
    const [x,y]=prints[i],n=territory.bank(x+(i%2?.034:-.036),y);
    const f=territory.bank(...prints[i+1]).sub(n).normalize(),r=p().crossVectors(n,f).normalize();
    f.crossVectors(r,n);
    const g=map.sample(n);
    if(g.grass>.57||g.rock>.46)continue;
    b.set(new T.Matrix4().makeBasis(r,n,f).setPosition(n.multiplyScalar(map.radius+g.height+.011)));
    const scale=i<12?1:.77;
    // A shallow hexagon per pad, not a closed 3-D pebble per toe.
    const pad=(color,x,z,w,h)=>b.face(color,...[0,1,2,3,4,5].map(k=>
       p((x+w*Math.cos(k*Math.PI/3))*scale,0,(z-h*Math.sin(k*Math.PI/3))*scale)));
    pad(0x8499b6,0,0,.042,.032);
    for(let j=-1;j<=1;j++)pad(0x8c9fb9,j*.032,.047-.011*Math.abs(j),.013,.018);
 }
 const den=b.mesh(scene,'River den: snow arch, chamber and cub tracks',new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
 den.geometry.computeBoundingSphere();
 return den;
}
