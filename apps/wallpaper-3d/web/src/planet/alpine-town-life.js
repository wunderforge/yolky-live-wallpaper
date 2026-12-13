// Residents live on the same measured paths as the dogs. Story time only controls
// departures: after setting out, feet must get all the way home, even at closing.
import {Vector3 as V} from 'three';
import {worldRhythm} from './world-rhythm.js';
const memory=new WeakMap();
export function roadside(atlas,path,s,offset=0,out=new V()){
  const route=atlas.routes[path],n=route.read(s,out);
  if(offset){
    const right=route.read(s+.025).sub(route.read(s-.025)).cross(n).normalize().negate();
    n.addScaledVector(right,offset/atlas.radius).normalize();
  }
  return n;
}

export function villageSites(atlas){
  if(memory.has(atlas))return memory.get(atlas);
  const {nodes}=atlas,sites=[];
  function place(id,path,anchor,side,w,d){
    let best=null;
    for(const shift of [0,-.30,.30,-.62,.62,-.95,.95,-1.38]){
      const s=anchor+shift;
      if(path==='branch'&&s>atlas.branch.length-.35)continue;
      for(const sign of [side,-side]){
        const margin=Math.hypot(w,d)/2+.055;
        const offset=sign*(d*.5+.77),n=roadside(atlas,path,s,offset);
        const doorN=roadside(atlas,path,s,sign*.77);
        const sample=atlas.sample(n),r=atlas.radius;
        const clearance=Math.min(sample.waterClearance-margin,sample.pathDistance-margin-.13,
          atlas.waterClearance(doorN)-.24,...sites.map(t=>atlas.metres(t.n,n)-margin-t.margin));
        const z=doorN.clone().addScaledVector(n,-n.dot(doorN)).normalize();
        const x=n.clone().cross(z).normalize();
        const angles=[-1,1].flatMap(i=>[-1,1].map(j=>n.clone().addScaledVector(x,i*w*.5/r).addScaledVector(z,j*d*.5/r).normalize()));
        const corners=angles.map(a=>atlas.height(a)),range=Math.max(...corners)-Math.min(...corners);
        const score=Math.min(0,clearance)*40-range*4-Math.abs(shift)-(sign!==side?.24:0);
        if(!best||score>best.score)best={id,path,s,n,doorN,side:sign,offset,w,d,margin,score,clearance,range,x,z};
      }
    }
    sites.push(best);
  }
  place('bakery','loop',nodes.bridge.s+1.95,1,1.36,.99);
  place('stall','loop',nodes.bridge.s+3.94,1,.98,.69);
  place('workshop','loop',nodes.bridge.s-1.85,-1,1.27,1.03);
  place('store','loop',nodes.west.s,-1,1.22,.93);
  place('boathouse','branch',nodes.boathouse.s,1,1.10,.93);
  // Back gardens live outside the trading street. Sample their own grade;
  // reserve the same spots for tree generation and actor detours.
  for(const h of sites){
    h.garden=[];
    const R=atlas.radius,outer=(2.9/R)**2;
    h.contactShade=n=>{
      if(h.n.distanceToSquared(n)>outer)return 0;
      const dx=Math.abs(n.dot(h.x)*R)-h.w*.5,dz=Math.abs(n.dot(h.z)*R)-h.d*.5;
      const signed=Math.min(0,Math.max(dx,dz))+Math.hypot(Math.max(dx,0),Math.max(dz,0));
      const t=Math.max(0,Math.min(1,(.42-signed)/.56));
      let shade=t*t*(3-2*t)*(h.id==='stall'?.44:.57);
      for(const g of h.garden){
        const d=Math.max(0,1-g.n.distanceToSquared(n)*R*R/(g.margin+.24)**2);
        shade=Math.max(shade,d*d*.50);
      }
      return shade;
    };
    const plots=h.id==='bakery'?[[.86,-.95,.39],[.48,-1.82,.32]]:
      h.id==='stall'?[[.12,-.94,.31],[-.36,-1.54,.24]]:
      h.id==='workshop'?[[1.03,-.93,.40],[.37,-1.68,.33],[1.31,-.23,.25]]:
      [[.89,-1.05,.32],[-.86,-1.38,.44]];
    for(const [x,z,margin] of plots){
      const n=h.n.clone().addScaledVector(h.x,x/atlas.radius).addScaledVector(h.z,z/atlas.radius).normalize();
      if(atlas.metres(n,atlas.nodes.home.n)<2.65+margin||atlas.waterClearance(n)<margin||atlas.nearPath(n)<margin+.36)continue;
      if(sites.some(q=>atlas.metres(q.n,n)<q.margin+margin))continue;
      h.garden.push({n,margin});
    }
  }
  memory.set(atlas,sites);return sites;
}

