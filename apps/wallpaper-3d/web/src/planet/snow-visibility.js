import * as T from 'three';

// Draw-only visibility filter, specialized for Snow's world-centred globe.
// No LOD, animation, simulation, input, texture or shadow data is changed.
// The colour pass borrows a compact index/instance stream. It returns the
// full originals before any picking, cached shadow refresh, or review shots.
export function snowVisibility({renderer,scene,camera,key,globe,landscape,actor,companion,radius}){
  // r fits inside every single deformed triangle (base radius 5.35, all
  // displacements outward; max 2.37 x 1.875 degree tessellation cell).
  const r=radius-.045, eye=new T.Vector3(), view=new T.Matrix4(), prior=new T.Matrix4();
  const frustum=new T.Frustum(), body=new T.Sphere(actor.position,1.80);
  const otherBody=new T.Sphere(new T.Vector3(),.82);
  let sin=0,cos=0;
  function hidden(s){
    if(!frustum.intersectsSphere(s))return true;
    // The closed tangent cone from the camera to r, intersected with the
    // far half-space at the tangent circle. A sphere MUST be fully inside
    // both before it is discarded; all ambiguous limb cases stay.
    const p=s.center,z=p.dot(eye),b=s.radius;
    if(z+b>=r*sin)return false;
    const limit=r-z*sin-b;
    return limit>0&&cos*cos*(p.lengthSq()-z*z)<limit*limit;
  }
  const statics=[globe,...landscape.rocks,landscape.home.cabin].filter(o=>
    o?.geometry.index&&o.geometry.index.count>=4500&&!o.geometry.groups.length
    &&o.geometry.drawRange.start===0&&o.geometry.drawRange.count===Infinity
  ).map(o=>{
    const geo=o.geometry,src=geo.index,A=src.array,pos=geo.attributes.position;
    const clipped=new T.BufferAttribute(new A.constructor(A.length),1).setUsage(T.DynamicDrawUsage);
    const groups=[],box=new T.Box3(),pt=new T.Vector3(),stride=o===globe?48:96;
    for(let i=0;i<A.length;i+=stride){
      box.makeEmpty();
      for(let j=i,end=Math.min(i+stride,A.length);j<end;j++)box.expandByPoint(pt.fromBufferAttribute(pos,A[j]));
      groups.push(box.getBoundingSphere(new T.Sphere()));
    }
    return {geo,src,clipped,groups,stride,shown:new Uint8Array(groups.length),count:A.length};
  });
  const trees=landscape.firs.meshes.map(mesh=>{
    const src=mesh.instanceMatrix,clipped=new T.InstancedBufferAttribute(new Float32Array(src.array.length),16).setUsage(T.DynamicDrawUsage);
    const spheres=[],p=new T.Vector3(),pos=mesh.geometry.attributes.position;
    let max=0;
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i);p.y-=.5;max=Math.max(max,p.length());
    }
    for(let i=0;i<mesh.count;i++){
      const a=src.array,k=i*16;
      // Rest transform = R*scale. Tap shake postmultiplies that by a
      // rotation, so the operator norm does not change. Extra envelope
      // covers all gusts (.028*1.42 * |wind| * norm^2).
      const norm=Math.max(Math.hypot(a[k],a[k+1],a[k+2]),Math.hypot(a[k+4],a[k+5],a[k+6]),Math.hypot(a[k+8],a[k+9],a[k+10]));
      spheres.push(new T.Sphere(new T.Vector3(),max*norm+.042*norm*norm+.006));
    }
    return {mesh,src,clipped,spheres,shown:new Uint8Array(mesh.count),count:mesh.count,version:-1};
  });
  // Only write the live prefix. The renderer uses count/drawRange, so
  // the unused tail never reaches the draw. First allocation remains page-sized.
  function uploadPrefix(attribute,count){
    attribute.clearUpdateRanges();
    if(!count)return;
    attribute.addUpdateRange(0,count);attribute.needsUpdate=true;
  }
  // A new camera matrix need not imply new draw data. These batches
  // have stable source order. Track exact membership, not a count or hash.
  // If the same groups remain visible, keep the existing buffer + version.
  function compactStatic(b){
    const A=b.src.array,dest=b.clipped.array;
    let written=0,start=-1,changed=false;
    for(let i=0;i<=b.groups.length;i++){
      const visible=i<b.groups.length&&!hidden(b.groups[i]);
      if(i<b.groups.length && b.shown[i]!==+visible){b.shown[i]=+visible;changed=true;}
      if(visible){
        if(start<0)start=i*b.stride;
      }else if(start>=0){
        const end=Math.min(A.length,i*b.stride);
        if(changed)dest.set(A.subarray(start,end),written);
        written+=end-start;start=-1;
      }
    }
    b.count=written;if(changed)uploadPrefix(b.clipped,written);
  }
  function compactFirs(b){
    const A=b.src.array,dest=b.clipped.array;
    // A tapped fir changes its matrix even when membership is unchanged.
    let n=0,changed=b.version!==b.src.version;
    for(let i=0;i<b.spheres.length;i++){
      const k=i*16,s=b.spheres[i];
      s.center.set(A[k+12]+.5*A[k+4],A[k+13]+.5*A[k+5],A[k+14]+.5*A[k+6]);
      const visible=!hidden(s);
      if(b.shown[i]!==+visible){b.shown[i]=+visible;changed=true;}
      if(visible){
        if(changed)for(let j=0;j<16;j++)dest[n*16+j]=A[k+j];
        n++;
      }
    }
    b.count=n;b.version=b.src.version;if(changed)uploadPrefix(b.clipped,n*16);
  }
  return function draw(){
    // First frame, context recreation or a requested map refresh: all
    // casters, even the invisible ones, must be present for the depth pass.
    const sm=renderer.shadowMap;
    if(!sm.enabled||sm.autoUpdate||sm.needsUpdate||!key.shadow.map||key.shadow.needsUpdate){
      renderer.render(scene,camera);return;
    }
    view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const moved=!view.equals(prior),old=actor.visible,other=companion?.(),otherVisible=other?.visible;
    if(moved){
      prior.copy(view);frustum.setFromProjectionMatrix(view);
      eye.copy(camera.position).normalize();
      sin=r/camera.position.length();cos=Math.sqrt(1-sin*sin);
      for(const b of statics)compactStatic(b);
    }
    try{
      for(const b of statics){
        b.geo.index=b.clipped;b.geo.drawRange.count=b.count;
      }
      for(const b of trees){
        if(moved||b.version!==b.src.version)compactFirs(b);
        b.mesh.instanceMatrix=b.clipped;b.mesh.count=b.count;
      }
      if(hidden(body))actor.visible=false;
      if(otherVisible){otherBody.center.copy(other.position);if(hidden(otherBody))other.visible=false;}
      renderer.render(scene,camera);
    }finally{
      actor.visible=old;
      if(otherVisible)other.visible=true;
      for(const b of trees){b.mesh.instanceMatrix=b.src;b.mesh.count=b.spheres.length;}
      for(const b of statics){b.geo.index=b.src;b.geo.drawRange.count=Infinity;}
    }
  };
}
