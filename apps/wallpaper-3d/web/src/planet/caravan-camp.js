// Camps follow the same civil clock as the route. A resume samples the current
// action, never a backlog of kindling pickups. No wall-clock timers or loops.
import * as T from 'three';
import {Facets} from './winter-mesh.js';
const V=T.Vector3;
const clamp=u=>Math.min(1,Math.max(0,u));
const ease=u=>{u=clamp(u);return u*u*(3-2*u);};
const ramp=(t,a,b)=>ease((t-a)/(b-a));
const pulse=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d));
const blend=(a,b,u)=>a+(b-a)*u;
const halfDay=43200,night=23*3600,wake=86400+6.8*3600;
const fuelSeconds=7100,bankAt=5630,lightAt=19,packTime=18;
export const campPreview={'camp-setup':0,'camp-tend':lightAt+bankAt-10,'camp-pack':-packTime};

// Coordinates are (distance along the path from the wagon, outward lane).
// The scout's bed is in the lee of the canvas; the fire is across the apron.
const porch=[-.34,1.96],seat=[-.315,1.66],kneel=[.005,1.77],
  verge=[-.24,2.27],door=[-.63,2.01],inside=[-1.07,2.01];
export const site={fire:[.36,1.68],shelter:inside,brush:[-.35,2.58]};
export function campRoutine(){
  const m={};
  // Interpolate successive stops in the current leg. Facing follows a
  // separately eased heading so a reversal never spins on the spot.
  function move(a,b,t,from,to){
    const u=clamp((t-from)/(to-from)),f=ease(u);
    m.x=blend(a[0],b[0],f);m.lane=blend(a[1],b[1],f);
    m.walk=Math.min(1,Math.hypot(a[0]-b[0],a[1]-b[1])*6*u*(1-u)/((to-from)*.52));
  }
  function turn(a,b,t,start,end){m.yaw=blend(a,b,ramp(t,start,end));}
  // Pick up from the snow, carry the same bundle to the stones, then
  // crouch to set it down. Fresh ignition occurs after the hands release.
  function collect(t,start,fresh){
    const u=t-start;
    m.action=u<2?'seekBranches':u<4?'gatherBranches':u<6.6?'carryBranches':u<8.7?'stack':fresh?'ignite':'tend';
    if(u<2)move(fresh?porch:seat,verge,u,0,2);
    else move(verge,kneel,u,4,6.6);
    const initial=fresh?3.04:.04;
    if(u<3.25)turn(initial,1.92,u,0,1.60);
    else if(u<5.75)turn(1.92,-1.07,u,3.42,4.6);
    else turn(-1.07,-.25,u,5.75,6.82);
    m.bend=.93*pulse(u,2,2.9,3.18,4.1)+.91*pulse(u,6.6,7.57,fresh?10.4:8.38,fresh?11.45:9.5);
    m.hold=pulse(u,1.94,2.75,7.65,8.53);
    m.pick=ramp(u,2.88,3.58);m.drop=ramp(u,7.04,7.85);
    m.branches=pulse(u,0,.8,7.62,8.21);
    m.strike=fresh?pulse(u,8.63,9.21,9.9,10.49)*(.72+.28*Math.cos(17*u)):0;
    m.ring=fresh?ramp(u,7.26,8.24):1;
  }
  function easeBack(t,from){
    move(kneel,seat,t,from,from+1.36);
    turn(-.25,.04,t,from,from+1.36);
    m.bend=.32*ramp(t,from,from+1.36);
  }
  // Cooling embers, empty pail, check for glow, then return to canvas.
  function putOut(t,packing){
    m.action=t<2?'fetchWater':t<4?'carryWater':t<6?'douse':t<7?'checkAsh':'retire';
    if(t<2)move(seat,porch,t,0,1.4);
    else if(t<7)move(porch,kneel,t,2,3.85);
    else move(kneel,porch,t,7,9.2);
    if(t<2)turn(.04,2.95,t,0,1.2);
    else if(t<6.7)turn(2.95,-.25,t,2,3.64);
    else turn(-.25,3.04,t,6.7,7.85);
    m.bend=.32*(1-ramp(t,0,.6))+.8*pulse(t,.8,1.43,1.78,2.43)+.82*pulse(t,3.85,4.65,6.2,7);
    m.pail=pulse(t,1.16,1.73,8.48,9.13);
    m.pour=pulse(t,4,4.68,5.67,6.15);
    m.hold=m.pail;
    m.ring=packing?1-ramp(t,6.2,7.05):1;
    m.heat*=1-ramp(t,4.7,5.93);
  }
  return (age,duration,arrival,noHeat=false)=>{
    // Noon-to-noon coordinates also cover camps straddling the itinerary
    // boundary. DST changes occur deep inside the unlit sleeping interval.
    const start=((arrival+halfDay)%86400+86400)%86400+halfDay;
    const local=start+age,left=duration-age;
    const morning=local>=wake,setup=morning?local-wake:age;
    const out=morning?packTime-left:local-night+12;
    const stop=morning?duration-(wake-start)-packTime:night-start-12;
    const burns=Math.max(0,Math.floor((stop-lightAt-8)/bankAt));
    const batch=Math.min(burns,Math.max(0,Math.floor((setup-lightAt+10)/bankAt)));
    const toFeed=setup-lightAt-batch*bankAt;
    const since=toFeed+(batch&&toFeed<0?bankAt:0);
    const fraction=clamp(1-since/fuelSeconds);
    const oldHeat=batch&&toFeed>=0?Math.sqrt(1-bankAt/fuelSeconds):0;
    m.x=seat[0];m.lane=seat[1];m.yaw=.04;m.walk=m.hold=m.strike=m.pick=m.drop=0;
    m.branches=m.pail=m.pour=0;m.bend=.32;m.action='warm';m.inside=false;
    m.tent=ramp(age,4.05,7.4)*ramp(left,4.55,8.42);
    m.ring=1;m.batch=batch+(morning?10:0);
    m.heat=.97*(toFeed<0&&batch?Math.sqrt(fraction):blend(oldHeat,Math.sqrt(fraction),ramp(toFeed,0,1.92)));
    if(noHeat){
      // A warm night uses the canvas for shelter, not a fire ritual.
      m.ring=m.heat=0;m.action='rest';
      if(left<16){
        const tuck=16-left;
        m.action='packTent';m.bend=.81*pulse(tuck,2,3.8,8,9.3);
        if(tuck<9.3){move(seat,porch,tuck,0,1.9);turn(.04,3.04,tuck,0,1.9);}
        else {move(porch,seat,tuck,9.3,11.9);turn(3.04,.04,tuck,9.3,11.9);}
      }
      else if(!morning&&local>=night){m.action='sleep';m.inside=true;m.x=inside[0];m.lane=inside[1];m.yaw=3.04;}
      else if(!morning&&local>night-3){m.action='retire';move(seat,inside,local,night-3,night);turn(.04,3.04,local,night-3,night);}
      else if(morning&&setup<3){m.action='emerge';move(inside,seat,setup,0,3);turn(3.04,.04,setup,0,3);}
      else if(!morning&&age<9){
        m.action='pitchTent';m.bend=.70*pulse(age,3.5,4.8,6.7,8.6);
        if(age<7.15){move(seat,porch,age,3.4,4.6);turn(.04,3.04,age,3.25,4.5);}
        else {move(porch,seat,age,7.15,9);turn(3.04,.04,age,7.15,9);}
      }
      return m;
    }
    if(!morning&&out>=12){
      m.action='sleep';m.heat=0;m.inside=true;m.x=inside[0];m.lane=inside[1];
    }else if(out>=0){
      putOut(out,morning);
      if(!morning&&out>=9.2){
        m.action='retire';move(porch,inside,out,9.2,11.88);m.inside=out>=11.67;
      }else if(morning&&out>=9.2){
        m.action='packTent';m.bend=.87*pulse(out,9.2,10,12.95,13.65);
        if(out>=13.22){move(porch,seat,out,13.22,14.6);turn(3.04,.04,out,13.22,14.6);}
      }
    }else if(setup<9){
      if(!morning){
        m.ring=0;m.action='pitchTent';
        move(seat,porch,age,3.4,4.6);turn(.04,3.04,age,3.25,4.5);
        m.bend=.92*pulse(age,3.63,4.34,4.78,6.22)+.57*pulse(age,6.28,7.4,7.88,8.68);
        m.hold=pulse(age,3.64,4.4,7.33,8.31);
      }else{
        m.action='wake';move(inside,porch,setup,0,3.45);m.inside=setup<.31;
        turn(0,3.04,setup,4,6.35);m.bend=.62*pulse(setup,4,5.3,6.48,7.54);
      }
    }else if(toFeed<1.47){
      collect(setup,lightAt+batch*bankAt-10,batch===0);
      if(morning)m.ring=1;
      if(batch&&toFeed>=-.5)easeBack(toFeed,-.5);
    }else if(!batch&&toFeed<2.92)easeBack(toFeed,1.47);
    else if(batch<burns&&toFeed>=bankAt-10.5)m.bend=.32*(1-ramp(toFeed,bankAt-10.5,bankAt-10));
    return m;
  };
}

