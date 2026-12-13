import * as T from 'three';

// One indexed skin per moving part, drawn at wallpaper scale. Profiles are
// in local thousandths, +Z nose. Vertex shades follow the lay of the coat;
// the eyes are shallow, tapered insets, never spherical beads.
const wool=new T.MeshLambertMaterial({vertexColors:true});
const ink=0x2b2025,milk=0xffedd2,black=0x432d2c;
class Skin {
  p=[]; c=[]; i=[]; tint=new T.Color();
  point(x,y,z,tone,gain=1){
    this.p.push(.001*x,.001*y,.001*z);
    const c=this.tint.setHex(tone).multiplyScalar(gain);
    this.c.push(c.r,c.g,c.b);return this.p.length/3-1;
  }
  rings(rows,n,f){
    let prev;
    for(const row of rows){
      const ring=[];
      for(let j=0;j<n;j++){
        const a=j*2*Math.PI/n;
        ring.push(this.point(...f(row,Math.cos(a),Math.sin(a),j)));
      }
      if(prev)for(let j=0;j<n;j++){
        const k=(j+1)%n;
        this.i.push(prev[j],prev[k],ring[j],ring[j],prev[k],ring[k]);
      }else for(let j=2;j<n;j++)this.i.push(ring[0],ring[j],ring[j-1]);
      prev=ring;
    }
    for(let j=2;j<n;j++)this.i.push(prev[0],prev[j-1],prev[j]);
  }
  // z, width radius, lower and upper contour, saddle, belly, offset.
  back(rows,n=12){
    this.rings(rows,n,([z,w,b,t,coat,bib=coat,x=0],u,v,j)=>[
      x+w*u,(t+b+(t-b)*v)/2,z,v<-.48?bib:coat,.88+.16*v+.065*Math.sin(j*3.7+z*.05)]);
  }
  // y, centre x/z, half-width/depth, coat and optional throat.
  rise(rows,n=8){
    this.rings(rows,n,([y,x,z,w,d,coat,bib=coat],u,v,j)=>[
      x+w*u,y,z-d*v,v<-.59?bib:coat,.92+.075*Math.cos(j*3.2+y*.056)]);
  }
  // Transport the frame around bends in an antler, whisker or tail.
  curve(rows,n=6){
    let u=new T.Vector3(1,0,0);
    const pts=rows.map(r=>new T.Vector3(...r));
    const loops=rows.map(([x,y,z,w,c,d=w],i)=>{
      const tangent=pts[Math.min(i+1,pts.length-1)].clone().sub(pts[Math.max(i-1,0)]).normalize();
      if(Math.abs(u.dot(tangent))>.95)u.set(0,1,0);
      const v=tangent.clone().cross(u).normalize();
      u=v.clone().cross(tangent);
      return [x,y,z,u.clone().multiplyScalar(w),v.multiplyScalar(d),c];
    });
    this.rings(loops,n,([x,y,z,u,v,c],a,b)=>[
      x+u.x*a+v.x*b,y+u.y*a+v.y*b,z+u.z*a+v.z*b,c,.88+.13*b]);
  }
  eye(s,x,y,z,angle,w,h){
    // A lenticular lid with a tiny warm sky catch on the upper edge.
    const c=Math.cos(angle),a=Math.sin(angle);
    // Project the rim onto the actual cheek triangles, once at bake time.
    // Even the far eye stays attached at the grazing angle of a profile.
    const stop=this.i.length,axis=new T.Vector3(-s*a,0,-c),ray=new T.Ray(new T.Vector3(),axis);
    const hit=new T.Vector3(),A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3();
    const pt=(u,v,d,k)=>{
      ray.origin.set(s*(x+c*u),y+v,z-a*u).multiplyScalar(.001).addScaledVector(axis,-.5);
      let nearest=Infinity;
      for(let j=0;j<stop;j+=3){
        A.fromArray(this.p,this.i[j]*3);B.fromArray(this.p,this.i[j+1]*3);C.fromArray(this.p,this.i[j+2]*3);
        if(ray.intersectTriangle(A,B,C,false,hit))nearest=Math.min(nearest,ray.origin.distanceTo(hit));
      }
      const lift=Number.isFinite(nearest)?500-nearest*1000:0;
      return this.point(s*(x+c*u+a*(lift+d)),y+v,z-a*u+c*(lift+d),k);
    };
    const iris=pt(0,0,h*.27,ink);
    const rim=[[-1,-.13],[-.52,-.71],[.3,-.88],[1,.16],[.54,.85],[-.43,.9]].map(
      ([u,v])=>pt(w*u,h*v,h*.13,v<0?0x512f21:ink));
    const face=(a,b,c)=>s>0?this.i.push(a,b,c):this.i.push(b,a,c);
    for(let j=0;j<rim.length;j++)face(iris,rim[j],rim[(j+1)%rim.length]);
    face(pt(-.43*w,.28*h,.28*h,milk),pt(-.12*w,.22*h,.31*h,milk),pt(-.26*w,.61*h,.26*h,milk));
  }
  mesh(name,material=wool){
    const geo=new T.BufferGeometry().setIndex(this.i);
    geo.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    geo.computeVertexNormals();geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,material);mesh.name=name;return mesh;
  }
}

