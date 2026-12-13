import * as T from 'three';
import {makeBearCoat} from './bear-coat.js';

const V=T.Vector3,TAU=2*Math.PI;
const sat=x=>Math.max(0,Math.min(1,x)),ease=x=>sat(x)**2*(3-2*sat(x));
const mod=(x,y)=>((x%y)+y)%y;
const finite=x=>Number.isFinite(x)?x:0;

// A long shoulder hump, a low rump and broad plantigrade feet distinguish
// the sow from either canine. Both cubs keep the family muzzle, but their
// heads and paws grow more slowly than the rest of the rig.
function familyRig(group){
  const {body,head,paw}=makeBearCoat();
  const fur=new T.MeshLambertMaterial({vertexColors:true});
  function batch(name,geo,mat,count){
    const mesh=new T.InstancedMesh(geo,mat,count);
    mesh.name=name;mesh.frustumCulled=false;mesh.receiveShadow=mat===fur;group.add(mesh);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);return mesh;
  }
  const backs=batch('Cinnamon bear family',body,fur,3),
    faces=batch('Round ears and honey muzzles',head,fur,3),
    feet=batch('Padding through snow',paw,fur,12);
  const shadow=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false});
  const xy=[0,0,0],rgb=[.05,.038,.042,.39],ids=[];
  for(let i=0;i<12;i++){
    xy.push(Math.cos(i*TAU/12),0,Math.sin(i*TAU/12));rgb.push(.05,.038,.042,0);
    ids.push(0,1+(i+1)%12,i+1);
  }
  const shade=new T.BufferGeometry().setIndex(ids);
  shade.setAttribute('position',new T.Float32BufferAttribute(xy,3));shade.setAttribute('color',new T.Float32BufferAttribute(rgb,4));
  const contacts=batch('Sheltered hollow',shade,shadow,3);
  const meshes=[backs,faces,feet,contacts];
  for(let i=0;i<3;i++){
    const tint=new T.Color([0xffffff,0xd3bfba,0xffeac5][i]);
    backs.setColorAt(i,tint);faces.setColorAt(i,tint);
    for(let j=0;j<4;j++)feet.setColorAt(i*4+j,tint);
  }
  const base=new T.Matrix4(),m=new T.Matrix4(),e=new T.Euler(),q=new T.Quaternion(),p=new V(),scale=new V();
  function part(mesh,i,x,y,z,rx,ry,rz,sx,sy,sz){
    m.compose(p.set(x,y,z),q.setFromEuler(e.set(rx,ry,rz)),scale.set(sx,sy,sz));
    mesh.setMatrixAt(i,m.premultiply(base));
  }
  function pose(i,a,t){
    const {position,rotation,gait,speed,alert,lie,play,size,nose}=a;
    base.compose(position,rotation,scale.setScalar(size));
    const breath=Math.sin(t*(i?2.3:1.75)+i*2),stride=Math.sin(gait)*speed;
    const hop=play*.104,back=hop-.108*lie+.014*Math.abs(stride);
    const roll=.045*stride+.22*play*(i===1?1:-1);
    part(contacts,i,0,.015,-.014,0,0,0,.28,1,.472);
    part(backs,i,0,back,0,.029*stride+.10*play,0,roll,1,1+.017*breath,1);
    const lift=.386+back-.073*lie-.099*nose+.061*alert+.007*breath;
    const k=i?1.19:1;
    part(faces,i,0,lift,.283+.035*lie,.12+.46*nose+.32*lie-.64*alert-.12*play,
      (.15+.21*nose)*Math.sin(t*1.41+i)+.24*lie,.08*breath+.14*play,k,k,k);
    for(let j=0;j<4;j++){
      const side=j%2===0?1:-1,front=j<2?1:-1;
      const cycle=gait+j%2*Math.PI+(j<2?0:1.84);
      const pad=Math.sin(cycle)*speed;
      part(feet,i*4+j,side*.133,.22+hop+.049*Math.max(0,Math.cos(cycle))*speed-.107*lie,
        front*.18+pad*.04+front*.08*lie,-.46*pad-.67*front*lie,0,0,i?1.14:1,1-.52*lie,1);
    }
  }
  // Use the exact displayed instance matrices, including cub scale and gait.
  // InstancedMesh's aggregate sphere is cached and stale after a walk; do
  // this on taps, never on the render loop.
  const hits=[];
  function pick(raycaster){
    if(!group.visible)return null;
    group.updateWorldMatrix(true,true);
    let best=null;
    for(const mesh of [backs,faces,feet]){
      mesh.computeBoundingSphere();
      hits.length=0;
      raycaster.intersectObject(mesh,false,hits);
      const hit=hits[0];
      if(hit&&(!best||hit.distance<best.distance))
        best={distance:hit.distance,index:mesh===feet?Math.floor(hit.instanceId/4):hit.instanceId};
    }
    return best;
  }
  return {pose,pick,flush(){for(const m of meshes)m.instanceMatrix.needsUpdate=true;},
    dispose(){for(const m of meshes){m.dispose();m.geometry.dispose();}fur.dispose();shadow.dispose();}};
}

