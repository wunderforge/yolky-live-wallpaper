
// A visitor to the hearth owns his route; the fire changes only when his
// hands reach it. World-time jumps do not fast-forward bodies or replay chores.
const smooth=(a)=>{a=Math.min(1,Math.max(0,a));return a*a*(3-2*a);};
const stages={knock:1.42,exit:2.8,approach:.88,back:.96,enter:2.8};
export function createHearthVisit(){
 let phase='inside',age=0,kind='none',served=false,skipReading=false;
 const motion={phase,age,kind,s:.12,lane:-.39,turn:0,walking:0,blend:0,arrive:false};
 function begin(why){
  if(phase!=='inside')return false;
  kind=why==='read'||why==='door'||why==='ward'||why==='trade'?why:'tend';
  phase=kind==='door'?'knock':'exit';age=0;served=skipReading=false;return true;
 }
 function tick(dt,paused=false){
  if(!paused)age+=dt;
  // A knock gets a reply at the foot of the steps, not a walk to the pit.
  // ownerTrip already pivots from the actual facing on the way back in.
  const porch=kind==='door'||kind==='ward'||kind==='trade';
  const workTime=kind==='read'?(skipReading?.62:17):kind==='trade'?5.62:kind==='door'?3.75:kind==='ward'?2.65:3.1;
  const duration=phase==='work'?workTime:stages[phase];
  if(duration&&age>=duration){
   age=Math.min(age-duration,.05);
   if(porch)phase=phase==='knock'?'exit':phase==='exit'?'work':phase==='work'?'enter':'inside';
   else phase=phase==='exit'?'approach':phase==='approach'?'work':phase==='work'?'back':phase==='back'?'enter':'inside';
  }
  const m=motion,u=porch?0:phase==='approach'?smooth(age/stages.approach):phase==='back'?1-smooth(age/stages.back):phase==='work'?1:0;
  m.phase=phase;m.age=age;m.kind=phase==='inside'||skipReading?'none':kind;
  const s=.12+.14*u,lane=-.39-.04*u;
  m.walking=dt>0&&!paused?Math.min(.58,Math.hypot(s-m.s,lane-m.lane)/dt):0;
  m.s=s;m.lane=lane;
  m.turn=porch?0:phase==='work'?smooth(age/.70)*.75:phase==='back'?.75+smooth(age/.56)*.25:phase==='enter'?1:0;
  m.blend=phase==='work'?smooth(age/.66)*smooth((workTime-age)/.54):0;
  m.arrive=!served&&kind==='tend'&&phase==='work'&&age>=1.62;
  if(m.arrive)served=true;
  return m;
 }
 function finishReading(){
   if(kind!=='read')return;
   if(phase==='work'&&!skipReading)age=Math.max(age,16.46); // Close the book, then turn home.
   else if(phase==='exit'||phase==='approach')skipReading=true;
 }
 return {begin,tick,finishReading,get busy(){return phase!=='inside';},get reading(){return kind==='read'&&phase!=='inside';}};
}

