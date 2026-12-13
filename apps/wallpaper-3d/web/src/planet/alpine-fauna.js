import {InstancedMesh,MeshBasicMaterial,BufferGeometry,Float32BufferAttribute,Group,MeshLambertMaterial,Vector3 as V,Matrix4,Quaternion,Frustum,Sphere} from 'three';
import {capacity,populate,forage,distantHerd} from './alpine-habitats.js';
import {createEncounters} from './alpine-encounters.js';
import {shoreLife} from './alpine-shore.js';
import {woodland} from './alpine-squirrels.js';
import {mountainHare} from './hare-coat.js';
import {reindeer} from './snow-wildlife.js';
import {roadside,villageSites} from './alpine-town-life.js';

const tau=Math.PI*2,Y=new V(0,1,0);
const sat=x=>Math.max(0,Math.min(1,x));
const ease=x=>sat(x)**2*(3-2*sat(x));
const wrap=(a,b)=>(a%b+b)%b;


// Reserve complete ranges, not just starting positions. A startled animal
// can use every point on its lane without a second world scan at runtime.
function nursery(A,L){
  const R=A.radius,sites=villageSites(A),reserved=[];
  const blocked=(n,r)=>L.obstacleClearance(n)<r+.027||
    sites.some(h=>n.distanceTo(h.n)*R<h.margin+r+.15||n.distanceTo(h.doorN)*R<.36+r)||
    reserved.some(other=>other.samples.some(p=>n.distanceToSquared(p)<((other.r+r+.08)/R)**2));
  return function lane(origin,r,length,seed,preferred){
    if(Array.isArray(preferred)){
      const [start,end]=preferred,span=A.metres(start,end);
      const count=Math.ceil(span/.043),samples=[],levels=[];
      for(let i=0;i<=count;i++){
        const n=start.clone().lerp(end,i/count).normalize();
        if(blocked(n,r)||A.nearPath(n)<.28+r||A.waterClearance(n)<r+.025)return null;
        samples.push(n);levels.push(A.height(n));
      }
      const corridor={r,samples,levels,span,step:end.clone().sub(start).normalize()};
      reserved.push(corridor);return corridor;
    }
    const u=origin.clone().cross(Y).normalize(),v=u.clone().cross(origin);
    const n=new V(),step=new V(),mid=new V(),q={};
    // Test a surveyed corridor first; a different terrain seed may need another.
    for(let trial=-1;trial<300;trial++){
      if(trial===preferred)continue;
      const j=trial===-1?preferred:trial;
      const angle=seed+2.399963*j,dir=seed+.49*j;
      const offset=.59+.246*Math.sqrt(j);
      mid.copy(origin).addScaledVector(u,offset*Math.cos(angle)/R).addScaledVector(v,offset*Math.sin(angle)/R).normalize();
      step.copy(u).multiplyScalar(Math.cos(dir)).addScaledVector(v,Math.sin(dir));
      const span=length*(j<62?1:j<126?.73:.48);
      const segments=Math.ceil(span/.044),samples=[],levels=[];
      for(let i=0;i<=segments;i++){
        n.copy(mid).addScaledVector(step,(i/segments-.5)*span/R).normalize();
        if(blocked(n,r))break;
        A.sample(n,q);
        if(q.pathDistance<.28+r||q.waterClearance<r+.025)break;
        const h=q.height;
        if(i&&Math.abs(h-levels.at(-1))>.009)break;
        samples.push(n.clone());levels.push(h);
      }
      if(samples.length!==segments+1)continue;
      // A contour can be level in the travel direction but too steep for
      // both feet to touch. Test the actual support width across the route.
      if(samples.some((p,i)=>{
        const cross=p.clone().cross(step).normalize();
        return [-1,1].some(sign=>Math.abs(A.height(n.copy(p).addScaledVector(cross,sign*.062/R).normalize())-levels[i])>.012);
      }))continue;
      const corridor={survey:j,r,samples,levels,span,step:step.clone()};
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
  group.name='Pasture and snowline';scene.add(group);
  const small=new MeshLambertMaterial({vertexColors:true});
  const lane=nursery(atlas,landscape);
  const woods=woodland(group,atlas,landscape,small);
  function add(id,kind,origin,r,length,phase,size,preferred,young=false){
    const range=lane(origin,r,length,phase,preferred);
    if(!range)return;
    const rig=kind==='deer'?reindeer(young,id==='pasture-stag'):mountainHare(small,young?'kit':'adult');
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
  const z=new V(),x=new V(),basis=new Matrix4(),yaw=new Quaternion(),frustum=new Frustum(),bounds=new Sphere();
  const contact=softContact(animals.length+capacity),stamp=new Matrix4(),scale=new V(),ground=new V();
  group.add(contact);
  let elapsed=0,sim=0;
  const groups=new Map(),visitorN=new V();
  function attach(a){
    const id=a.id.split('-')[0];
    if(!a.residence){a.seed=a.phase*221;a.patch=a.kind==='hare'?79:275;
      a.young=a.size<(a.kind==='hare'?.9:.33);a.tempo=.88+.04*a.phase;a.pulse=a.kind==='hare'?.21:.68;
      a.rank=groups.get(id)?.members.length??0;}
    if(!groups.has(id))groups.set(id,{id,members:[],blocked:false,until:0,next:-1});
    a.family=groups.get(id);a.family.members.push(a);
    a.wait=0;a.lookAt=-Infinity;a.lastTap=-Infinity;
  }
  for(const a of animals)attach(a);
  // Detect in world space, not screen space. A scout notices first and the
  // others follow a fraction later. Stay in refuge while a visitor lingers.
  function survey(family){
    const sphere=new Sphere();
    for(const a of family.members){
      const {samples,levels}=a.range;
      for(let i=0;i<samples.length;i++)sphere.expandByPoint(samples[i].clone().multiplyScalar(R+levels[i]));
    }
    sphere.radius+=1;family.sphere=sphere;
  }
  for(const family of groups.values())survey(family);
  function warn(family,source,leader){
    if(sim<family.next)return;
    family.next=sim+12;family.until=sim+6.5;
    for(const a of family.members){
      const {samples}=a.range;
      const to=source.distanceToSquared(samples[0])<source.distanceToSquared(samples.at(-1))?.97:.03;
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
  // A tap lands on a body, not on the patch of ground behind it. All
  // triangle tests run only on release. Ignore contact discs and hidden LODs.
  const candidates=[...animals,...woods.members],hits=[];
  const shore=shoreLife(group,atlas,small,lane,candidates);
  const residents=[],movers=[...animals],encounters=createEncounters(atlas,candidates);
  const distant=distantHerd(group,small);
  let release,seasonName;
  function register(rig,id,kind,range,r,phase,size){
    const {root}=rig;
    root.name=id;root.visible=false;root.scale.setScalar(size);group.add(root);
    const a={...rig,id,kind,range,r,phase,size,n:range.samples[0].clone(),index:candidates.length,
      state:'quiet',t:0,u:.5,from:.5,to:.5,dir:1,alarm:0,cooldown:0,gait:0,bin:-1,ready:false};
    candidates.push(a);movers.push(a);residents.push(a);attach(a);distant.bind(a);return a;
  }
  function setHabitats(name){
    if(seasonName===name)return;
    seasonName=name;
    if(name&&!release){
      release=populate(atlas,small,register);
      for(const family of groups.values())if(!family.sphere)survey(family);
    }
    const brood=name==='summer'?2:name==='spring'?1:0;
    for(const a of residents){
      a.enabled=!!name&&brood>=a.firstSeason;
      if(!a.enabled){
        a.root.visible=a.far=a.ready=false;
        a.wait=a.alarm=a.cooldown=0;a.lastTap=a.lookAt=-Infinity;
      }
    }
    for(const a of movers){a.family.blocked=false;a.family.until=0;}
  }
  function pick(raycaster){
    if(!group.visible)return null;
    let nearest=distant.pick(raycaster,hits);
    for(const [index,a] of candidates.entries()){
      if(!a.root.visible||a.model?.visible===false)continue;
      hits.length=0;
      raycaster.intersectObject(a.model??a.root,true,hits);
      const hit=hits.find(h=>h.object.visible);
      if(hit&&(!nearest||hit.distance<nearest.distance))nearest={distance:hit.distance,index};
    }
    return nearest;
  }
  function tapIndex(index){
    const a=candidates[index];
    if(!(a?.root.visible||a?.far)||!group.visible||a.model?.visible===false)return false;
    if(a.seasonal)return shore.tap(a);
    if(a.model)return woods.tap(a.n);
    // Physical threats still spook a herd. A fingertip only moves one animal.
    // Let a second touch of a different animal through straight away.
    if(sim-a.lastTap<.32)return true;
    a.lastTap=sim;
    if(a.wait>0||a.alarm<1.39){
      a.alarm=0;a.cooldown=0;
      alarm(a,a.u>.5?.03:.97,0);
    }
    let near=null,limit=(1.65/R)**2;
    for(const b of a.family.members){
      const d=b.n.distanceToSquared(a.n);
      if(b!==a&&b.root.visible&&d<limit&&!b.alarm){
        near=b;limit=d;
      }
    }
    if(near){
      near.lookAt=sim+.21+.04*near.phase;
      near.glance=Math.sign(visitorN.subVectors(a.n,near.n).applyQuaternion(yaw.copy(near.root.quaternion).invert()).x);
    }
    return true;
  }
  function tap(n){
    if(woods.tap(n))return true;
    let who=null,best=Infinity;
    for(const a of movers){
      if(!a.root.visible&&!a.far)continue;
      const d=n.distanceTo(a.n)*R;
      if(d<a.r+.16&&d<best){who=a;best=d;}
    }
    for(const a of shore.members){
      if(!a.root.visible)continue;
      const d=n.distanceTo(a.n)*R;
      if(d<a.r+.04&&d<best){who=a;best=d;}
    }
    if(!who)return false;
    return tapIndex(candidates.indexOf(who));
  }

  function update(dt,{seconds,weather,dark,camera,dogN,pack,people,owner,friendN,sun,season}={}){
    const delta=Math.max(0,Number.isFinite(dt)?dt:0);
    elapsed=Number.isFinite(seconds)?seconds:elapsed+delta;
    const storm=sat(weather?.snow??weather?.intensity??(weather==='storm'?1:0));
    if(camera)frustum.setFromProjectionMatrix(basis.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    sim+=delta;
    shore.update(delta,elapsed,season,camera,frustum,sun,dark,storm);
    setHabitats(season?.lab?season.name:null);
    woods.update(delta,elapsed,camera,frustum,dogN,people,dark,storm,sun);
    for(const family of groups.values()){
      const {sphere}=family;
      if(camera){
        const eye=camera.position,inner=R-.45,outer=sphere.center.length()+sphere.radius;
        const tangent=Math.sqrt(Math.max(0,eye.lengthSq()-inner*inner))+Math.sqrt(Math.max(0,outer*outer-inner*inner))+sphere.radius;
        family.culled=!frustum.intersectsSphere(sphere)||eye.distanceToSquared(sphere.center)>tangent*tangent;
      }else family.culled=false;
      if(family.culled){
        for(const a of family.members)a.root.visible=a.far=false;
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
      if(seasonName||family.members[0].residence)continue;
      const radius=family.id==='pasture'?1.85:1.06;
      let blocked=inspect(family,dogN,radius)||inspect(family,friendN,radius);
      if(!blocked&&people)for(const p of people)if(p.index!==-1&&inspect(family,p.actorN??p.n,radius+.37)){blocked=true;break;}
      if(!blocked&&owner?.visible&&owner.position?.lengthSq()>1)blocked=inspect(family,visitorN.copy(owner.position).normalize(),radius+.37);
      if(!blocked&&Array.isArray(pack))for(const p of pack)if(p.visible!==false&&inspect(family,p.n,2.16)){blocked=true;break;}
      family.blocked=blocked;
    }
    encounters.update(delta,{seconds:elapsed,dogN,friendN,owner,people,pack,season,sun,dark,storm});
    contact.count=0;
    distant.begin();
    for(const a of movers){
      if(a.enabled===false||a.family.culled)continue;
      a.far=false;
      const {range,root,kind,phase}=a,{step,samples,levels,span}=range;
      const hare=kind==='hare',bird=kind==='robin',insect=kind==='butterfly';
      const shade=sun?.isVector3?ease(.5-3*samples[0].dot(sun)):typeof dark==='function'?dark(a.ready?a.n:samples[0]):(dark??0);

      a.wait=Math.max(0,a.wait-delta);
      a.cooldown=Math.max(0,a.cooldown-delta);
      const herd=kind==='deer';
      const speed=hare?.68:.39;
      let target,half,rest,lift=0;
      if(seasonName)target=forage(a,elapsed,shade,storm);
      else{
        const walk=herd?7.9:span/speed;
        rest=herd?15:12+phase;
        const period=2*(walk+rest);
        const clock=wrap(elapsed+(herd?-phase*.65:phase*4),period);
        half=clock%(period/2);
        const progress=ease((half-rest)/walk);
        target=clock<period/2?progress:1-progress;
      }
      const intent=seasonName&&!a.alarm?a.intent:null;
      const running=intent?.mode==='flee'||intent?.mode==='bound';
      if(a.wait>0){
        target=a.u;a.state='startle';
      }else if(a.alarm>0){
        const f=3.2-a.alarm,run=ease((f-.19)/1.62);
        target=a.from+(a.to-a.from)*run;
        a.state=f<.19?'startle':f<1.81?(hare?'bound':'flee'):'watch';
        a.alarm=Math.max(0,a.alarm-delta);
      }else if(intent){
        target=running?intent.u:a.u;a.state=intent.mode;
      }else if(seasonName){
        // Current bout already selected by forage().
      }else if((a.family.blocked||sim<a.family.until)&&a.ready){
        target=a.u;a.state='watch';
      }else if((shade>.58||storm>.58)&&a.ready){
        target=a.u;a.state=hare?'crouch':'listen';
      }else a.state=half>=rest?(hare?'hop':'walk'):(hare?'listen':'graze');
      if(!seasonName&&herd&&a.state==='graze'&&Math.floor(wrap(elapsed/9,5))===a.family.members.indexOf(a))a.state='listen';
      const previous=a.u,limit=Math.min(delta,.1)*(a.alarm?2.2:running?(hare?1.23:1.75):seasonName?a.rate:speed*1.53)/span;
      if(seasonName&&a.ready){
        if(Math.abs(target-a.u)*span>.003)a.dir=target>a.u?1:-1;
        const angle=a.dir>0?0:Math.PI;
        a.t+=(angle-a.t)*Math.min(1,delta*10);
        if(!insect&&Math.abs(a.t-angle)>.4)target=previous;
      }
      a.u=a.ready?previous+Math.min(limit,Math.max(-limit,target-previous)):target;
      const moved=(a.u-previous)*span;
      const active=a.ready&&Math.abs(moved)>.002*delta;
      if(active){
        if(!seasonName)a.dir=Math.sign(moved);
        a.gait+=Math.abs(moved)*(hare?24:13);
        if(!a.alarm&&!intent)a.state=bird?'fly':insect?'drift':hare?'hop':'walk';
      }
      const f=a.u*(samples.length-1),i=Math.min(samples.length-2,Math.floor(f));
      a.n.copy(samples[i]).lerp(samples[i+1],f-i).normalize();
      a.ready=true;
      const h=levels[i]+(levels[i+1]-levels[i])*(f-i);
      const wave=Math.sin(elapsed*2.6+phase),stride=active?Math.abs(Math.sin(a.gait)) : 0;
      if(hare)lift+=stride*.071;
      if(bird){
        const fleeing=running||a.alarm>0;
        const height=fleeing&&active?.54:active?Math.max(.062,a.lift):0;
        a.altitude=(a.altitude??0)+(height-(a.altitude??0))*Math.min(1,delta*8);
        lift=a.altitude;
      }
      if(insect){
        const high=a.alarm>0?.63:a.state==='settle'||a.state==='bask'?.067:.23+.089*wave+.064*Math.sin(elapsed*1.23+phase);
        a.altitude=(a.altitude??high)+(high-(a.altitude??high))*Math.min(1,delta*5);
        lift=a.altitude;
      }
      root.position.copy(a.n).multiplyScalar(R+h+lift);
      if(camera){
        bounds.center.copy(root.position);bounds.radius=a.r*2;
        const inner=R-.45,eye=camera.position;
        const max=Math.sqrt(Math.max(0,eye.lengthSq()-inner*inner))+Math.sqrt(Math.max(0,(R+h+lift)**2-inner*inner))+bounds.radius;
        root.visible=eye.distanceToSquared(root.position)<max*max&&frustum.intersectsSphere(bounds);
      }else root.visible=true;
      if(!root.visible)continue;
      const distance2=camera?camera.position.distanceToSquared(root.position):0;
      if(insect&&distance2>17**2){root.visible=false;continue;}
      if(a.residence&&distance2>(herd?25:17)**2){
        a.far=true;root.visible=false;
        z.copy(step).addScaledVector(a.n,-step.dot(a.n)).normalize();
        x.crossVectors(a.n,z).normalize();
        root.quaternion.setFromRotationMatrix(basis.makeBasis(x,a.n,z)).multiply(yaw.setFromAxisAngle(Y,a.t));
        distant.place(a);continue;
      }
      const bin=distance2>15**2?Math.floor(elapsed*8):-1;
      if(bin<0&&!insect){
        const width=hare?.106:.34,depth=hare?.158:bird?.41:.65;
        scale.set(width,1,depth).multiplyScalar(a.size*(1-.64*lift));
        ground.copy(a.n).multiplyScalar(R+h+.009);
        contact.setMatrixAt(contact.count++,stamp.compose(ground,root.quaternion,scale));
      }
      if(bin>=0&&a.bin===bin){if(a.parts)distant.stampParts(a);continue;}
      a.bin=bin;
      z.copy(step).addScaledVector(a.n,-step.dot(a.n)).normalize();
      x.crossVectors(a.n,z).normalize();
      const heading=a.dir>0?0:Math.PI;
      if(!seasonName)a.t+=Math.min(1,delta*6)*(heading-a.t);
      root.quaternion.setFromRotationMatrix(basis.makeBasis(x,a.n,z)).multiply(yaw.setFromAxisAngle(Y,a.t));
      const glanceAge=sim-a.lookAt;
      const glance=!active&&!a.alarm&&glanceAge>0&&glanceAge<1.57
        ?ease(glanceAge/.34)*ease((1.57-glanceAge)/.65):0;
      if(insect){
        const settled=a.state==='settle'||a.state==='bask';
        const flap=settled?.38+.19*wave:.49+.74*Math.sin(elapsed*(14+2*a.tempo)+phase);
        root.children[0].rotation.z=flap;root.children[1].rotation.z=-flap;
        root.rotateY(.39*Math.sin(elapsed*2.2+phase));root.rotateX(.24*wave);
      }else if(bird){
        const wings=ease(lift/.095),angle=wings*(.17+.83*Math.sin(elapsed*23+phase));
        for(let j=1;j<3;j++){
          const sign=j===1?1:-1,wing=root.children[j];
          wing.rotation.set(0,-1.27*sign*wings,sign*angle,'ZXY');
        }
        const peck=a.state==='peck'?ease((Math.sin(elapsed*7+phase)-.4)*2):0;
        root.rotateX(.67*peck+.056*wave-.09*wings);
        root.rotateY((1-wings)*(a.state==='roost'?.08:.52)*Math.sin(1.41*elapsed+phase));
      }else if(hare){
        a.head.rotation.x=a.state==='crouch'?.54:a.state==='nibble'?.47+.24*Math.sin(7*elapsed+phase):active?.16*wave:-.16+.09*wave;
        a.head.rotation.y=active?0:.62*Math.sin(elapsed*.81+phase);
        root.scale.y=a.size*(a.state==='crouch'?.73:1-.14*stride);
      }else{
        const pitch=a.state==='graze'?(1.87+.12*wave)*(1-.72*glance):active?.31+.09*stride:-.08;
        a.head.rotation.x+=(pitch-a.head.rotation.x)*Math.min(1,delta*6);
        a.head.rotation.y=active?0:.28*Math.sin(elapsed*.76+phase);
        if(active||a.wasMoving)root.userData.gait(a.gait,active?(a.alarm||running?.96:.46):0);
        a.wasMoving=active;
      }
      if(glance&&a.head)a.head.rotation.y+=(.43*a.glance-a.head.rotation.y)*glance;
      if(a.parts)distant.stampParts(a);
    }
    distant.flush();
    contact.visible=contact.count>0;
    if(contact.visible)contact.instanceMatrix.needsUpdate=true;
  }
  // Proof readout only. Screen values are normalized portrait coordinates
  // after camera projection. Ground occlusion is still resolved by depth.
  function worldState(camera){
    const actors=[],byHabitat={};
    let total=0,visible=0,active=0;
    for(const [index,a] of candidates.entries()){
      const kind=a.kind??'squirrel',id=a.id??'cache-'+a.s;
      const habitat=a.family?.id??id.split('-')[0];
      const enabled=a.enabled!==false&&a.present!==false;
      const n=a.n.lengthSq()>.95?a.n:a.range?.samples[0]??atlas.lake;
      const height=kind==='deer'?.66:kind==='hare'?.086:kind==='duck'?.037:kind==='butterfly'?0:.32;
      const p=a.model?a.model.getWorldPosition(new V()):a.root.position.clone().addScaledVector(n,height*a.size);
      if(camera)p.project(camera);
      const shown=!!(enabled&&(a.root.visible||a.far)&&a.model?.visible!==false&&group.visible&&
        (!camera||(Math.abs(p.x)<=1&&Math.abs(p.y)<=1&&Math.abs(p.z)<=1)));
      const activity=a.state;
      if(enabled){
        total++;byHabitat[habitat]=(byHabitat[habitat]??0)+1;
        if(shown){visible++;if(!['roost','settle','listen','watch','crouch','shelter'].includes(activity))active++;}
      }
      actors.push({index,id,kind,habitat,activity,role:a.role,enabled,visible:shown,n:n.toArray(),
        screen:shown&&camera?[(1+p.x)*.5,(1-p.y)*.5]:null,far:!!a.far,intent:a.intent?.mode,source:a.intent?.source?.kind});
    }
    return {actors,total,visible,active,byHabitat};
  }
  function dispose(){
    release?.();distant.dispose();shore.dispose();contact.dispose();contact.material.dispose();
    const meshes=new Set();
    group.traverse(o=>{if(o.geometry)meshes.add(o.geometry);});
    for(const g of meshes)g.dispose();
    small.dispose();group.removeFromParent();
  }
  update(0);return {group,animals,residents,worldState,encounters,get sighting(){return encounters.sighting;},
    get humanSighting(){return encounters.humanSighting;},squirrels:woods.members,seasonal:shore.members,seasonalState:shore.state,pick,tapIndex,tap,update,dispose};
}
