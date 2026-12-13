import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
// Molded clay shapes: author weighted normals on the primitive, then bake into
// one indexed mesh per rigid body rather than drawing every part separately.
const V=T.Vector3, Y=new V(0,1,0);
const cache=new Map();
const tint=new T.Color(),tmp=new V(),normal=new V(),rot=new T.Quaternion(),scale=new V(),at=new V(),matrix=new T.Matrix4(),normalTransform=new T.Matrix3();
const cuboid=new T.BoxGeometry(1,1,1);
const pebble=new T.SphereGeometry(.5,6,3),round=new T.SphereGeometry(.5,7,4);
function rounded(w,h,d,brim){
  const key=[w,h,d,brim].join('/');
  if(!cache.has(key))cache.set(key,new RoundedBoxGeometry(w,h,d,1,brim));
  return cache.get(key);
}
// Profile in ascending height. Independent wobble and asymmetry at each
// level break the stamped-cone silhouette, even seen straight down.
export function spun(rows,count=9,angle=0){
  const p=[],c=[],indices=[],rings=[];
  for(const [y,r,color,dip=0,puff=0,dx=0,dz=0] of rows){
    tint.set(color);
    const ring=[];
    for(let j=0;j<(r?count:1);j++){
      const a=j*2*Math.PI/count, wave=Math.cos(3*a+angle),w=wave+.39*Math.cos(a+angle*.5);
      const rr=r*(1+puff*w);
      ring.push(p.length/3);
      p.push(dx+rr*Math.cos(a),y+dip*w,dz+rr*Math.sin(a));c.push(tint.r,tint.g,tint.b);
    }
    const prev=rings.at(-1);
    if(prev)for(let i=0;i<count;i++){
      const j=(i+1)%count;
      const a=prev[i%prev.length],b=prev[j%prev.length],q=ring[i%ring.length],d=ring[j%ring.length];
      if(a!==b)indices.push(q,b,a);
      if(q!==d)indices.push(q,d,b);
    }
    rings.push(ring);
  }
  const geom=new T.BufferGeometry().setIndex(indices);
  geom.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geom.setAttribute('color',new T.Float32BufferAttribute(c,3));
  geom.computeVertexNormals();return geom;
}

export class Facets {
  constructor(){this.p=[];this.c=[];this.n=[];this.i=[];this.basis=new T.Matrix4();}
  set(matrix){this.basis.copy(matrix);return this;}
  face(color,...pts){
    tint.set(color);normalTransform.getNormalMatrix(this.basis);
    for(let i=1;i<pts.length-1;i++){
      const q=pts[0],b=pts[i],c=pts[i+1];
      normal.subVectors(b,q).cross(tmp.subVectors(c,q)).applyNormalMatrix(normalTransform);
      for(const pt of [q,b,c]){
        tmp.copy(pt).applyMatrix4(this.basis);this.i.push(this.p.length/3);
        this.p.push(tmp.x,tmp.y,tmp.z);this.c.push(tint.r,tint.g,tint.b);this.n.push(normal.x,normal.y,normal.z);
      }
    }
  }
  add(geom,color,x=0,y=0,z=0,w=1,h=1,d=1,q){
    tint.set(color);
    if(q?.isQuaternion)rot.copy(q);
    else if(q)rot.setFromEuler(new T.Euler(...q));
    else rot.identity();
    matrix.compose(at.set(x,y,z),rot,scale.set(w,h,d)).premultiply(this.basis);
    normalTransform.getNormalMatrix(matrix);
    const {position:a,normal:n,color:c}=geom.attributes,index=geom.index,offset=this.p.length/3;
    for(let i=0;i<a.count;i++){
      tmp.fromBufferAttribute(a,i).applyMatrix4(matrix);this.p.push(tmp.x,tmp.y,tmp.z);
      normal.fromBufferAttribute(n,i).applyNormalMatrix(normalTransform);this.n.push(normal.x,normal.y,normal.z);
      if(c)this.c.push(c.getX(i),c.getY(i),c.getZ(i));else this.c.push(tint.r,tint.g,tint.b);
    }
    for(let i=0;i<(index?.count??a.count);i++)this.i.push(offset+(index?index.getX(i):i));
  }
  box(color,x,y,z,w,h,d,q){
    const min=Math.min(w,h,d),max=Math.max(w,h,d);
    if(min>=.061&&max>.22)this.roundBox(color,x,y,z,w,h,d,Math.min(min*.33,.04),q);
    else this.add(cuboid,color,x,y,z,w,h,d,q);
  }
  roundBox(color,x,y,z,w,h,d,r,q){
    this.add(rounded(w,h,d,r),color,x,y,z,1,1,1,q);
  }
  chip(...args){this.add(pebble,...args);}
  ball(...args){this.add(round,...args);}
  barrel(color,x,y,z,width,height,depth,taper=1,n=8,q){
    const key='cyl-'+taper+'-'+n;
    if(!cache.has(key))cache.set(key,new T.CylinderGeometry(.5*taper,.5,1,n));
    this.add(cache.get(key),color,x,y,z,width,height,depth,q);
  }
  bar(color,start,end,width,depth=width){
    const a=new V().subVectors(end,start),l=a.length(),q=new T.Quaternion().setFromUnitVectors(Y,a.normalize());
    const c=start.clone().lerp(end,.5);
    this.box(color,c.x,c.y,c.z,width,l,depth,q);
  }
  geometry(){
    const g=new T.BufferGeometry().setIndex(this.i);
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));
    return g;
  }
  mesh(parent,name,material){
    const o=new T.Mesh(this.geometry(),material);o.name=name;parent.add(o);return o;
  }
}
export const card=()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.89});
export const warm=()=>new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});

