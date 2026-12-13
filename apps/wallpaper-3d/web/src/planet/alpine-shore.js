import {Group,Mesh,Color,BufferGeometry,Float32BufferAttribute,Vector3 as V,Matrix4,Quaternion,Sphere,InstancedMesh,MeshBasicMaterial,DynamicDrawUsage} from 'three';
import {fox} from './forest-coats.js';

const tau=2*Math.PI,Y=new V(0,1,0),sat=x=>Math.max(0,Math.min(1,x));
const smooth=x=>sat(x)**2*(3-2*sat(x));

// Cross sections run aft to bill. Join the keel to the breast in one hull,
// reserve a distinct shoulder for folded flight feathers and the blue speculum.
// All dimensions in mm. Two draws per bird including eyes and bill.
function mallard(material,plumage){
  const root=new Group(),drake=plumage==='drake',chick=plumage==='duckling';
  const cream=0xffedcc,dark=0x34242a,wing=drake?0x817b74:0x825339;
  const back=chick?0xa46029:drake?0xacb6ae:0x88583a;
  const chest=chick?0xffcf5a:drake?0x934c34:0xd39554;
  const green=drake?0x136152:chick?0xfddb76:0xcd9148;
  const tint=new Color();
  let p=[],c=[],i=[];
  function shell(rows,n=10){
    let prev;
    for(const [z,w,lo,hi,color,off=0,underside=color] of rows){
      const ring=[];
      for(let j=0;j<n;j++){
        const a=tau*j/n,v=Math.sin(a);
        ring.push(p.length/3);
        p.push(.001*(off+w*Math.cos(a)),.0005*(hi+lo+v*(hi-lo)),z*.001);
        tint.setHex(v<-.38?underside:color).multiplyScalar(.94+.13*v+.05*Math.cos(j*4+z*.124));
        c.push(tint.r,tint.g,tint.b);
      }
      if(prev)for(let j=0;j<n;j++){
        const k=(j+1)%n;
        i.push(prev[j],prev[k],ring[j],ring[j],prev[k],ring[k]);
      }else for(let j=2;j<n;j++)i.push(ring[0],ring[j],ring[j-1]);
      prev=ring;
    }
    for(let j=2;j<n;j++)i.push(prev[0],prev[j-1],prev[j]);
  }
  function bake(name){
    const g=new BufferGeometry().setIndex(i);
    g.setAttribute('position',new Float32BufferAttribute(p,3));
    g.setAttribute('color',new Float32BufferAttribute(c,3));g.computeVertexNormals();
    p=[];c=[];i=[];
    const m=new Mesh(g,material);m.name=name;root.add(m);return m;
  }
  shell([[-119,6,53,59,dark],[-99,22,24,50,back],[-83,35,5,49,back],[-64,44,-13,55,back,0,cream],
    [-27,53,-23,62,back,0,cream],[12,52,-25,64,back,0,cream],[36,47,-19,73,chest],[62,39,-10,81,chest],
    [81,27,6,62,chest],[90,11,21,49,chest]],12);
  for(const s of [-1,1]){
    shell([[-94,4,35,44,dark,22*s],[-66,11,17,52,wing,32*s],[-42,16,10,58,wing,38*s],[-14,15,9,61,back,41*s],
      [12,12,14,54,back,42*s],[28,6,27,47,wing,43*s]],8);
    if(!chick){
      shell([[-76,3,28,33,cream,s*36],[-58,4,18,36,0x335281,s*45],[-37,4,18,31,0x3c6496,s*51],[-30,3,23,30,cream,s*52]],6);
      for(let j=0;j<3;j++)shell([[-48,2,41+j*5,43+j*5,wing,s*(48-5*j)],[-20,4,35+j*8,40+j*8,drake?0xe2ddc8:0xd4995b,s*(55-4*j)],[3,2,33+j*7,36+j*7,wing,s*(53-3*j)]],5);
    }
  }
  const body=bake('Folded wings');
  shell([[-35,8,19,45,green],[-25,23,4,62,green],[-11,32,-8,71,green],[6,34,-10,73,green],
    [21,31,-4,68,green],[33,24,8,57,green],[41,11,17,43,green]],12);
  if(drake)shell([[-28,8,0,7,cream],[0,30,-5,7,cream],[26,15,-4,5,cream]],8);
  const bill=chick?0xeb8133:drake?0xffc239:0xea8a32;
  shell([[29,13,18,41,bill],[41,14,15,30,bill],[54,17,14,24,bill],[66,14,14,21,bill],[71,6,15,20,dark]],8);
  for(const s of [-1,1]){
    if(!drake)shell([[-31,5,32,53,wing,14*s],[-15,6,36,51,wing,29*s],[10,5,37,47,wing,31*s],[28,3,36,43,wing,25*s]],6);
    shell([[8,2,38,43,dark,33*s],[15,5,34,47,0x23191c,32*s],[22,2,39,42,dark,29*s]],8);
    shell([[15,1,42,44,cream,37*s],[17,1,41,45,cream,36*s],[19,1,42,44,cream,35*s]],5);
  }
  const head=bake('Paddler');head.position.set(0,.056,.053);
  if(chick){head.scale.setScalar(1.19);body.scale.z=.85;}
  return {root,head,body};
}

