import * as T from 'three';
import {snowGum,spruce,leafPrint} from './alpine-canopies.js';
import {seasonWash,broadleaf,blossom,wildflowers} from './alpine-season-art.js';
import { Facets } from './winter-mesh.js';

const sectors=384,manualLooks=new Set(['spring','summer','autumn','winter']);
const V=T.Vector3, Y=new V(0,1,0), tau=2*Math.PI;
const smooth=(lo,hi,x)=>T.MathUtils.smoothstep(x,lo,hi);
function random(seed){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}
function mottling(n,r){
  const x=n.x*r,y=n.y*r,z=n.z*r;
  return .46*Math.sin(3.16*x+1.7*y+1.32*z)+.31*Math.sin(6.21*y+3.56*z-.8*x)
    +.17*Math.sin(10.4*x-9.32*y+3.22*z)+.06*Math.sin(29*z+7*y);
}
// One small, mip-filtered tile of fine pastel grain. Global colour and the
// snow line come from the model; this is not a second painted land mask.
function paper(){
  const rng=random(838),N=128,pixels=new Uint8Array(N*N*4);
  const field=Float32Array.from({length:N*N},rng);
  function grain(u,v,size){
    const x=Math.floor(u),y=Math.floor(v),s=smooth(0,1,u-x),t=smooth(0,1,v-y);
    const v0=(y%size)*N,v1=((y+1)%size)*N,x0=x%size,x1=(x+1)%size;
    return (1-t)*((1-s)*field[v0+x0]+s*field[v0+x1])+t*((1-s)*field[v1+x0]+s*field[v1+x1]);
  }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=(y*N+x)*4;
    pixels[i]=255*(.52*grain(x/32,y/32,4)+.31*grain(x/8,y/8,16)+.17*grain(x/3.2,y/3.2,40));
    pixels[i+1]=255*grain(x/4,y/4,32);
    pixels[i+2]=255*rng();pixels[i+3]=255;
  }
  const tex=new T.DataTexture(pixels,N,N);
  tex.wrapT=tex.wrapS=T.RepeatWrapping;
  tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.needsUpdate=true;return tex;
}
// Two differently oriented washes remove the combing of a single planar
// projection on a sphere. Pigment follows meadow / scree / water separately.
function surface(tex,wet,cover,seasons,lab,radius){
  const mat=new T.MeshLambertMaterial({vertexColors:true,map:tex,transparent:wet,opacity:wet?.975:1});
  mat.customProgramCacheKey=()=>(wet?'glacial-ripples':'alpine-wash')+(lab?'-seasons':'');
  mat.onBeforeCompile=shader=>{
    if(lab)shader.uniforms.lab=lab;
    shader.uniforms.coverAmount=cover;shader.uniforms.alpineSeason=seasons;
    shader.vertexShader='varying vec3 atlasPoint; attribute float sward; varying float grassy;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n atlasPoint=position;grassy=sward;');
    shader.fragmentShader=(lab?'uniform vec4 lab;\n':'')+'varying vec3 atlasPoint; uniform float coverAmount; uniform vec4 alpineSeason; varying float grassy;\n'+shader.fragmentShader.replace('#include <map_fragment>','').replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 washA=texture2D(map,vMapUv*.51).rgb;
      vec3 washB=texture2D(map,vec2(atlasPoint.z+.38*atlasPoint.x,atlasPoint.x-.42*atlasPoint.y)*.73).rgb;
      vec3 wash=(washA+washB)-vec3(1.);
      ${wet?`
        float glint=smoothstep(.32,.65,wash.g+.2*wash.b);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.91,.96),glint*.38);
        diffuseColor.rgb*=1.+.2*wash.r+.08*wash.g;
      `:`
        vec3 base=vColor.rgb;
        float pasture=clamp(grassy,0.,1.);
        vec3 hue=vec3(1.)+vec3(.12,.035,-.08)*alpineSeason.x
          +vec3(.46,-.12,-.23)*alpineSeason.y
          +vec3(-.16,.14,.09)*alpineSeason.z;
        diffuseColor.rgb*=mix(vec3(1.),hue,pasture);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85,.91,.96),.19*alpineSeason.w*pasture);
        float soil=smoothstep(.06,.17,base.r-base.b);
        float ice=smoothstep(.50,.85,base.g)*(1.-pasture);
        float frost=smoothstep(.04,.49,coverAmount*.46+wash.r*.14);
        float grit=wash.r*.62+wash.g*.21+wash.b*.19;
        float fleck=smoothstep(.39,.67,wash.g+wash.b*.23);
        diffuseColor.rgb*=.975+grit*mix(.56,.16,ice);
        diffuseColor.rgb+=fleck*mix(vec3(.12,.11,.095),vec3(.23,.20,.05),pasture)*(.78-.4*ice);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.89,.95),frost*(.29+.23*pasture-.12*soil));
      `}
      ${lab?seasonWash(wet,radius):''}
    `);
  };
  return mat;
}
const palette=Object.fromEntries(Object.entries({
  powder:0xf5fafc,shade:0xd4e4ef,pasture:0xb3bc73,sage:0x859f69,
  scree:0x8593a1,shale:0x434d62,grit:0xa9997d,tracks:0xc5b59c,
  ford:0x94d2cf,current:0x4c9caf,fjord:0x316784,foam:0xe4f4ee,
  moss:0x77856a,wet:0x85959b
}).map(([k,v])=>[k,new T.Color(v)]));
function paint(p,wet,c,spare){
  const {wave:w,pathDistance:d,waterClearance:b}=p;
  const g=smooth(.18,.83,p.grass+.16*w),r=(1-g)*smooth(.15,.86,p.rock+.205*w),s=1-g-r;
  const a=palette;
  if(wet){
    return c.copy(a.ford).lerp(a.current,smooth(0,.32,-b+.041*w))
      .lerp(a.fjord,smooth(.27,1.76,-b+.33*w))
      .lerp(a.foam,.56*(1-smooth(0,.064,-b))+.2*smooth(.43,.85,w));
  }
  c.copy(a.powder).lerp(a.shade,.31-.29*w).multiplyScalar(s)
    .add(spare.copy(a.sage).lerp(a.pasture,.45+.42*w).multiplyScalar(g))
    .add(spare.copy(a.shale).lerp(a.scree,.53+.4*w).multiplyScalar(r));
  c.lerp(g>.4?a.moss:a.wet,(1-smooth(0,.17+.064*w,b))*.68);
  const wear=1-smooth(.058,.219+.038*w,d);
  c.lerp(g>.3?a.grit:a.tracks,wear*(.59+.3*w+.09*g)*smooth(.015,.13,b));
  return c.multiplyScalar(1+.068*w);
}

function batch(radius,wet){
  const xyz=[],rgb=[],sward=[],uv=[],indices=[],index=new Map(),temp=new T.Color(),spare=new T.Color();
  function add(p){
    let i=index.get(p);if(i!==undefined)return i;
    i=xyz.length/3;index.set(p,i);
    const {x,y,z}=p.n,r=radius+(wet?p.waterHeight:p.height);
    xyz.push(x*r,y*r,z*r);
    sward.push(wet?0:p.grass*smooth(.08,.24,p.pathDistance));
    uv.push((x-.51*y+.42*z)*radius*.88,(.08*x+y-.74*z)*radius*.88);
    const c=paint(p,wet,temp,spare);rgb.push(c.r,c.g,c.b);
    return i;
  }
  function tri(a,b,c){
    if(a===b||b===c||a===c)return;
    indices.push(add(a),add(b),add(c));
  }
  function finish(parent,name,material,list){
    if(!indices.length)return;
    const geo=new T.BufferGeometry().setIndex(indices);
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geo.setAttribute('sward',new T.Float32BufferAttribute(sward,1));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.computeVertexNormals();geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,material);mesh.name=name;mesh.receiveShadow=true;
    parent.add(mesh);list.push(mesh);
  }
  return {tri,finish};
}

// Each of the six cube faces uses the same projected grid, with no pole
// pinch. Refinement depends on the two ends of an edge, not the containing
// triangle. Adjacent cells must *always* generate the same boundary.
function sculpt(parent,atlas,face,x,y,materials,groundMeshes,waterMeshes){
  const R=atlas.radius,land=batch(R,false),water=batch(R,true);
  const mid=new Map(),cuts=new Map();
  let serial=0;
  function read(n){
    const p=atlas.sample(n,{});
    p.n=n;p.wave=mottling(n,R);p.id=serial++;
    return p;
  }
  function edge(a,b){
    if(a.id>b.id)[a,b]=[b,a];
    const id=a.id*65536+b.id;
    let p=cuts.get(id);
    if(p)return p;
    if(a.waterClearance===0)return a;
    if(b.waterClearance===0)return b;
    const t=a.waterClearance/(a.waterClearance-b.waterClearance);
    p=read(a.n.clone().lerp(b.n,t).normalize());
    p.waterClearance=0;p.height=p.waterHeight;
    cuts.set(id,p);return p;
  }
  function stitch(a,b,c){
    const wa=a.waterClearance<0,wb=b.waterClearance<0,wc=c.waterClearance<0;
    if(wa===wb&&wa===wc)return (wa?water:land).tri(a,b,c);
    if(wa===wb)return stitch(c,a,b);
    if(wa===wc)return stitch(b,c,a);
    const q=edge(a,b),s=edge(a,c),wide=wa?land:water;
    (wa?water:land).tri(a,q,s);
    wide.tri(q,b,c);wide.tri(c,s,q);
  }
  function split(a,b,depth){
    const shore=Math.min(Math.abs(a.waterClearance),Math.abs(b.waterClearance));
    const way=Math.min(a.pathDistance,b.pathDistance);
    if(materials.low){
      if(depth===2){
        if(shore>.135)return null;
        const rill=p=>p.feeder??(p.feeder=atlas.rills.some(route=>route.nearest(p.n).m<.4));
        if(!rill(a)&&!rill(b))return null;
      }
      if(shore>(depth===0?1.32:.58)&&!(depth===0&&(way<.57||a.rock>.45||b.rock>.45)))return null;
    }else if(shore>(depth===0?.79:.24)&&way>(depth===0?.49:.16)
      &&(depth||Math.max(a.rock,b.rock)<.49))return null;
    if(a.id>b.id)[a,b]=[b,a];
    const id=a.id*65536+b.id;
    let m=mid.get(id);
    if(!m){m=read(a.n.clone().add(b.n).normalize());mid.set(id,m);}
    return m;
  }
  function subdivide(a,b,c,depth=0){
    if(depth>=(materials.low?3:2))return stitch(a,b,c);
    let u=split(a,b,depth),v=split(b,c,depth),w=split(c,a,depth);
    if(!u&&!v&&!w)return stitch(a,b,c);
    if(!u||(!v&&w)){
      if(v&&(!u||w)){[a,b,c]=[b,c,a];[u,v,w]=[v,w,u];}
      else{[a,b,c]=[c,a,b];[u,v,w]=[w,u,v];}
    }
    const k=depth+1;
    if(!v){
      subdivide(a,u,c,k);subdivide(u,b,c,k);
    }else{
      subdivide(u,b,v,k);subdivide(u,v,w||c,k);
      if(w){subdivide(a,u,w,k);subdivide(w,v,c,k);}
      else subdivide(a,u,c,k);
    }
  }
  const N=materials.low?4:7,grid=[];
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
    const u=((x*N+i)-4*N)/(4*N),v=((y*N+j)-4*N)/(4*N);
    const n=new V();
    switch(face){
      case 0:n.set(u,v,1);break;case 1:n.set(-u,v,-1);break;
      case 2:n.set(1,v,-u);break;case 3:n.set(-1,v,u);break;
      case 4:n.set(u,1,-v);break;default:n.set(u,-1,v);
    }
    grid.push(read(n.normalize()));
    if(i&&j){
      const k=grid.length-1,a=grid[k-N-2],b=grid[k-N-1],c=grid[k],d=grid[k-1];
      if((i+j)&1){subdivide(a,b,c);subdivide(a,c,d);}
      else{subdivide(a,b,d);subdivide(b,c,d);}
    }
  }
  land.finish(parent,'Alpine relief',materials.land,groundMeshes);
  water.finish(parent,'Glacial water',materials.water,waterMeshes);
}

// The same cube lookup used for sculpting keeps instance batches local.
function bin({x,y,z}){
  const a=Math.abs(x),b=Math.abs(y),c=Math.abs(z),d=Math.max(a,b,c);
  let f,u,v;
  if(c===d){f=z>0?0:1;u=z>0?x:-x;v=y;}
  else if(a===d){f=x>0?2:3;u=x>0?-z:z;v=y;}
  else{f=y>0?4:5;u=x;v=y>0?-z:z;}
  const i=t=>Math.min(7,Math.max(0,Math.floor(4+4*t/d)));
  return f*64+i(v)*8+i(u);
}
function evergreen(far){
  const g=new Facets();
  if(!far)g.add(new T.CylinderGeometry(.026,.045,.37,5,1,true),0x6e5041,0,.08,0);
  // Each projecting tip gets a dark overlap under the snowy umbrella.
  const tiers=far?2:3;
  for(let j=0;j<tiers;j++){
    const base=(far?.091:.152)+j*(far?.3:.217),r=.305-j*(far?.097:.062);
    const top=new V(.012, j===tiers-1?1:base+.54,0), count=far?6:7;
    const rim=[],band=[];
    for(let i=0;i<count;i++){
      const a=i*tau/count+j*1.3,di=r*(1+.083*Math.sin(i*17+j*4));
      rim.push(new V(di*Math.cos(a),base+.023*Math.cos(i*2+j),di*Math.sin(a)));
      band.push(rim[i].clone().lerp(top,.19+.10*Math.cos(i*3+j)));
    }
    for(let i=0;i<count;i++){
      const k=(i+1)%count;
      if(far){
        // A pale shoulder on the first skirt keeps the small silhouette
        // continuous with its near model rather than a dark pentagonal ring.
        g.face(j===0?0x477960:0xd5e7e3,top,rim[k],rim[i]);
        const c=new T.Color(j===0?0x82aaa6:0xf5faf7);
        g.c.splice(g.c.length-9,3,c.r,c.g,c.b);
      }
      else{
        g.face([0x215148,0x357562,0x2d6061][(j+i)%3],band[i],band[k],rim[k],rim[i]);
        g.face([0xf0f8f7,0xd9eaf0,0xc2d9e8][(i+j)%3],top,band[k],band[i]);
      }
    }
  }
  const geo=g.geometry(),normal=geo.attributes.normal;
  const shade=new V();
  for(let i=0;i<normal.count;i++){
    shade.fromBufferAttribute(normal,i);
    if(shade.y>.12){
      shade.lerp(Y,.34).normalize();normal.setXYZ(i,shade.x,shade.y,shade.z);
    }
  }
  return geo;
}
function shingle(){
  const g=new Facets(),base=[],cap=[];
  for(let i=0;i<6;i++){
    const a=i*tau/6,x=Math.cos(a),z=.76*Math.sin(a);
    base.push(new V(x,-.45,z));cap.push(new V(.83*x,.43+.18*Math.sin(2*a),.78*z));
  }
  for(let i=0;i<6;i++){
    const j=(i+1)%6;
    g.face(i%2?0x6a7581:0x788693,cap[i],cap[j],base[j],base[i]);
    g.face(i%3?0xc8d8df:0xe4edf0,new V(.15,.73,.05),cap[j],cap[i]);
  }
  return g.geometry();
}
function rushes(){
  const g=new Facets();
  for(let i=0;i<7;i++){
    const a=i*2.4,x=.18*Math.cos(a),z=.18*Math.sin(a);
    g.face(i%2?0xceab78:0x90884d,new V(x-.07,-.09,z-.07),new V(x+.07,-.09,z+.07),
      new V(2.1*x,.42+.48*Math.sin(i*3.65)**2,2.1*z));
  }
  return g.geometry();
}
function dress(group,cells,atlas,opts){
  const R=atlas.radius,rng=random(308502),trees=[],rocks=[],reeds=[],bins=new Map();
  const sites=opts.sites||[],home=atlas.nodes.home.n;
  const lane=[];
  for(let s=-1.36;s>=-7.11;s-=.09){
    const n=atlas.loop.read(s),side=n.clone().cross(atlas.loop.read(s+.02)).normalize();
    for(let u=.98;u>=(s>=-2.01?0:.97);u-=.15)lane.push(n.clone().addScaledVector(side,-u/R).normalize());
  }
  const key=(x,y,z)=>x*16384+y*128+z;
  // Insert once into a one-metre query neighbourhood. Actor avoidance
  // reads one short list, including across chart seams and polar caps.
  function record(item){
    const {x,y,z}=item.n;
    const i=Math.floor(x*R),j=Math.floor(y*R),k=Math.floor(z*R);
    for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++)for(let w=k-1;w<=k+1;w++){
      const id=key(u,v,w);
      if(!bins.has(id))bins.set(id,[]);
      bins.get(id).push(item);
    }
  }
  function obstacleClearance(n){
    const items=bins.get(key(Math.floor(n.x*R),Math.floor(n.y*R),Math.floor(n.z*R)));
    let best=.68;
    if(items)for(const item of items)best=Math.min(best,R*n.distanceTo(item.n)-item.radius);
    return best;
  }
  function allowed(n,r){
    if(n.distanceTo(home)*R<2.65+r||opts.exclude?.(n,r))return false;
    for(const p of lane)if(p.distanceToSquared(n)*R*R<(.46+r)**2)return false;
    for(const site of sites)
      if(site.n.distanceTo(n)*R<site.margin+r||site.doorN?.distanceTo(n)*R<.45+r||site.garden?.some(g=>g.n.distanceTo(n)*R<g.margin+r))return false;
    return true;
  }
  function seed(n,stone){
    const s=atlas.sample(n),w=s.waterClearance;
    if(s.pathDistance<.29||w<.03||s.height>2.04)return;
    const bank=w<.37;
    const grove=.5+.24*Math.sin(18*n.x+20*n.z+7*n.y)+.195*Math.cos(33*n.z-11*n.y)+.18*mottling(n,11);
    if(stone){
      if(!bank&&rng()>.026+.31*s.rock)return;
      const r=bank?.036+.088*rng():.065+.20*rng();
      if(w<r*.66||s.pathDistance<.19+r||!allowed(n,r)||obstacleClearance(n)<r+.012)return;
      const rush=bank&&rng()<.38;
      const item={n,radius:r,height:s.height,spin:tau*rng(),size:r,wet:bank};
      if(rush)reeds.push(item);
      else{rocks.push(item);record(item);}
    }else{
      if(opts.trees===false||w<.22||s.pathDistance<.44||s.rock>.43||rng()>Math.max(.032,grove-.21)*(1-.78*s.grass))return;
      const h=(.36+.87*rng())*(1-.25*s.grass),width=.83+.33*rng(),r=h*width*.235;
      if(s.pathDistance<.27+r||!allowed(n,r)||obstacleClearance(n)<r+.063)return;
      const item={n,radius:r,height:h,spin:tau*rng(),width,kind:Math.floor(rng()*3),base:s.height};
      trees.push(item);record(item);
    }
  }
  for(let i=0;i<12500;i++){
    const y=2*rng()-1,q=Math.sqrt(1-y*y),a=tau*rng();
    seed(new V(q*Math.cos(a),y,q*Math.sin(a)),i>=9300);
  }
  for(const path of [atlas.river,...atlas.rills]){
    for(let s=0;s<path.length;s+=.094+.16*rng()){
      const n=path.read(s),side=n.clone().cross(path.read(s+.03)).normalize();
      const d=-atlas.waterClearance(n)+.044+.23*rng();
      for(const sign of [-1,1])if(rng()<.61)seed(n.clone().addScaledVector(side,sign*d/R).normalize(),true);
    }
  }
  // Parallel outcrops break up the rounded lighting of a smoothed cliff.
  // Follow local contour lines, never the UV grid or the camera. Keeping the
  // seed independent means an art pass cannot move a resident's windbreak.
  const strata=random(24585),axis=new V(),across=new V(),probe=new V();
  for(let i=0;i<1380;i++){
    const y=2*strata()-1,a=tau*strata(),q=Math.sqrt(1-y*y);
    const n=new V(q*Math.cos(a),y,q*Math.sin(a)),s=atlas.sample(n);
    if(s.rock<.56||s.height<.52||s.waterClearance<.55||s.pathDistance<.71)continue;
    axis.crossVectors(n,Y).normalize();across.crossVectors(n,axis);
    const slope=u=>atlas.height(probe.copy(n).addScaledVector(u,.093/R).normalize())-s.height;
    const x=slope(axis),z=slope(across);
    if(x*x+z*z<.00072)continue;
    const run=axis.clone().multiplyScalar(z).addScaledVector(across,-x).normalize();
    const cluster=[],extent=.238+.19*strata();
    for(let j=-2;j<=2;j++){
      const point=n.clone().addScaledVector(run,j*extent*.92/R).normalize();
      const loc=atlas.sample(point),r=extent*(.99-.21*Math.abs(j)+.15*strata());
      if(loc.rock<.37||loc.pathDistance<.29+r||loc.waterClearance<r+.11||!allowed(point,r))continue;
      if(obstacleClearance(point)<.65*r)continue;
      const item={n:point,radius:r,height:loc.height-.18*r,size:r,spin:a,crag:true};
      cluster.push(item);
    }
    for(const item of cluster){rocks.push(item);record(item);}
  }
  // Seed low tussocks in crescent drifts at the thaw front, not uniformly
  // over every clearing. They bend under a paw, never becoming blockers.
  const east=new V(),north=new V();
  for(let i=0;i<3500;i++){
    const y=2*rng()-1,q=Math.sqrt(1-y*y),a=tau*rng();
    const n=new V(q*Math.cos(a),y,q*Math.sin(a)),s=atlas.sample(n);
    if(s.grass<.35||s.pathDistance<.26||s.waterClearance<.06||!allowed(n,.05)||obstacleClearance(n)<.1)continue;
    east.crossVectors(Y,n).normalize();north.crossVectors(n,east);
    for(let j=0;j<7;j++){
      const point=n.clone().addScaledVector(east,(j-3)*.081/R).addScaledVector(north,(rng()*.115+.014*(j-3)**2)/R).normalize();
      const local=atlas.sample(point);
      if(local.waterClearance<.04||local.pathDistance<.165||!allowed(point,.03))continue;
      reeds.push({n:point,height:local.height,spin:rng()*tau,size:.015+.056*rng(),tuft:true});
    }
  }
  const mat=new T.MeshLambertMaterial({vertexColors:true});
  const reedMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const M=new T.Matrix4(),q=new T.Quaternion(),spin=new T.Quaternion(),at=new V(),scale=new V();
  const fir=evergreen(false),small=evergreen(true),stone=shingle(),rush=rushes();
  const treeMeshes=[],rockMeshes=[],treeSlots=new Map(),repack=[];
  const assets=[small,fir,stone,rush,mat,reedMat];
  const populations=[[trees,fir,'Blue spruce'],[rocks,stone,'Moraine'],[reeds,rush,'Delta reeds']];
  let leaf,bloom,distantLeaf,orbitLeaf,orbitFir,canopy;
  const thawed=new Map();
  if(opts.lab){
    // Keep stems all the way out to orbit. Reuse each geometry across
    // spring, summer and autumn: only the grove tint changes.
    canopy=new T.MeshLambertMaterial({vertexColors:true,map:leafPrint()});
    assets.push(canopy,canopy.map);
    thawed.set(fir,spruce(2));thawed.set(small,spruce(1));orbitFir=spruce(0);
    leaf=snowGum(2);distantLeaf=snowGum(1);orbitLeaf=snowGum(0);bloom=blossom();
    assets.push(...thawed.values(),orbitFir,leaf,distantLeaf,orbitLeaf,bloom);
    {
      const copy=stone.clone(),c=copy.attributes.color;
      const cold=new T.Color(0x928e85),sun=new T.Color(0xc2b69f),t=new T.Color();
      for(let j=0;j<c.count;j++)if(c.getY(j)>.302){
        t.copy(cold).lerp(sun,smooth(.29,1,c.getY(j)));
        c.setXYZ(j,t.r,t.g,t.b);
      }
      assets.push(copy);thawed.set(stone,copy);
    }
    const stands=trees.filter(item=>(item.stand=broadleaf(item.n,item.kind)));
    populations.push([stands,leaf,'Snow gum groves'],[wildflowers(atlas,random(7465),obstacleClearance),bloom,'Alpine wildflowers']);
  }
  for(const [arr,geo,name] of populations){
    if(!arr.length)continue;
    const groups=cells.map(()=>[]);
    const tree=geo===fir||geo===leaf,plant=geo===rush||geo===bloom;
    const mesh=new T.InstancedMesh(geo,plant?reedMat:mat,arr.length);
    mesh.name=name;mesh.receiveShadow=true;mesh.frustumCulled=false;
    group.add(mesh);
    if(tree)treeMeshes.push(mesh);
    if(geo===stone)rockMeshes.push(mesh);
    const sphere=new T.Sphere();
    for(const item of arr){
      const {n,height,width,size}=item;
      if(geo===leaf){groups[bin(n)].push(item);continue;}
      q.setFromUnitVectors(Y,n).multiply(spin.setFromAxisAngle(Y,item.spin));
      if(geo===fir){
        scale.set(height*width,height,height*width);
        at.copy(n).multiplyScalar(R+item.base-.012);
        item.tint=new T.Color([0xffffff,0xe4f0fa,0xd3ecdf][item.kind]);
        item.mesh=mesh;
      }else{
        scale.setScalar(geo===rush?(item.tuft?.063:.12)+size:size);
        if(item.crag)scale.set(size,1.32*size,.81*size);
        at.copy(n).multiplyScalar(R+height-.012);
        item.tint=new T.Color(item.crag?0x95a3b1:item.tuft?0xc9e4a5:geo===stone&&item.wet?0x91a4ad:0xffffff);
      }
      // The root-to-crown sphere also covers the tap rotation. A margin
      // below the ground line keeps the bole planted on a sloping bank.
      const centre=at.clone();
      if(tree)centre.addScaledVector(n,height*.45);
      item.transform=M.compose(at,q,scale).clone();
      if(!geo.boundingSphere)geo.computeBoundingSphere();
      item.bound=tree?new T.Sphere(centre,.71*Math.max(scale.x,height)):
        geo.boundingSphere.clone().applyMatrix4(item.transform);
      // Matrix4 retains the simulation transform; the GPU copy is already
      // packed, avoiding sixteen per-element conversions on every drag.
      item.packed=new Float32Array(item.transform.elements);
      const i=bin(n);groups[i].push(item);
      sphere.center.copy(at);sphere.radius=scale.y+.04;
      cells[i].bound.union(sphere);
      cells[i].max=Math.max(cells[i].max,at.length()+scale.y);
    }
    const closeItems=[],farItems=[];
    const distant=tree?new T.InstancedMesh(geo===fir?small:distantLeaf,mat,arr.length):null;
    if(distant){
      distant.frustumCulled=false;distant.name='Windbreaks';group.add(distant);treeMeshes.push(distant);
      treeSlots.set(mesh,closeItems);treeSlots.set(distant,farItems);
      // Keep pick identities separate from the compacted GPU indices.
      if(geo===fir)for(let i=0;i<arr.length;i++)arr[i].pickId=i;
    }
    const radius=R+5.8;
    mesh.boundingSphere=new T.Sphere(new V(),radius);
    if(distant)distant.boundingSphere=new T.Sphere(new V(),radius);
    function upload(m,count){
      for(const attr of [m.instanceMatrix,m.instanceColor]){
        attr.clearUpdateRanges();attr.addUpdateRange(0,count*attr.itemSize);attr.needsUpdate=true;
      }
    }
    let oldLook;
    repack.push((far,season,visible,eye)=>{
      const warm=season?.lab&&season.name!=='winter';
      if((plant&&far)||(geo===bloom&&!(warm&&season.flower>.1))||(geo===leaf&&!warm)){
        mesh.visible=false;mesh.count=0;closeItems.length=farItems.length=0;
        if(distant){distant.visible=false;distant.count=0;}
        return;
      }
      mesh.geometry=warm?(thawed.get(geo)??geo):geo;
      if(tree)mesh.material=distant.material=warm?canopy:mat;
      if(geo===fir)distant.geometry=warm?(far?orbitFir:thawed.get(small)):small;
      if(geo===leaf)distant.geometry=far?orbitLeaf:distantLeaf;
      const tintChange=geo===leaf&&oldLook!==season?.name;
      let closeChanged=false,farChanged=false;
      oldLook=season?.name;
      let count=0,minor=0;

      for(let i=0;i<sectors;i++)if(cells[i].visible)for(const item of groups[i]){
        if(geo===fir&&warm&&item.stand)continue;
        if(geo===bloom&&item.rank>season.flower)continue;
        if(visible&&!visible(item.bound))continue;
        const tint=geo===leaf?item.stand[season.name]:item.tint;
        if(distant&&(far||(warm&&eye?eye.distanceToSquared(item.bound.center)>(12.55*item.height)**2:cells[i].distant))){
          item.mesh=distant;item.index=minor;
          if(tintChange||farItems[minor]!==item){
            farChanged=true;farItems[minor]=item;
            distant.instanceMatrix.array.set(item.packed,16*minor);distant.setColorAt(minor,tint);
          }
          minor++;
        }else if(tree||item.crag||(!far&&!cells[i].distant)){
          item.mesh=mesh;item.index=count;
          if(tintChange||closeItems[count]!==item){
            closeChanged=true;closeItems[count]=item;
            mesh.instanceMatrix.array.set(item.packed,16*count);mesh.setColorAt(count,tint);
          }
          count++;
        }
      }
      mesh.count=count;mesh.visible=count>0;
      closeItems.length=count;
      if(count&&closeChanged)upload(mesh,count);
      if(distant){
        distant.count=minor;distant.visible=minor>0;
        farItems.length=minor;
        if(minor&&farChanged)upload(distant,minor);
      }
    });
  }
  return {trees,rocks,treeMeshes,rockMeshes,obstacleClearance,assets,
    treeAt(mesh,index){return treeSlots.get(mesh)?.[index];},
    detailLevel(far,season,visible,eye){for(const pack of repack)pack(far,season,visible,eye);}};
}

// Cache only the immutable relief. Trees and contacts are cheap and depend
// on household clearances, so they stay live. Little-endian YKT3:
// ten header bytes; each cell holds [land, water], each mesh contains
// counts, signed fixed-point XYZ, RGB and meadow bytes, and local u16 triangle indices.
const MAGIC=0x33544b59;
function cellGeometry(atlas,materials,i){
  const group=new T.Group(),land=[],water=[];
  sculpt(group,atlas,i>>6,i%8,(i>>3)%8,materials,land,water);
  return [land[0]?.geometry,water[0]?.geometry];
}
export function bakeAlpineTerrain(atlas){
  const rows=[];
  for(const low of [false,true])for(let i=0;i<sectors;i++){
    for(const geo of cellGeometry(atlas,{low},i)){
      if(!geo){rows.push(new Uint8Array(6));continue;}
      const p=geo.attributes.position,c=geo.attributes.color,idx=geo.index.array;
      if(p.count>65535)throw Error('Terrain sector index overflow');
      const row=new Uint8Array(6+10*p.count+idx.length*2),d=new DataView(row.buffer);
      d.setUint16(0,p.count,true);d.setUint32(2,idx.length,true);
      let k=6;
      for(const x of p.array){d.setInt16(k,Math.round(1500*x),true);k+=2;}
      for(const x of c.array)row[k++]=Math.round(255*T.MathUtils.clamp(x,0,1));
      for(const x of geo.attributes.sward.array)row[k++]=Math.round(255*x);
      for(const id of idx){d.setUint16(k,id,true);k+=2;}
      rows.push(row);geo.dispose();
    }
  }
  const out=new Uint8Array(10+rows.reduce((n,b)=>n+b.length,0)),d=new DataView(out.buffer);
  d.setUint32(0,MAGIC,true);d.setUint32(4,out.length,true);d.setUint16(8,Math.round(atlas.radius*1000),true);
  let k=10;for(const row of rows){out.set(row,k);k+=row.length;}
  return out;
}
function reader(buffer,atlas){
  if(!buffer||buffer.byteLength<10)return null;
  const d=ArrayBuffer.isView(buffer)?new DataView(buffer.buffer,buffer.byteOffset,buffer.byteLength):new DataView(buffer);
  if(d.getUint32(0,true)!==MAGIC||d.byteLength!==d.getUint32(4,true)||d.getUint16(8,true)!==Math.round(atlas.radius*1000))return null;
  let k=10;
  function next(){
    const n=d.getUint16(k,true),m=d.getUint32(k+2,true);k+=6;
    if(!n)return null;
    const pos=new Float32Array(n*3),col=new Uint8Array(n*3),uv=new Float32Array(n*2),ids=new Uint16Array(m);
    for(let i=0;i<pos.length;i++){pos[i]=d.getInt16(k,true)/1500;k+=2;}
    for(let i=0;i<n;i++){
      const x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2];
      uv[2*i]=(x-.51*y+.42*z)*.88;uv[2*i+1]=(.08*x+y-.74*z)*.88;
    }
    for(let i=0;i<col.length;i++)col[i]=d.getUint8(k++);
    const meadow=new Uint8Array(n);
    for(let i=0;i<n;i++)meadow[i]=d.getUint8(k++);
    for(let i=0;i<m;i++){ids[i]=d.getUint16(k,true);k+=2;}
    const g=new T.BufferGeometry().setIndex(new T.BufferAttribute(ids,1));
    g.setAttribute('position',new T.BufferAttribute(pos,3));
    g.setAttribute('sward',new T.BufferAttribute(meadow,1,true));
    g.setAttribute('color',new T.BufferAttribute(col,3,true));g.setAttribute('uv',new T.BufferAttribute(uv,2));
    g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
  return ()=>[next(),next()];
}
// One buffer for the whole globe. Only its triangle order changes at cell
// boundaries; no attribute re-upload, no scan of all vertices during play.
function staticBatch(group,rows,material,name){
  const vertices=rows.reduce((s,g)=>s+(g?.attributes.position.count||0),0);
  const count=rows.reduce((s,g)=>s+(g?.index.count||0),0);
  const all=new T.BufferGeometry(),Index=vertices>65535?Uint32Array:Uint16Array;
  const ids=new T.BufferAttribute(new Index(count),1).setUsage(T.DynamicDrawUsage);
  all.setIndex(ids);
  for(const [key,width] of [['position',3],['normal',3],['color',3],['uv',2],['sward',1]]){
    const a=new T.BufferAttribute(new Float32Array(width*vertices),width);
    let k=0;
    for(const g of rows)if(g){
      const src=g.attributes[key];
      if(src.normalized)for(const x of src.array)a.array[k++]=x/255;
      else{a.array.set(src.array,k);k+=src.array.length;}
    }
    all.setAttribute(key,a);
  }
  let offset=0;
  const indices=rows.map(g=>{
    if(!g)return null;
    const data=Index.from(g.index.array,i=>i+offset);offset+=g.attributes.position.count;
    return data;
  });
  const mesh=new T.Mesh(all,material);mesh.name=name;mesh.receiveShadow=true;mesh.frustumCulled=false;group.add(mesh);
  return (cells,enabled)=>{
    mesh.visible=enabled;
    if(!enabled)return;
    let k=0;
    for(let i=0;i<sectors;i++)if(cells[i].visible&&indices[i]){
      ids.array.set(indices[i],k);k+=indices[i].length;
    }
    all.setDrawRange(0,k);ids.clearUpdateRanges();if(k)ids.addUpdateRange(0,k);ids.needsUpdate=true;
  };
}
export function createAlpineTerrain(scene,atlas,opts={}){
  const group=new T.Group(),groundMeshes=[],waterMeshes=[],cells=[],batches=[];
  group.name='Alpine catchment';scene.add(group);
  const tex=paper(),cover={value:0},seasons={value:new T.Vector4(0,0,0,0)},
    lab=opts.lab?{value:new T.Vector4(0,0,0,0)}:null,
    land=surface(tex,false,cover,seasons,lab,atlas.radius),water=surface(tex,true,cover,seasons,lab,atlas.radius);
  let decor;
  const read=reader(opts.bake,atlas),p=new V();
  for(const low of [false,true]){
    const rows=[[],[]];
    for(let i=0;i<sectors;i++){
      const pair=read?read():cellGeometry(atlas,{land,water,low},i);
      rows[0].push(pair[0]);rows[1].push(pair[1]);
      if(low)continue;
      const bound=pair[0].boundingSphere.clone();
      if(pair[1])bound.union(pair[1].boundingSphere);
      let max=0;
      for(const g of pair)if(g){
        const pos=g.attributes.position;
        for(let j=0;j<pos.count;j++)max=Math.max(max,p.fromBufferAttribute(pos,j).length());
      }
      cells.push({bound,max,visible:true});
      // Pick proxies share the exact fine-mesh positions without submitting
      // the same triangles a second time. Scene space is world space here.
      groundMeshes.push(new T.Mesh(pair[0],land));
      if(pair[1])waterMeshes.push(new T.Mesh(pair[1],water));
    }
    if(!low)decor=dress(group,cells,atlas,opts);
    for(const g of rows[0]){
      const {position:pos,color}=g.attributes;
      for(let i=0;i<pos.count;i++){
        const dist=decor.obstacleClearance(p.fromBufferAttribute(pos,i).normalize());
        let shade=0;
        if(opts.sites)for(const site of opts.sites)if(p.distanceToSquared(site.n)*atlas.radius**2<6.25)
          shade=Math.max(shade,site.contactShade?.(p)??0);
        if(dist>.31&&!shade)continue;
        const occlusion=1-Math.max(shade,.47*(1-smooth(-.155,.31,dist)));
        color.setXYZ(i,color.getX(i)*occlusion,color.getY(i)*(.08+.92*occlusion),color.getZ(i)*(.25+.75*occlusion));
      }
    }
    batches.push([staticBatch(group,rows[0],land,'Alpine relief'),staticBatch(group,rows[1],water,'Glacial water')]);
  }
  const frustum=new T.Frustum(),matrix=new T.Matrix4();
  const lastView=new T.Matrix4(),axis=new V();
  let previous,previousLab,sin,cos2,core,whole;
  // A coarse terrain sector spans several metres; a distant root may
  // project well beyond the screen even when one corner of the cell shows.
  // Retain ambiguous limb cases and cull only fully hidden bounding balls.
  function visible(ball){
    if(!whole&&!frustum.intersectsSphere(ball))return false;
    const p=ball.center,b=ball.radius,z=axis.dot(p);
    if(z+b>=core*sin)return true;
    const d=core-z*sin-b;
    return d<=0||cos2*(p.lengthSq()-z*z)>=d*d;
  }
  const tone=x=>Number.isFinite(x)?T.MathUtils.clamp(x,0,1):0;
  function update(camera,snow=0,season){
    seasons.value.set(tone(season?.meadowWarmth),tone(season?.autumn),tone(season?.green),tone(season?.groundFrost));
    cover.value=Number.isFinite(snow)?T.MathUtils.clamp(snow,0,1):0;
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const selection=lab&&season?.lab===true&&manualLooks.has(season.name)?season.name:null;
    if(previous!==undefined&&previousLab===selection&&lastView.equals(matrix))return;
    lastView.copy(matrix);frustum.setFromProjectionMatrix(matrix);
    const eye=camera.position,inner=atlas.radius-.32;
    const tangent=Math.sqrt(Math.max(0,eye.lengthSq()-inner*inner));
    const distance=eye.length(),far=distance>35.5;
    let changed=previous!==far;
    if(lab&&previousLab!==selection)lab.value.set(selection?1:0,tone(season?.waterIce),tone(season?.ridgeDry),tone(season?.flower));
    previous=far;previousLab=selection;
    for(const cell of cells){
      const {bound,max}=cell;
      const projected=eye.dot(bound.center);
      const angleSupport=inner*inner-tangent*Math.sqrt(Math.max(0,max*max-inner*inner));
      const visible=projected+distance*bound.radius>angleSupport*(angleSupport>0?inner/max:max/inner)&&frustum.intersectsSphere(bound);
      const distant=eye.distanceToSquared(bound.center)>(distance-inner+2.3)**2;
      cell.distant=distant;
      if(cell.visible!==visible){cell.visible=visible;changed=true;}
    }
    if(changed){
      for(const refresh of batches[0])refresh(cells,!far);
      for(const refresh of batches[1])refresh(cells,far);
    }
    whole=far&&frustum.planes.every(plane=>plane.constant>=atlas.radius+5.8);
    axis.copy(eye).normalize();core=inner;sin=inner/distance;cos2=1-sin*sin;
    decor.detailLevel(far,selection?season:null,visible,eye);
  }
  function dispose(){
    const resources=new Set([land,water,tex,...decor.assets]);
    group.traverse(o=>{if(o.geometry)resources.add(o.geometry);if(o.material)resources.add(o.material);if(o.isInstancedMesh)resources.add(o);});
    for(const mesh of [...groundMeshes,...waterMeshes])resources.add(mesh.geometry);
    for(const r of resources)r.dispose();
    group.removeFromParent();
  }
  if(opts.camera)update(opts.camera);
  else{
    for(const fn of batches[0])fn(cells,true);
    for(const fn of batches[1])fn(cells,false);
    decor.detailLevel(false);
  }
  return {group,groundMeshes,waterMeshes,update,dispose,baked:!!read,...decor};
}

