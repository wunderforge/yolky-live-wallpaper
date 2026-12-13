import * as T from 'three';

// Profiles are in millimetres in rig space, +z towards the nose. Meshes are
// cooked once and shared by mother and both cubs. No texture or runtime hair.
class Pelt {
  constructor(){this.p=[];this.c=[];this.i=[];this.color=new T.Color();this.locks=[];}
  vertex(x,y,z,tone,k=1){
    this.p.push(x*.001,y*.001,z*.001);
    this.color.setHex(tone).multiplyScalar(k);
    this.c.push(this.color.r,this.color.g,this.color.b);
    return this.p.length/3-1;
  }
  // Ring order runs right, crown, left, chin. A complete loop of cross
  // sections shares normals from the bridge through the nose pad.
  surface(rings,n,point){
    let last;
    for(const row of rings){
      const next=[];
      for(let j=0;j<n;j++){
        const theta=j*2*Math.PI/n;
        next.push(this.vertex(...point(row,Math.cos(theta),Math.sin(theta),j)));
      }
      if(last)for(let j=0;j<n;j++){
        const l=(j+1)%n;
        this.i.push(last[j],last[l],next[j],next[j],last[l],next[l]);
      }else for(let j=2;j<n;j++)this.i.push(next[0],next[j],next[j-1]);
      last=next;
    }
    for(let j=2;j<n;j++)this.i.push(last[0],last[j-1],last[j]);
  }
  coat(rows,n=16){
    this.surface(rows,n,([z,w,base,top,tone,fall=0],c,s,j)=>{
      const y=(top+base)/2+(top-base)/2*s;
      const k=(.81+.24*s)*(1+Math.sin(j*68+z*.029)*.049);
      return [w*c*(1-s*.076), y,z-fall*s,tone,k];
    });
  }
  // A gathered lock: curved at its root, splitting into a darker underside.
  // The ridge shifts as the lock flows so the silhouette is not sawtoothed.
  lock(a,b,end,tone,lift=4){
    const side=Math.sign(a[0]+b[0])||1;
    const under=[(a[0]+b[0])/2-side*24,(a[1]+b[1])/2-23,(a[2]+b[2])/2-11];
    const mid=[(a[0]+b[0]+end[0]*2)/4+lift*side,(a[1]+b[1]+end[1]*2)/4+4,(a[2]+b[2]+end[2]*2)/4+lift*.55];
    const v=[this.vertex(...a,tone,.83),this.vertex(...b,tone,1.04),this.vertex(...end,tone,.72),this.vertex(...mid,tone,1.1)];
    const ab=new T.Vector3().subVectors(new T.Vector3(...b),new T.Vector3(...a));
    const normal=ab.cross(new T.Vector3().subVectors(new T.Vector3(...end),new T.Vector3(...a)));
    if(normal.x*side+normal.z*.45<0)[v[0],v[1]]=[v[1],v[0]];
    this.i.push(v[0],v[1],v[3],v[1],v[2],v[3],v[2],v[0],v[3]);
    const t=this.vertex(...under,tone,.61);
    this.i.push(v[1],v[0],t,v[2],v[1],t,v[0],v[2],t);
    this.locks.push([v,side,a[2]]);
  }
  finish(){
    const mesh=new T.BufferGeometry().setIndex(this.i);
    mesh.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    mesh.setAttribute('color',new T.Float32BufferAttribute(this.c,3));mesh.computeVertexNormals();
    const normal=new T.Vector3(),n=mesh.attributes.normal;
    for(const [ids,side,z] of this.locks)for(const id of ids){
      const dir=normal.fromBufferAttribute(n,id);
      dir.x+=1.22*side;dir.y+=.27;dir.z+=z*.004;
      dir.normalize();n.setXYZ(id,dir.x,dir.y,dir.z);
    }
    mesh.computeBoundingSphere();return mesh;
  }
}
function mantle(){
  const b=new Pelt();
  // Rounded croup, saddle behind shoulder, heavy forequarters and long chest.
  b.coat([[-383,28,266,342,0x60392b],[-356,107,186,421,0x734731],
    [-297,169,139,464,0x71442d],[-214,199,124,483,0x78503a],[-116,201,120,476,0x72442f],
    [-22,197,124,486,0x825035],[69,214,124,529,0x965f3c],[128,216,115,543,0x9a623b],
    [187,198,119,527,0x885237],[231,171,146,498,0x815239],[267,142,188,462,0x97623d],
    [291,91,240,431,0x935634],[300,36,285,391,0x6d412c]]);
  for(const s of [-1,1]){
    const lock=([x,y,z],[u,v,w],[a,b1,c],tone,d)=>b.lock([s*x,y,z],[s*u,v,w],[a*s,b1,c],tone,d);
    lock([130,462,203],[183,409,193],[198,307,234],0xad7346,12);
    lock([173,419,211],[198,361,176],[200,266,207],0x99603b,11);
    lock([136,463,164],[190,408,119],[211,314,157],0xb17a4d,11);
    lock([198,405,156],[214,350,101],[224,266,134],0x865337,9);
    lock([112,482,98],[170,427,37],[203,337,13],0xaa6e3f,14);
    lock([186,438,106],[211,385,55],[218,292,43],0x935b37,12);
    lock([208,377,98],[199,353,2],[202,231,-24],0x815134,11);
    lock([154,433,53],[169,395,-49],[201,313,-82],0x965d3b,14);
    lock([187,395,-86],[197,333,-146],[198,255,-194],0x805035,13);
    lock([168,411,-166],[156,385,-264],[186,273,-284],0x8c5a39,10);
    lock([175,370,-258],[142,351,-308],[147,245,-317],0x774831,12);
    lock([169,367,239],[108,333,278],[136,210,271],0x996440,12);
    lock([103,337,276],[21,286,301],[67,163,273],0xad7447,9);
    lock([126,348,271],[55,323,296],[103,233,289],0xbc804f,11);
  }
  return b.finish();
}
function honeyFace(){
  const b=new Pelt();
  b.coat([[-144,37,-90,80,0x6e432d],[-107,122,-126,114,0x87583b],
    [-54,153,-132,141,0x975f40],[2,159,-131,148,0x9d6744],[53,147,-126,137,0xa96c40],
    [92,125,-119,117,0xa66740],[114,108,-112,88,0x905637],[128,88,-107,56,0x9e693e],
    [139,78,-104,24,0xd59c60],[165,74,-101,15,0xe6b477],[191,69,-91,7,0xedbc82],
    [210,54,-80,1,0xe8b27c],[219,33,-65,-11,0xb98457]],20);
  for(const s of [-1,1]){
    // Recessed ear bowl between a back wall and a raised, fur-lined rim.
    b.surface([[-42,21,23,0x693d2b],[-16,48,55,0x6f442d],[2,52,60,0x996640],
      [17,46,52,0xb77a48],[20,33,39,0x8d562f],[10,28,32,0x583126],[6,13,21,0x392823]],12,
      ([z,w,h,tone],c,r)=>[114*s+w*c+r*10*s+z*.26*s,114+h*r,-25+z-s*c*12,tone,1+r*.13]);
    // Eye rims lie flush on the mask rather than sitting on spherical stalks.
    const eye=(rows,dx,dy,dz,n=10)=>b.surface(rows,n,([z,w,h,tone],c,r)=>{
      const x=dx+w*c;
      return [x,dy+h*r-(x-dx)*s*.28,dz+z-s*(x-dx)*.59-r*4,tone,1+r*.09];
    });
    eye([[-12,28,25,0x845032],[-3,20,20,0x724225],[0,15,16,0x412920],
      [2,13,14,0x362320],[4,11,12,0x211916],[5,7,9,0x171312]],s*72,27,133);
    eye([[0,3,3,0xe7d5be],[2,3,3,0xffecd6]],s*72-3,32,139+s*2,6);
    const lock=([x,y,z],[u,v,w],[a,b1,c],tone,d)=>b.lock([s*x,y,z],[s*u,v,w],[a*s,b1,c],tone,d);
    lock([49,62,127],[84,72,113],[101,44,115],0xcf965f,4);
    lock([89,20,118],[125,22,78],[144,-56,91],0xb57746,9);
    lock([125,53,72],[152,13,24],[164,-47,41],0x985b37,9);
    lock([146,1,69],[151,-38,34],[146,-104,32],0x804a31,8);
    lock([89,-16,123],[124,-22,92],[119,-98,101],0xb17649,8);
    lock([68,-39,137],[103,-52,119],[88,-105,108],0xc98a54,6);
    lock([152,38,21],[153,-11,-42],[165,-79,-59],0x935739,10);
  }
  // The nose is a flattened, tapered leather wedge; lighter upper ridge.
  b.surface([[198,47,25,0x48312a],[213,50,27,0x302522],[230,38,22,0x211919],[234,22,17,0x241c1b]],
    12,([z,w,h,tone],c,r)=>[w*c*(1+.33*r),-13+h*r,z+r*6,tone,1+.43*r]);
  b.surface([[205,44,3,0x493129],[214,38,3,0x3e2b23],[220,23,2,0x503229]],10,
    ([z,w,h,tone],c,r)=>[w*c,-62+h*r+c*c*6,z,tone]);
  return b.finish();
}
function pads(){
  const b=new Pelt();
  // Hip to heel and instep to toe all in one piece. Dropping y advances the
  // surface in -Y, so its cross section lies in XZ.
  b.surface([[178,32,34,0,0x814e33],[126,68,84,0,0x764630],[63,82,96,0,0x73452f],
    [-6,75,89,-5,0x6b402e],[-85,61,67,-12,0x5c3728],[-137,59,66,-7,0x4e3027],
    [-165,67,86,13,0x533125],[-191,70,93,21,0x452c23],[-215,67,86,19,0x402922],
    [-220,51,66,15,0x311e19]],10,([y,w,d,z,tone],c,r)=>[w*c,y,z+r*d,tone,.91+.12*r]);
  for(const x of [-37,0,37]){
    const toe=x?0:10;
    b.surface([[88,16,11,0x55362b],[106,12,9,0x674734],[118,3,3,0x825f47]],4,
      ([z,w,h,tone],c,r)=>[x+w*c,-195+h*r-(z-88)*.16,z+toe,tone]);
  }
  return b.finish();
}
export function makeBearCoat(){return {body:mantle(),head:honeyFace(),paw:pads()};}
