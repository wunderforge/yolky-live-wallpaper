import * as T from 'three';
import {woodRound as work} from './snow-household.js';
import {Facets} from './winter-mesh.js';
import {RADIUS as LEGACY_RADIUS} from './sphere-map.js';
const V=T.Vector3, ease=T.MathUtils.smoothstep, clamp=T.MathUtils.clamp;
// Three short lengths of split pine, bound together. Drawn once, not
// as loose pieces. Both mittens share the same target as the bundle.
export function makeKindling(root,mat){
 const g=new Facets(),r=[0,0,Math.PI/2];
 for(const [y,z,length] of [[-.027,.044,.516],[-.027,-.045,.555],[.050,.002,.485]]){
   g.barrel(0x774331,0,y,z,.095,length,.095,1,7,r);
   for(const s of [-1,1])g.barrel(0xf3ba6e,length*.5*s,y,z,.079,.009,.079,1,7,r);
 }
 for(const s of [-1,1])g.barrel(0xb38c5b,.096*s,.002,0,.203,.024,.203,1,8,r);
 const wood=g.mesh(root,'Three sticks for the stove',mat);
 wood.scale.setScalar(.638);wood.visible=false;return wood;
}

export function ownerTrip(home,map,lodge,at,owner,material){
 const RADIUS=map.radius??LEGACY_RADIUS;
 const n=new V(),f=new V(),base=at(.12,-.39),pile=at(1.674,-1.245),feet=at(1.674,-.728);
 const level=(normal)=>normal.clone().multiplyScalar(RADIUS+map.height(normal));
 const local=(x,y,z)=>new V(x,y,z).applyMatrix4(lodge);
 const a=new V(),b=new V(),p=new V(),q=new V(),cross=new V(),returnDir=new V();
 // True floor heights: entry sill, porch planks, two oak steps, snow.
 const shared=[[0,local(0,.13,.274)],[.34,local(0,.13,.330)],[.84,local(0,.13,.567)],[1.18,local(0,.13,.713)]];
 const walk=[...shared,[1.67,local(.194,.130,.735)],[1.98,local(.314,.081,.762)],[2.27,local(.384,.012,.862)],[2.8,level(base)]];
 const wood=[...shared,[1.84,local(-.230,.13,.731)],[2.30,local(-.357,.131,.664)],[2.90,local(-.513,-.042,.600)],[3.55,local(-.730,-.074,.591)],[4.2,level(feet)]];
 const toward=(v,N)=>v.addScaledVector(N,-v.dot(N)).normalize();
 const stackDir=toward(pile.clone(),feet);
 const endDir=toward(at(.08,.16),base),pit=at(.65,-.54);
 const landing=level(pit).addScaledVector(pit,.126);
 function sample(track,t,out){
   let j=1;while(j<track.length-1&&track[j][0]<t)j++;
   const [t0,x]=track[j-1],[t1,y]=track[j];
   return out.lerpVectors(x,y,clamp((t-t0)/(t1-t0),0,1));
 }
 function turnTo(v,goal,k){
   const angle=Math.atan2(cross.crossVectors(v,goal).dot(n),v.dot(goal));
   return v.applyAxisAngle(n,k*angle);
 }
 // At rest the original facade remains in its original batch. While the
 // door moves, an opening and the hinged leaf sit in front of that facade.
 const shadow=new Facets().set(lodge);
 shadow.box(0x382421,0,.426,.579,.303,.618,.011);
 shadow.box(0x955236,0,.129,.587,.282,.026,.022);
 const gap=shadow.mesh(home,'Amber threshold',material);
 const hinge=new T.Group();home.add(hinge);lodge.decompose(hinge.position,hinge.quaternion,hinge.scale);
 const g=new Facets();
 g.box(0x267d78,0,.426,0,.296,.619,.032);
 for(let k=0;k<4;k++)g.box(0x28918b,-.105+.070*k,.426,.019,.066,.605,.012);
 g.box(0xffc363,0,.566,.028,.106,.119,.009);
 g.box(0x774433,0,.566,.036,.014,.115,.011);g.box(0x774433,0,.566,.036,.111,.012,.011);
 g.ball(0xecad51,.107,.393,.031,.038,.038,.038);
 const door=g.mesh(hinge,'Pine door',material);
 const state={ownerN:n,ownerFacing:f,feet:p,walking:0,grip:0,crouch:0,lift:0,stoop:0,stack:null};
 // Anchor before pickup: same point used by the mittens and split logs.
 const stack=new T.Matrix4().makeBasis(new V().crossVectors(feet,stackDir).normalize(),feet,stackDir).setPosition(level(feet));
 state.stack=new T.Vector3(0,.350,.427).multiplyScalar(.638).applyMatrix4(stack);
 state.stackQ=new T.Quaternion().setFromRotationMatrix(stack);
 let prior=null,prevTime=0,turnDelta=0;
 return function renderOwner(input){
   const {ownerMode:mode='inside',ownerTime:t=0,clock=0}=input;
   const hauling=mode==='wood',arriving=mode==='enter',outside=mode==='outside';
   const carrying=hauling&&input.carryBundle;
   const goHome=arriving||(hauling&&t>work.pickup);
   // Follow the original plank and snow route. Hold *outside* on the
   // corner of the stoop to reach the ring; never walk over bowls or fire.
   const tending=carrying&&t>=work.porch&&t<=work.back;
   const progress=hauling?Math.min(t,4.2,carrying?
     Math.max(1.84,work.dryEnd-t)-Math.max(0,t-work.back):work.dryEnd-t):arriving?2.8-t:t;
   const knocking=mode==='knock';
   const doorOpen=!knocking&&!outside&&mode!=='inside'?ease(progress,0,.41)*(1-ease(progress,1.29,1.85)):0;
   // Keep the original facade throughout the wait. Swap only when opening.
   gap.visible=doorOpen>.005;
   hinge.visible=gap.visible;
   if(hinge.visible){
     const side=hauling?1:-1,angle=side*doorOpen*1.55;
     door.position.set(side*.148*(1-Math.cos(angle)),0,.608+side*.148*Math.sin(angle));
     door.rotation.y=angle;
   }
   const actor=owner.actor;
   actor.userData.chore=!hauling?'':t<4.65?'to-block':t<work.pickup?'split':
     t<work.leave?(carrying?'lift':'stack'):!carrying||t>work.back?'return':tending?'tend':'carry';
   actor.userData.inDoorway=!outside&&progress<1.34;
   actor.userData.ownerMode=mode;actor.userData.ownerTime=t;
   actor.visible=outside||((hauling||arriving||mode==='exit')&&progress>.335);
   if(!actor.visible){owner.wood.visible=false;prior=null;return}
   if(outside){
     prior='outside';owner.update(input);
     returnDir.set(0,0,1).applyQuaternion(actor.quaternion);return;
   }
   if(arriving&&prior!=='enter'&&prior!=='outside')returnDir.copy(input.ownerFacing);
   const path=hauling?wood:walk,atEnd=hauling?4.2:2.8,u=Math.min(progress,atEnd);
   sample(path,u,p);n.copy(p).normalize();
   sample(path,Math.max(0,u-.15),a);sample(path,Math.min(atEnd,u+.15),b);
   toward(f.subVectors(b,a),n);
   if(hauling){
     if(goHome)f.negate();
     const target=toward(q.copy(stackDir),n);
     turnTo(f,target,ease(t,4.0,4.82)*(1-ease(t,8.48,work.leave)));
     if(carrying)turnTo(f,toward(q.copy(pit),n),ease(t,work.porch-.18,work.porch+.54)*(1-ease(t,work.back-.51,work.back+.12)));
   }else{
     if(arriving)f.negate();
     const target=toward(q.copy(endDir),n);
     if(!arriving)turnTo(f,target,ease(progress,2.47,2.80));
     else if(t<.58){
       // Compute the signed difference once; never switch wrap direction
       // while pivoting back toward the step from the previous walk.
       if(prior!=='enter'){
         toward(q.copy(returnDir),n);
         turnDelta=Math.atan2(cross.crossVectors(f,q).dot(n),f.dot(q));
       }
       f.applyAxisAngle(n,turnDelta*(1-ease(t,0,.58)));
     }
   }
   state.walking=tending||(prior===mode&&Math.abs(t-prevTime)<1e-6)?0:Math.min(.54,a.distanceTo(b)/.30)*(1-ease(progress,atEnd-.09,atEnd+.08));
   state.clock=clock;state.stoop=ease(progress,.24,.55)*(1-ease(progress,1.20,1.70));
   const pick=hauling?ease(t,7.14,7.71)*(1-ease(t,7.78,8.45)):0;
   const lean=tending?ease(t,work.porch+.32,work.deposit-.24)*(1-ease(t,work.deposit+.16,work.back-.20)):0;
   state.crouch=pick+.82*lean;
   state.grip=hauling?ease(t,7.23,7.73)*(1-(carrying?ease(t,work.deposit-.47,work.deposit-.28):ease(t,7.84,8.38))):0;
   state.lift=carrying?ease(t,7.78,8.45):0;
   state.firewood=hauling&&t<(carrying?work.deposit+.26:8.47);
   state.chopTime=hauling?t:-1;
   state.landing=landing;state.lean=lean;
   state.drop=carrying?clamp((t-work.deposit+.42)/.42,0,1):0;
   state.sink=carrying?ease(t,work.deposit,work.deposit+.26):hauling?ease(t,7.88,8.47):0;
   state.activity=input.activity==='carry-log'?'carry-log':'none';
   owner.update(state);prior=mode;prevTime=t;
 };
}

