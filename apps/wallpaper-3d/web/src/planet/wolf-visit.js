import * as T from 'three';
import {RADIUS as LEGACY_RADIUS} from './sphere-map.js';
import {makeRiverDen} from './wolf-hollow.js';
import {winterPack} from './winter-pack.js';
import {paper,reindeer} from './snow-wildlife.js';
import {hare} from './snow-visitors.js';

// The same two adults travel. The silver adult and both young always stay at the
// dark-side hollow. A visit changes neither the resident herds nor their timers.
export const WOLF_VIEW=[-31,33], DEN_VIEW=[174,-16], HUNT_VIEW=[5,-40];
const V=T.Vector3,PI=Math.PI,ease=T.MathUtils.smoothstep,clamp=T.MathUtils.clamp;
const KEY='yolky.snow.ridgePass',PERIOD=1380;
const rise=(a,start,duration)=>ease(a,start,start+duration);
function animal(n,size,tone,pup=false){
 return {n:n.clone(),home:n,visible:true,point:new V(),rotation:new T.Quaternion(),pup,size,tone,
    touched:-Infinity,gait:0,stride:0,listen:0,down:0,alert:0,jump:0,turn:0,lean:0};
}
function crossingPrey(kind){
 const stag=kind==='deer';
 let root,head;
 if(stag)({root,head}=reindeer(false));
 else{
   const [body,ears,origin]=hare(paper);
   root=new T.Group();head=ears;head.position.set(...origin);root.add(body,head);
 }
 root.name='Crossing the winter pass: '+kind;
 const shade=new T.Mesh(new T.CircleGeometry(1,10).rotateX(-PI/2),
   new T.MeshBasicMaterial({color:0x24395c,transparent:true,opacity:.22,depthWrite:false}));
 shade.scale.set(stag?.16:.12,1,stag?.27:.15);
 const size=stag?.388:.46;
 function pose(n,rotation,height,gait,beat,fall,fade){
    const hop=(stag?.109:.154)*Math.abs(Math.sin(beat*.5))*gait;
    shade.position.copy(n).multiplyScalar(height+.006);shade.quaternion.copy(rotation);
    root.position.copy(n).multiplyScalar(height+.004+hop+(stag?.077:.048)*fall);
    root.quaternion.copy(rotation);
    root.rotateX((stag?-.09:-.24)*Math.cos(beat)*gait);
    root.rotateZ(-1.49*fall);
    root.scale.setScalar(size*fade);
    shade.material.opacity=.22*fade;
    head.rotation.x=stag?-.27+.17*Math.sin(beat)*gait+.47*fall:-.42*gait-.71*fall;
    if(stag)root.userData.gait(beat,gait);
    root.visible=shade.visible=fade>.001;
 }
 return {root,shade,pose};
}
// Authored in metres on the actual northern clearings, not old chart angles.
// Tests sweep both lanes against the complete terrain, wildlife, village and path.
function alpineTerritory(map,landscape){
 const hollow=map.nodes.den.n,home=landscape?.home?.bed??map.loop.read(.65);
 function at(origin,x,y){
   const east=new V().crossVectors(new V(0,1,0),origin).normalize();
   const north=new V().crossVectors(origin,east);
   return origin.clone().addScaledVector(east,x/map.radius).addScaledVector(north,y/map.radius).normalize();
 }
 const glade=(x,y)=>at(hollow,x,y),yard=(x,y)=>at(home,x,y);
 const opposite=home.clone().negate(),bank=(x,y)=>at(opposite,x,y);
 return {
    // North glade is a pass, not the other side of the enlarged planet.
    // Bed-down is now on the actual antipodal riverbank beneath the ridge.
    bank,den:bank(.015,-1.56),mouth:bank(1,-3.64),
    beds:[bank(-1.48,-.41),bank(1.35,-.36),bank(.02,-1.47),bank(.68,-2.54),bank(1.38,-2.61)],
    brush:[bank(-3,-.16),bank(3.1,-.2)],
    stroll:[bank(-2.54,-.24),bank(2.54,-.32),bank(-.09,-.72),bank(.84,-3.43),bank(.97,-2.24)],
    porch:[[yard(-.48,3.94),yard(-.75,3.07)],[yard(.52,4.28),yard(.31,3.8)]],
    pass:[glade(-4.62,3.58),glade(.15,3.65)],
    porchView:yard(-.27,1.83)
 };
}
export function createWolfVisit(scene,map,landscape){
 const R=map.radius??LEGACY_RADIUS;
 const territory=map.nodes?.den?alpineTerritory(map,landscape):null;
 const den=territory?.den??map.toN([-173,-14]);
 const cave=territory?makeRiverDen(scene,map,territory):null;
 const sunlight=new V(),toward=new V(),spin=new T.Quaternion(),axis=new V(0,1,0);
 const trails=[0,0,0,0,0], begins=[4,27,16,8,29];
 function nightAt(normal,fallback){
   return sunlight.lengthSq()>.9?1-ease(normal.dot(sunlight),-.19,.04):fallback;
 }
 const beds=territory?.beds??[[-176,-7.7],[-163,-16.9],[-181,-15.6],[-173,-13.8],[-170.1,-18.4]].map(p=>map.toN(p));
 const pack=[animal(beds[0],1,0xfff2d8),animal(beds[1],.905,0xe4e8ef),
   animal(beds[2],.965,0xf5feff),animal(beds[3],.624,0xffe0ad,true),
   animal(beds[4],.525,0xfff3e2,true)];
 const v={visualId:'v25-husky-graphite',visible:true,denNight:0,stage:'rest',encounter:'den',n:pack[0].n,targetable:true,pack,count:5,quarry:null,noticed:-1,departedBy:null};
 const direction=new V(),right=new V(),forward=new V(),basis=new T.Matrix4();
 const porch=territory?.porch??[[map.toN([-38,35]),map.toN([-30,32.8])],[map.toN([-48.1,38.1]),map.toN([-40,36.7])]];
 const pass=territory?.pass??[map.toN([-5.5,-16.5]),map.toN([26.2,-62])],passSpan=map.metres(...pass);
 const qn=new V(),qr=new T.Quaternion(),quarry={n:qn,kind:'',visible:false,stage:'away'};
 pack.forEach((a,i)=>a.offset=i*3.36);
 const rig=winterPack(),family=rig('Wolf family · basalt hollow',[...pack.slice(2),...pack.slice(0,2)]),roam=rig('Slate and gold · roaming pair',pack.slice(0,2));
 scene.add(family.root,roam.root);
 const cache={},planet=new T.Sphere(new V(),R),sphere=new T.Sphere(new V(),.3),intersection=new V(),eye=new V();
 const brush=territory?.brush??[map.toN([-177,-4.9]),map.toN([-158,-17.1])];
 let mode=null,last=-1,spent=-1,clock=0,age=0,probed=-1,lead=0,hold=0,alpha=1;
 let startled=-1;
 let prey=null,kind='',caught=false,huntDistance=0,preyDistance=0,fall=0,quarryFade=1;
 let familyShown=true,roamShown=true,together=true;
 try{spent=Number(globalThis.localStorage?.getItem(KEY)??-1);}catch{}
 function basisAlong(rotation,n,f){
    right.crossVectors(n,f).normalize();forward.crossVectors(right,n);
    rotation.setFromRotationMatrix(basis.makeBasis(right,n,forward));
 }
 function plant(a){
    a.point.copy(a.n).multiplyScalar(R+map.height(a.n)-.002);
 }
 function phase(s){v.stage=s;age=0;}
 function leavePrey(){
   if(prey){prey.root.removeFromParent();prey.shade.removeFromParent();prey=null;}
   v.quarry=null;quarry.visible=false;
 }
 function home(){
   leavePrey();
   v.encounter='den';v.visible=v.targetable=true;v.n=pack[0].n;
   for(const a of pack)a.touched=-Infinity;
   phase('rest');lead=0;alpha=1;v.noticed=-1;
 }
 function begin(what,progress,wait){
   v.encounter=kind=what;v.visible=true;startled=-1;v.departedBy=null;
   lead=progress;hold=wait;
   if(kind==='porch')phase(lead>=1?'listen':'approach');
   else{
     prey=cache[kind]??=crossingPrey(kind);scene.add(prey.root,prey.shade);
     v.quarry=quarry;quarry.kind=kind;quarry.visible=true;quarry.stage='notice';
     huntDistance=.91;preyDistance=2.29;fall=0;caught=false;quarryFade=1;
     phase('scent');
   }
 }
 function finish(){
   leavePrey();
   if(mode){phase('away');v.visible=v.targetable=false;alpha=0;}
   else{phase('return');v.encounter='den';v.targetable=false;}
 }
 function shoo(who='tap',index=-1){
   if(v.encounter==='den'||!v.targetable||(who!=='tap'&&kind!=='porch'))return false;
   startled=index;phase('startle');v.targetable=false;v.departedBy=who;
   if(prey&&!caught)quarry.stage='escape';
   return true;
 }
 function interact(){
   if(probed<0&&v.encounter!=='den')return shoo();
   const i=probed<0?0:probed;probed=-1;
   return tapIndex(i);
 }
 function tapIndex(i){
   if(i===pack.length&&prey?.root.visible&&quarry.visible&&!caught){
     // A touch on the quarry lets it break clear; neither wolf flinches.
     return shoo('tap',i);
   }
   const a=pack[i];
   if(!a?.visible)return false;
   if(i<2&&v.encounter!=='den')return shoo('tap',i);
   if(clock-a.touched<.5)return true;
   v.noticed=i;a.touched=clock;
   if(v.encounter==='den'&&v.stage!=='depart'&&v.stage!=='return')phase('notice');
   return true;
 }
 function denPose(i,dark){
   const a=pack[i],f=clock*.92+i*3.7;
   const transit=i<2&&(v.stage==='depart'||v.stage==='return');
   const u=transit?(v.stage==='depart'?age:1.82-age):0;
   const elapsed=clock-a.touched;
   const answer=rise(elapsed,0,.44)*(1-rise(elapsed,4.3,1.3));
   const awake=rise(u,0,.52);
   const young=a.pup&&dark>.35;
   const period=young?29:51;
   const cycle=(clock+7*i+6)%period;
   const glance=rise(cycle,0,1.1)*(1-rise(cycle,young?7:4,1.2));
   const restless=young?glance:glance*dark*(i===2?.98:.55);
   a.visible=true;a.n.copy(a.home);
   if(transit)a.n.lerp(brush[i],ease(u,.57,1.76)).normalize();
   a.down=1-Math.max(awake,answer,restless,i===2?.35*dark:0);
   a.listen=Math.max(glance,answer);
   a.alert=Math.max(.13*glance,answer)*(1-awake);
   a.jump=young?Math.abs(Math.sin(8*cycle))*glance*(1-answer)*.68:0;
   a.turn=.22*Math.sin(f*.69)+.32*a.listen*Math.cos(f);
   a.stride=12*u;a.gait=transit?ease(u,.46,.83):0;a.lean=0;
   direction.subVectors(den,a.n);
   if(transit)direction.lerp(forward.subVectors(brush[i],a.home).multiplyScalar(v.stage==='return'?-4:4),awake);
   if(territory&&trails[i]>0&&!transit){
     // Out and back along a fixed dry run. Turn the body before travelling,
     // pause by the water, glance over the shoulder, and walk back on the
     // same snow. A hand on this wolf stops the clock, not its feet position.
     const t=trails[i],target=territory.stroll[i],out=rise(t,.85,3.85),back=rise(t,8.68,3.85);
     const u=out-back,step=out*(1-out)*4+back*(1-back)*4;
     const standing=rise(t,0,.62)*(1-rise(t,12.57,.83));
     const face=rise(t,.13,.69)*(1-rise(t,12.54,.79));
     const look=rise(t,4.5,.61)*(1-rise(t,7.1,.65));
     a.n.lerp(target,u).normalize();
     a.down*=1-standing;a.jump=0;
     a.gait=step*(1-answer);a.stride=(out+back)*(i<2?24:14);
     a.lean=look*(1-answer)*(a.pup?.32:.67);
     a.listen=Math.max(a.listen,standing*.47*(1-look));
     direction.subVectors(den,a.home);
     basisAlong(a.rotation,a.n,direction);
     basisAlong(spin,a.n,toward.subVectors(target,a.home));
     spin.multiply(qr.setFromAxisAngle(axis,PI*rise(t,7.45,1.16)));
     a.rotation.slerp(spin,face);
   }else basisAlong(a.rotation,a.n,direction);
   plant(a);
 }
 function march(a,lane,p,yaw,gait,listen,flinch,t){
   a.n.copy(lane[0]).lerp(lane[1],p).normalize();
   basisAlong(a.rotation,a.n,direction.subVectors(lane[1],lane[0]));
   a.rotation.multiply(qr.setFromAxisAngle(direction.set(0,1,0),yaw));
   a.down=0;a.gait=gait;a.jump=flinch;a.listen=listen;
   a.alert=.44*flinch;a.turn=listen*(.47*Math.sin(t*.86)+.20);a.lean=0;
   plant(a);
 }
 function onRidge(dt){
   const prev=lead;
   if(v.stage==='approach'){
     lead=Math.min(1,lead+.25*dt);if(lead>=1)phase('listen');
   }else if(v.stage==='listen'){if(age>=hold)phase('retreat');}
   else if(v.stage==='startle'){if(age>=.38)phase('retreat');}
   else if(v.stage==='retreat'){
      lead=Math.max(0,lead-dt*.64*ease(age,.37,.64));
      if(!lead&&age>=.57){finish();return;}
   }
   alpha=ease(lead,0,.28);
   for(let i=0;i<2;i++){
     const a=pack[i],other=startled>=0&&i!==startled;
     const offset=age-(other?.38:i*.095);
     const turn=v.stage==='retreat'?PI*ease(offset,0,.55):0;
     const pace=dt?Math.min(1,Math.abs(lead-prev)/(.28*dt)):0;
     const listen=v.stage==='listen'?ease(offset,0,.47)*ease(hold-age,0,.41):0;
     const flinch=v.stage==='startle'&&(startled<0||i===startled)?Math.sin(PI*clamp(offset/.29,0,1)):0;
     // Two separate tracks. The companion looks over first, then follows.
     const lag=v.stage==='retreat'&&other?.15*rise(age,.37,.45)*ease(lead,0,.55):0;
     const distance=Math.min(1,lead+lag);
     a.stride=distance*(i?12.2:9.8)+turn*1.45;
     march(a,porch[i],distance,turn,pace,listen,flinch,clock+i*4.43);
     if(other&&v.stage==='startle')a.turn=(i?1:-1)*.36*rise(age,0,.35);
   }
   v.targetable=alpha>.8&&(v.stage==='approach'||v.stage==='listen');
 }
 function onPass(dt){
   const prior=huntDistance;
   if(v.stage==='scent'&&age>=1.53){phase('pursuit');quarry.stage='run';}
   if(v.stage==='pursuit'){
      const u=clamp(age/2.8,0,1);
      const gap=kind==='hare'?.54:.66;
      preyDistance=2.29+1.34*u;
      huntDistance=.91+(3.63-gap-.91)*u;
      if(u===1){caught=true;quarry.stage='fall';phase('catch');}
   }
   if(v.stage==='catch'){
     fall=rise(age,.075,.48);
     if(age>1.12)quarry.stage='still';
     if(age>3.58)phase('retreat');
   }
   if(v.stage==='startle'&&age>=.38)phase('retreat');
   if(v.stage==='retreat'){
     huntDistance=Math.max(.90,huntDistance-dt*1.32*ease(age,.46,.76));
     if(huntDistance<=.90&&age>.84){finish();return;}
   }
   if(quarry.stage==='escape')preyDistance+=dt*1.66;
   const gone=v.stage==='retreat'||v.stage==='startle';
   const run=v.stage==='pursuit'||quarry.stage==='escape';
   const gait=run?1:0;
   alpha=(mode?1:rise(lead,0,.6))*(v.stage==='retreat'?1-rise(age,.47,1.35):1);
   if(v.stage==='retreat'&&huntDistance<1.28)alpha=Math.min(alpha,1-rise(age,.31,.51));
   lead+=dt;
   const follow=clamp((huntDistance-.91)/.93,0,1);
   for(let i=0;i<2;i++){
      const a=pack[i],other=startled>=0&&i!==startled;
      // On a single-file path the rear wolf must make space first. Do not
      // move the front wolf back into its companion when the leader is hit.
      const gap=.868+.08*Math.sin(follow*PI);
      const lag=v.stage==='retreat'&&startled>=0&&!i?.23*rise(age,.45,.39)*ease(huntDistance,.9,1.48):0;
      const distance=huntDistance-i*gap+lag;
      const turn=v.stage==='retreat'?PI*ease(age-(other?.31:i*.07),0,.53):0;
      const jump=v.stage==='catch'&&!i?Math.sin(PI*clamp(age/.37,0,1)):v.stage==='startle'&&(startled<0||i===startled)?Math.sin(PI*clamp(age/.38,0,1)):0;
      a.stride=distance*(i?17.9:16.5)+turn;
      march(a,pass,distance/passSpan,turn,dt?Math.min(1,Math.abs(huntDistance-prior)/(.59*dt)):0,
          (v.stage==='scent'||(i&&v.stage==='catch'))?1:0,jump,clock+4*i);
      if(other&&v.stage==='startle')a.turn=(i?1:-1)*.36*rise(age,0,.35);
      if(v.stage==='catch'&&!i)a.lean=rise(age,.19,.28)*(.83+.13*Math.sin(age*8))*(1-rise(age,3.01,.56));
   }
   v.targetable=!gone;
   qn.copy(pass[0]).lerp(pass[1],Math.min(1,preyDistance/passSpan)).normalize();
   basisAlong(qr,qn,direction.subVectors(pass[1],pass[0]));
   if(caught)quarryFade=v.stage==='retreat'?1-rise(age,.15,.49):1;
   else quarryFade=1-rise(preyDistance,passSpan-.38,.38);
   quarry.visible=quarryFade>.01;
   prey.pose(qn,qr,R+map.height(qn),gait,(preyDistance-2.29)*(kind==='hare'?19:14),fall,quarryFade);
 }
 function update(wallSecs,dt,{dark=0,preview=false,sunDirection=null}={}){
   dt=Number.isFinite(dt)?clamp(dt,0,.15):0;
   clock+=dt;age+=dt;
   const demo=preview===true?'wolf':preview||false;
   if(demo!==mode){
     mode=demo;home();trails.fill(0);
     if(demo==='wolf')begin('porch',.61,22);
     if(demo==='wolf-deer'||demo==='wolf-hare')begin(demo.slice(5),1,0);
   }
   if(territory&&sunDirection?.isVector3&&!mode)sunlight.copy(sunDirection).normalize();else sunlight.set(0,0,0);
   v.denNight=nightAt(den,dark);
   if(!mode&&Number.isFinite(wallSecs)){
     const gap=wallSecs-last;last=wallSecs;
     if((gap>160||gap< -60)&&(v.encounter!=='den'||v.stage==='depart'||v.stage==='return'))home();
     if(v.encounter==='den'&&v.stage==='rest'&&!trails[0]&&!trails[1]){
       const slot=Math.floor(wallSecs/PERIOD);
       const seed=(Math.imul(slot,2654435761)>>>0)/4294967296;
       const index=wallSecs-slot*PERIOD-50-1090*seed;
       const local=nightAt(seed<.61?porch[0][1]:pass[0],dark);
       if(local>=.62&&spent!==slot&&index>=0&&index<=144){
         spent=slot;try{globalThis.localStorage?.setItem(KEY,String(slot));}catch{}
         kind=seed<.61?'porch':seed<.83?'hare':'deer';
         hold=19+16*seed;phase('depart');v.targetable=false;
       }
     }
     if(nightAt(kind==='porch'?porch[0][1]:pass[0],dark)<.38){
       if(v.stage==='depart')home();
       else if(v.encounter!=='den'&&v.targetable)shoo('tap');
     }
   }
   if(v.stage==='depart'&&age>=1.82)begin(kind,0,hold);
   if(v.stage==='return'&&age>=1.82)home();
   if(v.stage==='notice'&&age>5.8)phase('rest');
   if(v.visible&&v.encounter==='porch')onRidge(dt);
   else if(v.visible&&v.encounter!=='den')onPass(dt);
   if(v.encounter==='den')alpha=v.stage==='depart'?1-rise(age,1.22,.59):v.stage==='return'?rise(age,0,.59):1;
   for(let i=0;i<5;i++){
     if(territory&&(i>=2||v.encounter==='den'&&!['depart','return'].includes(v.stage))){
       if(trails[i]>0){
         if(clock-pack[i].touched>4.3)trails[i]+=dt;
         if(trails[i]>=13.4){trails[i]=0;begins[i]=clock+23+11*i+7*Math.sin(clock*.13+i);}
       }else if(clock>=begins[i]&&v.denNight>.46&&clock-pack[i].touched>5.4&&
            (i>=2||!trails[1-i])&&(i<3||!trails[7-i]))trails[i]=.001;
     }
     if(i>=2||v.encounter==='den')denPose(i,v.denNight);
     if(i<2)pack[i].visible=v.visible&&alpha>.01;
   }
   v.count=pack[0].visible?5:3;
   together=v.encounter==='den'&&alpha===1;
   if(familyShown)family.write(clock,1,together?5:3);
   if(!together&&roamShown&&pack[0].visible)roam.write(clock,alpha);
   roam.root.visible=!together&&roamShown&&pack[0].visible;
   return v;
 }
 // Beyond an adult's ears by a wide margin, including at maximum zoom.
 // Reject a whole group only if all its members are safely hidden by the planet.
 function cull(camera){
    eye.copy(camera.position).normalize();
    const was=familyShown,wasRoaming=roamShown;
    // Closed sphere, not an arbitrary longitude: horizon of the eye plus
    // horizon of the tallest ear and angular allowance for a moving brush.
    const horizon=Math.acos(Math.min(1,(R-.045)/camera.position.length()))+Math.acos((R-.045)/(R+1.03))+.112;
    const edge=Math.cos(horizon);
    familyShown=eye.dot(pack[2].n)>edge||eye.dot(pack[3].n)>edge||eye.dot(pack[4].n)>edge;
    roamShown=eye.dot(pack[0].n)>edge||eye.dot(pack[1].n)>edge;
    if(together)familyShown||=roamShown;
    if(!was&&familyShown)family.write(clock,1,together?5:3);
    if(!together&&!wasRoaming&&roamShown&&pack[0].visible)roam.write(clock,alpha);
    if(prey)prey.root.visible=prey.shade.visible=quarry.visible&&eye.dot(qn)>edge;
    if(cave)cave.visible=eye.dot(territory.mouth)>edge-.05;
    family.root.visible=familyShown;
    roam.root.visible=!together&&roamShown&&pack[0].visible;
 }
 // The family draw order is not pack order: the residents precede the
 // travelling pair. Resolve identity via actor rather than instanceId.
 function pick(raycaster){
   const residents=family.pick(raycaster),visitors=roam.pick(raycaster);
   const nearest=visitors&&(!residents||visitors.distance<residents.distance)?visitors:residents;
   let candidate=nearest?{distance:nearest.distance,index:pack.indexOf(nearest.actor)}:null;
   if(prey?.root.visible&&quarry.visible&&!caught&&v.targetable){
     const h=raycaster.intersectObject(prey.root,true)[0];
     if(h&&(!candidate||h.distance<candidate.distance))candidate={distance:h.distance,index:pack.length};
   }
   if(!candidate)return null;
   if(cave?.visible&&raycaster.intersectObject(cave,false)[0]?.distance<candidate.distance)return null;
   return candidate;
 }
 const coverRay=new T.Raycaster(),hits=[];
 function hit(ray){
   let nearest=Infinity;probed=-1;
   const limit=ray.intersectSphere(planet,intersection)?ray.origin.distanceTo(intersection):Infinity;
   for(let i=0;i<pack.length;i++){
     const a=pack[i];
     if(!a.visible||(i<2&&!v.targetable))continue;
     sphere.center.copy(a.point).addScaledVector(a.n,(.278-.127*a.down)*a.size);
     sphere.radius=(a.pup?.355:.31)*a.size;
     if(!ray.intersectSphere(sphere,intersection))continue;
     const d=ray.origin.distanceTo(intersection);
     if(d<limit&&d<nearest){nearest=d;probed=i;}
   }
   if(cave?.visible&&probed>=0){
     coverRay.ray.copy(ray);coverRay.far=nearest;hits.length=0;
     coverRay.intersectObject(cave,false,hits);
     if(hits.length){probed=-1;return Infinity;}
   }
   return nearest;
 }
 function resetPreview(){mode=null;home();}
 function reviewView(kind){
   if(!territory)return map.toN(kind==='pack-den'?DEN_VIEW:kind==='wolf'?WOLF_VIEW:HUNT_VIEW);
   if(kind==='pack-den')return den.clone();
   if(kind==='wolf')return territory.porchView.clone();
   return pass[0].clone().lerp(pass[1],.52).normalize();
 }
 return {update,pick,tapIndex,hit,shoo,interact,tap:interact,cull,resetPreview,reviewView,state:()=>v};
}
