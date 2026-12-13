// The rider, the farmer and the dogs have separate clocks. Opening the
// wallpaper mid-stop may invite a meeting; it cannot imply a completed deal.
export function travelerReception(map,store){
 const key='yolky.alpine.reception.1';
 let frame=null,visitor=null,deal=null,play=null,invited=null;
 let played=null,traded=null,trades=0,games=0,preview=false;
 const partner={dogN:null,actorN:null,id:null,playAge:-1};
 try{const data=JSON.parse(store?.getItem(key));played=data?.played??null;traded=data?.traded??null;}catch{}
 function remember(){
   if(!preview)try{store?.setItem(key,JSON.stringify({played,traded}));}catch{}
 }
 function observe(next){
   frame=next?.id!=null&&next.path==='loop'&&next.phase!=='leave'?next:null;
   visitor=null;
   if(!frame)return;
   partner.id=frame.id;partner.dogN=frame.dogN;partner.actorN=frame.actorN;
   partner.playAge=play?.id===frame.id?play.age:-1;
   visitor=partner;
 }
 function request(visit){
   if(!frame||frame.phase!=='exchange'||frame.age<15||frame.age>855||frame.tradeDone||
     traded===frame.id||deal?.id===frame.id||!frame.actorN)return false;
   if(invited!==frame.id){
     if(frame.requestTrade?.()===false)return false;
     invited=frame.id;
   }
   if(frame.ready===false||!visit.begin('trade'))return false;
   deal={id:frame.id,target:frame.actorN.clone(),accepted:false,attempted:false};
   return true;
 }
 function exchange(trip,ownerBase){
   if(!deal||trip.kind!=='trade'||trip.phase!=='work'||trip.age<1.23||deal.attempted)return;
   deal.attempted=true;
   if(!frame||frame.id!==deal.id||frame.phase!=='exchange'||frame.tradeDone||
      !frame.actorN||map.metres(ownerBase,frame.actorN)>.55)return;
   if(frame.acceptTrade?.()){
     traded=deal.id;trades++;deal.accepted=true;remember();
   }
 }
 function canPlay(){
   return !!visitor&&frame.age>=7&&frame.age<855&&played!==frame.id&&
     frame.dogN?.lengthSq()>.9&&typeof frame.play==='function';
 }
 function begin(){
   if(!canPlay()||frame.play(0)===false)return false;
   played=frame.id;games++;remember();
   play={id:frame.id,age:0};visitor.playAge=0;return true;
 }
 function advance(dt){
   if(!play)return;
   if(frame?.id!==play.id||frame.age>=870){play=null;return;}
   play.age=Math.min(14,play.age+dt);
   frame.play(play.age);visitor.playAge=play.age;
   if(play.age>=14){visitor.playAge=-1;play=null;}
 }
 return {observe,request,exchange,canPlay,begin,advance,
   get visitor(){return visitor;},get deal(){return deal;},get playing(){return !!play;},
   reset(demo=false){
     visitor=frame=deal=play=invited=null;
     if(demo||preview){
       played=traded=null;games=trades=0;
       if(!demo)try{const data=JSON.parse(store?.getItem(key));played=data?.played??null;traded=data?.traded??null;}catch{}
     }
     preview=demo;
   },
   state:()=>({id:visitor?.id??null,playAge:visitor?.playAge??-1,played,traded,trades,games,
     received:!!deal?.accepted})};
}