const roles={
  bakery:['baker',6,17,214,.45],
  workshop:['woodworker',8,17,526,.43],
  store:['forester',9,16,903,.51],
  boathouse:['warden',7,19,311,.46]
};
function routine(atlas,house,sites){
  const {s,id,path,side}=house,steps=[];
  const stop=(name,t,carry=false)=>steps.push({name,t,carry});
  const walk=(name,to,offset=0,carry=false)=>steps.push({name,to,offset,carry});
  const porch=.51*side,stall=sites.find(h=>h.id==='stall');
  stop('unlatch',.56);
  walk('stepOut',s,porch);
  if(id==='bakery'){
    stop('liftBasket',1.6);
    walk('deliver',s,0,true);
    walk('deliver',stall.s,0,true);
    walk('deliver',stall.s,stall.side*.30,true);
    stop('unpack',2.2,true);stop('trade',14);
  }else if(id==='workshop'){
    const edge=atlas.nodes.bridge.s-atlas.span-.12;
    walk('goInspect',s);walk('goInspect',edge);
    stop('inspect',3.9);
    walk('fetchBoard',s);walk('fetchBoard',s,porch);
    stop('collect',2.35);
    walk('carryBoard',s,0,true);walk('carryBoard',edge,0,true);
    stop('repair',5.35,true);stop('check',1.9);
  }else if(id==='store'){
    stop('load',2.1);
    walk('supply',s,0,true);
    // Negative s crosses the home seam. The route trims samples, not distances.
    walk('supply',stall.s-atlas.loop.length,0,true);
    walk('supply',stall.s-atlas.loop.length,stall.side*.27,true);
    stop('unload',3.75,true);stop('exchange',6);
  }else{
    walk('shore',s);walk('shore',Math.max(0,s-1.82));
    stop('birds',4.2);
    walk('jetty',atlas.branch.length);stop('watch',9.3);
  }
  if(id==='store'||id==='bakery')walk('return',stall.s-(id==='store'?atlas.loop.length:0));
  walk('return',s);
  walk('home',s,porch);
  walk('enter',s,side*.79);stop('latch',.55);
  return steps;
}

