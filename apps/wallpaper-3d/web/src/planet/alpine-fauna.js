import {InstancedMesh,MeshBasicMaterial,BufferGeometry,Float32BufferAttribute,Group,MeshLambertMaterial,Vector3 as V,Matrix4,Quaternion,Frustum,Sphere} from 'three';
import {woodland} from './alpine-squirrels.js';
import {Facets} from './winter-mesh.js';
import {reindeer} from './snow-wildlife.js';
import {roadside,villageSites} from './alpine-town-life.js';

const tau=Math.PI*2,Y=new V(0,1,0);
const sat=x=>Math.max(0,Math.min(1,x));
const ease=x=>sat(x)**2*(3-2*sat(x));
const wrap=(a,b)=>(a%b+b)%b;

// One body and one moving part per small creature. The winter hare wears
// a blue shadow coat, tawny eye rims, huge hind feet and black ear tips.
function snowHare(material){
  const root=new Group(),b=new Facets(),mask=new Facets();
  b.ball(0xd1dcdf,0,.079,-.022,.14,.15,.207);
  b.chip(0xf7f7ea,0,.095,-.125,.061,.059,.068);
  for(const s of [-1,1]){
    b.ball(0xafbfc8,s*.042,.071,-.05,.071,.128,.116);
    b.chip(0xe3e9ed,s*.053,.021,-.019,.052,.042,.117);
    b.chip(0xf9f8eb,s*.03,.034,.061,.032,.073,.049);
    const rot=[-.28,0,-.19*s];
    mask.ball(0xdfe9ef,s*.029,.081,-.015,.035,.134,.041,rot);
    mask.chip(0x323542,s*.041,.136,-.031,.027,.042,.028,rot);
    mask.chip(0xbf9580,s*.029,.071,.002,.017,.087,.016,rot);
    mask.chip(0x2c2330,s*.044,.012,.029,.018,.021,.019);
    mask.chip(0xfffbec,s*.014,-.013,.056,.041,.039,.038);
  }
  mask.ball(0xecf1ee,0,0,0,.103,.098,.113);
  mask.chip(0x694d57,0,-.002,.072,.019,.016,.018);
  b.mesh(root,'Blue winter coat',material);
  const head=mask.mesh(root,'Listening ears',material);head.position.set(0,.123,.063);
  return {root,head};
}

// Ruddy shelducks use the tarn and sheltered outlet. The folded wing's
// cream panel unfolds with a dark flight-feather edge during takeoff.
function shelduck(material,female){
  const root=new Group(),b=new Facets(),w=new Facets(),russet=female?0xbb6831:0xd77e33;
  b.ball(russet,0,.047,-.012,.13,.119,.217,[-.09,0,0]);
  b.chip(0x233442,0,.063,-.105,.083,.041,.086,[.26,0,0]);
  b.ball(0xdaa461,0,.103,.054,.07,.113,.067,[.26,0,0]);
  b.ball(female?0xf6dfb6:0xf0c58a,0,.147,.073,.088,.087,.097);
  b.chip(0x243344,0,.138,.127,.044,.022,.065);
  for(const s of [-1,1]){
    b.chip(0x25242d,s*.037,.154,.091,.013,.014,.014);
    b.chip(0x40615c,s*.053,.065,-.036,.028,.061,.131);
    b.chip(0xe8e3cc,s*.054,.081,-.011,.03,.045,.093);
    w.chip(0xefe6d3,s*.093,0,0,.16,.033,.093);
    w.chip(0x2d4147,s*.174,.006,-.021,.105,.025,.084);
  }
  b.mesh(root,'Ruddy shelduck',material);
  const wings=w.mesh(root,'Pied flight feathers',material);wings.position.set(0,.075,-.021);
  return {root,wings};
}

