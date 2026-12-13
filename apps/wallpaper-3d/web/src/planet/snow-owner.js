import * as T from 'three';
import {makeKindling} from './snow-chores.js';
import { Facets } from './winter-mesh.js';
import {RADIUS as LEGACY_RADIUS} from './sphere-map.js';
const V=T.Vector3, Y=new V(0,1,0), down=new V(0,-1,0);
const coat=0xb34838, plaid=0x8b3627, boots=0x402f2a, dark=0x243746, cuffs=0x456373, honey=0xf5af3d, cream=0xffe8ba, glove=0xb56a35;

// A folded spread with a dark cloth cover, ivory paper and a red ribbon.
// Each prop is a single batch, made only on its first outing.
function openBook(hips,material){
  const g=new Facets(),tilt=new T.Matrix4().makeRotationX(-.62);
  for(const s of [-1,1]){
    g.set(tilt.clone().multiply(new T.Matrix4().makeRotationZ(s*.30)));
    g.box(0x144851,s*.108,0,0,.216,.023,.243);
    g.box(cream,s*.101,.021,0,.198,.023,.222);
    for(const z of [-.044,0,.044])g.box(0xae7f59,s*.103,.034,z,.128,.004,.012);
  }
  g.set(tilt).box(0xd23b23,.025,.029,-.103,.027,.012,.126);
  return g.mesh(hips,'Reading by the fire',material);
}
function splitLog(actor,material){
  const g=new Facets(),cross=[0,0,Math.PI/2];
  g.barrel(0x874329,0,0,0,.111,.426,.112,1,7,cross);
  // Freshly split pine stays visible from above against the dark stoop.
  g.box(0xffcc75,0,.049,.011,.423,.012,.065,[Math.PI/14,0,0]);
  for(const s of [-1,1])g.barrel(0xffce81,s*.214,0,0,.093,.011,.093,1,7,cross);
  return g.mesh(actor,'A split log for the hearth',material);
}

