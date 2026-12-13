// One persistent deadline per resident; no queue of missed events. Wall time
// advances a nap or indoor rest, never a movement, gesture or animal encounter.
// The split, pickup, optional handoff and return all use visible chore time,
// never elapsed lock-screen time. Rendering and inventory share these beats.
export const woodRound=Object.freeze({
 first:5.56,second:6.65,pickup:7.14,leave:9.16,porch:11.52,
 deposit:13.12,back:14.40,dryEnd:13.36,end:16.24
});
export function household({store,random,proof,now}){
 const key='yolky.snow.household.v12';
 const epoch=()=>((now?.()??new Date()).getTime()/1000);
 const boot=epoch();
 let sceneAge=0,seconds=boot,extra=0,resumed=0,lastGap=-Infinity;
 let carrying=false,mode='inside',age=0,trips=0,woodTrips=0,together=0;
 let deadline=0,rest=0,wake=0,nap=0,logs=0;
 let lastDrink=boot-180,excursions=0,outingDebt=0,invited=false;
 function save(){
   if(!store)return;
   try{store.setItem(key,JSON.stringify({deadline,rest,wake,nap,logs,lastDrink,excursions,outingDebt}));}catch{}
 }
 function load(){
   if(!store)return;
   try{
     const s=JSON.parse(store.getItem(key));
     if(s?.deadline>0&&s.deadline<=boot+7201&&s.rest>=3600&&s.rest<=7200){
       deadline=s.deadline;rest=s.rest;logs=s.logs===1?1:0;
       if(s.lastDrink>0&&s.lastDrink<=boot)lastDrink=s.lastDrink;
       excursions=s.excursions>>>0;outingDebt=s.outingDebt>>>0;
     }
     if(s?.wake>0&&s.wake<=boot+601&&s.nap>=0&&s.nap<=600){nap=s.nap;wake=s.wake;}
   }catch{}
 }
 function schedule(){
   // A full woodbox allows the farmer to wait for the dog's next natural wake.
   // Leave enough headroom to avoid pushing an invitation past two hours.
   rest=3600+(logs?2880:3600)*random();deadline=seconds+rest;save();
 }
 function setMode(m){mode=m;age=0;carrying=false;}
 function inside(){
   if(mode==='inside')return;
   if(mode==='wood')woodTrips++;if(invited||mode==='enter'){together++;logs=0;}else logs=1;
   trips++;invited=false;setMode('inside');schedule();
 }
 function advance(dt,pausedByTouch){
   const before=seconds;
   sceneAge+=dt;
   if(proof)seconds=boot+sceneAge+extra;
   else seconds=Math.max(boot+sceneAge,seconds,epoch());
   if(seconds-before>=5){resumed++;lastGap=sceneAge;}
   if(!pausedByTouch)age+=dt;
   if(mode==='wood'&&age>=(carrying?woodRound.end:woodRound.dryEnd))inside();
 }
 function readyToWork(isNap){
   if(mode!=='inside'||seconds<deadline||invited)return;
   // Select one visit only. A hungry dog eats first; a sleeping dog is
   // not woken to accompany a chore. A long absence doesn't create a backlog.
   if(logs&&seconds<deadline+660)return;
   if(isNap)setMode('wood');
 }
 function choose(joinable){
   if(joinable&&mode==='inside'&&logs&&seconds>=deadline&&!invited){return together%2?'owner':'chores';}
   const sinceDrink=seconds-lastDrink;
   // Wall time alone should not turn every work-break peek into a drink.
   // A genuinely long absence or a few completed outings still put water first.
   if(sinceDrink>6300||excursions>=4||(sinceDrink>1800&&excursions>=2))return 'water';
   return '';
 }
 function went(kind){
   if(kind==='window-watch')return;
   if(kind==='water'){lastDrink=seconds;excursions=0;}
   else if(kind!=='food'){excursions++;}
   if(kind==='pounce')outingDebt=0;
   else if(kind!=='food'&&kind!=='water'&&kind!=='owner'&&kind!=='chores')outingDebt++;
   save();
 }
 function sleep(duration,reuse){
   if(!reuse||!wake||wake-seconds>Math.max(90,duration)){nap=duration;wake=seconds+duration;save();}
   return Math.max(0,wake-seconds);
 }
 function up(){if(wake){wake=0;save();}}
 load();if(!deadline)schedule();
 return {
   reset(){setMode('inside');invited=false;},advance,readyToWork,choose,went,sleep,up,setMode,inside,
   carryBundle(value){carrying=value;},get carrying(){return carrying;},
   invite(){invited=true;},get mode(){return mode;},get age(){return age;},get debt(){return outingDebt;},
   get seconds(){return seconds;},get due(){return wake>0&&seconds>=wake;},get nap(){return nap;},get remaining(){return Math.max(0,wake-seconds);},
   get spaced(){return sceneAge-lastGap<50;},
   skip(s){if(proof&&Number.isFinite(s)&&s>=0){extra+=Math.min(s,86400);advance(0,false);}},
   state(){return {mode,modeTime:age,restSeconds:rest,restRemaining:Math.max(0,deadline-seconds),trips,woodTrips,together,
    ownerVisible:mode!=='inside',logs,thirst:Math.max(0,seconds-lastDrink),resumed,outingDebt};}
 };
}