function deerPattern(calf,antlers){
  const body=new Skin(),neck=new Skin(),limbs=[];
  const coat=calf?0xcd8044:antlers?0x935331:0xb06b41,back=calf?0xa94c26:0x78412c;
  const flank=calf?0xe5a05b:0xbd784a,bib=0xf2cda0;
  body.back([[-515,46,660,829,flank,milk],[-474,137,571,928,coat,milk],
    [-368,195,531,976,coat,bib],[-230,204,535,979,coat,bib],[-124,196,531,960,coat,bib],
    [4,208,493,958,coat,bib],[154,224,481,976,coat,bib],[283,209,482,997,back,bib],
    [387,173,540,971,coat,bib],[461,113,621,913,flank,milk],[485,42,694,850,bib]]);
  body.curve([[0,828,-465,57,back],[0,794,-530,63,flank],[0,716,-566,42,milk],[0,673,-561,5,milk]]);
  for(const s of [-1,1]){
    for(const z of [284,-313]){
      const fore=z>0,x=s*123,k=s*(fore?56:38),heel=fore?284+k:-401+k;
      const start=body.p.length/3;
      body.rise([[3,x,heel+65,39,55,ink],[35,x,heel+52,38,52,black],[71,x,heel+22,27,29,black],
        [133,x,heel+14,23,26,black],[250,x,heel,30,40,back],[329,x,fore?288+k:-326+k,35,39,back],
        [433,x,fore?265+k:-237+k,50,63,coat],[543,x,fore?267:-262,64,fore?81:101,coat],
        [659,x,fore?284:-302,81,fore?99:119,coat],[757,x*.76,z,79,98,coat],[875,x*.68,z,43,61,coat]],6);
      limbs.push({start,end:body.p.length/3,z:z*.001,s});
    }
    // Spotted summer coat is only retained by the young.
    if(calf)for(const [x,y,z] of [[187,801,-310],[203,748,-192],[178,832,-142],[196,768,-45],[179,831,35],[218,750,155]]){
      body.back([[z-28,2,y-4,y+4,milk,milk,x*s],[z,7,y-18,y+18,milk,milk,x*s],[z+28,1,y-3,y+3,milk,milk,x*s]],5);
    }
  }
  neck.rise([[-106,0,-10,132,105,coat,bib],[4,0,3,183,143,back,bib],
    [107,0,47,153,132,back,bib],[220,0,103,120,106,coat,bib],[328,0,135,94,94,coat,milk],
    [429,0,152,94,79,coat,milk],[498,0,169,68,52,coat]],12);
  neck.back([[64,43,393,510,coat],[110,104,361,554,coat],[170,132,341,589,coat,milk],
    [232,128,342,575,flank,milk],[284,105,335,527,coat,milk],[324,86,325,484,flank,milk],
    [385,69,313,435,flank,milk],[440,66,318,418,bib,milk],[463,52,327,396,milk]],12);
  neck.back([[442,56,357,415,black],[468,58,351,407,ink],[487,39,365,396,ink]],8);
  for(const s of [-1,1]){
    neck.rise([[492,s*92,147,30,35,back],[543,s*145,131,65,44,coat,bib],
      [590,s*198,117,71,40,back,bib],[641,s*251,98,52,26,flank,bib],[683,s*283,80,5,5,back]],8);
    neck.eye(s,111,473,280,.99,calf?35:31,calf?25:22);
    // Feathering runs with the grain, down the throat to the breast.
    for(let j=0;j<3;j++)neck.curve([[s*(59+18*j),290-j*65,184-j*37,27,bib],
      [s*(74+20*j),226-j*65,186-j*36,25,bib],[s*(75+25*j),147-j*62,189-j*33,2,flank]],4);
    if(antlers){
      const horn=0x754331,tip=0xe4b37c,ivory=0xb67f50;
      neck.curve([[s*69,543,201,38,horn],[s*106,638,178,34,horn],[s*172,745,136,31,ivory],
        [s*245,784,46,25,ivory],[s*303,842,-42,23,ivory],[s*354,946,-74,14,tip],[s*354,989,-65,2,tip]]);
      neck.curve([[s*118,645,177,21,horn],[s*128,699,244,18,ivory],[s*112,761,298,2,tip]]);
      neck.curve([[s*167,735,146,24,ivory],[s*195,808,196,20,ivory],[s*194,926,200,2,tip]]);
      neck.curve([[s*242,783,47,20,ivory],[s*274,867,65,15,ivory],[s*261,964,52,2,tip]]);
    }
  }
  return {head:neck.mesh('Muzzle, ears and branching antlers'),jacket:body.mesh('Winter coat and folded hooves'),limbs};
}