// A pair of broken, tapered arcs behind the shoulders. Not part of the
// pickable hierarchy, and never drawn at orbital scale.
function ripples(count){
  const p=[],i=[];
  for(const side of [-1,1])for(let j=0;j<2;j++){
    const k=p.length/3;
    for(let a=0;a<=7;a++){
      const t=a/7,x=.051+.041*Math.sqrt(t)+.020*j,z=.024-t*.126-j*.038;
      p.push(side*x,0,z,side*(x+.009*Math.sin(Math.PI*t)),0,z);
      const b=k+2*a;
      if(a)i.push(...(side===1?[b-2,b-1,b,b,b-1,b+1]:[b-1,b-2,b,b-1,b,b+1]));
    }
  }
  const geo=new BufferGeometry().setIndex(i);
  geo.setAttribute('position',new Float32BufferAttribute(p,3));
  const mat=new MeshBasicMaterial({color:0xc2f6ea,transparent:true,opacity:.55,depthWrite:false});
  const mesh=new InstancedMesh(geo,mat,count);mesh.frustumCulled=false;mesh.visible=false;
  mesh.name='Reed pool | wake';mesh.instanceMatrix.setUsage(DynamicDrawUsage);return mesh;
}

// Reuse the approved fox. Only deform the hocks below the belly, not the
// torso; load diagonal pairs in turn instead of sliding the statue along a path.
function vixen(material,shell){
  const root=new Group(),[body,tail,hinge]=shell.map(o=>o.isMesh?o.clone():o);
  body.geometry=body.geometry.clone();body.material=tail.material=material;
  tail.position.fromArray(hinge);root.add(body,tail);
  const p=body.geometry.attributes.position,feet=[];
  p.setUsage(DynamicDrawUsage);
  for(let k=0;k<p.count;k++){
    const y=p.getY(k),z=p.getZ(k);
    if(y<.15)feet.push([k,y,z,Math.sign(p.getX(k)*z),smooth(1-y/.15)]);
  }
  function walk(angle){
    const stride=Math.sin(angle),raise=angle===0?0:Math.cos(angle);
    for(const [k,y,z,sign,w] of feet){
      p.setXYZ(k,p.getX(k),y+w*.067*Math.max(0,sign*raise),z+w*sign*.115*stride);
    }
    p.needsUpdate=true;
  }
  return {root,body,tail,walk};
}