export function createTownLife(atlas,sites=villageSites(atlas)){
  const people=sites.filter(h=>roles[h.id]).map(h=>{
    const [role,start,end,period,speed]=roles[h.id];
    return {...h,role,start,end,period,speed,steps:routine(atlas,h,sites),index:-1,elapsed:0,
      action:'indoors',carry:false,positionS:h.s,lateral:h.side*.79,actorN:h.doorN.clone(),walkSpeed:0,swerve:0,shift:0,
      face:h.z.clone(),open:false,door:0,cycle:0,next:null,reply:false,greet:0,ack:new Set(),knockAge:Infinity};
  });
  const byId=new Map(people.map(p=>[p.id,p]));
  let clock=0,epoch=0,marketStock=false,woodStock=false,repaired=false;
  const knock=id=>{
    const p=byId.get(id);
    if(!p||p.index!==-1||p.knockAge<8)return false;
    p.knockAge=0;p.reply=true;return true;
  };
  function begin(p,reply){
    p.reply=reply;p.stormWait=0;p.cycle++;p.index=0;p.elapsed=0;p.ack.clear();
    p.plan=reply?[{name:'knocking',t:1.38},{name:'unlatch',t:.58},
      {name:'answer',to:p.s,offset:p.side*.46},{name:'hello',t:3.5},
      {name:'enter',to:p.s,offset:p.side*.79},{name:'latch',t:.55}]:p.steps;
  }
  function update(dt,{seconds,civilHour,weather,bridgeOccupied=false,dogN,friendN}={}){
    const delta=Number.isFinite(dt)?Math.max(0,dt):0;
    epoch=Number.isFinite(seconds)?seconds:epoch+delta;clock+=delta;
    const hour=civilHour??worldRhythm(epoch).hour;
    const storm=weather?.storm===true||weather?.snow>.86||weather?.intensity>.86||weather==='storm';
    const stall=byId.get('store');
    for(const p of people){
      p.knockAge+=delta;p.greet=Math.max(0,p.greet-delta);
      p.open=hour>=p.start&&hour<p.end;
      if(!p.open&&p.id==='bakery')marketStock=false;
      if(p.next===null)p.next=epoch+({bakery:2,workshop:6,boathouse:3,store:10})[p.id];
      if(p.index===-1){
        if(p.reply)begin(p,true);
        else if(p.open&&!storm&&epoch>=p.next
          &&!(p.role==='baker'&&stall.index>=0&&Math.abs(atlas.wrappedDelta(stall.positionS,p.s))<4))begin(p,false);
        else continue;
      }
      let remaining=delta;p.walkSpeed=0;
      // Prefer the empty verge, steering relative to the path (not heading), so
      // a dog going the other way never induces a left/right oscillation.
      const here=roadside(atlas,p.path,p.positionS,p.lateral);
      const other=[dogN,friendN,...people.filter(q=>q!==p&&q.index>=0).map(q=>q.actorN)]
        .find(n=>n?.isVector3&&atlas.metres(n,here)<.78);
      if(other&&!p.swerve){
        const side=roadside(atlas,p.path,p.positionS,p.lateral+.03).sub(here);
        p.swerve=side.dot(other.clone().sub(here))>0?-1:1;
      }
      if(!other)p.swerve=0;
      const atBridge=p.role==='woodworker'&&Math.abs(p.positionS-atlas.bridge)<atlas.span+.67;
      if(atBridge&&(other||bridgeOccupied))p.swerve=1; // surveyed dry pull-out
      const target=p.swerve*(Math.abs(p.lateral)<.19?.56:0);
      p.shift+=Math.max(-delta*.75,Math.min(delta*.75,target-p.shift));
      for(let i=0;i<=p.plan.length&&p.index>=0;i++){
        const step=p.plan[p.index];p.action=step.name;p.carry=!!step.carry;
        if(p.action==='inspect')repaired=false;
        const ds=step.to-p.positionS,dl=step.offset-p.lateral;
        const distance=step.t?0:Math.hypot(ds,dl);
        // If the storm lingers, return with the board to the workshop; never
        // complete a repair off camera solely because a timeout fired.
        if(storm&&step.name==='carryBoard'){
          p.stormWait+=remaining;
          if(p.stormWait>=12){
            p.plan=[{name:'shelter',to:p.s,offset:0,carry:true},
              {name:'home',to:p.s,offset:.51*p.side,carry:true},
              {name:'enter',to:p.s,offset:.79*p.side,carry:true},{name:'latch',t:.55}];
            p.index=0;p.elapsed=0;continue;
          }
        }
        const blocked=(storm&&p.carry&&p.action==='carryBoard')
          ||(bridgeOccupied&&['repair','carryBoard','goInspect'].includes(step.name)
             &&Math.abs(p.positionS-atlas.bridge)<atlas.span+.35);
        const time=step.t?step.t-p.elapsed:distance/p.speed;
        const used=blocked?0:Math.min(remaining,Math.max(0,time));
        p.elapsed+=used;remaining-=used;
        p.walkSpeed=distance>0&&!blocked?p.speed:0;
        if(distance>0&&used>0){
          const f=Math.min(1,used/time);
          p.positionS+=ds*f;p.lateral+=dl*f;
          const before=p.actorN.clone();
          roadside(atlas,p.path,p.positionS,p.lateral+p.shift,p.actorN);
          p.face.subVectors(p.actorN,before).normalize();
        }
        if(!distance||!used)roadside(atlas,p.path,p.positionS,p.lateral+p.shift,p.actorN);
        if(step.name==='unlatch')p.door=p.elapsed/step.t;
        else if(step.name==='latch')p.door=1-p.elapsed/step.t;
        else p.door=step.name!=='knocking'&&Math.abs(p.positionS-p.s)<.05&&Math.abs(p.lateral)>.29?1:0;
        if(blocked||used+1e-8<time)break;
        if(step.name==='unpack')marketStock=true;
        if(step.name==='unload')woodStock=true;
        if(step.name==='repair'){woodStock=false;repaired=true;}
        p.elapsed=0;p.index++;
        if(p.index>=p.plan.length){
          p.index=-1;p.shift=0;p.action='indoors';p.door=0;p.carry=false;p.walkSpeed=0;
          p.next=epoch+(p.reply?12:p.period*(.8+.34*Math.abs(Math.sin(epoch*.039))));
          p.reply=false;
        }
      }
    }
  }
  function cues(actorId='Yolky'){
    const active=[];
    for(const p of people){
      let kind=null;
      if(p.role==='baker'&&p.open&&['liftBasket','deliver','unpack','trade'].includes(p.action))kind='freshBread';
      if(p.action==='birds')kind='flush';
      if(p.action==='repair')kind='chips';
      if(p.action==='exchange')kind='delivery';
      if(kind&&!p.ack.has(actorId))active.push({id:p.id+':'+p.cycle,kind,targetN:p.actorN.clone(),
        targetS:atlas.routes[p.path].trim(p.positionS),path:p.path,namedAnchor:p.id});
    }
    return active;
  }
  function consume(id,actorId='Yolky'){
    const cue=cues(actorId).find(c=>c.id===id);if(!cue)return false;
    const p=byId.get(cue.namedAnchor);p.ack.add(actorId);p.greet=2.9;return true;
  }
  return {people,update,cues,consume,knock,get clock(){return clock;},
    get facts(){return {marketStock,woodStock,repaired};}};
}