// Only the four leg spans differ per individual. Reuse the head as-is and
// clone the indexed body from an untouched pattern for independent gaits.
const patterns=new Map();
export function reindeer(calf,antlers=!calf){
  const root=new T.Group(),key=(calf?2:0)+(antlers?1:0);
  root.name=calf?'Fawn':antlers?'Stag on the snowbank':'Winter doe';
  if(!patterns.has(key))patterns.set(key,deerPattern(calf,antlers));
  const pattern=patterns.get(key),{limbs}=pattern;
  const head=pattern.head.clone(),jacket=pattern.jacket.clone();
  jacket.geometry=pattern.jacket.geometry.clone();
  head.rotation.order='YXZ';head.scale.set(1,1.32,1.19);head.position.set(0,.814,.298);
  root.add(jacket,head);
  // Leave room for bounds at full gallop. Dynamic ranges include the knees'
  // normals; reuse indexed rest coordinates, never reskin the torso or face.
  jacket.geometry.boundingSphere.radius+=.4;
  const {position:p,normal:n}=jacket.geometry.attributes;
  const rest=pattern.jacket.geometry.attributes,base=rest.position.array,norm=rest.normal.array;
  p.setUsage(T.DynamicDrawUsage);n.setUsage(T.DynamicDrawUsage);
  root.userData.gait=(phase,gain)=>{
    for(const {start,end,s,z} of limbs){
      const fore=z>0,beat=phase+(fore?0:2.54)+s*.34;
      const swing=.57*gain*Math.sin(beat),bend=(fore?-.65:.59)*gain*Math.max(0,Math.sin(beat-.25));
      const a=Math.sin(swing),b=Math.cos(swing),c=Math.sin(bend),d=Math.cos(bend);
      for(let i=start;i<end;i++){
        const y=base[3*i+1]-.75,flex=Math.min(0,y+.45),w=base[3*i+2]-z+flex*c,h=y+flex*(d-1);
        p.setXYZ(i,base[3*i],.75+h*b-w*a,z+h*a+w*b);
        const u=norm[3*i+1],v=norm[3*i+2],ny=flex<0?u*d-v*c:u,nz=flex<0?u*c+v*d:v;
        n.setXYZ(i,norm[3*i],ny*b-nz*a,ny*a+nz*b);
      }
    }
    const offset=limbs[0].start*3,length=limbs[3].end*3-offset;
    p.clearUpdateRanges();p.addUpdateRange(offset,length);
    n.clearUpdateRanges();n.addUpdateRange(offset,length);
    p.needsUpdate=n.needsUpdate=true;
  };
  return {root,head};
}

