// The hearth has one continuous burn, not a queue of missed chores. Time in
// seconds comes from the same clock as the household. The motion controller,
// not this model, decides when a hand actually deposits a log.
const KEY='yolky.snow.hearth.v1';
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const TAIL=.12; // after the flame goes out the coals can still radiate heat

export function createHearth({store=null,random=Math.random,preview=false,splitDemo=false}={}){
 if(preview)store=null;
 const fullBurn=preview?48:7200;
 let time,charge,wood=1,busy='',restUntil=0,calledAt=null,litAt=null,oldFlame=0,oldGlow=0;
 // The manual seasons compare the same household, not four new saves.
 // Leave the cold-weather burn in reserve while looking at the cold pit.
 let demand=1;
 const h={fuel:0,flame:0,embers:0,heat:0,wood,activity:'none',cue:'none'};
 function save(){
   if(!store)return;
   // No frame IO. Reconstitute from the last actual change in wood or intent.
   try{store.setItem(KEY,JSON.stringify({time,charge,wood,restUntil,calledAt,litAt,oldFlame,oldGlow}));}catch{}
 }
 function boot(seconds){
   time=seconds;
   if(store)try{
     const s=JSON.parse(store.getItem(KEY));
     const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
     const stamp=x=>x===null||Number.isFinite(x)&&x<=s.time;
     if(s&&Number.isFinite(s.time)&&s.time<=time&&Number.isFinite(s.charge)&&s.charge>=-TAIL&&s.charge<=1
       &&[0,1,2].includes(s.wood)&&Number.isFinite(s.restUntil)&&s.restUntil<=s.time+900
       &&stamp(s.calledAt)&&stamp(s.litAt)&&unit(s.oldFlame)&&unit(s.oldGlow)){
       ({time,charge,wood,restUntil,calledAt,litAt,oldFlame,oldGlow}=s);
       return;
     }
   }catch{}
   charge=preview ? .095 : splitDemo ? -.12 : .68+.24*random();
   save();
 }
 function setDemand(value){
   const level=Number.isFinite(value)?clamp(value):1;
   if(level===demand)return;
   demand=level;
   h.cue=h.activity='none';
   if(time!==undefined)sample();
 }
 function sample(){
   if(!demand){
     h.wood=wood;h.fuel=h.flame=h.embers=h.heat=0;
     return;
   }
   // Low stock gives shorter, less luminous tongues. Even cold ignition
   // starts at the current brightness instead of popping into full flame.
   const rise=litAt===null?1:smooth((time-litAt)/1.85);
   const fuel=clamp(charge),glow=smooth((charge+TAIL)/(TAIL+.045));
   h.wood=wood;h.fuel=fuel;
   h.flame=demand*(oldFlame*(1-rise)+rise*Math.sqrt(fuel));
   h.embers=demand*(oldGlow*(1-rise)+rise*glow);
   h.heat=.75*h.flame+.25*h.embers;
 }
 function tick(seconds,{night=false,wind=0,farmerAvailable=false,dogNear=false,dogAwake=false,deepSleep=false}={}){
   if(!Number.isFinite(seconds))return h;
   if(time===undefined)boot(seconds);
   const dt=Math.max(0,seconds-time);
   time=Math.max(time,seconds);
   const breeze=Number.isFinite(wind)?clamp(wind):0;
   if(demand)charge=Math.max(-TAIL,charge-dt*demand*(1+.36*breeze)/fullBurn);
   else if(litAt!==null)litAt+=dt;
   sample();
   h.cue=h.activity='none';
   if(!demand||busy||time<restUntil)return h;
   const chill=(night?1:0)+breeze;
   const sinceCall=calledAt===null?Infinity:time-calledAt;
   // The dog can notice before the farmer would. Never wake the dog or
   // require the dog to intervene. One call at most per burn.
   if(dogNear&&!deepSleep&&calledAt===null&&charge<.20+.045*chill){
     h.cue=dogAwake&&charge<.13+.05*chill?'call':'notice';
   }
   const due=preview ? .024 : -.045+.093*chill;
   if(farmerAvailable&&sinceCall>=1.5&&(charge<=due||sinceCall<240)){
     h.activity=wood?'tend':'gather';
     h.cue='none';
   }
   return h;
 }
 function called(){
   if(h.cue!=='call')return false;
   calledAt=time;h.cue='none';save();return true;
 }
 function start(kind){
   if(busy||kind==='none'||kind!==h.activity)return false;
   // Rebuilding a WebView mid-trip should not replay the departure. Persist
   // only a short deferral: no invented handoff, inventory change or fuel.
   busy=kind;h.activity=h.cue='none';restUntil=time+40;save();return true;
 }
 function finish(kind){
   if(time===undefined||busy&&busy!==kind)return false;
   if(kind==='gather'){
     // Also accepts a bundle from a normal, independent wood trip.
     if(wood>=2)return false;
     wood=2;restUntil=time+(preview?1:18);
   }else if(kind==='tend'&&busy==='tend'&&wood){
     // Finish the visible trip if the season changed in transit. The
     // unburnt log remains in stock; do not relight or consume it.
     if(!demand){busy='';restUntil=time;return false;}
     oldFlame=h.flame/demand;oldGlow=h.embers/demand;litAt=time;
     wood--;charge=.78+.21*random();calledAt=null;restUntil=time+(preview?9:900);
   }else return false;
   busy='';h.activity=h.cue='none';sample();save();return true;
 }
 // A trip to the outdoor block replenishes dry stock *there*. If the
 // fire needs it, reserve one stick until it actually reaches the hearth.
 // A renderer restart preserves stock, not a fictional completed delivery.
 function split(){
   if(time===undefined||(busy&&busy!=='gather'))return false;
   const take=demand>0&&(busy==='gather'||charge<=.52);
   wood=h.wood=2;busy=take?'tend':'';
   h.activity=h.cue='none';restUntil=time+(take?40:18);save();
   return take;
 }
 function cancel(){
   if(!busy)return;
   busy='';restUntil=time+(preview?2:90);save();
 }
 return {tick,start,finish,split,cancel,called,setDemand};
}