// One opaque tent draw only at the three overnight sites. The low front
// poles, stepped pleats and contrasting turned seams echo the wagon's awning.
export function campEquipment(root,material){
  const canvas=new Facets(),wood=new Facets(),pail=new Facets();
  const ochre=0xd38339,edge=0xffce79,shade=0x8e492f,larch=0x543628;
  const v=(x,y,z)=>new V(x,y,z);
  for(const side of [-1,1]){
    const corners=(z)=>[v(0,.615,z),v(.198*side,.285,z),v(.416*side,-.057,z)];
    const front=corners(.48),rear=corners(-.48);
    for(let j=0;j<2;j++){
      const points=[front[j],front[j+1],rear[j+1],rear[j]];
      canvas.face(j?0xb46534:ochre,...(side<0?points.reverse():points));
      canvas.bar(edge,front[j],front[j+1],.022);
      canvas.bar(shade,rear[j],rear[j+1],.024);
    }
    const foot=v(side*.201,-.04,.478),top=v(0,.47,.48);
    const hem=[front[0],front[2],foot,top];
    canvas.face(side>0?0xd59045:0xb76538,...(side>0?hem.reverse():hem));
    canvas.bar(0xe9ad63,top,foot,.033);
    canvas.bar(larch,front[2],v(side*.052,.664,.476),.026);
    for(const z of [-.31,.31]){
      canvas.bar(0xffca76,v(.20*side,.282,z),v(.515*side,-.051,z),.011);
      canvas.bar(larch,v(.495*side,-.047,z),v(.482*side,.05,z),.024);
    }
    canvas.bar(0x59382b,v(side*.413,-.02,-.48),v(side*.413,-.02,.48),.036);
  }
  canvas.face(0x74372b,v(.415,-.055,-.48),v(-.415,-.055,-.48),v(0,.615,-.48));
  canvas.face(0x452735,v(-.244,-.055,.38),v(.244,-.055,.38),v(0,.533,.38));
  canvas.bar(edge,v(0,.616,-.511),v(0,.616,.513),.035);
  for(let j=-1;j<=1;j++){
    const z=j*.044;
    wood.barrel(j?0x724025:0x94542e,0,j?0:.03,z,.047,.413+j*.04,.047,.8,6,[0,0,Math.PI/2]);
    for(const k of [-1,1])wood.barrel(0xffbb66,k*(.206+j*.02),j?0:.03,z,.037,.009,.037,1,6,[0,0,Math.PI/2]);
    wood.bar(0x6f412b,v(.05,0,z),v(.138,.093,z+.02),.02);
  }
  pail.barrel(0x47727a,0,0,0,.134,.14,.134,1.21,8);
  pail.barrel(0xc8d2cc,0,.061,0,.169,.018,.169,1,8);
  pail.barrel(0x2c4144,0,.072,0,.149,.005,.149,1,8);
  for(const k of [-1,1])pail.bar(0x45332b,v(.076*k,.024,0),v(0,.14,0),.016);
  const tent=canvas.mesh(root,'Ochre ridge tent',material);
  const sticks=wood.mesh(root,'Gathered windfall',material);
  const bucket=pail.mesh(root,'Water for the coals',material);
  const stream=new Facets();stream.barrel(0xa9e2ec,0,-.5,0,.021,1,.021,.65,5);
  const water=stream.mesh(root,'Quenching the embers',material);
  tent.visible=sticks.visible=bucket.visible=water.visible=false;
  return {tent,sticks,bucket,water};
}