export function fox(){
  const body=new Skin(),tail=new Skin(),red=0xc35422,gold=0xe77c32,sable=0x733225;
  body.back([[-408,45,214,389,sable],[-343,134,154,465,red],[-222,159,153,470,red,milk],
    [-80,135,189,448,red,milk],[78,147,151,471,red,milk],[174,162,141,526,red,milk],
    [257,144,181,553,gold,milk],[322,89,231,494,gold,milk],[344,42,279,434,milk]]);
  body.back([[66,58,408,570,red],[154,155,335,641,red,milk],[246,189,325,683,gold,milk],
    [324,181,337,634,gold,milk],[385,128,363,555,gold,milk],[423,79,362,490,gold,milk],
    [486,59,364,443,gold,milk],[530,38,372,420,milk]]);
  body.back([[506,40,385,432,black],[534,42,388,437,ink],[554,20,401,425,ink]],8);
  for(const s of [-1,1]){
    const x=s*93;
    for(const z of [-264,155]){
      const k=z+s*48,hind=z<0;
      body.rise([[3,x,k+26,37,57,black],[29,x,k+27,37,56,black],[58,x,k,26,34,black],
        [108,x,k-(hind?29:0),26,31,black],[152,x,k,32,42,sable],
        [226,x,hind?z+44:z,54,69,red],[310,x,z,70,hind?99:73,red],[404,x*.83,z,47,58,red]],7);
    }
    body.rise([[543,115*s,219,79,64,red],[604,126*s,222,92,66,sable,0xeeac7e],
      [676,148*s,202,67,50,black,0xeaa078],[759,170*s,188,32,29,black,0xa45a44],
      [798,182*s,177,5,7,ink]],8);
    for(let j=0;j<3;j++){
      body.curve([[s*(101-j*11),463-j*41,347-j*10,33,milk],
        [s*(144-j*11),444-j*43,305-j*10,43,milk],[s*(218-j*9),398-j*50,226,3,0xffddb0]]);
      body.curve([[s*142,521-j*32,306,25,gold],[s*169,510-j*32,263,27,red],
        [s*(212+j*6),465-j*32,188,2,red]]);
    }
    body.eye(s,110,497,394,.79,26,18);
  }
  tail.curve([[0,23,48,61,sable],[0,0,-64,88,red],[0,4,-171,119,red],[0,51,-279,136,gold],
    [0,127,-380,130,red],[0,178,-434,118,red],[0,206,-473,106,milk],
    [0,243,-534,84,milk],[0,280,-603,43,milk],[0,334,-664,4,milk]],10);
  for(const s of [-1,1])for(let j=0;j<3;j++){
    tail.curve([[s*89,46+j*42,-230-j*79,29,red],[s*124,65+j*43,-314-j*79,25,gold],
      [s*114,101+j*47,-409-j*70,2,j===2?milk:red]]);
  }
  return [body.mesh('Copper foxes'),tail.mesh('Snow-tipped brushes'),[0,.28,-.32]];
}

export function marmalade(){
  const root=new T.Group(),body=new Skin(),headSkin=new Skin();
  root.name='The porch cat';
  const orange=0xd47932,ginger=0xc25e27,stripe=0x893820;
  body.back([[-534,109,204,423,ginger],[-455,309,72,550,orange],
    [-321,408,21,607,ginger,milk],[-203,439,13,622,orange,milk],[-162,445,13,616,stripe,milk],
    [-125,443,13,608,orange,milk],[-58,434,15,590,orange,milk],[7,404,18,577,stripe,milk],
    [65,393,19,568,orange,milk],[191,331,24,536,ginger,milk],[298,216,41,468,orange,milk],
    [347,89,126,352,milk]],14);
  body.curve([[258,286,-334,104,ginger],[413,212,-195,102,orange],
    [474,156,-34,95,stripe],[465,131,72,92,orange],[427,118,189,86,orange],
    [379,108,275,87,stripe],[333,101,359,84,ginger],[290,94,431,73,orange],
    [274,91,484,64,milk],[255,90,513,49,milk],[229,89,528,14,milk]],9);
  headSkin.back([[-236,73,-72,162,ginger],[-151,209,-155,218,ginger,milk],[-51,252,-182,254,orange,milk],
    [59,261,-176,260,orange,milk],[137,222,-154,225,orange,milk],[191,163,-124,173,orange,milk],
    [222,116,-105,106,milk],[256,67,-70,29,milk],[270,32,-47,0,milk]],24);
  // Dye the tabby markings into the forehead. Laying strips of extra
  // geometry over the brow creates a visible ridge at a profile angle.
  for(let j=0;j<headSkin.p.length;j+=3){
    const x=Math.abs(headSkin.p[j]),y=headSkin.p[j+1],z=headSkin.p[j+2];
    if(y>.12&&z>-.10&&z<.20&&(x<.012||x>.08&&x<.14)){
      const c=new T.Color(stripe);headSkin.c[j]=c.r;headSkin.c[j+1]=c.g;headSkin.c[j+2]=c.b;
    }
  }
  for(const s of [-1,1]){
    body.curve([[s*177,145,140,94,orange],[s*175,107,349,87,milk],
      [s*172,96,474,76,milk],[s*172,102,528,38,milk]],8);
    headSkin.rise([[131,s*143,-9,112,84,ginger],[202,s*155,-13,101,72,orange,0xe79873],
      [298,s*196,-30,63,55,ginger,0xd97a53],[390,s*230,-39,26,26,stripe],
      [415,s*233,-41,6,6,stripe]],9);
    headSkin.eye(s,103,65,227,.46,34,21);
    for(let j=0;j<2;j++){
      headSkin.curve([[s*174,43-50*j,105,47,milk],[s*206,5-51*j,86,34,milk],
        [s*(274-16*j),-46-55*j,31,3,milk]]);

    }
  }
  headSkin.back([[244,39,-29,15,black],[268,32,-31,10,0x743732],[278,19,-27,2,0x733c39]],7);
  const head=headSkin.mesh('Cat ears, forehead blaze and whisker pads');
  head.position.set(-.083,.365,.201);root.add(body.mesh('Curled amber tabby'),head);
  return {root,head};
}

