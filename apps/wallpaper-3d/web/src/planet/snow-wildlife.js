import {placeSkyDisc,skySize,skyOrbit} from './sky-window.js';
import * as T from 'three';
import {forestGuests} from './snow-visitors.js';
import {wildlifePulse} from './world-rhythm.js';
import {RADIUS as LEGACY_RADIUS} from './sphere-map.js';

// The wildlife is designed for a 400px portrait: clear silhouettes at 10–55px,
// russet coats against snow, and a small number of moving solid paper pieces.
// Each articulated section is one draw, regardless of how many folds it has.
const V=T.Vector3, PI=Math.PI, clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
const card=new T.MeshLambertMaterial({vertexColors:true,flatShading:false,side:T.DoubleSide});
const palette=new Map();
const ink=hex=>{
 if(!palette.has(hex))palette.set(hex,new T.Color(hex));
 return palette.get(hex);
};
export function paper(label){
 const p=[],colors=[];
 function tri(a,b,c,color){
  const k=ink(color);p.push(...a,...b,...c);
  for(let i=0;i<3;i++)colors.push(k.r,k.g,k.b);
 }
 // A tapered sleeve between two points, used for jointed legs, horns and folded ears.
 function stem(a,b,r,R,color,faces=5,thin=1){
  const axis=new V().subVectors(new V(...b),new V(...a)).normalize();
  const u=new V().crossVectors(axis,Math.abs(axis.x)<.9?new V(1,0,0):new V(0,1,0)).normalize();
  const v=new V().crossVectors(axis,u);
  function ring(c,r){
   return Array.from({length:faces},(_,i)=>{
    const w=i*2*PI/faces;
    return new V(...c).addScaledVector(u,r*Math.cos(w)).addScaledVector(v,r*Math.sin(w)*thin).toArray();
   });
  }
  const A=ring(a,r),B=ring(b,R);
  for(let i=0;i<faces;i++){
   const j=(i+1)%faces;
   if(r)tri(A[i],A[j],B[i],color);
   if(R)tri(B[i],A[j],B[j],color);
   if(r&&i>0&&i<faces-1)tri(A[0],A[j],A[i],color);
   if(R&&i>0&&i<faces-1)tri(B[0],B[i],B[j],color);
  }
 }
 // Longitudinal cross sections: [z, centreY, halfWidth, halfHeight, centreX].
 function loft(rings,top,belly=top,count=7){
  let prev=null;
  for(const [z,y,w,h,x=0] of rings){
   const ring=Array.from({length:count},(_,i)=>[x+w*Math.sin(i*2*PI/count),y+h*Math.cos(i*2*PI/count),z]);
   if(prev)for(let i=0;i<count;i++){
    const j=(i+1)%count,c=(Math.cos((i+.5)*2*PI/count)<-.48)?belly:top;
    tri(prev[i],ring[i],prev[j],c);tri(prev[j],ring[i],ring[j],c);
   }
   prev=ring;
  }
 }
 function gem(c,w,h,d,color){
  const [x,y,z]=c;
  const U=[x,y+h,z],D=[x,y-h,z],equator=[[x+w,y,z],[x,y,z+d],[x-w,y,z],[x,y,z-d]];
  for(let i=0;i<4;i++){const j=(i+1)%4;tri(U,equator[j],equator[i],color);tri(D,equator[i],equator[j],color);}
 }
 function finish(){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();geo.computeBoundingSphere();
  const m=new T.Mesh(geo,card);m.name=label;return m;
 }
 return {tri,stem,loft,gem,finish,count:()=>p.length/3};
}
const cream='#fff0ce',dark='#34252b',cocoa='#714029';
export function reindeer(calf,antlers=!calf){
 const root=new T.Group(), body=paper('Winter coat and folded hooves'), neck=paper('Muzzle, ears and branching antlers');
 const coat=calf?'#c67843':'#9a5130', thigh=calf?'#ac6033':'#87442c';
 const limbs=[];root.name=calf?'Fawn':'Stag on the snowbank';
 body.loft([[-.53,.74,0,0],[-.42,.74,.19,.22],[-.18,.73,.22,.25],[.13,.73,.20,.22],[.32,.75,.22,.25],[.48,.79,.13,.16],[.51,.80,0,0]],coat,'#e1b179',8);
 body.stem([0,.81,-.44],[0,.66,-.62],.09,.01,cream,5);
 for(const k of [-1,1]){
  const x=k*.13;
  // One near forehoof is planted further forward; rear hocks bend backwards.
  for(const [z,elbow,heel,y] of [[.30,.29+k*.04,.28+k*.075,.38],[-.34,-.26+k*.05,-.43+k*.05,.47]]){
   const start=body.count();body.stem([x,.75,z],[x,.442,elbow],z>0?.088:.119,.052,thigh);
   body.stem([x,.46,elbow],[x,.245,heel],.063,.034,cocoa);
   body.stem([x,.26,heel],[x,.047,heel+.038],.034,.026,dark);
   body.stem([x,.068,heel+.038],[x,.006,heel+.065],.034,.047,dark);limbs.push({start,end:body.count(),k,z});
  }
  if(calf)for(const [z,y] of [[-.32,.8],[-.15,.75],[-.04,.84],[.08,.76]])body.gem([.20*k,y,z],.02,.036,.05,cream);
 }
 // Entire neck rotates from the withers, not the face in isolation.
 neck.stem([0,-.014,-.044],[0,.46,.194],.181,.11,coat,7);
 neck.stem([0,-.063,.064],[0,.375,.247],.144,.072,cream,6);
 neck.loft([[.045,.442,0,0],[.145,.471,.137,.15],[.269,.442,.115,.124],[.435,.378,.073,.059],[.475,.375,0,0]],coat,cream,7);
 neck.gem([0,.40,.439],.073,.056,.068,dark);
 for(const k of [-1,1]){
  const pt=(x,y,z)=>[k*x,y,z];
  neck.stem(pt(.078,.53,.15),pt(.289,.70,.095),.069,0,coat,5,.82);
  neck.tri(pt(.10,.56,.213),pt(.15,.55,.215),pt(.25,.669,.13),'#edb27a');
  neck.gem(pt(.122,.477,.25),.027,.032,.029,dark);
  if(antlers){
   const horn='#623623',tip='#d58d53';
   neck.stem(pt(.076,.554,.20),pt(.176,.764,.145),.041,.032,horn);
   neck.stem(pt(.17,.75,.15),pt(.30,.83,-.055),.034,.02,horn);
   neck.stem(pt(.29,.824,-.05),pt(.37,.99,-.107),.024,0,tip);
   neck.stem(pt(.175,.742,.155),pt(.20,.919,.215),.03,0,horn);
   neck.stem(pt(.23,.791,.052),pt(.27,.966,.039),.028,0,tip);
   neck.stem(pt(.11,.638,.177),pt(.112,.752,.30),.023,0,horn);
  }
 }
 const head=neck.finish();head.rotation.order="YXZ";head.scale.set(1,1.32,1.19);head.position.set(0,.814,.298);const jacket=body.finish();root.add(jacket,head);
 // Four separate articulated ranges in the original single body buffer.
 // Upper legs rotate around the shoulder/hip; hocks tuck while in flight.
 const pos=jacket.geometry.attributes.position,base=pos.array.slice();
 root.userData.gait=(phase,gain)=>{
   for(const {start,end,k,z} of limbs){
     const fore=z>0,beat=phase+(fore?0:2.54)+k*.34;
     const swing=.57*gain*Math.sin(beat);
     const bend=(fore?-.65:.59)*gain*Math.max(0,Math.sin(beat-.25));
     for(let i=start;i<end;i++){
       let y=base[3*i+1]-.75,w=base[3*i+2]-z;
       const flex=Math.min(0,y+.45);
       w+=flex*Math.sin(bend);y+=flex*(Math.cos(bend)-1);
       pos.setXYZ(i,base[3*i],.75+y*Math.cos(swing)-w*Math.sin(swing),z+y*Math.sin(swing)+w*Math.cos(swing));
     }
   }
   pos.needsUpdate=true;
 };
 return {root,head};
}
function marmalade(){
 const root=new T.Group(), coat=paper('Curled amber tabby'), mask=paper('Cat ears, forehead blaze and whisker pads');
 root.name='The porch cat';
 const ginger='#cb6325',stripe='#793626';
 coat.loft([[-.54,.26,0,0],[-.4,.29,.37,.28],[-.12,.32,.46,.31],[.17,.29,.41,.27],[.37,.26,0,0]],ginger,cream,8);
 for(const s of [-1,1]){
  coat.stem([.19*s,.12,.12],[.19*s,.108,.51],.097,.077,cream,6);
  mask.stem([.15*s,.148,0],[.245*s,.449,-.042],.121,0,ginger,5);
  mask.tri([.08*s,.217,.093],[.232*s,.217,.069],[.22*s,.373,-.003],'#ea936b');
  mask.gem([.102*s,.075,.216],.032,.03,.031,dark);
  mask.gem([.068*s,-.015,.218],.10,.08,.062,cream);
 }
 for(const [a,b,r,c] of [[[.26,.24,-.32],[.48,.173,-.07],.109,ginger],[[.48,.17,-.08],[.4,.133,.257],.095,stripe],[[.4,.13,.245],[.268,.115,.404],.093,ginger],[[.268,.115,.393],[.057,.113,.452],.085,cream]])coat.stem(a,b,r,.089,c);
 mask.loft([[-.258,.02,0,0],[-.12,.03,.243,.25],[.112,.04,.247,.232],[.244,.021,0,0]],ginger,cream,7);
 mask.tri([-.066,.23,.124],[.066,.23,.124],[0,.096,.226],stripe);
 mask.gem([0,.013,.266],.04,.025,.027,dark);
 const head=mask.finish();head.position.set(-.083,.365,.201);root.add(coat.finish(),head);
 return {root,head};
}
function robin(){
 const root=new T.Group(),p=paper('Red-breasted winter robin');
 const ink='#283344',blue='#465672',frost='#d8e2e8',belly='#edf2f1';
 // Rounded body and pale shoulder mantle suggest an actual winter-plumped
 // robin, while the warm breast remains a clear distant cue.
 p.loft([[-.55,.39,0,0],[-.238,.332,.184,.193],[.035,.32,.257,.275],[.27,.38,.125,.145],[.31,.397,0,0]],blue,belly,6);
 p.stem([0,.282,.072],[0,.42,.238],.209,.155,'#e84b1e',7);
 p.tri([-.172,.412,.146],[0,.535,.105],[.172,.412,.146],frost);
 p.tri([-.155,.425,.095],[0,.468,.257],[.155,.425,.095],belly);
 p.gem([0,.393,.248],.174,.145,.106,'#fb6324');
 p.loft([[-.12,.534,0,0],[.052,.555,.181,.165],[.19,.557,.144,.14],[.27,.531,0,0]],ink,ink,6);
 p.stem([0,.54,.231],[0,.519,.395],.051,0,'#edac45',4);
 p.tri([-.093,.347,-.235],[.104,.316,-.239],[.05,.48,-.778],ink);
 for(const k of [-1,1]){
  p.gem([.138*k,.564,.155],.024,.021,.027,cream);
  p.stem([k*.088,.14,-.05],[.11*k,0,.04],.021,.018,cocoa,3);
   p.gem([k*.164,.402,.126],.021,.018,.024,frost);
 }
 const bird=p.finish();
 const wings=paper('Folded wings');
 wings.tri([.134,.41,.11],[.293,.454,-.087],[.198,.318,-.47],ink);
 wings.tri([.293,.454,-.087],[.207,.28,-.076],[.198,.318,-.47],blue);
 wings.tri([.293,.454,-.087],[.134,.41,.11],[.207,.28,-.076],cream);
 const a=wings.finish(),b=a.clone();b.scale.x=-1;
 for(const w of [a,b]){w.position.set(.144*w.scale.x,.40,.074);w.rotation.order='ZXY';}
 a.geometry.translate(-.144,-.40,-.074);root.add(bird,a,b);
 return {root,pose(angle,open=0){
   a.rotation.y=-open*1.27;b.rotation.y=-a.rotation.y;
   a.rotation.z=angle;b.rotation.z=-angle;
 }};
}