// Reserve complete ranges, not just starting positions. A startled animal
// can use every point on its lane without a second world scan at runtime.
function nursery(A,L){
  const R=A.radius,sites=villageSites(A),reserved=[];
  const blocked=(n,r)=>L.obstacleClearance(n)<r+.027||
    sites.some(h=>n.distanceTo(h.n)*R<h.margin+r+.15||n.distanceTo(h.doorN)*R<.36+r)||
    reserved.some(other=>other.samples.some(p=>n.distanceToSquared(p)<((other.r+r+.08)/R)**2));
  return function lane(origin,r,length,seed,water,preferred){
    if(Array.isArray(preferred)){
      const [start,end]=preferred,span=A.metres(start,end);
      const count=Math.ceil(span/.043),samples=[],levels=[];
      for(let i=0;i<=count;i++){
        const n=start.clone().lerp(end,i/count).normalize();
        if(blocked(n,r)||A.nearPath(n)<.28+r||A.waterClearance(n)<r+.025)return null;
        samples.push(n);levels.push(A.height(n));
      }
      const corridor={r,samples,levels,span,step:end.clone().sub(start).normalize(),water};
      reserved.push(corridor);return corridor;
    }
    const u=origin.clone().cross(Y).normalize(),v=u.clone().cross(origin);
    const n=new V(),step=new V(),mid=new V(),q={};
    // Test a surveyed corridor first; a different terrain seed may need another.
    for(let trial=-1;trial<300;trial++){
      if(trial===preferred)continue;
      const j=trial===-1?preferred:trial;
      const angle=seed+2.399963*j,dir=seed+.49*j;
      const offset=water?.058*Math.sqrt(j):.59+.246*Math.sqrt(j);
      mid.copy(origin).addScaledVector(u,offset*Math.cos(angle)/R).addScaledVector(v,offset*Math.sin(angle)/R).normalize();
      step.copy(u).multiplyScalar(Math.cos(dir)).addScaledVector(v,Math.sin(dir));
      const span=length*(j<62?1:j<126?.73:.48);
      const segments=Math.ceil(span/.044),samples=[],levels=[];
      for(let i=0;i<=segments;i++){
        n.copy(mid).addScaledVector(step,(i/segments-.5)*span/R).normalize();
        if(blocked(n,r))break;
        A.sample(n,q);
        if(q.pathDistance<.28+r||(water?q.waterClearance>-.115:q.waterClearance<r+.025))break;
        const h=water?q.waterHeight:q.height;
        if(i&&Math.abs(h-levels.at(-1))>.009)break;
        samples.push(n.clone());levels.push(h);
      }
      if(samples.length!==segments+1)continue;
      // A contour can be level in the travel direction but too steep for
      // both feet to touch. Test the actual support width across the route.
      if(!water&&samples.some((p,i)=>{
        const cross=p.clone().cross(step).normalize();
        return [-1,1].some(sign=>Math.abs(A.height(n.copy(p).addScaledVector(cross,sign*.062/R).normalize())-levels[i])>.012);
      }))continue;
      const corridor={survey:j,r,samples,levels,span,step:step.clone(),water};
      reserved.push(corridor);return corridor;
    }
    return null;
  };
}

function softContact(count){
  const positions=[0,0,0],colors=[.043,.054,.093,.33],indices=[];
  for(let i=0;i<12;i++){
    positions.push(Math.cos(i*tau/12),0,Math.sin(i*tau/12));
    colors.push(.043,.054,.093,0);indices.push(0,1+(i+1)%12,1+i);
  }
  const shape=new BufferGeometry().setIndex(indices);
  shape.setAttribute("position",new Float32BufferAttribute(positions,3));
  shape.setAttribute("color",new Float32BufferAttribute(colors,4));
  const material=new MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  const mesh=new InstancedMesh(shape,material,count);
  mesh.name="Soft hoof, paw and wake contact";mesh.frustumCulled=false;
  return mesh;
}

