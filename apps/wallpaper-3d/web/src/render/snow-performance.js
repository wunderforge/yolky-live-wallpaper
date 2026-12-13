/**
 * Render budget for the Snow wallpaper. Simulation time is intentionally independent
 * of presentation cadence. Numbers are local CPU submit/RAF evidence, not GPU timings.
 */
export function createSnowPerformance({renderer,quality}){
 const wall=quality==='snowWall'||quality==='snowSafe';
 const submit=new Float32Array(300),gaps=new Float32Array(300);
 let wasInteracting=false;
 // Only the wallpaper's regular paced draws drive this governor. An explicit proof
 // render, a hidden interval or a change between sleep and active starts a new window.
 let scheduled=false,lastTarget=0,ms=0,samples=0,bad=0,good=0,snowBudget=1;
 function observe(gap){
  if(!scheduled || target!==lastTarget || gap<=0 || gap>250){
   ms=samples=bad=good=0;
  }else{
   ms+=gap;samples++;
   if(ms>=1100){
    const ratio=ms*target/(1000*samples);
    bad=ratio>1.22?bad+1:0;
    good=ratio<1.08?good+1:0;
    if(bad>=2)snowBudget=.5;
    if(good>=5)snowBudget=1;
    ms=samples=0;
   }
  }
  lastTarget=scheduled?target:0;scheduled=false;
 }
 let clock=0,target=wall?30:60,started=0,prevFrame=0,cursor=0,count=0,frames=0,skips=0,draws=0,tris=0;
 const oldAutoReset=renderer.info.autoReset;
 renderer.info.autoReset=false;
 function shouldDraw(dt,sleeping=false,interacting=false){
  target=wall?(sleeping&&!interacting?20:30):60;
  if(!wall)return true;
  const step=1/target;
  if(interacting&&!wasInteracting)clock=Math.max(clock,step);
  wasInteracting=interacting;
  clock+=Math.min(.10,Math.max(0,Number.isFinite(dt)?dt:1/60));
  if(clock+1e-6<step){skips++;return false;}
  clock=Math.min(step*.5,Math.max(0,clock-step));
  scheduled=true;
  return true;
 }
 function begin(){
  renderer.info.reset();
  started=performance.now();
 }
 function end(){
  const now=performance.now();
  submit[cursor]=Math.max(0,now-started);
  gaps[cursor]=prevFrame?Math.max(0,now-prevFrame):0;
  if(wall)observe(gaps[cursor]);
  prevFrame=now;cursor=(cursor+1)%submit.length;count=Math.min(count+1,submit.length);frames++;
  draws=renderer.info.render.calls;tris=renderer.info.render.triangles;
 }
 function pct(a,p){
   const b=Array.from(a.subarray(0,count)).filter(x=>x>0&&x<1500).sort((a,b)=>a-b);
   return b.length?Math.round(b[Math.min(b.length-1,Math.ceil(p*b.length)-1)]*10)/10:null;
 }
 function snapshot(){return {target,frames,skips,snowBudget,draws,triangles:tris,drawingBuffer:[renderer.domElement.width,renderer.domElement.height],
  cpuSubmitP95ms:pct(submit,.95),observedFrameGapP50ms:pct(gaps,.50),observedFrameGapP95ms:pct(gaps,.95),measuredSamples:count};}
 return {shouldDraw,begin,end,snapshot,get snowBudget(){return snowBudget;},dispose(){renderer.info.autoReset=oldAutoReset}};
}