// Deliberately bounded search performed once, on the same sphere and clearances
// as the dog. Each pair is placed on one bank, not arbitrarily on the ice.
function sites(map,landscape){
 const RADIUS=map.radius??LEGACY_RADIUS;
 function offset(s,d){
  const n=new V(),f=new V();map.trailBed(map.loop,s,n,new V(),f);
  return n.addScaledVector(new V().crossVectors(n,f).normalize(),d/RADIUS).normalize();
 }
 function pair(kind,start,stop,spacing,lanes,radius){
  let best=null;
  for(let s=start;s<=stop;s+=.18)for(const side of [1,-1])for(const d of lanes){
   const a=offset(s-spacing/2,side*d),b=offset(s+spacing/2,side*(d+.17));
   let safety=Infinity;
   for(const n of [a,b])safety=Math.min(safety,map.waterClearance(n),landscape.obstacleClearance(n),map.nearPath(n));
   const score=Math.min(safety,radius+.093)-.035*(s-start)-.072*(d-lanes[0])+(side===1?.021:0);
   if(!best||score>best.score)best={kind,s,side,d,a,b,score,safety,n:a.clone().lerp(b,.5).normalize(),approach:map.loop.read(s,new V())};
  }
  return best;
 }
 const meadow=map.nodes?.pasture;
 const herd=meadow?{kind:'deer',s:69.55,n:offset(69.55,-2.2),side:-1,d:2.2,safety:.6}:pair('deer',3.08,5.98,.766,[1.03,1.34,1.59],.42);
 return [herd,pair('birds',9.35,13.95,.327,[.78,.94,1.12],.29)];
}
function sit(node,n,face,p,size){
 const x=new V().crossVectors(n,face).normalize(), z=new V().crossVectors(x,n);
 node.position.copy(p);node.scale.setScalar(size);
 node.setRotationFromMatrix(new T.Matrix4().makeBasis(x,n,z));
}
function seat(map,n){return n.clone().multiplyScalar((map.radius??LEGACY_RADIUS)+map.height(n)+.002);}
function smudges(marks){
 const p=[],tints=[];
 for(const [root,w,d] of marks){
  const o=root.position, ux=new V(w,0,0).applyQuaternion(root.quaternion),uz=new V(0,0,d).applyQuaternion(root.quaternion);
  const centre=o.clone().addScaledVector(o,.0013),n=centre.clone().normalize();
  function corner(u){return centre.clone().addScaledVector(ux,Math.cos(u)).addScaledVector(uz,Math.sin(u)).addScaledVector(n,-.003);}
  for(let i=0;i<12;i++){
   p.push(...centre.toArray(),...corner(i*PI/6).toArray(),...corner((i+1)*PI/6).toArray());
   tints.push(0,0,0,.31,0,0,0,0,0,0,0,0);
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(tints,4));
 const disk=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false}));
 disk.name='Snowbank contact ink';return disk;
}
export function createWildlife(root,{map,landscape,camera}){
 const RADIUS=map.radius??LEGACY_RADIUS;
 const gifts=new T.Group();root.add(gifts);gifts.name='Forest visitors';
 const [deer,birds]=sites(map,landscape);
 const grazers=[],robins=[],pads=[];
 const alpine=!!map.nodes?.pasture;
 const direction=alpine?null:new V().subVectors(deer.b,deer.a).normalize();
 for(const [index,n] of (alpine?[]:[deer.a,deer.b]).entries()){
  const calf=index===1, animal=reindeer(calf), aim=direction.clone().multiplyScalar(calf?1:-1);
  aim.addScaledVector(new V().subVectors(deer.approach,n).normalize(),calf?.52:.23);
  sit(animal.root,n,aim,seat(map,n),calf?.334:.442);
  gifts.add(animal.root);pads.push([animal.root,calf?.124:.165,calf?.229:.305]);
  animal.rest=animal.root.quaternion.clone();grazers.push(animal);
 }
 const home=landscape.home;
 let cat=null;
 if(home?.catSpot&&home.porchFacing){
  cat=marmalade();
  sit(cat.root,home.catSpot.clone().normalize(),home.porchFacing,home.catSpot,.286);gifts.add(cat.root);
  pads.push([cat.root,.162,.155]);
 }
 const contact=smudges(pads);gifts.add(contact);
 const shadow=contact.geometry.attributes.position,inkPos=shadow.array.slice();
 for(const g of grazers)g.den=g.root.position.clone();
 // Reserve whole corridors once, in unit sphere space. Tests sweep the
 // inhabited map; only a new detour/probe/pounce needs to query these.
 const strips=[],rel=new V();
 function reserve(a,b,radius){
   const line=b.clone().sub(a);
   strips.push({a,line,inv:1/(line.lengthSq()||1),radius});
 }
 function clearance(n){
   let gap=Infinity;
   for(const band of strips){
     rel.subVectors(n,band.a);
     const along=clamp(rel.dot(band.line)*band.inv);
     gap=Math.min(gap,rel.addScaledVector(band.line,-along).length()*RADIUS-band.radius);
   }
   return gap;
 }
 // Both bank deer can startle simultaneously. Each runs along its own
 // clearing and, once calm, walks home; rapid taps cannot chain a new
 // run from midair or walk the herd gradually across the entire map.
 for(const [i,g] of grazers.entries()){
   const den=g.den.clone().normalize();
   const out=new V(0,0,1).applyQuaternion(g.rest).applyAxisAngle(den,i?1.54:-1.32);
   const refuge=den.clone().addScaledVector(out,1.06/RADIUS).normalize();
   g.lane={den,refuge,out,since:-Infinity,progress:0,back:false,hold:0,active:false};
   reserve(den,refuge,i?.365:.465);
 }
 const foot=new V(),ground=new V(),right=new V(),forward=new V(),goalQ=new T.Quaternion();
 const axes=new T.Matrix4(),align=new T.Quaternion(),shadePos=new V();
 function bound(g,i,t,dt){
   const lane=g.lane;
   if(g.runAt!==g.hail){
     if(!lane.active||lane.back)lane.since=t; // An extra tap must not cut the current bound short.
     lane.back=false;lane.active=true;
     g.runAt=g.hail;lane.hold=t+8.5+i*.61;
   }
   if(!lane.active)return false;
   if(t>=lane.hold&&!lane.back){lane.back=true;lane.since=t;}
   const age=t-lane.since;
   const u=lane.progress,sign=lane.back?-1:1;
   const progress=lane.progress=clamp(u+sign*dt*ease((age-.33)/.19)/(lane.back?2.24:1.37));
   const q=3*progress,env=ease(progress*9)*ease((1-progress)*9)*ease((age-.33)/.18);
   const lift=Math.abs(Math.sin(PI*q))*env;
   foot.copy(lane.den).lerp(lane.refuge,progress-.021*Math.sin(2*PI*q)).normalize();
   ground.copy(foot).multiplyScalar(RADIUS+map.height(foot)+.002);
   g.root.position.copy(ground).addScaledVector(foot,(lane.back?.026:.114)*lift);
   right.crossVectors(foot,lane.out).normalize().multiplyScalar(sign);
   forward.crossVectors(right,foot);
   goalQ.setFromRotationMatrix(axes.makeBasis(right,foot,forward));
   if(lane.back&&!progress)goalQ.copy(g.rest);
   g.root.quaternion.rotateTowards(goalQ,dt*7.8);
   if(u!==progress||lane.moving)g.root.userData.gait(2*PI*q*sign,env);
   lane.moving=u!==progress;
   if(lane.moving){
     align.setFromUnitVectors(lane.den,foot);
     for(let j=36*i;j<36*(i+1);j++){
       shadePos.fromArray(inkPos,3*j).sub(g.den).applyQuaternion(align).add(ground);
       shadow.setXYZ(j,shadePos.x,shadePos.y,shadePos.z);
     }
     shadow.needsUpdate=true;
   }
   if(lane.back&&!progress&&g.root.quaternion.angleTo(g.rest)<.0001)lane.active=false;
   return true;
 }
 const visitors=forestGuests({map,landscape,gifts,grazers,paper,reindeer,sit,seat,smudges});
 if(!alpine)reserve(...visitors.approach,.32);
 for(const family of visitors.species)for(const a of family.animals)
   reserve(a.n,a.end,(family.key==='fox'?1.05:.57)*a.size);
 const travel=new V().subVectors(birds.b,birds.a).normalize();
 const template=robin();
 function addRobin(n,f,size,dx=0,dz=0){
  const b={root:new T.Group(),pose:template.pose};
  sit(b.root,n,f,seat(map,n),size);
  // The feeding site is a pair, not a shared launch pad. Move each foot
  // out from under the fir skirts into its own opening on the same bank.
  if(dx||dz){
   n=b.root.translateX(dx).translateZ(dz).position.clone().normalize();
   sit(b.root,n,f,seat(map,n),size);
  }
  reserve(n,n,size*.8);
  const rest=b.root.quaternion.clone();
  robins.push({...b,n,home:b.root.position.clone(),rest,
   right:new V(1,0,0).applyQuaternion(rest),ahead:new V(0,0,1).applyQuaternion(rest)});
 }
 for(const [index,n] of [birds.a,birds.b].entries()){
  const f=travel.clone().multiplyScalar(index?.98:-1).addScaledVector(new V().subVectors(birds.approach,n).normalize(),.47);
  addRobin(n,f,index?.204:.226,index?-.06:-.36,index?.06:-.12);
 }
 // A second family feeds on the open riverbank below the porch. They take
 // turns darting up above the ice: the yard stays alive even during a long nap.
 for(const [p,sign,size] of [[[-11.01,-1.24],1,.227],[[-4.7,11.88],-1,.212]]){
  addRobin(map.toN(p),new V(sign*.66,-.76,0),size);
 }
 // All four robins share the same body and two wings. Mirror the left wing
 // once in geometry rather than passing a negative-scale instance to WebGL.
 const parts=template.root.children.map((part,i)=>{
  if(i===2){part.geometry=part.geometry.clone().scale(-1,1,1);part.scale.x=1;}
  const batch=new T.InstancedMesh(part.geometry,part.material,robins.length);
  batch.name='Winter robins: '+part.name;batch.frustumCulled=false;
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);gifts.add(batch);return batch;
 });
 const matrix=new T.Matrix4();
 const enter=Math.cos(.303/RADIUS), near=Math.cos(1.82/RADIUS);
 const perch=cat?.root.position.clone().normalize();
 // A nearby dog or passing pack flushes animals once on entry. Latch
 // until it leaves so dogs resting in view never retrigger a jump loop.
 const probe=new V(),ownerN=new V(),intruders=[];
 function addVisitor(v){
   if(!v||v.visible===false||!v.n)return;
   intruders.push(v.n);
 }
 function nearFeet(n,threshold){
   const limit=threshold*threshold/(RADIUS*RADIUS);
   for(const v of intruders)if(n.distanceToSquared(v.isVector3?v:probe.fromArray(v))<limit)return true;
   return false;
 }
 let nextScan=-Infinity,scares=0;
 function watch(t,context){
   if(t>=nextScan-.26&&t<nextScan)return;
   nextScan=t+.2;intruders.length=0;
   if(context?.actorN)intruders.push(context.actorN);
   if(alpine){
     if(home?.owner?.visible&&home.owner.position.lengthSq()>1)intruders.push(ownerN.copy(home.owner.position).normalize());
     if(context?.people)for(const p of context.people)if(p.index!==-1&&p.actorN)intruders.push(p.actorN);
   }
   addVisitor(context?.friend);addVisitor(context?.quarry);
   if(context?.pack)for(const member of context.pack)addVisitor(member);
   if(!intruders.length)return;
   for(let i=0;i<(alpine?0:2);i++){
     const g=grazers[i],lane=g.lane;
     if(nearFeet(lane.den,1.09)){
       if(!lane.active||lane.back){g.sign=i?1:-1;g.hail=t;scares++;}
       lane.hold=Math.max(lane.hold,t+2.5);
     }
   }
   if(visitors.phase!=='edge'&&visitors.phase!=='retreat'&&nearFeet(visitors.deerN,.9)){
     visitors.scare(t);scares++;
   }
   for(const b of robins){
     const close=nearFeet(b.n,b.yielding?.65:.53);
     if(close&&!b.yielding){b.hail=t;scares++;}
     b.yielding=close;
   }
   for(const family of visitors.species)for(const a of family.animals){
     const close=nearFeet(a.n,a.yielding?1.12:.95);
     if(close&&!a.yielding&&!nearFeet(a.end,.95)){visitors.nudge(a);scares++;}
     a.yielding=close;
   }
 }
 const robinCue=wildlifePulse(31,135923);
 const bankLaunch=[-Infinity,-Infinity];
 let bankTrips=0,daylight;
 let approach=-Infinity,last=-Infinity,alert=0,catAttention=0,flyAt=-Infinity,flightCount=0,inZone=false;
 function update(t,proof,context){
  const actor=context?.actorN,goal=context?.goal;
  const dt=Math.min(.25,Math.max(0,t-last));
  last=t;watch(t,context);
  const rhythm=visitors.rhythm;
  if(rhythm){
    const active=Math.min(1,rhythm.bird*1.35);
    daylight=daylight===undefined?active:daylight+(active-daylight)*(1-Math.exp(-dt*1.8));
    const lead=robinCue(rhythm.second,rhythm.bird);
    if(lead>=0&&t-Math.max(bankLaunch[0],bankLaunch[1])>10){
      const first=lead<.5?0:1;
      // Some flights stay solo. Sometimes the other bird follows, but
      // never force a leap out of a tap reaction.
      if(t-(robins[first+2].hail??-Infinity)>4){
        bankLaunch[first]=t;
        if(lead>.28&&lead<.72&&t-(robins[3-first].hail??-Infinity)>4)
          bankLaunch[1-first]=t+.65+3.1*Math.abs(lead-.5);
        bankTrips++;
      }
    }
  }
  const listening=!!actor&&actor.dot(deer.n)>near;
  alert+=((listening?1:0)-alert)*(1-Math.exp(-dt*(listening?5:1.4)));
  for(let i=0;i<(alpine?0:2);i++){
   const h=grazers[i].head;
   // A quiet breathing beat; calf returns to nibbling lichen when the dog leaves.
   const u=(t+i*3.8)%16, graze=ease((u-1.6)/1.45)*(1-ease((u-7.6)/.85));
   h.rotation.x=.05+.04*Math.sin(t*2+i)+(i?2.06:.40)*graze*(1-alert)-alert*.12;
   h.rotation.y=.135*Math.sin(t*.67+i)+deer.side*(i?-1:1)*(.20+alert*.60);
   h.rotation.z=.043*Math.sin(t*1.1+i);
   const g=grazers[i],age=t-(g.hail??-Infinity);
   const running=g.hail!=null&&bound(g,i,t,dt);
   if(age<=2.45){
     // Lift the neck first. The hooves share one unrigged body so keep the
     // pivot over the planted feet rather than sliding across the clearing.
     const a=ease(age/.19)*(1-ease((age-1.48)/.95));
     h.rotation.x+=(-.34-h.rotation.x)*a;
     h.rotation.y+=((g.sign*.81)-h.rotation.y)*a;
     h.rotation.z+=.094*a;
     if(running){h.rotation.y*=1-.89*ease((age-.2)/.24);h.rotation.x+=.14*ease((age-.2)/.24);}
     else {g.root.quaternion.copy(g.rest);if(age<1.81)g.root.rotateY(g.sign*.46*ease((age-.14)/.32)*(1-ease((age-1)/.8)));}
   }else if(g.hail!=null&&!running)g.root.quaternion.copy(g.rest);
  }
  if(cat){
   const wants=actor&&actor.dot(perch)>Math.cos(1.04/RADIUS);
   catAttention+=((wants?1:0)-catAttention)*(1-Math.exp(-dt*2.28));
   cat.head.rotation.x=.25+Math.sin(t*.92)*.036-.27*ease(Math.sin(t*.29)+.1)-.09*catAttention;
   cat.head.rotation.y=.12+Math.sin(t*.43)*.13+.47*catAttention;
   cat.root.scale.y=.286*(1+.026*Math.sin(t*2.48));
   const age=t-(cat.hail??-Infinity),hi=age<1.86?ease(age/.22)*(1-ease((age-1.11)/.75)):0;
   if(hi){cat.head.rotation.x-=.52*hi;cat.head.rotation.y+=hi*cat.sign*.78;cat.head.rotation.z=.28*hi;}
   else cat.head.rotation.z=0;
  }
  const observing=!!actor&&goal==='birds'&&actor.dot(birds.approach)>enter;
  if(observing&&!inZone){inZone=true;approach=t;}
  if(!observing)inZone=false;
  if(observing&&t-approach>=1.1&&t-flyAt>15){flyAt=t;flightCount++;}
  for(let i=0;i<robins.length;i++){
   const b=robins[i],o=b.root,time=i<2?t-flyAt-i*.17:rhythm?t-bankLaunch[i-2]:(t+34-(i-2)*1.05)%43;
   const u=(t+1.87*i)%4.3;
   const airborne=time>=0&&time<7.5;
   o.position.copy(b.home);o.quaternion.copy(b.rest);
   const sign=i===3?1:-1;
   let rise=0;
   if(airborne){
    // Climb inside the opening before banking over the crowns. Horizontal
    // reach is gated by sin^3; steer along the derivative of this same loop.
    const arc=time/7.5, theta=arc*2*PI, sn=Math.sin(theta),cs=Math.cos(theta);
    rise=Math.sin(PI*arc);
    const reach=rise*rise*rise, spanX=.59*sign,spanZ=1.07;
    o.translateX(spanX*(1-cs)*reach);o.translateZ(spanZ*sn*reach);
    o.translateY((i%2?2.04:1.86)*rise*(1.27-.27*rise));
    o.rotateY(Math.atan2(2.5*spanX*sn,spanZ*(1.5+2.5*cs)));
    o.rotateX(-.41*Math.cos(PI*arc)*(1-rise)*ease(Math.min(1,8*time,8*(7.5-time))));
    o.rotateZ(-sign*.19*rise);
    const span=ease(Math.min(1,8*time,8*(7.5-time)));b.pose((.17+.83*Math.sin(time*24))*span,span);
   }else{
    const hop=clamp((u-1.8)/.28);
    const energy=rhythm?daylight:1;
    o.translateY(energy*.049*Math.sin(PI*hop));
    o.rotateY(energy*.43*Math.sin(2*PI*hop));
    const peck=ease((u-.1)/.16)*(1-ease((u-.35)/.23));
    o.rotateX(energy*peck*.78+.022*Math.sin(t*4)+(1-energy)*.09);
    b.pose(0);
   }
   // Repeated taps cannot restart a swerve mid-air at the perch.
   if(b.hail!=null&&b.hail-(b.launch??-Infinity)>=3.86)b.launch=b.hail;
   const age=t-(b.launch??-Infinity);
   if(age>=0&&age<3.86){
     // Superpose a short wingbeat over the original trajectory so even a
     // flying bird veers without teleporting or resetting its neighbours.
     const f=age/3.86,arc=Math.sin(Math.PI*f);
     const span=ease(Math.min(1,7*age,7*(3.86-age)));
     // A startle circles within the opening. Blend continuously to a
     // climbing sidestep aloft instead of adding two full lateral loops.
     const dodge=arc*arc*(1-rise);
     o.position.addScaledVector(b.n,(1.37-.99*rise)*arc);
     o.position.addScaledVector(b.right,sign*.32*dodge);
     o.position.addScaledVector(b.ahead,.35*dodge*Math.sin(f*2*PI));
     if(!airborne)o.quaternion.slerp(b.rest,span);
     o.rotateY(sign*arc*(.68+1.32*(1-rise)));
     o.rotateX(-.45*Math.cos(PI*f)*span);o.rotateZ(-sign*.21*arc);
     b.pose((.16+.84*Math.sin(age*27))*span,span);
   }
   o.updateMatrix();
   for(let j=0;j<parts.length;j++){
    const part=template.root.children[j];part.updateMatrix();
    parts[j].setMatrixAt(i,matrix.multiplyMatrices(o.matrix,part.matrix));
   }
  }
  for(const mesh of parts)mesh.instanceMatrix.needsUpdate=true;
  visitors.update(t);
  if(!proof)return;
  let draws=0,triangles=0;
  gifts.traverse(o=>{if(o.isMesh){draws++;triangles+=o.geometry.attributes.position.count*(o.isInstancedMesh?o.count:1)/3;}});
  const screen=o=>o.position.clone().project(camera).toArray();
  const centres=[...grazers,...robins,...visitors.species.flatMap(g=>g.animals)].map(g=>g.root.position.toArray());
  return {clearance:{scares,centres},visitors:visitors.state(),deer:grazers.map(g=>screen(g.root)),cat:cat?screen(cat.root):null,robins:robins.map(b=>screen(b.root)),
   anchors:[deer,birds].map(g=>({kind:g.kind,s:g.s,normal:g.n.toArray(),ll:map.chart.ll(g.n.toArray()),lane:g.side*g.d,clearance:g.safety})),
   flightCount,bankTrips,flying:t-flyAt<7.67,alert,draws,triangles,bankFlight:robins[2].root.position.distanceToSquared(robins[2].home)>.04};
 }
 return {clearance,visitors,grazers,robins,cat,parts,interests:[deer,birds].map(({kind,s,n})=>({kind,s,n})),update};
}