// The owner's face is intentionally iconic, not a personalised likeness.
// The loose jacket, scarf and pom stay readable at the normal phone scale.
export function makeOwner(root,map,material){
 const RADIUS=map.radius??LEGACY_RADIUS;
  const actor=new T.Group(),hips=new T.Group();actor.name='Yolky’s woodcutter';root.add(actor);actor.add(hips);
  
  // Scale from the foot origin. The reach solver below still resolves the
  // moving crown in local hip space; no baked endpoint in body units.
  actor.scale.setScalar(0.638);
  const sides=[-1,1], legs=[],arms=[];
  for(const sign of sides){
    const leg=new Facets();
    leg.barrel(dark,0,-.133,0,.125,.286,.13,1.14,7);
    leg.barrel(cuffs,0,-.253,0,.136,.050,.133,1,7);
    leg.barrel(boots,0,-.302,0,.14,.078,.141,.98,7);
    leg.box(boots,0,-.34,.028,.13,.085,.20);
    leg.box(0x855339,0,-.382,.03,.132,.019,.203);
    const joint=leg.mesh(actor,'Snow boot '+sign,material);
    joint.position.set(.074*sign,.389,0);legs.push(joint);
    const upper=new Facets(), lower=new Facets();
    upper.barrel(coat,0,-.103,0,.12,.23,.132,1.12,7);
    upper.barrel(plaid,0,-.058,0,.135,.035,.145,.99,7);
    upper.chip(coat,0,-.015,0,.153,.148,.15);
    lower.barrel(coat,0,-.066,0,.105,.158,.115,1.17,7);
    lower.barrel(plaid,0,-.138,0,.117,.034,.121,1,7);
    lower.ball(glove,0,-.188,.004,.108,.125,.12);
    lower.ball(honey,-.031*sign,-.17,.035,.061,.082,.066);
    arms.push({a:upper.mesh(hips,'Plaid shoulder '+sign,material),b:lower.mesh(hips,'Leather mitten '+sign,material),sign});
  }
  const trunk=new Facets();
  trunk.barrel(coat,0,.133,0,.351,.355,.233,.857,8);
  trunk.barrel(plaid,0,.006,0,.357,.042,.233,.982,8);
  trunk.barrel(plaid,0,.195,0,.333,.029,.223,.978,8);
  trunk.box(0x5e3431,0,.104,.108,.023,.28,.021);
  for(let i=0;i<3;i++)trunk.ball(honey,0,.05+i*.078,.125,.022,.022,.023);
  for(const k of sides)trunk.box(plaid,k*.091,.074,.098,.08,.088,.027,[0,k*.35,k*.06]);
  trunk.barrel(honey,0,.297,.003,.338,.074,.259,1.01,8);
  trunk.barrel(cream,0,.31,.004,.343,.025,.262,1.01,8);
  trunk.box(honey,-.084,.223,.132,.062,.178,.037,[.08,-.08,-.21]);
  trunk.box(cream,-.104,.154,.134,.065,.022,.043,[.08,-.08,-.21]);
  trunk.mesh(hips,'Wool check coat',material);
  const face=new Facets();
  face.ball(boots,0,.109,-.022,.302,.309,.285);
  face.ball(0xe9ab7b,0,.117,.026,.278,.269,.266);
  face.ball(0x754233,0,.043,.049,.248,.148,.203);
  face.ball(0xf29063,0,.084,.151,.065,.052,.052);
  for(const s of sides){
    face.chip(0xc17e56,.127*s,.107,.013,.062,.087,.064);
    face.ball(0x392b2a,.056*s,.123,.142,.029,.032,.027);
    face.ball(0xe68b67,.082*s,.091,.126,.049,.029,.028);
    face.box(0x633831,.054*s,.151,.145,.049,.014,.021,[0,0,s*.12]);
  }
  face.ball(0x2a737e,0,.186,-.011,.339,.222,.337);
  face.barrel(0x248391,0,.168,-.009,.351,.068,.356,.964,13);
  face.barrel(cream,0,.179,-.009,.353,.017,.358,1,13);
  face.ball(honey,-.024,.315,-.029,.123,.121,.127);
  const head=face.mesh(hips,'Knitted cap and pom',material);head.position.set(0,.321,.006);
  let sandwich=null,book=null,log=null,packet=null;
  function herbs(){
    const g=new Facets();
    g.roundBox(0xcb7829,0,0,0,.255,.145,.168,.028);
    g.box(0xf1bd63,0,.052,0,.268,.026,.175);
    g.box(0x704127,0,0,0,.029,.158,.18);
    for(const s of [-1,0,1]){
      g.barrel(0x3b7551,.043*s,.098,0,.043,.112,.047,.3,6,[0,0,-s*.46]);
    }
    return g.mesh(hips,'Ochre parcel of mountain herbs',material);
  }
  const hands=new V(),landing=new V(0,.196,.63),level=new T.Quaternion();
  function biteProp(mitten){
    const g=new Facets();
    g.roundBox(0xe7a24d,0,-.20,.078,.129,.045,.104,.019,[.06,0,.1]);
    g.roundBox(0x749646,0,-.219,.078,.132,.020,.100,.008);
    g.roundBox(0xf2c782,0,-.237,.078,.132,.032,.100,.012);
    sandwich=g.mesh(mitten,'The woodcutter’s sandwich',material);return sandwich;
  }
  const right=new V(),ahead=new V(),rot=new T.Matrix4(), wrist=new V(), target=new V(), drive=new V(), bend=new V();
  const wood=makeKindling(root,material),mitten=new V(),hipInv=new T.Matrix4();
  let phase=0,last=0;
  function link(mesh,start,end,restLength) {
    drive.subVectors(end,start);const length=drive.length();
    mesh.position.copy(start);mesh.quaternion.setFromUnitVectors(down,drive.normalize());
    mesh.scale.y=length/restLength;
  }
  function update({clock,ownerN:n,ownerFacing:heading,walking=0,pat=0,headWorld,feet,firewood=false,stack,stackQ,stoop=0,crouch=0,grip=0,lift=0,handFood=false,activity,activityBlend=1,ownerTime=0}){
    const stride=Math.min(1,walking/.5), wave=Math.sin(clock*11);
    phase+=(Math.max(0,Math.min(.2,clock-last))*walking*13.45);last=clock;
    const step=Math.sin(phase)*stride, rise=step*step*.028, pet=headWorld?Math.min(1,Math.max(0,pat)):0;
    const work=firewood||pet||handFood?0:T.MathUtils.clamp(activityBlend,0,1);
    const tend=activity==='tend'?work:0,read=activity==='read'?work:0;
    const greet=activity==='door'?work:0,ward=activity==='ward'?work:0;
    const trade=activity==='trade'?work:0,carrying=!!actor.userData.herbs;
    const reach=trade*T.MathUtils.smoothstep(ownerTime,.78,1.86)*(1-T.MathUtils.smoothstep(ownerTime,2.81,3.76));
    const receive=carrying?1:reach;
    if(carrying||trade){
      hands.set(0,.061+.055*reach,.217+.116*reach);
      if(carrying){
        packet??=herbs();packet.position.copy(hands);packet.visible=true;
      }
    }
    if(packet&&!carrying)packet.visible=false;
    if(tend){
      const lean=T.MathUtils.smoothstep(ownerTime,.53,1.32)*(1-T.MathUtils.smoothstep(ownerTime,1.56,2.44));
      crouch+=tend*(.25+.68*lean);
      hands.set(0,.101-.014*lean,.255+.085*lean);
    }
    if(feet)actor.position.copy(feet);else actor.position.copy(n).multiplyScalar(RADIUS+map.height(n));
    ahead.copy(heading).addScaledVector(n,-n.dot(heading)).normalize();
    right.crossVectors(n,ahead).normalize();actor.setRotationFromMatrix(rot.makeBasis(right,n,ahead));
    hips.position.set(0,.391-rise*.46-.019*pet+.003*Math.sin(clock*2.1),0);
    hips.rotation.set(.042+.327*pet+.032*stride,-.069*step,.032*step+.044*pet);
    head.rotation.set(-.05+.246*pet+.018*Math.sin(clock*1.9),.094*Math.sin(clock*.91),-.045*pet);
    hips.rotation.x+=.49*crouch+.14*stoop-.09*lift;
    hips.position.y-=.08*crouch+.052*stoop;
    head.rotation.x+=.32*crouch+.17*stoop;
    // One high, friendly wave, or two broad outward sweeps. Drive the
    // mittens on arcs (not straight through the shoulders when rising).
    let sweep=0;
    if(greet){
      sweep=Math.sin((ownerTime-.65)*6.4)*(1-T.MathUtils.smoothstep(ownerTime,2.2,2.95));
      head.rotation.x-=greet*(.34+.065*Math.sin(ownerTime*4.1));
      head.rotation.z+=.145*greet;
      hips.rotation.z+=.065*greet;
    }else if(ward){
      sweep=.5+.5*Math.cos((ownerTime-.91)*6.76);
      hips.rotation.x+=ward*(.04+.11*sweep);
      head.rotation.x+=ward*(.09-.08*sweep);
    }
    if(trade){
      const nod=T.MathUtils.smoothstep(ownerTime,2.95,3.58)*(1-T.MathUtils.smoothstep(ownerTime,3.65,4.36));
      hips.rotation.x+=.12*reach;
      head.rotation.x+=.36*nod+.09*reach;
      head.rotation.z+=.10*Math.sin(3.5*ownerTime)*trade;
    }
    if(read){
      hips.rotation.x+=.082*read;
      head.rotation.x+=read*(.68+.04*Math.sin(ownerTime*1.67));
      hands.set(0,.12+.009*Math.sin(ownerTime*1.4),.298);
      book??=openBook(hips,material);
      book.position.copy(hands);book.position.y-=.18*(1-read);
      book.scale.setScalar(T.MathUtils.smoothstep(read,.17,.91));
    }
    if(book)book.visible=read>.17;
    wood.visible=firewood;
    if(handFood&&!sandwich)biteProp(arms[0].b);
    if(sandwich)sandwich.visible=handFood;
    const age=clock-(actor.userData.hello??-Infinity);
    if(age>=0&&age<1.43){
      const hi=T.MathUtils.smoothstep(age,0,.21)*(1-T.MathUtils.smoothstep(age,1.03,1.43));
      head.rotation.x-=.47*hi;head.rotation.y+=actor.userData.sign*.86*hi;
      head.rotation.z+=.095*hi;hips.rotation.y+=actor.userData.sign*.29*hi;
    }
    // Handoff from both mittens to the pit. The landing coincides with
    // the visit's refuel instant; let the stick settle into the pile.
    if(tend>.17&&ownerTime<1.90){
      log??=splitLog(actor,material);
      const u=T.MathUtils.clamp((ownerTime-1.28)/.34,0,1);
      log.position.copy(hands).applyQuaternion(hips.quaternion).add(hips.position).lerp(landing,u);
      log.position.y+=.36*u*(1-u)-.18*(1-tend);
      log.quaternion.copy(hips.quaternion).slerp(level,u);
      log.scale.setScalar(T.MathUtils.smoothstep(tend,.17,.88)*(1-T.MathUtils.smoothstep(ownerTime,1.62,1.90)));
      log.visible=true;
    }else if(log)log.visible=false;
    if(firewood){
      hips.updateWorldMatrix(true,false);
      if(lift===0){
        wood.position.copy(stack);wood.quaternion.copy(stackQ);
      }else{
        wood.position.set(0,.350+.164*lift-.014*rise,.427-.168*lift).applyMatrix4(actor.matrixWorld);
        wood.quaternion.copy(actor.quaternion);
      }
      hipInv.copy(hips.matrixWorld).invert();
    }
    if(pet>0){hips.updateWorldMatrix(true,false);target.copy(headWorld);hips.worldToLocal(target);target.y+=.033+.019*wave;}
    for(let i=0;i<2;i++){
      const sign=sides[i],leg=legs[i],{a,b}=arms[i];
      leg.rotation.x=.44*sign*step;
      leg.scale.y=1-(.08*crouch+.052*stoop)/.389;
      leg.position.y=.389-.08*crouch-.052*stoop-rise+.044*stride*Math.max(0,sign*Math.cos(phase));
      const shoulder=a.position.set(sign*.154,.251,.004),elbow=b.position;
      wrist.set(sign*(.195+.03*pet),-.128+.036*rise,.042+.134*step*sign);
      if(ward||(greet&&sign===1)){
        const raise=ward||greet;
        const angle=.108+raise*(ward?2.12-.66*sweep:2.42+.31*sweep);
        const radius=.381-raise*(ward?.065+.044*sweep:.068);
        wrist.set(sign*(.154+radius*Math.sin(angle)),.251-radius*Math.cos(angle),
          .042+raise*(ward?.088+.133*sweep:.099));
      }
      if(receive){
        mitten.set(sign*.134,hands.y-.033,hands.z-.014);wrist.lerp(mitten,receive);
      }
      if(tend||read){
        mitten.set(sign*.164,hands.y-.023,hands.z-.016);
        if(tend)mitten.z-=.123*T.MathUtils.smoothstep(ownerTime,1.38,2.19);
        wrist.lerp(mitten,read||tend);
      }
      if(sign===-1&&handFood)wrist.set(-.147,.019,.22);
      if(sign===-1&&pet>0)wrist.lerp(target,pet);
      if(grip>0){
        mitten.set(sign*.174,-.054,.004).multiplyScalar(.638).applyQuaternion(wood.quaternion).add(wood.position).applyMatrix4(hipInv);
        wrist.lerp(mitten,grip);
      }
      drive.subVectors(wrist,shoulder);
      const len=drive.length();
      bend.set(sign*.38,-.6,-.9);bend.addScaledVector(drive,-drive.dot(bend)/Math.max(.000001,len*len)).normalize();
      elbow.copy(shoulder).lerp(wrist,.50).addScaledVector(bend,Math.sqrt(Math.max(.0002,.205*.205-len*len*.25)));
      link(a,shoulder,elbow,.206);link(b,elbow,wrist,.188);
    }
  }
  
  actor.traverse(obj=>{if(obj.isMesh)obj.receiveShadow=true;});
  return {actor,wood,update};
}

