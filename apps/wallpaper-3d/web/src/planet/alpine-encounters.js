import {Vector3} from 'three';

// The habitat owns placement and locomotion. An encounter can steer an actor
// only along its own surveyed strip, never spawn, teleport or drag a partner.
const clamp=u=>Math.max(.025,Math.min(.975,u));
const hearing={robin:2.38,hare:2.35,deer:1.98,fox:1.83};
function projection(a,n){
  const points=a.range.samples,l=points[0],r=points.at(-1);
  return clamp(.5+(n.distanceToSquared(l)-n.distanceToSquared(r))/(2*l.distanceToSquared(r)));
}
function away(a,n){
  const points=a.range.samples;
  return n.distanceToSquared(points[0])<n.distanceToSquared(points.at(-1))?.975:.025;
}
function available(a){
  return a.ready&&a.enabled!==false&&a.present!==false&&!a.family?.culled&&!a.culled&&!a.alarm&&!a.startled&&a.n.lengthSq()>.9;
}
function stop(a,time,rest){
  a.intent=null;
  a.reconsider=time+rest;
}
function steer(a,mode,u,source,until){
  const intent=a.intent??={};
  intent.mode=mode;intent.u=u;intent.source=source;intent.targetN=source.n;intent.until=until;
}

export function createEncounters(atlas,actors){
  const R=atlas.radius,lanes=[],foxes=[],hares=[],guests=[];
  const dogCue={},humanCue={},ownerN=new Vector3();
  let count=0,guestCount=0,clock=0,next=0,last,seasonName,sighting=null,humanSighting=null;
  function register(){
    // The seasonal population is appended lazily, and retains stable identities.
    while(count<actors.length){
      const a=actors[count++];
      if(!a.range||!['hare','robin','deer','fox'].includes(a.kind))continue;
      lanes.push(a);
      if(a.kind==='fox')foxes.push(a);
      if(a.kind==='hare')hares.push(a);
    }
  }
  function addGuest(kind,n,scale){
    if(!n)return;
    const g=guests[guestCount]??={n:new Vector3()};
    if(n.isVector3)g.n.copy(n);
    else if(Array.isArray(n))g.n.fromArray(n);
    else return;
    if(!(g.n.lengthSq()>.9)||!Number.isFinite(g.n.lengthSq()))return;
    g.n.normalize();g.kind=kind;g.scale=scale;guestCount++;
  }
  function nearest(a){
    const radius=hearing[a.kind]+a.r;
    let best=1,threat=null;
    for(let i=0;i<guestCount;i++){
      const g=guests[i],score=a.n.distanceToSquared(g.n)*(R/(radius*g.scale))**2;
      if(score<best){best=score;threat=g;}
    }
    return threat;
  }
  function release(fox){
    const prey=fox.quarry;
    if(!prey)return;
    if(prey.intent?.source===fox)stop(prey,clock,prey.threat?0:10);
    if(fox.intent?.source===prey)stop(fox,clock,fox.threat?0:25);
    fox.quarry=null;
  }
  function evade(a,source){
    // A threat passing through the actual group stirs the closest individuals
    // first. A lingering visitor does not trigger repeated false starts.
    const u=away(a,source.n),pause=.18+.24*(.5+.5*Math.sin(a.phase*13));
    const mode=Math.abs(u-a.u)*a.range.span<.15?'watch':'startle';
    steer(a,mode,a.u,source,clock+pause);
    a.intent.escape=u;
    a.intent.safe=clock+pause+(a.kind==='robin'?1.35:2.12);
    a.intent.end=a.intent.safe+1.6;
  }
  function respond(a){
    const g=a.threat,move=a.intent;
    if(move?.source?.guest){
      if(clock>=move.end&&(!g||clock>move.end+3))stop(a,clock,5);
      else if(clock>=move.safe){move.mode='watch';move.u=a.u;}
      else if(clock>=move.until&&move.mode==='startle'){
        move.mode=a.kind==='deer'?'flee':a.kind==='fox'?'bolt':'bound';
        move.u=move.escape;
      }
    }else if(g&&!move&&!a.near&&clock>=a.reconsider){
      // A rabbit may return to graze near a sleeping dog. Crossing its own
      // hearing radius is not a new alarm if the visitor hasn't budged.
      const last=a.disturbance;
      if(!last||last.kind!==g.kind||last.n.distanceToSquared(g.n)>(.44/R)**2){
        // Copy the visitor position: guest slots are reused next scan.
        a.disturbance={kind:g.kind,n:g.n.clone(),guest:true};
        evade(a,a.disturbance);
      }
    }
    a.near=!!g;
  }
  function seek(fox,seconds,sun,dark,storm){
    if(fox.threat||fox.intent||clock<fox.reconsider||storm>.58)return;
    const light=sun?.isVector3?fox.n.dot(sun):.65-(typeof dark==='function'?dark(fox.n):dark??0);
    // Dusk offers longer hunting windows. A clock window alone never starts
    // a chase: prey must be in reach, with actual room to scatter and pursue.
    const period=67+fox.phase*3;
    if((seconds+fox.phase*9)%period>(Math.abs(light)<.42?42:18))return;
    let best=2.42,prey;
    for(const a of hares){
      if(!available(a)||a.intent||a.threat||clock<a.reconsider)continue;
      const gap=a.n.distanceTo(fox.n)*R;
      if(gap>=best)continue;
      const u=away(a,fox.n);
      if(Math.abs(a.u-u)*a.range.span<.38)continue;
      const toward=projection(fox,a.n)-fox.u;
      if(Math.abs(toward)*fox.range.span<.29)continue;
      const refuge=a.range.samples[u>.5?a.range.samples.length-1:0];
      if((projection(fox,refuge)-fox.u)*Math.sign(toward)*fox.range.span<.32)continue;
      best=gap;prey=a;
    }
    if(!prey)return;
    fox.quarry=prey;fox.huntAt=clock;fox.initial=best;
    steer(fox,'track',projection(fox,prey.n),prey,clock+2.4);
    steer(prey,'watch',prey.u,fox,clock+2.4);
  }
  function pursue(fox){
    const prey=fox.quarry;
    if(!prey)return;
    const gap=fox.n.distanceTo(prey.n)*R;
    if(!available(fox)||!available(prey)||fox.threat||prey.threat||gap>3.1){
      release(fox);return;
    }
    const hunter=fox.intent,victim=prey.intent;
    if(hunter.mode==='track'){
      if(clock>=hunter.until){release(fox);return;}
      if(clock-fox.huntAt>.34&&fox.initial-gap>(gap<1.23?.045:.16)){
        steer(prey,'bound',away(prey,fox.n),fox,clock+1.65);
        steer(fox,'chase',projection(fox,prey.n),prey,clock+2.05);
      }
    }else if(hunter.mode==='chase'){
      hunter.u=projection(fox,prey.n);
      if(clock>=hunter.until||Math.abs(prey.u-victim.u)*prey.range.span<.05){
        steer(fox,'watch',fox.u,prey,clock+1.75);
        steer(prey,'watch',prey.u,fox,clock+1.75);
      }
    }else if(clock>=hunter.until)release(fox);
  }
  function notice(n,previous,cue){
    let best=0,chosen;
    if(n?.isVector3)for(const a of lanes){
      if(!a.ready||a.enabled===false||a.present===false||a.family?.culled||a.culled)continue;
      const d=a.n.distanceToSquared(n)*(R/3.45)**2;
      if(d>=1)continue;
      const mode=a.intent?.mode??a.state;
      const strength=(a.intent||a.alarm) ? .95:
        (mode==='hop'||mode==='walk'||mode==='stalk'||mode==='fly'||mode==='bound') ? .61:0;
      const score=strength*(1-.6*d)+(a.id===previous?.id&&strength ? .22:0);
      if(score>best){
        best=score;chosen=a;cue.strength=strength;cue.activity=mode;
      }
    }
    if(!chosen)return null;
    cue.id=chosen.id;cue.kind=chosen.kind;cue.n=chosen.n;return chosen;
  }
  function update(dt,{seconds,dogN,friendN,owner,people,pack,season,sun,dark,storm=0}={}){
    const t=Number.isFinite(seconds)?seconds:clock;
    const name=season?.lab?season.name:null;
    register();
    const gap=last!==undefined&&(t<last-.01||t-last>3);
    last=t;
    if(gap||name!==seasonName){
      seasonName=name;sighting=humanSighting=null;
      for(const a of lanes){
        const rest=gap?Math.max(2,(a.reconsider??clock)-clock,a.quarry?28:0):1.6;
        stop(a,clock,rest);a.near=false;a.quarry=null;a.disturbance=null;
      }
      next=clock;
    }
    if(!name)return;
    clock+=Number.isFinite(dt)?Math.min(.25,Math.max(0,dt)):0;
    // Sensing is low rate. Cancelling a stale pairing on an abrupt view
    // change, seasonal removal or tap must not wait for the next scan.
    if(clock<next){
      for(const fox of foxes)if(fox.quarry&&(!available(fox)||!available(fox.quarry)))release(fox);
      if(sighting&&(sighting.family?.culled||sighting.culled||!dogN))sighting=null;
      if(humanSighting&&(humanSighting.family?.culled||humanSighting.culled||!owner?.visible))humanSighting=null;
      return;
    }
    next=clock+.12;
    guestCount=0;
    addGuest('dog',dogN,1);addGuest('friend',friendN,1);
    if(owner?.visible&&owner.position?.lengthSq()>1)addGuest('owner',owner.position,1.08);
    if(people)for(const p of people)if(p.index!==-1)addGuest('person',p.actorN??p.n,1.08);
    if(pack)for(const p of pack)if(p.visible!==false&&!p.pup&&!(p.down>.7))addGuest('wolf',p.n,1.3);
    for(const a of lanes){
      if(a.reconsider===undefined)a.reconsider=clock+1.6;
      a.threat=available(a)?nearest(a):null;
    }
    for(const fox of foxes)if(fox.quarry)pursue(fox);
    for(const a of lanes){
      if(!available(a)){
        if(a.intent)stop(a,clock,2);
        a.near=false;continue;
      }
      respond(a);
    }
    for(const fox of foxes)if(available(fox)&&!fox.quarry)seek(fox,t,sun,dark,storm);
    sighting=notice(dogN,sighting,dogCue);
    humanSighting=owner?.visible&&owner.position?.lengthSq()>1
      ?notice(ownerN.copy(owner.position).normalize(),humanSighting,humanCue):null;
  }
  return {update,get sighting(){return sighting?dogCue:null;},get humanSighting(){return humanSighting?humanCue:null;}};
}