// A swipe changes only the viewpoint. The star, key and shadow field
// share ONE direction in the planet's frame. On the night side the
// blue sky is the fill, not another warm sun following the user.
export function winterSun(root,{camera,key,fill,hemi,map:worldMap}){ const c=document.createElement('canvas');c.width=c.height=640;
 const RADIUS=worldMap?.radius??LEGACY_RADIUS;
 const g=c.getContext('2d');
 g.translate(320,320);
 const glow=g.createRadialGradient(0,0,0,0,0,320);
 for(const [r,color] of [[0,'#fffef5'],[.115,'#ffe6a8'],[.128,'#ffc45de0'],[.162,'#ffb03ba5'],[.24,'#ffa62c63'],[.47,'#fa813030'],[.82,'#ff86200d'],[1,'#fc701500']])glow.addColorStop(r,color);
 g.fillStyle=glow;g.fillRect(-320,-320,640,640);
 // Small rounded rays echo the rolled eaves and the wool bed.
 for(let i=0;i<16;i++){
  const length=i%2?47:53;
  g.rotate(PI/8);g.beginPath();if(g.roundRect)g.roundRect(-2.1,41,4.2,length-41,2);else g.rect(-2.1,41,4.2,length-41);
  g.fillStyle=i%2?'#ffe68746':'#fff4c042';g.fill();
 }
 const body=g.createLinearGradient(0,-27,7,36);
 body.addColorStop(0,'#fffef0');body.addColorStop(.51,'#ffe996');body.addColorStop(1,'#ffa832');
 g.fillStyle=body;g.beginPath();g.arc(0,0,36,0,2*PI);g.fill();
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
 const disc=new T.Sprite(new T.SpriteMaterial({map,alphaTest:.008,depthTest:true,depthWrite:true,transparent:true,toneMapped:false}));
 disc.name='Honey winter sun';disc.renderOrder=-30;root.add(disc);

 disc.material.depthWrite=false;
 const morning=new T.Matrix4().lookAt(worldMap.toN([-7,15]),new V(),new V(0,1,0));
 const direction=new V(-.391,.918,.477).normalize().transformDirection(morning);
 key.position.copy(direction).multiplyScalar(RADIUS===LEGACY_RADIUS?17.74:RADIUS*3.3);
 key.color.set('#ffbf73');key.intensity=4.13;
 if(hemi){hemi.color.set('#c0e1ff');hemi.groundColor.set('#7ba6d6');hemi.intensity=1.17;}
 if(fill){fill.position.copy(direction).multiplyScalar(-13);fill.color.set('#739ddf');fill.intensity=.40;}
 const projected=new V(),sky=new V(),local=new V(),blue=new T.Color('#0d1729'),warmSky=new T.Color('#1c2936');
 const midnight=new T.Color('#0c1426'),moonlit=new T.Color('#14223b'),nightTint=new T.Color();
 function update(proof,dark=0){
   const d=camera.position.length();
   if(d<1){disc.visible=false;return;}
   local.copy(direction).transformDirection(camera.matrixWorldInverse);
   // A tiny companion in the sky. Choose its orbital radius once per
   // viewport from the unzoomed lens. Orbiting the planet never changes it.
   const fov=Math.tan(camera.fov*PI/360),ratio=camera.aspect;
   const alpine=RADIUS!==LEGACY_RADIUS,orbit=skyOrbit(RADIUS,ratio,fov,alpine);
   projected.copy(direction).multiplyScalar(orbit);
   sky.copy(projected).project(camera);
   const depth=-disc.position.copy(projected).applyMatrix4(camera.matrixWorldInverse).z;
   disc.visible=placeSkyDisc(disc,camera,projected,sky,depth,depth*fov*Math.min(ratio,.90)*(alpine?.79:1.245)*skySize(ratio));
   const bg=root.parent?.background;
   if(bg?.isColor){
     const horizon=ease((local.z+.30)/1.1);
     bg.copy(blue).lerp(warmSky,horizon);
     // This is the final sky write. Keep the original camera gradient,
     // but blend the amber end into moonlit blue after dusk.
     if(dark>0)bg.lerp(nightTint.copy(midnight).lerp(moonlit,horizon),Math.min(1,dark));
   }
   return proof?{ndc:sky.toArray(),key:key.position.toArray(),color:key.color.getHexString(),intensity:key.intensity,draws:+disc.visible,solar:direction.toArray(),cos:local.z,orbit,visible:disc.visible,opacity:1}:undefined;
 }
 return {update,direction};
}
