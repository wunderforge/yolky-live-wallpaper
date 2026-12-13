import * as T from 'three';
import {makeKnitPieces} from './alpine-knit.js';
import {woodRound as round} from './snow-household.js';
import {makeKindling} from './snow-chores.js';
import { Facets } from './winter-mesh.js';
import {RADIUS as LEGACY_RADIUS} from './sphere-map.js';
const V=T.Vector3, Y=new V(0,1,0), down=new V(0,-1,0);
const cream=0xffe8ba;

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

// Low-poly wooden maul; handle and head follow one two-handed arc.
// The work surface is the pale split pine at z=.427 in actor space.
function makeSplitter(actor,material){
  const g=new Facets();
  g.barrel(0x9b512b,0,0,.072,.041,.397,.041,.86,7,[Math.PI/2,0,0]);
  g.box(0x44444b,0,.026,.261,.114,.139,.115);
  g.box(0xc6d1d7,0,-.039,.265,.044,.049,.156);
  g.box(0xf1b668,0,.092,.259,.051,.017,.045);
  const tool=g.mesh(actor,'Splitting maul',material);
  const f=new Facets();
  for(const s of [-1,1]){
    f.chip(0xffd88c,s*.086,.025,.002,.055,.021,.069,[.4,0,s*.5]);
    f.chip(0xd28043,s*.055,.043,.022,.034,.029,.044,[.6,s*.3,0]);
  }
  const chips=f.mesh(actor,'Flying pine chips',material);chips.visible=false;
  return {tool,chips};
}