export const BEAR_TRAIL_S=63.90;
export const BEAR_VIEW=[105,-10];
const BEND=2.2;
// Fork-side clearing, far outside the wolves' glade and the quarry pass.
// Each move follows surveyed ground; changing the camera never starts a scene.
export function createAlpineBears(scene,A,landscape){
  const group=new T.Group();group.name='The honey-muzzle hollow';scene.add(group);
  const rig=familyRig(group),R=A.radius;
  const origin=A.loop.read(BEAR_TRAIL_S),inward=origin.clone().cross(A.loop.read(BEAR_TRAIL_S+.02)).normalize()
    .negate().applyAxisAngle(origin,.43),right=origin.clone().cross(inward);
  function point(x,y,out=new V()){
    return out.copy(origin).addScaledVector(inward,y/R).addScaledVector(right,(x-.8*Math.max(0,y-BEND))/R).normalize();
  }
  const actors=[0,1,2].map(i=>({n:new V(),position:new V(),rotation:new T.Quaternion(),size:[1,.478,.421][i],
    gait:i,tapped:0,speed:0,nose:0,lie:0,alert:0,play:0,yaw:Math.PI,state:'sleep',r:i?.252:.508}));
  const frame={stage:'sleep',focus:actors[0].n,barking:false,barkBeat:0};
  const basis=new T.Matrix4(),cross=new V(),dir=new V(),old=new V(),mat=new T.Matrix4();
  const frustum=new T.Frustum(),volume=new T.Sphere(point(0,3.55).multiplyScalar(R+.30),3.68);

  let elapsed=0,clock=0,paired=0,lock=0,alarm=-1,depth=4.87,velocity=0,play=0,ready=false;
  let nearAge=0,inspection=0,lastBin=-1,leaves=0;
  const approach=(x,y,t)=>x+Math.max(-t,Math.min(t,y-x));
  function tapIndex(index){
    if(!Number.isInteger(index)||!actors[index]||!group.visible)return false;
    actors[index].tapped=index===0?3.2:2.32;
    lastBin=-1;
    return true;
  }
  function tap(n){
    let best=-1,dist=Infinity;
    for(let i=0;i<actors.length;i++){
      const d=actors[i].n.distanceTo(n)*R;
      if(d<actors[i].r+.135&&d<dist){best=i;dist=d;}
    }
    return tapIndex(best);
  }
  function update(dt,{seconds,weather,dark,camera,dogN,friendN}={}){
    const h=Math.min(.25,Math.max(0,finite(dt)));
    elapsed+=h;
    clock=Number.isFinite(seconds)?seconds:clock+h;
    const minute=mod(clock,384),day=Math.floor(clock/384);
    const light=finite(typeof dark==='function'?dark(frame.focus):dark);
    const tucked=light>.71||finite(weather?.snow??weather?.intensity)>.71;
    for(const a of actors)a.tapped=Math.max(0,a.tapped-h);
    lock=Math.max(0,lock-h);inspection=Math.max(0,inspection-h);
    const sniff=minute>151&&minute<272;
    const edge=mod(day,3)===1&&minute>=205&&minute<243;
    const playTime=(minute>=88&&minute<135)||(minute>=280&&minute<308);
    const d1=dogN?.isVector3?frame.focus.distanceTo(dogN)*R:Infinity;
    const d2=friendN?.isVector3?frame.focus.distanceTo(friendN)*R:Infinity;
    const both=ready&&Math.min(d1,d2)>=1.10&&Math.max(d1,d2)<=3.3&&dogN.distanceTo(friendN)*R>.47;
    paired=both&&!lock&&alarm<0?paired+h:0;
    if(paired>=.24){
      paired=0;alarm=0;leaves++;lock=101;inspection=0;
    }
    if(alarm>=0){alarm+=h;if(alarm>=11)alarm=-1;}
    const near=Math.min(d1,d2);
    nearAge=near<2.47?nearAge+h:0;
    const threat=ready&&near<1.1;
    if(threat){lock=Math.max(lock,32);inspection=0;}
    const retreat=alarm>=0||lock>72||threat;
    const watch=(nearAge>0&&nearAge<4.5);
    const grazing=!tucked&&sniff;
    const frisk=!tucked&&playTime;
    let goal=tucked?5.05:frisk?4.25:grazing?edge?1.94:3.36+.38*Math.sin(clock*.107):4.87;
    if(retreat)goal=alarm>=0&&alarm<1.23?depth:5.23;
    else if(inspection>0)goal=1.94;
    else if(watch)goal=depth;
    if(!ready)depth=goal;
    const previous=depth;
    const rate=retreat?.67:.289;
    const requested=Math.sign(goal-depth)*Math.min(rate,Math.abs(goal-depth)*1.8);
    velocity=approach(velocity,requested,h*1.12);
    depth=approach(depth,goal,h*Math.abs(velocity));
    const stride=h?(depth-previous)/h:0;
    const walking=Math.abs(stride)>.027;
    play=approach(play,frisk&&!retreat&&!watch&&inspection<=0&&Math.abs(depth-4.25)<.18?1:0,h*.61);
    frame.barking=alarm>=0&&alarm<2.4&&both;
    frame.barkBeat=frame.barking?Math.max(0,Math.sin(12.1*alarm))**2:0;
    const idle=!walking&&!retreat&&!watch&&!grazing&&!frisk&&!inspection;
    frame.stage=alarm>=0&&alarm<1.23?'listen':retreat?(walking?'lead-away':'shelter'):
      watch?'notice':walking?'amble':play>.1?'cub-play':idle?'sleep':'forage';
    const distant=camera&&camera.position.distanceToSquared(volume.center)>24**2;
    const bin=distant?Math.floor(elapsed*6):-1;
    const show=inView(camera);
    const redraw=show&&(!group.visible||bin<0||bin!==lastBin||!ready);
    group.visible=show;
    for(let i=0;i<3;i++){
      const a=actors[i],sign=i===1?-1:1;
      old.copy(a.n);
      const bounce=i?Math.max(0,Math.sin(elapsed*3.48+(i-1)*Math.PI)):0;
      // Two cubs converge at the same scent, trade turns pouncing and
      // back off. The mother stays on her own stride and watches them.
      let x=0,y=depth;
      if(i){
        const lateral=.829+.008*Math.sin(clock*.86+i);
        const delay=-sign*.176;
        const toward=ease((play-.72)/.28);
        const dy=1.05*play+delay*(1-play);
        y+=dy;
        x=sign*(lateral*(1-toward)+(.318+.077*bounce)*toward)+.8*(Math.max(0,y-BEND)-Math.max(0,depth-BEND));
      }
      point(x,y,a.n);
      const motion=ready?old.distanceTo(a.n)*R:0;
      a.gait+=motion*(i?24:14);
      const notice=a.tapped>0;
      const relax=!notice&&(idle||(!walking&&retreat&&alarm<0));
      a.state=notice?'notice':walking?i?'follow':'lead':i&&play>.4?'pounce':frame.stage;
      const active=motion>h*.024&&h>0;
      let heading=active?Math.atan2(a.n.dot(right)-old.dot(right),a.n.dot(inward)-old.dot(inward)):a.yaw;
      if(notice&&!active&&!retreat)heading=Math.PI;
      else if(play>.90)heading=i?-sign*Math.PI/2:.24*Math.sin(elapsed*1.76);
      else if(!active&&play>.45)heading=i?-sign*Math.PI/2:0;
      else if(!active&&(watch||alarm>=0&&alarm<1.23))heading=Math.PI;
      else if(!active&&relax)heading=i?-sign*1.18:2.79;
      else if(!active&&grazing)heading=Math.PI+.61*Math.sin(clock*.4+i);
      const delta=mod(heading-a.yaw+Math.PI,TAU)-Math.PI;
      a.yaw=ready?a.yaw+approach(0,delta,h*(i?5.2:3.9)):heading;
      const blend=ready?1-Math.exp(-h*4.8):1;
      a.speed+=(Math.min(1,motion/(Math.max(.001,h)*.52))-a.speed)*blend;
      a.lie+=((relax?1:0)-a.lie)*blend;
      a.alert+=((notice||watch||alarm>=0&&alarm<1.23||!i&&play>.25?1:0)-a.alert)*blend;
      a.nose+=((!relax&&!active&&!notice&&!watch&&alarm<0&&play<.4?.72+.24*Math.sin(clock*2.7+i):0)-a.nose)*blend;
      a.play=play*bounce;
    }
    if(actors.some(a=>a.tapped>0)&&!retreat)frame.stage='notice';
    if(redraw){renderPose();lastBin=bin;}
    ready=true;return frame;
  }
  function inView(camera){
    let show=true;
    if(camera){
      frustum.setFromProjectionMatrix(mat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      const d=camera.position.length();
      show=camera.position.dot(volume.center)>R*R-d*volume.radius-8.1*Math.sqrt(Math.max(0,d*d-(R-.4)**2))
        &&frustum.intersectsSphere(volume);
    }
    return show;
  }
  function renderPose(){
    for(let i=0;i<3;i++){
      const a=actors[i];
      a.position.copy(a.n).multiplyScalar(R+A.height(a.n)+.002);
      dir.copy(inward).multiplyScalar(Math.cos(a.yaw)).addScaledVector(right,Math.sin(a.yaw));
      cross.crossVectors(a.n,dir).normalize();dir.crossVectors(cross,a.n);
      a.rotation.setFromRotationMatrix(basis.makeBasis(cross,a.n,dir));
      rig.pose(i,a,elapsed);
    }
    rig.flush();
  }
  function cull(camera){
    const visible=inView(camera);
    if(visible&&!group.visible)renderPose();
    group.visible=visible;
  }
  let live=null;
  function clearReview(){
    if(!live)return;
    ({elapsed,clock,paired,lock,alarm,depth,velocity,play,nearAge,leaves}=live);
    Object.assign(frame,live.frame);inspection=0;
    actors.forEach((a,i)=>{
      const n=a.n;
      Object.assign(a,live.actors[i]);
      a.n=n.copy(live.actors[i].n);
    });
    frame.focus=actors[0].n;
    live=null;lastBin=-1;renderPose();
  }
  function review(){
    if(!live)live={elapsed,clock,paired,lock,alarm,depth,velocity,play,nearAge,leaves,
      frame:{...frame},actors:actors.map(a=>({...a,n:a.n.clone()}))};
    alarm=-1;lock=paired=0;for(const a of actors)a.tapped=0;nearAge=0;inspection=180;depth=1.94;velocity=play=0;ready=false;
    update(0);return [...BEAR_VIEW];
  }
  function state(){
    return {stage:frame.stage,barking:frame.barking,barkBeat:frame.barkBeat,target:A.chart.ll(frame.focus.toArray()),
      depth,leaves,visible:group.visible,actors:actors.map(a=>({state:a.state,n:a.n.toArray()}))};
  }
  update(0);
  return {group,actors,update,review,clearReview,cull,pick:rig.pick,tapIndex,tap,state,get location(){return A.chart.ll(frame.focus.toArray());},
    dispose(){rig.dispose();group.removeFromParent();}};
}
