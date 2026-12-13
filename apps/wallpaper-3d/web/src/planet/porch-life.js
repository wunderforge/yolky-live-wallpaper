
// Owner and dog never read one another's plans. The dog only receives the
// nearby cues that exist now; a quiet return closes the interaction naturally.
export const porchModes=new Set(['life-auto','life-empty','life-food','life-turn']);
const clamp=(a,l=0,h=1)=>Math.max(l,Math.min(h,a));
const ease=a=>{a=clamp(a);return a*a*(3-2*a);};
export function makePorchResident(mode,{random=Math.random}={}){
 const controlled=mode!=='life-auto';
 let elapsed=0,next=1.45,phase='inside',age=0,s=.12,lane=-.39,pass=0,destination=2.12,carries=false;
 const sample={phase,age,s,lane,pace:0,direction:1,food:false,sound:0};
 function start(){
  pass++;
  const kind=controlled?mode:['life-food','life-empty','life-turn'][Math.floor(random()*3)];
  carries=kind!=='life-empty';destination=kind==='life-turn'?1.20:2.12;
  phase='exit';age=0;s=.12;lane=-.39;
 }
 function setPhase(p){phase=p;age=0;}
 function tick(dt){
  elapsed+=dt;age+=dt;const prev=s,prevLane=lane;
  switch(phase){
   case 'inside': if(elapsed>=next)start();break;
   case 'exit': if(age>=2.80)setPhase('out');break;
   case 'out':
    s=Math.min(destination,s+dt*.54);
    lane=-.39+.71*ease((s-.12)/.37);
    if(s>=destination)setPhase(destination<1.5?'turn':'pause');
    break;
   case 'pause': if(age>=2.6)setPhase('turn');break;
   case 'turn': if(age>=.52)setPhase('back');break;
   case 'back':
    s=Math.max(.12,s-dt*.59);lane=-.39+.71*ease((s-.12)/.37);
    if(s<=.12)setPhase('enter');
    break;
   case 'enter':
    if(age>=2.80){setPhase('inside');next=controlled?Infinity:elapsed+19+random()*19;}
    break;
  }
  sample.phase=phase;sample.age=age;sample.s=s;sample.lane=lane;
  sample.pace=dt?Math.hypot(s-prev,lane-prevLane)/dt:0;
  sample.direction=phase==='back'||phase==='enter'?-1:1;
  sample.food=carries&&['out','pause','turn','back'].includes(phase);
  sample.sound=phase==='exit'&&age>.36&&age<.81?.76:0;
  return sample;
 }
 return {tick,get pass(){return pass;}};
}

export function makePorchDog({bed=.65,wake=1.08,lie=.92,rest=.59}={}){
 let phase='sleep',age=0,clock=0,arousal=0,soundMemory=0,heard=false,loss=0,attention=0,stood=0;
 const cmd={phase,age,s:bed,target:null,pace:0,attention:0,cue:'none',alert:0};
 function setPhase(p){phase=p;age=0;}
 function tick(dt,s,owner){
  clock+=dt;age+=dt;const gap=Math.hypot(s-owner.s,owner.lane);
  const outside=['out','pause','turn','back'].includes(owner.phase);
  const food=outside&&owner.food&&gap<1.75;
  const sound=owner.sound&&gap<1.4;
  if(sound&&!heard){soundMemory=Math.min(.42,soundMemory+.15);heard=true;}
  if(!sound)heard=false;
  const body=outside&&gap<1.54?.20:0;
  const novelSound=sound?Math.max(.12,owner.sound*.63-soundMemory):0;
  const stimulus=Math.max(body,novelSound,food?.92:0);
  // Fatigue and familiarity only change how evidence is weighed, not which
  // animation is drawn. A weak noise may be noticed without waking fully.
  const fatigue=clamp(rest-clock*.0018,.24,.85);
  attention+=(stimulus-attention)*(1-Math.exp(-dt*(stimulus>attention?5:2)));
  arousal+=(stimulus-arousal)*(1-Math.exp(-dt*(stimulus>arousal?2.8:3.7)));
  const isLeaving=owner.phase==='turn'||owner.phase==='back'||owner.phase==='enter';
  if(phase==='sleep'&&!isLeaving&&arousal>.46+fatigue*.34){setPhase('wake');stood++;}
  if(phase==='wake'&&age>=wake){setPhase('inspect');loss=0;}
  if(phase==='inspect'){
   loss=food&&!isLeaving?0:loss+dt;
   if(loss>.82)setPhase('return');
  }
  if(phase==='return'&&Math.abs(s-bed)<.018)setPhase('lie-down');
  if(phase==='lie-down'&&age>=lie){setPhase('sleep');arousal*=.18;}
  cmd.phase=phase;cmd.age=age;cmd.s=s;cmd.pace=0;cmd.target=null;
  cmd.alert=attention;cmd.cue=food?'food':sound?'door':body?'person':'none';
  if(phase==='inspect'&&food&&!isLeaving){
   const stop=clamp(owner.s-.60,bed,1.77),ahead=stop-s;
   if(ahead>.028){cmd.pace=Math.min(.51,Math.sqrt(1.6*ahead));cmd.target=stop;}
  }
  if(phase==='return'&&Math.abs(s-bed)>.017){
   cmd.pace=Math.min(.53,Math.sqrt(1.6*Math.abs(s-bed)));cmd.target=bed;
  }
  cmd.attention=attention;
  return cmd;
 }
 return {tick,get stood(){return stood;}};
}