// The owner's face is intentionally iconic, not a personalised likeness.
// The loose jacket, scarf and pom stay readable at the normal phone scale.
export function makeOwner(root,map,material,role='owner'){
 const RADIUS=map.radius??LEGACY_RADIUS;
  const actor=new T.Group(),hips=new T.Group();actor.name='Yolky’s woodcutter';root.add(actor);actor.add(hips);
  
  // Scale from the foot origin. The reach solver below still resolves the
  // moving crown in local hip space; no baked endpoint in body units.
  actor.scale.setScalar(0.638);
  const sides=[-1,1], legs=[],arms=[];
  const {limbs,trunk,face}=makeKnitPieces(role);
  for(const {sign,leg,upper,lower} of limbs){
    const joint=leg.mesh(actor,'Snow boot '+sign,material);
    joint.position.set(.074*sign,.389,0);legs.push(joint);
    arms.push({a:upper.mesh(hips,'Plaid shoulder '+sign,material),b:lower.mesh(hips,'Leather mitten '+sign,material),sign});
  }
  trunk.mesh(hips,'Wool check coat',material);
  const head=face.mesh(hips,'Knitted cap and pom',material);head.position.set(0,.321,.006);
  let sandwich=null,book=null,log=null,packet=null,splitter=null;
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
  function update({clock,ownerN:n,ownerFacing:heading,walking=0,pat=0,headWorld,feet,firewood=false,stack,stackQ,stoop=0,crouch=0,grip=0,lift=0,handFood=false,activity,activityBlend=1,ownerTime=0,chopTime=-1,landing:pit,lean=0,drop=0,sink=0}){
    const stride=Math.min(1,walking/.5), wave=Math.sin(clock*11);
    phase+=(Math.max(0,Math.min(.2,clock-last))*walking*13.45);last=clock;
    const step=Math.sin(phase)*stride, rise=step*step*.028, pet=headWorld?Math.min(1,Math.max(0,pat)):0;
    const work=firewood||pet||handFood?0:T.MathUtils.clamp(activityBlend,0,1);
    const tend=activity==='tend'?work:0,read=activity==='read'?work:0;
    const stock=activity==='carry-log'||activity==='tend'&&ownerTime<1.38;
    if(stock)hands.set(0,.101,.255);
    const u=chopTime,S=T.MathUtils.smoothstep;
    const splitting=S(u,4.65,4.94)*(1-S(u,6.84,7.14));
    if(splitter){splitter.tool.visible=false;splitter.chips.visible=false;}
    if(splitting>0){
      splitter??=makeSplitter(actor,material);
      const {tool,chips}=splitter;
      const hit=u<round.first+.16?round.first:round.second;
      const lift=S(u,hit-.81,hit-.33)*(1-S(u,hit-.27,hit));
      tool.visible=true;tool.scale.setScalar(splitting);
      tool.position.set(0,.467+.220*lift,.167+.051*lift);
      tool.rotation.x=-1.04*lift;
      crouch+=splitting*(.52-.60*lift);
      const age=u>=round.second?u-round.second:u-round.first;
      if(age>=0&&age<.34){
        const k=age/.34;
        chips.visible=true;chips.position.set(0,.42+.14*4*k*(1-k),.427-.068*k);
        chips.scale.set(1+1.7*k,1-k,1-k);
      }
    }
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
    }else if(!firewood&&!pet&&!handFood&&!stock&&!splitting&&!actor.userData.chore&&(!activity||activity==='none'||activity==='read')){
      // React to the actual animal. Never turn the whole walking route,
      // invent a greeting, or interrupt a wood/tool animation.
      const look=actor.userData.wildlifeAttention?.sample(clock,n,heading);
      if(look){head.rotation.y+=look.yaw*.88;head.rotation.x+=look.lift*.22*(read?-.65:1);}
    }
    // Handoff from both mittens to the pit. The landing coincides with
    // the visit's refuel instant; let the stick settle into the pile.
    if(stock||tend>.17&&ownerTime<1.90){
      log??=splitLog(actor,material);
      const u=activity==='tend'?T.MathUtils.clamp((ownerTime-1.28)/.34,0,1):0;
      log.position.copy(hands).applyQuaternion(hips.quaternion).add(hips.position).lerp(landing,u);
      log.position.y+=.36*u*(1-u);
      log.quaternion.copy(hips.quaternion).slerp(level,u);
      log.scale.setScalar(stock?1:1-T.MathUtils.smoothstep(ownerTime,1.62,1.90));
      log.visible=true;
    }else if(log)log.visible=false;
    if(firewood){
      hips.updateWorldMatrix(true,false);
      if(lift===0){
        wood.position.copy(stack);wood.quaternion.copy(stackQ);
      }else{
        wood.position.set(0,.350+.164*lift-.014*rise-.154*lean,.427-.168*lift+.084*lean).applyMatrix4(actor.matrixWorld);
        wood.quaternion.copy(actor.quaternion);
      }
      if(chopTime>=0){
        wood.scale.setScalar(.638*(1-sink));
        if(drop>0){
          wood.position.lerp(pit,drop);
          wood.position.addScaledVector(n,.05*4*drop*(1-drop));
        }else if(sink>0)wood.position.addScaledVector(ahead,sink*.17);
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
      if(stock||tend||read){
        mitten.set(sign*.164,hands.y-.023,hands.z-.016);
        if(tend)mitten.z-=.123*T.MathUtils.smoothstep(ownerTime,1.38,2.19);
        wrist.lerp(mitten,stock?1:read||tend);
      }
      if(sign===-1&&handFood)wrist.set(-.147,.019,.22);
      if(sign===-1&&pet>0)wrist.lerp(target,pet);
      if(grip>0){
        mitten.set(sign*.174,-.054,.004).multiplyScalar(.638).applyQuaternion(wood.quaternion).add(wood.position).applyMatrix4(hipInv);
        wrist.lerp(mitten,grip);
      }
      if(splitting){
        const tool=splitter.tool;
        mitten.set(sign*.045,0,sign*.042).applyQuaternion(tool.quaternion).add(tool.position)
          .multiplyScalar(.638).applyMatrix4(actor.matrixWorld).applyMatrix4(hipInv);
        wrist.lerp(mitten,splitting);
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