export function createAlpineFauna(scene,atlas,landscape,scenery=landscape){
  const group=new Group(),animals=[],R=atlas.radius;
  group.name='Pasture, snowline and lake';scene.add(group);
  const small=new MeshLambertMaterial({vertexColors:true});
  const lane=nursery(atlas,landscape);
  const woods=woodland(group,atlas,landscape,small);
  function add(id,kind,origin,r,length,phase,size,preferred,young=false){
    const range=lane(origin,r,length,phase,kind==='duck',preferred);
    if(!range)return;
    const rig=kind==='deer'?reindeer(young,id==='pasture-stag'):kind==='hare'?snowHare(small):shelduck(small,young);
    rig.root.name=id;rig.root.scale.setScalar(size);group.add(rig.root);
    animals.push({...rig,id,kind,range,r,phase,size,n:new V(),state:'quiet',t:0,u:.5,from:.5,to:.5,
      dir:1,alarm:0,cooldown:0,gait:0,bin:-1,ready:false});
  }
  const {pasture,lookout}=atlas.nodes;
  // Five parallel meadow strips. The near end looks out across the track;
  // the far end is safe cover. No second group stationed beside the cottage.
  const strip=(s,a,b)=>[a,b].map(d=>roadside(atlas,'loop',s,-d));
  add('pasture-stag','deer',pasture.n,.49,0,.61,.414,strip(68.46,1.10,3.5));
  add('pasture-fawn','deer',pasture.n,.35,0,1.24,.296,strip(69.55,1.45,3.6),true);
  add('pasture-doe','deer',pasture.n,.45,0,2.19,.372,strip(70.60,1.15,3.55));
  add('pasture-calf','deer',pasture.n,.34,0,3.46,.282,strip(71.82,2.05,3.45),true);
  add('pasture-sentinel','deer',pasture.n,.45,0,4.37,.375,strip(73.02,1.37,2.87));
  add('saddle-hare','hare',lookout.n,.19,1.46,3.75,1,262);
  add('scree-leveret','hare',lookout.n,.162,1.25,5.12,.81,181,true);
  add('saddle-kit','hare',lookout.n,.151,0,1.19,.79,[atlas.toN([78.5,46.8]),atlas.toN([74.8,47])],true);
  add('scree-hare','hare',lookout.n,.19,0,2.08,1,[atlas.toN([38.1,58.6]),atlas.toN([39.9,59.6])]);
  add('lake-drake','duck',atlas.lake,.217,.84,3.32,1,0);
  add('lake-hen','duck',atlas.lake,.192,.71,.97,.89,126,true);
  add('tarn-duck','duck',atlas.pond,.169,.36,2.77,.75,0,true);
  const z=new V(),x=new V(),basis=new Matrix4(),yaw=new Quaternion(),frustum=new Frustum(),bounds=new Sphere();
  const contact=softContact(animals.length),stamp=new Matrix4(),scale=new V(),ground=new V();
  group.add(contact);
  let elapsed=0,sim=0;
  const groups=new Map(),visitorN=new V();
  for(const a of animals){
    const id=a.id.split('-')[0];
    if(!groups.has(id))groups.set(id,{id,members:[],blocked:false,until:0,next:-1});
    a.family=groups.get(id);a.family.members.push(a);
    a.wait=0;
  }
  // Detect in world space, not screen space. A scout notices first and the
  // others follow a fraction later. Stay in refuge while a visitor lingers.
  for(const family of groups.values()){
    const sphere=new Sphere();
    for(const a of family.members){
      const {samples,levels}=a.range;
      for(let i=0;i<samples.length;i++)sphere.expandByPoint(samples[i].clone().multiplyScalar(R+levels[i]));
    }
    sphere.radius+=1;family.sphere=sphere;
  }
  function warn(family,source,leader){
    if(sim<family.next)return;
    family.next=sim+12;family.until=sim+6.5;
    for(const a of family.members){
      const {samples}=a.range;
      const to=source?(source.distanceToSquared(samples[0])<source.distanceToSquared(samples.at(-1))?.97:.03)
        :(a.kind==='deer'?.97:a.u>.5?.03:.97);
      alarm(a,to,a===leader?0:.12+.075*a.phase);
    }
  }
  function inspect(family,visitor,radius){
    if(!visitor)return false;
    const n=visitor.isVector3?visitor:Array.isArray(visitor)?visitorN.fromArray(visitor):null;
    if(!n)return false;
    for(const a of family.members){
      const points=a.range.samples;
      const limit=((radius+a.r)/R)**2;
      if(n.distanceToSquared(a.n)<limit||n.distanceToSquared(points[0])<limit||n.distanceToSquared(points.at(-1))<limit){
        if(!family.blocked)warn(family,n,a);
        return true;
      }
    }
    return false;
  }
  function alarm(a,to,delay){
    if(a.alarm>0||a.cooldown>0)return;
    a.alarm=3.2;a.cooldown=10;a.from=a.u;a.to=to;a.wait=delay;
  }
  function tap(n){
    if(woods.tap(n))return true;
    let who=null,best=Infinity;
    for(const a of animals){
      const d=n.distanceTo(a.n)*R;
      if(d<a.r+.16&&d<best){who=a;best=d;}
    }
    if(!who)return false;
    warn(who.family,null,who);return true;
  }

  function update(dt,{seconds,weather,dark,camera,dogN,pack,people,owner,friendN,sun}={}){
    const delta=Math.max(0,Number.isFinite(dt)?dt:0);
    elapsed=Number.isFinite(seconds)?seconds:elapsed+delta;
    const storm=sat(weather?.snow??weather?.intensity??(weather==='storm'?1:0));
    if(camera)frustum.setFromProjectionMatrix(basis.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    sim+=delta;
    woods.update(delta,elapsed,camera,frustum,dogN,people,dark,storm,sun);
    for(const family of groups.values()){
      const {sphere}=family;
      if(camera){
        const eye=camera.position,inner=R-.45,outer=sphere.center.length()+sphere.radius;
        const tangent=Math.sqrt(Math.max(0,eye.lengthSq()-inner*inner))+Math.sqrt(Math.max(0,outer*outer-inner*inner))+sphere.radius;
        family.culled=!frustum.intersectsSphere(sphere)||eye.distanceToSquared(sphere.center)>tangent*tangent;
      }else family.culled=false;
      if(family.culled){
        for(const a of family.members)a.root.visible=false;
        family.hidden=(family.hidden??0)+delta;
        continue;
      }
      if(family.hidden){
        for(const a of family.members){
          a.cooldown=Math.max(0,a.cooldown-family.hidden);
          a.alarm=Math.max(0,a.alarm-family.hidden);
          a.wait=Math.max(0,a.wait-family.hidden);
          if(family.hidden>1)a.ready=false;
        }
        family.hidden=0;family.blocked=false;
      }
      const radius=family.id==='pasture'?1.85:1.06;
      let blocked=inspect(family,dogN,radius)||inspect(family,friendN,radius);
      if(!blocked&&people)for(const p of people)if(p.index!==-1&&inspect(family,p.actorN??p.n,radius+.37)){blocked=true;break;}
      if(!blocked&&owner?.visible&&owner.position?.lengthSq()>1)blocked=inspect(family,visitorN.copy(owner.position).normalize(),radius+.37);
      if(!blocked&&Array.isArray(pack))for(const p of pack)if(p.visible!==false&&inspect(family,p.n,2.16)){blocked=true;break;}
      family.blocked=blocked;
    }
    contact.count=0;
    for(const a of animals){
      if(a.family.culled)continue;
      const {range,root,kind,phase}=a,{step,samples,levels,span}=range;
      const duck=kind==='duck',hare=kind==='hare';
      const shade=sun?.isVector3?ease(.5-3*samples[0].dot(sun)):typeof dark==='function'?dark(a.ready?a.n:samples[0]):(dark??0);
      const quiet=shade>.58||storm>.58;
      a.wait=Math.max(0,a.wait-delta);
      a.cooldown=Math.max(0,a.cooldown-delta);
      const herd=kind==='deer';
      const speed=duck?.29:hare?.68:.39;
      const walk=herd?7.9:span/speed,rest=herd?15:(duck?4:12)+phase;
      const period=2*(walk+rest);
      const clock=wrap(elapsed+(herd?-phase*.65:phase*4),period);
      const outward=clock<period/2,half=clock%(period/2);
      let progress=ease((half-rest)/walk),target=outward?progress:1-progress;
      let lift=0;
      if(a.wait>0){
        target=a.u;a.state='startle';
      }else if(a.alarm>0){
        const f=3.2-a.alarm,run=ease((f-.19)/1.62);
        target=a.from+(a.to-a.from)*run;
        a.state=f<.19?'startle':f<1.81?(duck?'flush':hare?'bound':'flee'):'watch';
        if(duck)lift=.31*Math.sin(run*Math.PI);
        a.alarm=Math.max(0,a.alarm-delta);
      }else if((a.family.blocked||sim<a.family.until)&&a.ready){
        target=a.u;a.state='watch';
      }else if(quiet&&a.ready){
        target=a.u;a.state=duck?'tuck':hare?'crouch':'listen';
      }else a.state=half>=rest?(duck?'paddle':hare?'hop':'walk'):(duck?'dabble':hare?'listen':'graze');
      if(herd&&a.state==='graze'&&Math.floor(wrap(elapsed/9,5))===a.family.members.indexOf(a))a.state='listen';
      const previous=a.u,limit=delta*(a.alarm?2.2:speed*1.53)/span;
      a.u=a.ready?previous+Math.min(limit,Math.max(-limit,target-previous)):target;
      const moved=(a.u-previous)*span;
      const active=a.ready&&Math.abs(moved)>.002*delta;
      if(active){
        a.dir=Math.sign(moved);a.gait+=Math.abs(moved)*(hare?24:13);
        if(!a.alarm)a.state=duck?'paddle':hare?'hop':'walk';
      }
      const f=a.u*(samples.length-1),i=Math.min(samples.length-2,Math.floor(f));
      a.n.copy(samples[i]).lerp(samples[i+1],f-i).normalize();
      a.ready=true;
      const h=levels[i]+(levels[i+1]-levels[i])*(f-i);
      const wave=Math.sin(elapsed*2.6+phase),stride=active?Math.abs(Math.sin(a.gait)) : 0;
      if(hare)lift+=stride*.071;
      if(duck)lift+=.004*wave;
      root.position.copy(a.n).multiplyScalar(R+h+lift);
      if(camera){
        bounds.center.copy(root.position);bounds.radius=a.r*2;
        const inner=R-.45,eye=camera.position;
        const max=Math.sqrt(Math.max(0,eye.lengthSq()-inner*inner))+Math.sqrt(Math.max(0,(R+h+lift)**2-inner*inner))+bounds.radius;
        root.visible=eye.distanceToSquared(root.position)<max*max&&frustum.intersectsSphere(bounds);
      }else root.visible=true;
      if(!root.visible)continue;
      const bin=camera&&camera.position.distanceToSquared(root.position)>15**2?Math.floor(elapsed*5):-1;
      if(bin<0){
        const width=duck?.094:hare?.106:.34,depth=duck?.157:hare?.158:.65;
        scale.set(width,1,depth).multiplyScalar(a.size*(1-.64*lift));
        ground.copy(a.n).multiplyScalar(R+h+(duck?.004:.009));
        contact.setMatrixAt(contact.count++,stamp.compose(ground,root.quaternion,scale));
      }
      if(bin>=0&&a.bin===bin)continue;
      a.bin=bin;
      z.copy(step).addScaledVector(a.n,-step.dot(a.n)).normalize();
      x.crossVectors(a.n,z).normalize();
      const heading=a.dir>0?0:Math.PI;
      a.t+=Math.min(1,delta*6)*(heading-a.t);
      root.quaternion.setFromRotationMatrix(basis.makeBasis(x,a.n,z)).multiply(yaw.setFromAxisAngle(Y,a.t));
      if(duck){
        a.wings.visible=a.state==='flush';
        a.wings.scale.y=1+3*Math.abs(wave);a.wings.rotation.z=.39*Math.sin(elapsed*23);
        root.rotateX(a.state==='dabble'?.48*ease((wave-.18)*2):a.state==='tuck'?.14:0);
      }else if(hare){
        a.head.rotation.x=a.state==='crouch'?.54:active?.16*wave:-.16+.09*wave;
        a.head.rotation.y=active?0:.62*Math.sin(elapsed*.81+phase);
        root.scale.y=a.size*(a.state==='crouch'?.73:1-.14*stride);
      }else{
        const pitch=a.state==='graze'?1.87+.12*wave:active?.31+.09*stride:-.08;
        a.head.rotation.x+=(pitch-a.head.rotation.x)*Math.min(1,delta*6);
        a.head.rotation.y=active?0:.28*Math.sin(elapsed*.76+phase);
        if(active||a.wasMoving)root.userData.gait(a.gait,active?(a.alarm?.96:.46):0);
        a.wasMoving=active;
      }
    }
    contact.visible=contact.count>0;
    if(contact.visible)contact.instanceMatrix.needsUpdate=true;
  }
  function dispose(){
    contact.dispose();contact.material.dispose();
    const meshes=new Set();
    group.traverse(o=>{if(o.geometry)meshes.add(o.geometry);});
    for(const g of meshes)g.dispose();
    small.dispose();group.removeFromParent();
  }
  update(0);return {group,animals,squirrels:woods.members,tap,update,dispose};
}
