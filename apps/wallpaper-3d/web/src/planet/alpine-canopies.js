import * as T from 'three';

// Sculpted as a small number of closed leaf masses. The shared rim vertices
// carry an authored light gradient even when a grove is seen straight down.
// There are no alpha cards, camera-facing leaves or per-tree geometries.
const V=T.Vector3,Y=new V(0,1,0),tau=2*Math.PI;
const wave=a=>.5+.5*Math.sin(a*2.173+.64*Math.cos(4.1*a));
// A shared, opaque 64 KiB leaf print, mipmapped for high and low views.
// Use short curls of paired ochre/green strokes, never screen-space noise.
export function leafPrint(){
  const n=128,bytes=new Uint8Array(n*n*4);
  let seed=0x16af69;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function dab(x,z,a,r,w,v){
    const c=Math.cos(a),s=Math.sin(a);
    for(let j=-Math.ceil(r);j<=r;j++)for(let i=-Math.ceil(r);i<=r;i++){
      const u=(c*i+s*j)/r,y=(c*j-s*i)/w;
      if(u*u+y*y>.98)continue;
      const p=4*(((Math.round(z)+j)&127)*n+((Math.round(x)+i)&127));
      const tone=166+.82*(v-166);
      bytes[p]=Math.min(255,tone*1.05);bytes[p+1]=tone;bytes[p+2]=212-.34*tone;bytes[p+3]=255;
    }
  }
  for(let i=0;i<n*n;i++){bytes.set([172,174,162,255],i*4);}
  for(let i=0;i<174;i++){
    const x=n*rand(),y=n*rand(),a=tau*rand(),v=104+rand()*53;
    dab(x,y,a,4+rand()*4,3+rand()*3,v);
    for(let j=0;j<6;j++){
      const b=a+j*1.29,r=rand()*7;
      dab(x+r*Math.sin(b),y+r*Math.cos(b),b+rand(),1.9+rand()*2.6,1.1+rand(),130+125*rand());
    }
  }
  const tex=new T.DataTexture(bytes,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;return tex;
}
class Crown {
  p=[];c=[];tri=[];
  v(x,y,z,c,value=1){
    const id=this.p.length/3;
    this.p.push(x,y,z);this.c.push(c.r*value,c.g*value,c.b*value);return id;
  }
  // Y-up rings, connected to either another ring or a common apex.
  join(low,high){
    const n=Math.max(low.length,high.length);
    for(let i=0;i<n;i++){
      const j=(i+1)%n,a=low[i%low.length],b=low[j%low.length];
      const c=high[i%high.length],d=high[j%high.length];
      if(a!==b)this.tri.push(c,b,a);
      if(c!==d)this.tri.push(c,d,b);
    }
  }
  branch(a,b,r,t,n=4,bark=0x956242){
    const base=new V(...a),tip=new V(...b),beam=tip.clone().sub(base).normalize();
    const q=new T.Quaternion().setFromUnitVectors(Y,beam);
    const path=(point,width,gain)=>Array.from({length:width?n:1},(_,i)=>{
      const alpha=(i+.12)*tau/n;
      const p=new V(Math.cos(alpha)*width,0,Math.sin(alpha)*width).applyQuaternion(q).add(point);
      return this.v(p.x,p.y,p.z,new T.Color(bark),gain*(i%2?.83:1));
    });
    this.join(path(base,r,.8),path(tip,t,1.14));this.barkEnd=this.p.length/3;
  }
  geometry(){
    const geo=new T.BufferGeometry().setIndex(this.tri);
    geo.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    geo.computeVertexNormals();geo.computeBoundingSphere();
    const {position,normal,color}=geo.attributes;
    const N=new V();
    for(let i=0;i<position.count;i++){
      const woody=i<this.barkEnd;
      N.fromBufferAttribute(normal,i);
      // Round the outer shoulders towards the sky, but leave a dark edge
      // beneath the foliage. No hard black band from the joined lower cap.
      if(!woody)N.lerp(Y,.32).normalize();
      normal.setXYZ(i,N.x,N.y,N.z);
      const gain=woody?2:2.07;
      color.setXYZ(i,gain*color.getX(i),gain*color.getY(i),gain*color.getZ(i));
    }
    // Box-project each face on its dominant plane *once*. This keeps the
    // dabs round around the sides without a triplanar shader's extra reads.
    // Share a vertex unless a projection seam demands another UV.
    const out=new T.BufferGeometry(),ids=[],uv=[],p=[],c=[],normals=[];
    const projected=new Map(),a=new V(),b=new V(),d=new V();
    for(let i=0;i<this.tri.length;i+=3){
      a.fromBufferAttribute(position,this.tri[i]);
      b.fromBufferAttribute(position,this.tri[i+1]).sub(a);
      d.fromBufferAttribute(position,this.tri[i+2]).sub(a);
      N.crossVectors(b,d);
      const x=Math.abs(N.x),y=Math.abs(N.y),z=Math.abs(N.z);
      const axis=y>=x&&y>=z?1:x>=z?0:2;
      for(let j=i;j<i+3;j++){
        const k=this.tri[j],key=3*k+axis;
        if(!projected.has(key)){
          projected.set(key,p.length/3);
          a.fromBufferAttribute(position,k);
          p.push(a.x,a.y,a.z);
          normals.push(normal.getX(k),normal.getY(k),normal.getZ(k));
          c.push(color.getX(k),color.getY(k),color.getZ(k));
          const u=axis===0?a.z:a.x,v=axis===1?a.z:a.y;
          if(k<this.barkEnd)uv.push(.41,.41);
          else uv.push(1.66*u,1.66*v);
        }
        ids.push(projected.get(key));
      }
    }
    out.setIndex(ids);
    for(const [attr,data] of [['position',p],['normal',normals],['color',c],['uv',uv]])
      out.setAttribute(attr,new T.Float32BufferAttribute(data,attr==='uv'?2:3));
    out.boundingSphere=geo.boundingSphere;geo.dispose();
    return out;
  }
}

// Forks meet staggered crowns instead of evenly spaced jewels. Two smaller
// off-axis sprays break up the outline between the main boughs. Even the
// 16-triangle orbital silhouette has a trunk buried below the terrain.
export function snowGum(detail){
  const g=new Crown(),fine=detail===2,tiny=detail===0;
  const bark=0xe99a77;
  if(fine){
    g.branch([0,-.103,0],[.041,.333,-.021],.063,.04,5,bark);
    g.branch([.041,.31,-.021],[-.035,.85,.025],.043,.019,4,bark);
    g.branch([.03,.24,-.014],[-.225,.608,.091],.031,.011,3,bark);
    g.branch([.02,.39,-.003],[.226,.682,-.115],.031,.009,3,bark);
    g.branch([.014,.445,.001],[.12,.644,.224],.021,0,3,bark);
  }else g.branch([0,-.11,0],[.018,.785,-.011],.071,0,4,bark);

  function spray(x,y,z,r,h,n,phase,gain){
    const side=new T.Color(0xedf7da),light=new T.Color(0xfff9c0),low=new T.Color(0x92ab9e);
    const base=[g.v(x-.07*r,y-h,z,low,gain*.52)];
    const tip=[g.v(x+.25*r*Math.cos(phase),y+h,z-.28*r*Math.sin(phase),light,gain*1.36)];
    const lower=[],upper=[];
    for(let i=0;i<n;i++){
      const a=i*tau/n+phase,w=wave(phase+i),b=a+.47;
      const k=r*(.74+.47*wave(i*3.1+2*phase));
      lower.push(g.v(x+k*Math.cos(a),y+h*((fine?-.21:.025)+.45*(w-.5)),z+k*.92*Math.sin(a),side,gain*(fine?.36+.39*w:.53+.29*w)));
      if(fine)upper.push(g.v(x+k*.81*Math.cos(b),y+h*(.42+.32*w),z+k*.75*Math.sin(b),side,gain*(.79+.37*wave(phase-2*i))));
    }
    g.join(base,lower);
    if(fine)g.join(lower,upper);
    g.join(fine?upper:lower,tip);
  }
  if(tiny){
    spray(0,.69,0,.39,.33,6,.41,1);
  }else if(fine){
    spray(-.192,.598,.08,.19,.16,6,.21,.84);
    spray(.174,.672,-.107,.216,.204,6,1.2,.97);
    spray(-.114,.748,-.139,.192,.159,5,4.35,.96);
    spray(.108,.668,.18,.156,.146,5,3.68,.9);
    spray(-.035,.816,.011,.202,.174,8,1.86,1.05);
    spray(-.20,.747,.186,.117,.09,4,2.17,1.16);
    spray(.173,.793,.097,.124,.111,4,4.95,1.1);
    spray(.068,.899,.095,.108,.093,5,3.2,1.13);
    spray(-.275,.549,-.034,.126,.089,5,4.25,.86);
    spray(.239,.587,.07,.127,.101,4,1.09,.97);
  }else{
    spray(-.15,.625,.07,.249,.203,5,.13,.89);
    spray(.146,.663,-.081,.243,.219,5,1.2,.95);
    spray(.006,.806,.02,.245,.21,6,1.84,1.11);
  }
  return g.geometry();
}

// A dark recess behind each spray and varying bough length avoid a smooth
// cone or an artificial zigzag. Keep the same leading shoot at all details.
export function spruce(detail,variant=0){
  const g=new Crown(),fine=detail===2,tiny=detail===0;
  const palette=[
    [0x1c5245,0x367951,0x538c4d,0x83aa5c],
    [0x1c4c46,0x33735f,0x498860,0x75a568],
    [0x1d514c,0x347a68,0x568e6c,0x81ac73]
  ][variant].map(rgb=>new T.Color(rgb));
  g.branch([0,-.103,0],[0,fine?.411:.55,0],.053,fine?.029:0,fine?5:3);
  const tiers=fine?[
    [.237,.31,.572,18],[.417,.278,.741,15],[.581,.208,.871,12],[.724,.151,1,9]
  ]:tiny?[[.18,.319,.684,5],[.451,.232,1,5]]:[
    [.207,.317,.601,8],[.424,.259,.806,8],[.654,.169,1,6]
  ];
  for(const [k,[base,radius,height,n]] of tiers.entries()){
    const phase=k*2.39+.61*variant;
    const middle=.023*Math.cos(phase);
    const top=[g.v(middle,height,-middle*.6,palette[3],k===tiers.length-1?1.34:.63)];
    const baseCap=fine||(!tiny&&k===0)?[g.v(0,base+.046,0,palette[0],.58)]:null;
    const rim=[],shoulder=[];
    for(let i=0;i<n;i++){
      const a=phase+i*tau/n,u=wave(i*.8+phase*3.45);
      const bough=tiny||i%3!==2;
      const r=radius*(.805+.268*u)*(bough?1:.654);
      const y=base+.089*(u-.5)+(bough?-.032:.028);
      const angle=a+(bough?.086*(i%3? -1:1):0),x=r*Math.cos(angle),z=r*Math.sin(angle);
      rim.push(g.v(x,y,z,palette[bough?1:0],bough?.83+.55*u:.62+.23*u));
      if(fine){
        shoulder.push(g.v(x*.63+middle*.4,y+.108+.051*u,z*.63,palette[bough?Math.min(3,k+1):1],bough?1.12+.41*u:.79+.21*u));
      }
    }
    if(fine){
      g.join(baseCap,rim);g.join(rim,shoulder);g.join(shoulder,top);
    }else {
      if(!tiny&&k===0)g.join(baseCap,rim);
      g.join(rim,top);
    }
  }
  return g.geometry();
}