function squirrelPattern(){
  const body=new Skin(),tail=new Skin();
  const ember=0xc45b27,chestnut=0x82371d,gold=0xdf7d38;

  body.rise([[-78,0,29,16,26,chestnut],[-59,0,32,47,45,chestnut],
    [-28,0,35,54,46,ember],[5,0,36,44,40,ember],[37,0,23,36,39,ember],
    [69,0,17,32,25,gold],[83,0,18,18,13,gold]],10);
  body.curve([[0,-43,1,23,milk],[0,4,2,24,milk],[0,51,2,24,milk]],7);
  for(const s of [-1,1]){
    body.curve([[s*31,-34,44,21,chestnut],[s*44,-51,16,23,ember],[s*41,-54,-13,12,chestnut],[s*47,-21,-25,6,black]]);
    body.curve([[s*21,27,29,17,ember],[s*32,33,-8,11,ember],[s*33,61,-21,6,black]]);
  }
  // Turn the head across the trunk instead of burying its nose in the bark.
  const start=body.p.length;
  body.back([[-35,16,58,106,ember],[-16,39,47,121,ember,milk],[7,43,49,124,gold,milk],
    [26,33,58,114,gold,milk],[46,20,65,98,gold,milk],[59,10,76,92,milk]],10);
  body.back([[55,10,81,94,black],[64,6,83,91,ink]],6);
  for(const s of [-1,1]){
    body.eye(s,31,94,29,.99,8.2,7.9);
    body.rise([[103,s*19,-5,14,13,ember],[121,s*24,-8,13,10,chestnut,gold],
      [142,s*30,-15,8,5,chestnut],[157,s*32,-22,1,1,black]],7);
  }
  for(let i=start;i<body.p.length;i+=3){
    const x=body.p[i],z=body.p[i+2];
    body.p[i]=x*.20+z*.98;body.p[i+2]=.021+z*.20-x*.98;
  }
  tail.curve([[0,0,-9,19,chestnut],[0,-27,35,34,chestnut],[0,-15,77,41,ember],
    [0,30,99,47,ember],[0,77,106,44,gold],[0,115,102,38,ember],
    [0,140,87,30,gold],[0,157,61,14,0xffb565],[0,155,41,2,0xffd489]],10);
  for(const s of [-1,1])for(let j=0;j<3;j++){
    tail.curve([[s*27,j*35,96,11,gold],[s*43,33+j*36,100,10,ember],[s*35,73+j*34,91,1,gold]],5);
  }
  return [body.mesh('Russet squirrel'),tail.mesh('Curled brush')];
}

let squirrel;
export function redSquirrel(parent,material){
  squirrel??=squirrelPattern();
  const model=new T.Group(),body=squirrel[0].clone(),brush=squirrel[1].clone();
  body.material=brush.material=material;
  brush.position.set(0,-.044,.049);model.add(body,brush);parent.add(model);
  return {model,brush};
}
