// A temporary side excursion. Keep the original route, stride, destination and
// queue intact: a tap beside a mountain trail must not send Yolky to the yard.
import {Vector3,MathUtils} from 'three';

export function planInspection(map,start,spot,clear,blocked){
 const length=map.metres(start,spot);
 if(!Number.isFinite(length)||length<.16||length>1.85||map.waterClearance(spot)<.09)return null;
 const goal=Math.max(0,length-.32); // nose comes forward of the paws
 const next=new Vector3(),from=start.clone(),target=spot.clone();
 const sample=(d,out)=>out.copy(from).lerp(target,d/length).normalize();
 let height=map.height(start),stop=0;
 // Check every paw-length, including the endpoint. If a stone breaks the
 // beeline, investigate from the dry near side instead of walking through it.
 for(let k=1,count=Math.ceil(goal/.075);k<=count;k++){
   const at=goal*k/count;
   sample(at,next);
   const h=map.height(next);
   if(map.waterClearance(next)<.21||clear(next)<.22||blocked(next)||
      Math.abs(h-height)>.60*(at-stop)+.012)break;
   height=h;stop=at;
 }
 const mood={lift:0,bow:0,yaw:0,pat:0};
 let d=0,age=0,phase='snow-listen',waiting=0;
 const set=p=>{phase=p;age=waiting=0;};
 function advance(dt,n,aligned,speed){
   age+=dt;
   mood.bow=mood.yaw=mood.lift=mood.pat=0;
   if(phase==='snow-listen'){
     mood.lift=.65*MathUtils.smoothstep(age,0,.2);
     if(aligned&&age>.33)set(stop>.075?'snow-approach':'snow-inspect');
   }else if(phase==='snow-inspect'){
     const sniff=MathUtils.smoothstep(age,0,.43)*(1-MathUtils.smoothstep(age,1.59,2.1));
     mood.bow=sniff*(length-d<.68?.94:.32);
     mood.yaw=.16*sniff*Math.sin(age*5.1);mood.pat=.52*sniff;
     if(age>=2.12)set(d>0?'snow-return':'done');
   }else if(aligned){
     const back=phase==='snow-return',delta=dt*speed;
     const u=back?Math.max(0,d-delta):Math.min(stop,d+delta);
     sample(u,next);
     if(blocked(next)){
       waiting+=dt;
       if(!back&&waiting>.7)set('snow-inspect');
     }else{
       d=u;n.copy(next);waiting=0;
       if(back?d===0:d===stop)set(back?'done':'snow-inspect');
     }
   }
   return mood;
 }
 return {advance,from,target,get aim(){return phase==='snow-return'?from:target;},
   get phase(){return phase;},get distance(){return d;},get gap(){return length-d;},mood};
}
