import {Vector3,MathUtils} from 'three';

// Wildlife is a local stimulus, not a new task competing with dinner,
// a greeting, the doorbell, or the dog's sleep. The target is real and
// follows the same individual through a short, bounded look.
export function createWildlifeAttention(radius){
 const target=new Vector3(),tangent=new Vector3(),side=new Vector3();
 const range=(3.45/radius)**2,limit=(4.3/radius)**2;
 const motion={yaw:0,lift:0,pat:0};
 let id=null,lastId=null,started=-Infinity,until=-Infinity,lastSeen=-Infinity,next=-Infinity,prev=-Infinity,level=.6,count=0;
 function reset(){
   id=lastId=null;started=until=lastSeen=next=prev=-Infinity;level=.6;count=0;
 }
 function release(){id=null;until=-Infinity;}
 function notice(cue,n,now,blocked=false){
   if(!Number.isFinite(now))return false;
   if(now<prev||now-prev>20){release();lastId=null;next=now+2;}
   const first=prev===-Infinity;prev=now;
   if(first)next=now;
   if(blocked){release();return false;}
   const sensible=typeof cue?.id==='string'&&cue.n?.isVector3&&cue.n.lengthSq()>.98&&cue.n.lengthSq()<1.02&&n?.isVector3&&
      Number.isFinite(cue.strength)&&cue.strength>=.3;
   const distance=sensible?cue.n.distanceToSquared(n):Infinity;
   if(id&&now<until){
     if(sensible&&cue.id===id&&distance<=limit){
       target.copy(cue.n);lastSeen=now;return false;
     }
     if(now-lastSeen<=.65)return false;
   }
   if(id)release();
   if(!sensible||distance>range||now<next||cue.id===lastId)return false;
   id=lastId=cue.id;target.copy(cue.n);started=lastSeen=now;
   level=MathUtils.clamp(cue.strength,0,1);until=now+2.45+level*1.55;next=now+19+7*(1-level);count++;
   return true;
 }
 function sample(now,n,heading){
   if(!id||now>=until||now-lastSeen>.65)return null;
   tangent.copy(heading).addScaledVector(n,-heading.dot(n));
   if(tangent.lengthSq()<1e-8)return null;
   tangent.normalize();side.crossVectors(n,tangent);
   const a=MathUtils.smoothstep(now-started,0,.55)*(1-MathUtils.smoothstep(now,until-.58,until))*
     (1-MathUtils.smoothstep(now-lastSeen,.36,.65));
   const angle=Math.atan2(target.dot(side),target.dot(tangent));
   motion.yaw=a*MathUtils.clamp(angle,-.46,.46);
   motion.lift=a*(.35+.46*level);
   motion.pat=a*.38*level;
   return motion;
 }
 return {notice,sample,reset,release,get active(){return id;},get count(){return count;}};
}