export function shoreLife(group,A,material,lane,candidates){
  const R=A.radius,lake=A.lake,pier=A.branch.read(A.branch.length);
  const across=lake.clone().cross(pier).normalize(),along=across.clone().cross(lake);
  const height=R+A.sample(lake).waterHeight;
  const basin=new Sphere(lake.clone().multiplyScalar(height),1.13);
  const z=new V(),x=new V(),basis=new Matrix4(),turn=new Quaternion(),bounds=new Sphere(),scale=new V(),at=new V();
  const members=[],ducks=[],foxes=[];
  let wake,active=false,sim=0;
  function register(data,id,kind,size,r){
    const a={...data,id,kind,size,r,n:new V(),carry:0,rush:0,state:'idle',lastTap:-Infinity,index:candidates.length,seasonal:true};
    a.root.name=id;a.root.visible=false;a.root.scale.setScalar(size);
    group.add(a.root);members.push(a);candidates.push(a);return a;
  }
  function init(){
    for(const [name,size] of [['hen',1],['duckling',.64],['drake',1.08]]){
      const a=register(mallard(material,name),'lake-'+name,'duck',size,.14*size);
      a.phase=ducks.length*tau/3;ducks.push(a);
    }
    wake=ripples(ducks.length);group.add(wake);
    const skin=fox();
    // The ravine and woodlot share no trails or contact circles with the old
    // forest pockets. Use the same slope, water, turnout and prop checks as deer.
    for(const [site,survey,name,size] of [['west',62,'woodlot',.332],['boathouse',50,'ravine',.294]]){
      const range=lane(A.nodes[site].n,.335,1.75,1.75,survey);
      if(!range)continue;
      const a=register(vixen(material,skin),name+'-fox','fox',size,.335);
      const sphere=new Sphere();
      for(const [i,n] of range.samples.entries())sphere.expandByPoint(n.clone().multiplyScalar(R+range.levels[i]));
      sphere.radius+=.51;
      Object.assign(a,{range,sphere,u:.04,heading:0,gait:0,phase:foxes.length*3.71,ready:false});
      foxes.push(a);
    }
    skin[0].geometry.dispose();
    if(!foxes.length)skin[1].geometry.dispose();
  }
  function prepare(){
    if(!wake)init();
    return members;
  }
  function visible(camera,frustum,sphere){
    if(!camera)return true;
    const eye=camera.position,inner=R-.45,outer=sphere.center.length()+sphere.radius;
    const horizon=Math.sqrt(Math.max(0,eye.lengthSq()-inner**2))+Math.sqrt(Math.max(0,outer**2-inner**2))+sphere.radius;
    return eye.distanceToSquared(sphere.center)<horizon*horizon&&frustum.intersectsSphere(sphere);
  }
  function pose(a){
    z.addScaledVector(a.n,-z.dot(a.n)).normalize();x.crossVectors(a.n,z).normalize();
    a.root.quaternion.setFromRotationMatrix(basis.makeBasis(x,a.n,z));
  }
  function swim(a,seconds,camera,frustum){
    const {root,head,body,phase}=a;
    // Confine the entire hull to the flat pool, with room for the pier.
    // A startled bird gains a little ground then drops back into formation.
    const age=sim-a.lastTap;
    // Ease back into the group more slowly than the baseline drift, so a
    // bird never glides backwards. Carry any unfinished surge across re-taps.
    const rush=a.rush=(a.carry+(1-a.carry)*smooth(age/.55))*smooth((3-age)/2.4);
    const beat=Math.sin(phase+seconds*1.12);
    const angle=seconds*.31+phase+.105*beat+.27*rush;
    const si=Math.sin(angle),co=Math.cos(angle);
    a.n.copy(lake).addScaledVector(along,(.38*si-.36)/R).addScaledVector(across,.31*co/R).normalize();
    root.position.copy(a.n).multiplyScalar(height);
    bounds.center.copy(root.position);bounds.radius=.22;
    root.visible=visible(camera,frustum,bounds);
    if(!root.visible)return;
    z.copy(along).multiplyScalar(.38*co).addScaledVector(across,-.31*si);
    pose(a);
    const flick=age<.72?Math.sin(age*4.36):0,dip=age<3?0:smooth((Math.cos(seconds*.49+phase)-.89)*10);
    a.state=age<.88?'startle':age<3?'scurry':dip>.1?'dabble':'paddle';
    const bob=.004*Math.sin(seconds*3+phase)+.012*flick;
    body.position.y=bob;head.position.y=.056+bob-.021*dip;
    head.rotation.set(.97*dip-.32*flick,.4*beat+.49*flick,.08*beat);
    body.rotation.x=.075*dip-.12*flick;
    if(!camera||camera.position.distanceToSquared(root.position)<14**2){
      scale.set(a.size,1,a.size*(1+.12*beat+.36*rush));
      at.copy(a.n).multiplyScalar(height+.006);
      wake.setMatrixAt(wake.count++,basis.compose(at,root.quaternion,scale));
    }
  }
  function prowl(a,delta,seconds,sun,dark,camera,frustum,storm){
    const {range,root,phase}=a,{samples,levels,step,span}=range;
    delta=Math.min(delta,.1);
    a.culled=!visible(camera,frustum,a.sphere);
    if(a.culled){root.visible=false;return;}
    const light=sun?.isVector3?samples[0].dot(sun):.65-(typeof dark==='function'?dark(samples[0]):dark??0);
    const twilight=smooth(1-Math.abs(light+.04)*2.2);
    const rate=.18+.82*twilight;
    const age=sim-a.lastTap,startled=a.startled=age<2.8;
    const intent=!startled&&a.intent,mode=intent?.mode;
    const sprint=mode==='chase'||mode==='bolt';
    const speed=(sprint?1.39:startled?1.05:mode==='track'?.61:.48)*delta/span;
    // Accumulate a local activity clock; a light change must not teleport
    // the fox to the other side of the clearing.
    if(!a.ready)a.clock=phase+seconds%31;
    if(!startled&&!intent)a.clock+=delta*rate*(1-.72*storm);
    const half=a.clock%8,run=smooth((half-3.8)/4.2);
    const target=startled?a.escape:intent?intent.u:Math.floor(a.clock/8)%2?1-run:run;
    if(!a.ready){a.u=target;a.ready=true;}
    const gap=target-a.u;
    if(Math.abs(gap)>.00001)a.facing=gap<0?Math.PI:0;
    a.heading+=((a.facing??0)-a.heading)*Math.min(1,delta*9);
    const moved=age<.18||Math.abs((a.facing??0)-a.heading)>.35?0:Math.max(-speed,Math.min(speed,gap));
    a.u+=moved;
    const f=a.u*(samples.length-1),j=Math.min(samples.length-2,Math.floor(f));
    a.n.copy(samples[j]).lerp(samples[j+1],f-j).normalize();
    const ground=R+levels[j]+(levels[j+1]-levels[j])*(f-j);
    root.position.copy(a.n).multiplyScalar(ground);
    bounds.center.copy(root.position);bounds.radius=.48;
    root.visible=visible(camera,frustum,bounds);
    if(!root.visible)return;
    z.copy(step);pose(a);root.quaternion.multiply(turn.setFromAxisAngle(Y,a.heading));
    const walking=Math.abs(moved)>delta*.001;
    a.state=mode||(age<.18?'listen':walking?startled?'bolt':'stalk':startled?'watch':'scent');
    a.gait+=Math.abs(moved)*span*26;
    const distant=camera&&camera.position.distanceToSquared(root.position)>15**2;
    if((walking||a.walking)&&!distant)a.walk(walking?a.gait:0);
    if(!distant)a.walking=walking;
    a.tail.rotation.y=(startled?.89:sprint?.24:.47)*Math.sin(seconds*2+phase);
    a.tail.rotation.x=.17*Math.sin(seconds*1.63+phase)+(startled?.23:sprint?-.17:0);
    root.scale.y=a.size*(1+(walking?.024*Math.sin(a.gait*2):.017*Math.sin(seconds*3.2+phase)));
  }
  function update(delta,seconds,season,camera,frustum,sun,dark,storm){
    const warm=season?.lab===true&&(season.name==='spring'||season.name==='summer'||season.name==='autumn');
    if(!warm&&!active)return;
    prepare();
    active=warm;sim+=delta;
    const open=warm&&Number.isFinite(season.waterIce)&&season.waterIce>=0&&season.waterIce<=.08;
    const seeLake=open&&visible(camera,frustum,basin);
    wake.count=0;
    for(const a of ducks){
      a.present=open&&(season.name!=='autumn'||a.id!=='lake-duckling');
      if(!a.present){a.lastTap=-Infinity;a.carry=a.rush=0;}
      if(a.present&&seeLake)swim(a,seconds,camera,frustum);
      else a.root.visible=false;
    }
    wake.visible=wake.count>0;if(wake.visible)wake.instanceMatrix.needsUpdate=true;
    for(const a of foxes){
      a.present=warm&&(season.name!=='autumn'||a.id!=='ravine-fox');
      if(a.present)prowl(a,delta,seconds,sun,dark,camera,frustum,storm);
      else {a.root.visible=false;a.lastTap=-Infinity;a.ready=false;}
    }
  }
  function tap(a){
    if(!a.present||!a.root.visible)return false;
    if(sim-a.lastTap<1.6)return true;
    a.carry=a.rush;a.lastTap=sim;
    if(a.kind==='fox'){a.escape=a.u<.5?.98:.02;a.startled=true;}
    return true;
  }
  function state(camera){
    return members.filter(a=>a.present).map(a=>{
      const point=a.root.position.clone().addScaledVector(a.n,a.size*(a.kind==='duck'?.037:.32));
      return {id:a.id,kind:a.kind,index:a.index,state:a.state,visible:a.root.visible,n:a.n.toArray(),
        point:point.toArray(),screen:camera?point.project(camera).toArray():null};
    });
  }
  function dispose(){if(wake){wake.dispose();wake.material.dispose();}}
  return {members,prepare,update,tap,state,dispose};
}
