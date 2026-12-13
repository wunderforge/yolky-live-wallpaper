import * as T from 'three';
import {alpineOutings} from './alpine-dog-route.js';
import {travelerReception} from './traveler-reception.js';
import {porchModes,makePorchDog,makePorchResident} from './porch-life.js';
import {household,woodRound} from './snow-household.js';
import {createHearth} from './hearth-life.js';
import {createHearthVisit} from './hearth-visit.js';
import {createLifeHabits} from './life-habits.js';
import {createSnowFriend} from './snow-friend.js';
import {worldRhythm} from './world-rhythm.js';
import {createWildlifeAttention} from './wildlife-attention.js';
import {melbourneBasis,melbourneSun,skyDirection} from './sky-clock.js';
import {RADIUS as LEGACY_RADIUS} from './sphere-map.js';

const ease=T.MathUtils.smoothstep, mix=T.MathUtils.lerp;
const reviewKinds=new Set(['ramble','hearth','friend','visitors','chores','sleep','owner','food','water','pounce','snow-edge','trot','deer','birds','scent']);

// Local time, not simulation ticks: a meal is available once each morning and
// early evening. App previews and tests never spend a real wallpaper meal.
export function mealCalendar({now=()=>new Date(),store=null}={}){
 const key='yolky.snow.day.meals'; let saved='';
 function due(){
   const t=now(),h=t.getHours(),slot=h>=7&&h<11?1:h>=17&&h<21?2:0;
   if(!slot)return '';
   const target=[t.getFullYear(),t.getMonth()+1,t.getDate(),slot]
     .map(n=>String(n).padStart(2,'0')).join('-');
   try{saved=store?.getItem(key)||saved;}catch{}
   return saved<target?target:'';
 }
 function served(slot){if(!slot)return;saved=slot;try{store?.setItem(key,saved);}catch{}}
 return {due,served};
}

export function createSnowDay({map,landscape,ambience,yolky,planner,pouncePlanner,pounceDistance,review='',proof=false,wallpaper=false,now,random=Math.random,village=null,friendModelFactory=null,trees=null,seasonPreview=false}){
 const RADIUS=map.radius??LEGACY_RADIUS;
 const home=landscape.home, bed=home?.gateS??.65;
 const {loop}=map, slow=yolky.walkingSpeed, fast=yolky.trottingSpeed;
 const a=new T.Vector3(),b=new T.Vector3(),side=new T.Vector3(),oN=new T.Vector3(),oF=new T.Vector3(),tmp=new T.Vector3();
 const head=new T.Vector3(),nose=new T.Vector3();
 function at(s,offset,out){
   loop.read(s,out);if(!offset)return out;
   loop.read(s-.025,a);loop.read(s+.025,b);
   side.crossVectors(out,b.sub(a)).normalize();
   return out.addScaledVector(side,offset/RADIUS).normalize();
 }
 let store=null;
 if(wallpaper&&!seasonPreview&&!proof&&!reviewKinds.has(review)){try{store=globalThis.localStorage;}catch{}}
 const meals=mealCalendar({now,store});
 const markers={food:home?.foodBowl??at(1.12,-.32,new T.Vector3()),water:home?.waterBowl??at(1.4,-.32,new T.Vector3())};
 const favorite=home?.bed??at(bed,0,new T.Vector3());
 const wakeTime=yolky.lieDuration('LieExit'), curlTime=yolky.lieDuration('LieEnter');
 const owner={ownerN:oN,ownerFacing:oF,walking:0,pat:0,headWorld:head,foodVisible:false,foodRemaining:0,clock:0};
 const mood={lie:null,lieTime:0,bow:0,lift:0,yaw:0,pat:0};
 const cmd={s:bed,lane:0,dir:1,mood,target:null,pace:0,signal:null};
 let step,queue=[],t=0,goal='home',lead=.12,lane=-.39,walkDir=1;
 let pendingMeal='',lastGoal='',runs=0,napCount=0,slept=0,elapsed=0;
 let requested=null,chosenReview=null,lab=null;
 let sniff=null,pounce=null,patCount=0,pounceCount=0,observations=0,mealCount=0;
 // Proof must repeat *days*, not just one event selected by a fixed draw.
 let seed=0x5a0fd317,canSpringAt=0;
 if(proof)random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 const wait=(name,duration,extra={})=>({name,duration,...extra});
 const go=(name,s,pace=slow,extra={})=>({name,s,pace,...extra});
 const farm=household({store,random,proof,now});
 const outings=alpineOutings({map,village,random,fast,slow,curlTime,wakeTime,store:review?null:store,bed});
 let currentPath=loop,recall=false,travelerDemo=false,bellCalls=0;
 const reception=map.radius>5.35?travelerReception(map,review?null:store):null;
 const ownerBase=home?.ownerBase??at(.12,-.39,new T.Vector3());
 const guestNear=()=>reception?.canPlay()&&map.metres(favorite,reception.visitor.dogN)<3.2;
 const porchDoor=at(.56,-.88,new T.Vector3()),hearthLook=home?.fire??at(.65,-.54,new T.Vector3());
 const visitLook=new T.Vector3(),visitUp=new T.Vector3(),wolfN=new T.Vector3();
 let wolfSince=-Infinity,wolfNear=false,wolfPreview=false,warded=false,wardSignal=false,lastKnock=-Infinity,knocks=0,lookedAtSnow=0;
 let wardDogs=false,dogWardSent=false,groundCue=null,cueUntil=-Infinity,playTarget=null;
 const wildWatch=createWildlifeAttention(RADIUS),wildNormal=new T.Vector3(),wildPos=new T.Vector3(),wildForward=new T.Vector3();
 let hearth,hearthState,visit,trip,nextBook=Infinity,pendingHearthSignal=false;
 let temporalSecond=-Infinity,dark=0,wind=.18,seenHeat=0,askedAt=-Infinity,noticedAt=-Infinity;
 const neutral={dark:0,wind:.18,fox:.24,deer:.65,hare:.78,bird:.85,twilight:0,day:0},rhythm={...neutral};
 let civilOffset=null,habits=null,fr=null,friendAccepted=false,interruptedFriend=false,resourceSettled=false,mealCueSecond=-Infinity,mealCue='';
 let season=null,seasonOffset=null,homeFire=1,warmth=0;
 function setSeason(profile){
   // A test date moves the sun and daily habits only; never advance a
   // meal, move an actor, release a reservation or replace a saved world.
   // A real calendar change can alter warmth in a saved household. It must
   // never inject a demo date or position into that household.
   if(store&&(!profile?.calendar||profile.second!==undefined))return false;
   const name=profile?.name??null;
   if(profile!=null&&!['spring','summer','autumn','winter'].includes(name))return false;
   season=name;
   seasonOffset=Number.isFinite(profile?.second)?profile.second-owner.clock:null;
   const unit=(x,fallback)=>Number.isFinite(x)?T.MathUtils.clamp(x,0,1):fallback;
   homeFire=unit(profile?.homeFire,name==='summer'?0:name==='spring'?.7:1);
   warmth=unit(profile?.warmth,name==='summer'?1:name==='spring'?.47:name==='autumn'?.30:0);
   hearth?.setDemand(homeFire);
   if(!homeFire){pendingHearthSignal=false;seenHeat=0;}
   updateLight(0);
   return true;
 }
 function updateLight(dt){
   // The sky lab keeps its own visible clock across screen-off gaps. An
   // eight-hour absence should not turn its afternoon into a midnight.
   if(seasonOffset!==null)worldRhythm(owner.clock+dt+seasonOffset,rhythm);
   else if(!proof||civilOffset!==null)worldRhythm(farm.seconds+(civilOffset??0),rhythm);
   else if(rhythm.second!==undefined){
     delete rhythm.second;delete rhythm.hour;
     Object.assign(rhythm,neutral);
   }
   dark=chosenReview==='hearth'?.61:rhythm.dark;
   wind=rhythm.wind;
 }
 const friend=createSnowFriend({map,root:home?.owner?.parent,store,random,modelFactory:friendModelFactory});
 const guests=ambience.wildlife?.visitors,watchPoint=new T.Vector3();
 let encounterTime=0,foxReacted=false;
 if(!proof)guests?.stagger(now?.()??Date.now());
 let firstReset=true,stockWatch=new T.Vector3(),leadWatch=new T.Vector3();
 const stage=(item)=>{
   if(step?.name==='sleep'&&item.name!=='sleep')farm.up();
   step=item;t=0;cmd.signal=null;
   if(step.name==='sleep')farm.sleep(step.duration,step.reuse);
   if(step.name==='recognise')farm.setMode('outside');
   if(step.name==='leave-cottage')farm.setMode('exit');
   if(step.name==='enter-cottage')farm.setMode('enter');
 };
 const timeToWake=()=>chosenReview?300+random()*300:dark>.58?26+random()*26:11+random()*15;
 // Short field stops have a place and a purpose, but never own the household
 // nap timer. Only the mat by the stove can start a real sleep or a meal.
 const glades=[[7.52,-.20],[10.77,-.13],[13.04,-.19],[8.24,.17]];
 let previousGlade=-1,lastGame=-Infinity;
 // Near the edge of a grove rather than on the trunk. Rank a handful of
 // accessible trail shoulders by projected canopy and distance; never scan
 // trees during idle frames or move a sleeping dog when the light changes.
 const shoulders=[[3.5,-.16],[5,0],[5.6,-.16],[8.3,0],[11,.16],[13.4,0]];
 let lastShade=-1;
 function safeRest(s,n){
   return map.deckAt(s)<=.001&&map.waterClearance(n)>=.48&&landscape.obstacleClearance(n)>=.50&&
     (ambience.wildlife?.clearance?.(n)??Infinity)>=.47;
 }
 function byTheTrees(sequence){
   if(!trees?.length||warmth<.75||dark>.32)return false;
   const sun=skyDirection(melbourneSun(rhythm.second??farm.seconds),melbourneBasis(home?.lodgeN??favorite),new T.Vector3());
   const offset=new T.Vector3(),light=new T.Vector3();
   let best=null,score=Infinity;
   for(const [s,lane] of shoulders){
     const spot=at(s,lane,new T.Vector3());
     if(!safeRest(s,spot)||sun.dot(spot)<.1)continue;
     light.copy(sun).projectOnPlane(spot);
     for(const tree of trees){
       if(tree.height<.56||tree.n.distanceToSquared(spot)>(1.35/RADIUS)**2)continue;
       offset.subVectors(tree.n,spot).multiplyScalar(RADIUS);
       const distance=offset.addScaledVector(light,-.68*tree.height/Math.max(.2,sun.dot(spot))).length();
       const rank=distance/tree.height+.02*s+(lastShade===s?.68:0);
       if(rank<score){best={s,lane,tree};score=rank;}
     }
   }
   if(!best)return false;
   const {s,lane,tree}=best;lastShade=s;
   const rest={target:tree.n,lane,shade:true};
   sequence.push(go('out-to-clearing',s,fast),wait('field-sniff',2.3,rest),
     wait('field-down',curlTime,rest),wait('field-rest',12+random()*9,rest),
     wait('field-rise',wakeTime,rest),wait('field-listen',1.55,{target:tree.n}));
   return true;
 }
 function ramble(sequence){
   if(byTheTrees(sequence))return;
   const start=chosenReview?0:Math.floor(random()*glades.length);
   for(let i=0;i<glades.length;i++){
     const id=(start+i)%glades.length;
     if(id===previousGlade&&!chosenReview)continue;
     const [s,lane]=glades[id],spot=at(s,lane,new T.Vector3());
     if(!safeRest(s,spot))continue;
     previousGlade=id;
     const look=at(s+.6,lane+.22,new T.Vector3());
     const attention=ambience.interests?.find(v=>v.kind===(s>9?'birds':'deer'));
     if(!chosenReview&&attention&&attention.s<s-.6&&random()<.59){
       sequence.push(go('curious',attention.s,fast),wait('watch-'+attention.kind,2.2+2.6*random(),{target:attention.n}));
     }
     sequence.push(go('out-to-clearing',s,fast),wait('field-sniff',2.3,{target:look,lane}),
       wait('field-down',curlTime,{target:look,lane}),wait('field-rest',chosenReview?8:6+random()*12,{target:look,lane}),
       wait('field-rise',wakeTime,{target:look,lane}),wait('field-listen',1.55,{target:look}));
     return;
   }
   // Changed scenery should cost one rest, never an embedded animal.
   sequence.push(go('follow-scent',4.75,fast),wait('sniff',3.15));
 }
 function homeward(){
   const linger=chosenReview||goal==='hearth'||goal==='home'?0:(farm.spaced?7:2.5)+random()*7;
   const settle=[go('homeward',bed,goal==='food'||goal==='water'||goal==='friend'?slow:fast),wait('nest',.86),wait('lie-down',curlTime)];
   if(linger)settle.push(wait('window-watch',linger));
   // A long walk sometimes earns a deeper nap back on the mat. Never roll
   // this on startup: a glance should not start a new long sleep.
   const spent=!chosenReview&&goal==='ramble'&&random()<.35;
   return settle.concat(wait('sleep',spent?60+30*random():timeToWake()));
 }
 function bestPounce(kind){
   // Natural starts stay close to home; the diagnostic chooses a clear low-angle
   // view of the same course. No trigger may bypass water or prop clearances.
   const start=2.34+(chosenReview?0:random()*.82);
   for(let i=0;i<75;i++){const s=start+.14*i;if(pouncePlanner.plan(s,pounceDistance,kind))return s;}
   return null;
 }
 function excursion(kind){
   if(!homeFire&&kind==='chores')kind='owner';
   if(warmth>.1&&kind==='snow-edge')kind='pounce';
   goal=kind;lastGoal=kind;runs++;requested=null;resourceSettled=false;
   if(!chosenReview)habits?.mark(kind,farm.seconds);
   const sequence=[];
   if(outings?.accepts(kind)){
     sequence.push(...outings.start(kind,farm.seconds,!!chosenReview,null,wind));
   }else switch(kind){
    case 'ramble':ramble(sequence);break;
    case 'traveler':
      if(guestNear()&&reception.begin()){
        lastGame=elapsed;
        sequence.push(wait('guest-listen',2.75),wait('guest-sniff',1.49),wait('guest-invite',1.25),
          go('guest-chase',2.49,fast),wait('guest-look-back',1.63));
      }else sequence.push(wait('field-listen',1.14,{target:porchDoor}));
      break;
    case 'friend':
      friendAccepted=false;interruptedFriend=false;lastGame=elapsed;
      sequence.push(wait('friend-notice',.65),go('friend-meet',Math.min(.7,Math.max(-1.2,(fr?.s??-.45)+.87)),slow),wait('friend-watch',3.6),wait('friend-share',14.2));
      break;
    case 'ward':
      sequence.push(wait('watch-ridge',5.8));break;
    case 'window-watch':
      sequence.push(wait('window-watch',18+random()*37));
      break;
    case 'food':case 'water': {
      const food=kind==='food',dest=food?1.12:1.40;
      if(food){owner.foodVisible=true;owner.foodRemaining=1;}
      sequence.push(go('approach-'+kind,dest,slow),wait(food?'eat':'drink',food?5.6:4.8,{target:markers[kind]}),
                    wait('satisfied',1.2,{target:markers[kind]}));
      break;
    }
    case 'visitors':
      if(!guests){goal='scent';sequence.push(wait('sniff',2.41));break;}
      encounterTime=0;foxReacted=false;
      if(chosenReview==='visitors')guests.preview();
      guests.signal();
      sequence.push(wait('notice-doe',1.31),go('edge-walk',1.45,fast),wait('watch-doe',4.76));
      if(chosenReview==='visitors'&&guests.houseFox)sequence.push(wait('listen-fox',3.69));
      break;
    case 'fox':
      encounterTime=0;foxReacted=false;
      // A distant animal can be worth a look from the rug, not an unexplained two-step trip.
      sequence.push(wait('listen-fox',4.1));
      break;
    case 'chores':
      farm.invite();farm.setMode('wood');
      // The parallel strip of trail keeps paws clear of the bowl, stack
      // and the farmer's return path. Wait for the pickup, then follow back.
      sequence.push(wait('hear-door',1.58),go('follow-wood',1.62,fast),wait('watch-wood',8.10),
        go('follow-load',bed,fast),wait('watch-door',1.26));
      break;
    case 'owner':
      farm.invite();
      if(!chosenReview)sequence.push(wait('leave-cottage',2.80));
      // The woodcutter walks out first. Yolky looks, catches up, then stops
      // before the hand meets the crown. The owner passes on the outside.
      sequence.push(wait('recognise',2.62),go('follow',2.22,fast),wait('meet',.72),wait('pat',3.24),
                    wait('turn-home',2.38),go('follow-home',bed,fast),wait('return-porch',Infinity),wait('enter-cottage',2.8));
      break;
    case 'pounce':case 'snow-edge': {
      const kindP=kind==='pounce'?'rabbit':'snow-edge',s=bestPounce(kindP);
      if(s!==null){
        pounce=s;sequence.push(go('approach-'+kind,s,fast),wait('notice',.26),
          wait('spring',Infinity,{signal:kindP}),wait('listen',2.25));
      }else {goal='scent';sequence.push(go('seek-scent',2.25,slow),wait('sniff',2.8));}
      break;
    }
    case 'birds': case 'deer': {
      const interest=ambience.interests?.find(x=>x.kind===kind);
      if(interest)sequence.push(go('curious',interest.s,fast),wait('watch-'+kind,kind==='birds'?3.4:4.8,{target:interest.n}));
      else sequence.push(go('seek-scent',2.55,slow),wait('sniff',2.8));
      break;
    }
    case 'trot':
      sequence.push(go('follow-scent',3.9,fast),wait('sniff',3.15));
      break;
    default:
      sniff=null;
      // Probe only known trail clearings, rechecking actual prop and bank clearance.
     for(const s of [6.66,10.84,3.62,5.52,8.10,9.75]){sniff=planner.build(s);if(sniff)break;}
      if(sniff)sequence.push(go('seek-scent',sniff.s,fast),wait('explore',Infinity,{signal:'scent'}),wait('listen',1.6));
      else sequence.push(go('seek-scent',2.4,slow),wait('sniff',2.8));
   }
   queue=sequence.concat(homeward());stage(queue.shift());
 }
 function mealCueNow(){
   if(travelerDemo)return '';
   const second=Math.floor(farm.seconds);if(second!==mealCueSecond){mealCueSecond=second;mealCue=meals.due();}
   return mealCue;
 }
 function choose(){
   pendingMeal=mealCueNow();
   if(pendingMeal)return 'food';
   const need=farm.choose(!visit?.busy);
   if(need)return need;
   if(!wolfNear&&guestNear())return 'traveler';
   // A warm day still has a household routine, just not a wood round.
   if(!homeFire&&!visit?.busy&&farm.mode==='inside'&&farm.state().restRemaining<=0)return 'owner';
   if(trees?.length&&warmth>.74&&!wolfNear&&dark<.32&&!habits.recent('ramble',farm.seconds)&&
     (lastShade<0||random()<.53))return 'ramble';
   // A resident is not a permanent invitation. Sometimes the other dog is
   // busy, or the scent along the far bank matters more than another game.
   const upForPlay=elapsed-lastGame>85;
   if(outings&&!wolfNear&&!(upForPlay&&fr?.invite)){
     const outing=outings.choose(farm.seconds,rhythm);
     if(outing)return outing;
   }
   if((!upForPlay||!fr?.invite)&&!habits.recent('ramble',farm.seconds)&&random()<(dark>.72?.29:.51))return 'ramble';
   return habits.choose(farm.seconds,{...rhythm,dark,wind,hasFriend:upForPlay&&!!fr?.visible&&fr.nearby&&fr.distance<1.9&&(fr.invite||fr.phase==='listen'&&random()<.35),friend:dark>.72?.18:1,
     nearDeer:!!guests?.nearby&&farm.mode==='inside',nearFox:!!guests?.houseFox&&farm.mode==='inside',pounceReady:farm.debt>=2&&elapsed>=canSpringAt});
 }
 function reset(kind=''){
   if(!homeFire&&kind==='hearth')kind='';
   lastShade=-1;
   const reuse=firstReset&&!kind;firstReset=false;farm.reset();
   if(!reuse)farm.up();
   if(home?.owner)delete home.owner.userData.hello;
   lab=porchModes.has(kind)?{person:makePorchResident(kind,{random}),dog:makePorchDog({bed,wake:wakeTime,lie:curlTime}),p:null,d:null}:null;
   requested=reviewKinds.has(kind)||outings?.accepts(kind)?kind:null;chosenReview=requested;
   travelerDemo=!!reception&&kind==='traveller-home';
   currentPath=loop;cmd.route=null;recall=false;outings?.reset();reception?.reset(travelerDemo);
   if(home?.owner)home.owner.userData.herbs=false;
   pendingMeal='';goal='home';pounce=null;sniff=null;wolfNear=wolfPreview=warded=wardSignal=wardDogs=dogWardSent=false;wolfSince=-Infinity;lastKnock=lastGame=-Infinity;groundCue=null;cueUntil=-Infinity;playTarget=null;wildWatch.reset();
   friend.reset(kind);fr=null;friendAccepted=false;interruptedFriend=false;mealCueSecond=-Infinity;resourceSettled=false;restYaw=0;restFocus='fire';
   habits=createLifeHabits({store:kind?null:store,seconds:farm.seconds,random});
   cmd.s=bed;cmd.lane=0;cmd.dir=1;cmd.pace=0;cmd.target=null;
   lead=.12;lane=-.39;walkDir=1;
   owner.foodVisible=false;owner.foodRemaining=0;owner.pat=0;owner.walking=0;
   queue=[];
   hearth=null;hearthState=null;visit=null;trip=null;pendingHearthSignal=false;temporalSecond=-Infinity;dark=0;seenHeat=0;askedAt=-Infinity;noticedAt=-Infinity;
   if(!lab){
     hearth=createHearth({store:!kind?store:null,random,preview:kind==='hearth',splitDemo:kind==='chores'});visit=createHearthVisit();
     hearth.setDemand(homeFire);
     nextBook=farm.seconds+9+random()*14;
     advanceHearth(0,false,false);
   }
   const resume=reuse&&outings?.restore(farm.seconds);
   if(resume){
     farm.up();goal=resume.kind;currentPath=cmd.route=resume.path;cmd.s=resume.s;
     queue=resume.steps.concat(homeward());stage(queue.shift());
   }
   else if(lab){step=wait('sleep',Infinity);t=0;}
   else if(travelerDemo)stage(wait('sleep',2.4));
   else if(requested==='hearth'){step=wait('hearth-watch',Infinity);t=0;}
   else if(requested&&requested!=='sleep'){
     excursion(requested);
     // A wildlife proof begins on the same approach, already in view.
     // Unprompted trips always set off from the one bed.
     if(step.s>4)cmd.s=step.s-1.65;
   }
   else stage(wait('sleep',requested==='sleep'?timeToWake():meals.due()?3.5:wallpaper&&!proof?timeToWake():8+random()*18,{reuse}));
   return cmd.s;
 }
 function advanceStep(){
   if(step.name==='sleep'){
     const desired=requested&&requested!=='sleep'?requested:choose();
     if(desired==='window-watch'){
       goal=desired;lastGoal=desired;habits.mark(desired,farm.seconds);
       queue=[];stage(wait('window-watch',6+random()*10));return;
     }
     stage(wait('wake',wakeTime,{then:desired}));return;
   }
   if(step.name==='window-watch'){
     queue=[];goal='home';stage(wait('sleep',timeToWake()));return;
   }
   if(step.name==='wake'){if(!step.then){stage(wait('ready',1.4));queue=homeward();}else excursion(step.then);return;}
   if(step.name==='eat'){meals.served(pendingMeal);pendingMeal='';mealCount++;owner.foodVisible=false;owner.foodRemaining=0;}
   if(step.name==='drink'&&!chosenReview){farm.went('water');resourceSettled=true;}
   if(step.name==='check-door'&&outings?.current)queue.unshift(...outings.encounter(cmdDogN));
   if(step.name==='homeward'&&outings?.current){outings.finish();recall=false;}
   if(step.name==='pat')patCount++;
   if(step.name==='enter-cottage')farm.inside();
   if(step.name==='watch-deer'||step.name==='watch-birds')observations++;
   if(step.name==='lie-down'){if(!chosenReview&&!resourceSettled)farm.went(goal);napCount++;goal='home';if(chosenReview!=='hearth')chosenReview=null;}
   if(queue.length)stage(queue.shift());else stage(wait('sleep',timeToWake()));
 }
 function ownerMotion(dt){
   const activity=step.name,walkingOut=activity==='recognise'||activity==='follow',walkingHome=activity==='turn-home'||activity==='follow-home'||activity==='return-porch';
   const prev=lead,prevLane=lane;
   if(walkingOut){
     if(activity==='recognise')lane=mix(-.39,.27,ease(t,0,1.20));
     if(lane>.20||lead>2.25)lead=Math.min(2.55,lead+dt*fast);
     walkDir=1;
   }else if(walkingHome){
     walkDir=-1;
     if(activity!=='turn-home'||t>.33)lead=Math.max(.12,lead-dt*fast);
     if(lead<.125)lane=Math.max(-.39,lane-dt*.50);
   }else if(lead<.125&&lane>-.39)lane=Math.max(-.39,lane-dt*.50);
   // Give him room to watch the woodcutter pass his nose. The owner
   // returns toward the trail centre between the rug and the two railings.
   if((walkingOut||walkingHome)&&lead>.125){
     const passBed=.17*ease(lead,.125,.50)*ease(1.21-lead,0,.43);
     const passYolky=walkingHome?.17*ease(2.55-lead,0,.32)*ease(lead,1.83,2.12):0;
     // Last two steps arc inward. With a shorter owner this keeps a
     // soft elbow at the crown instead of stretching the forearm.
     lane=.27+passBed+passYolky-.087*ease(lead,2.30,2.55);
   }
   at(lead,lane,oN);at(lead+.03*walkDir,lane,tmp);
   const meeting=activity==='meet'||activity==='pat';
   if(meeting)tmp.copy(cmdDogN);
   else if(Math.abs(lane+.39)<.001&&lead<=.12)at(lead-.04,lane+.55,tmp);
   else if(Math.abs(lane-prevLane)>.0001)at(lead+(lead-prev),lane+(lane-prevLane),tmp);
   tmp.addScaledVector(oN,-tmp.dot(oN)).normalize();
   // Spherical heading blend: a straight vector lerp is singular on turn-around.
   if(!dt||oF.lengthSq()<.5)oF.copy(tmp);
   else {
     oF.addScaledVector(oN,-oF.dot(oN)).normalize();
     const turn=Math.atan2(side.crossVectors(oF,tmp).dot(oN),oF.dot(tmp));
     oF.applyAxisAngle(oN,T.MathUtils.clamp(turn,-5.6*dt,5.6*dt));
   }
   owner.walking=dt?Math.hypot(lead-prev,lane-prevLane)/dt:0;
   owner.pat=activity==='pat'?ease(t,0,.56)*ease(step.duration-t,0,.51):0;
 }
 const restDir=new T.Vector3(),restSide=new T.Vector3(),restCue=new T.Vector3();
 let restYaw=0,restFocus='fire';
 const cmdDogN=new T.Vector3(),sleepAim=new T.Vector3(),labAim=new T.Vector3(),labNext=new T.Vector3(),labTurn=new T.Vector3();
 at(bed-.48,.24,sleepAim);
 function advanceHearth(dt,frozen,allowWork,previousAge=0){
   if(!hearth)return;
   const seconds=farm.seconds,second=Math.floor(seconds);
   if(temporalSecond!==-Infinity&&second-temporalSecond>45){wolfNear=warded=wardSignal=false;wolfSince=-Infinity;}
   if(temporalSecond!==second||seasonOffset!==null&&Math.floor(owner.clock+dt+seasonOffset)!==rhythm.second){
     temporalSecond=second;updateLight(dt);
   }
   // One person, one engagement. A wake already reserved for a household
   // action is busy even while the owner is still visually inside.
   const ownerFree=allowWork&&!frozen&&!visit.busy&&farm.mode==='inside'&&!['owner','chores'].includes(goal)&&!['owner','chores'].includes(step?.then);
   const available=ownerFree&&(!chosenReview||chosenReview==='hearth');
   const outsideReading=warmth>=.45&&dark<.26&&wind<.54;
   const dogNear=cmdDogN.lengthSq()>.5&&cmdDogN.dot(hearthLook)>.951;
   hearthState=hearth.tick(seconds,{night:dark>.55,wind,farmerAvailable:available,dogNear,dogAwake:step?.name!=='sleep'||farm.due,deepSleep:step?.name==='sleep'&&!farm.due&&farm.remaining>22});
   if(farm.mode==='wood'){
     if(previousAge<woodRound.pickup&&farm.age>=woodRound.pickup)farm.carryBundle(hearth.split());
     if(farm.carrying&&previousAge<woodRound.deposit&&farm.age>=woodRound.deposit)hearth.finish('tend');
   }
   if(pendingHearthSignal&&!['hearth-check','hearth-rise','hearth-door','hearth-listen'].includes(step?.name))pendingHearthSignal=false;
   if(pendingHearthSignal&&step?.name==='hearth-listen'&&t>.42&&!frozen){
     if(hearth.called()||visit.busy||farm.mode!=='inside')pendingHearthSignal=false;
   }
   const wardReady=ownerFree&&wolfNear&&!warded&&(seconds-wolfSince>2.1)&&(!chosenReview||wolfPreview);
   if(wardReady){if(visit.begin('ward'))warded=true;}
   else if(available&&!wolfNear&&reception?.request(visit)){
     // A real customer is approaching; don't dispatch a simultaneous chore.
   }else if(available){
     if(hearthState.activity==='gather'&&hearth.start('gather')!==false){farm.setMode('wood');}
     else if(hearthState.activity==='tend'&&hearth.start('tend')!==false)visit.begin('tend');
     else if(!chosenReview&&seconds>=nextBook&&
       (outsideReading?!habits.recent('read',seconds):
         habits.reading(seconds,{dark,flame:hearthState.flame,wind,calendarWindow:(Math.floor(seconds)+rhythm.day*61)%1260<320}))){
       if(visit.begin('read'))habits.mark('read',seconds);nextBook=seconds+360;
     }
   }
   if(visit.reading&&!outsideReading&&hearthState.flame<.13)visit.finishReading();
   trip=visit.tick(dt,frozen);
   if(!frozen&&trip.kind==='trade')reception?.exchange(trip,ownerBase);
   if(wolfNear&&trip.phase==='work'&&trip.kind==='ward'&&trip.age>.9)wardSignal=true;
   if(trip.arrive){hearth.finish('tend');hearthState=hearth.tick(seconds,{night:dark>.55,wind});}
   if(hearthState.cue!=='none'&&step&&seconds-askedAt>72&&!frozen&&dogNear&&['hearth-watch','nest','satisfied','sniff','sleep'].includes(step.name)){
     if(seconds-noticedAt>34){seenHeat=hearthState.cue==='call'?1:.58;noticedAt=seconds;}
     const waking=step.name==='sleep'&&farm.due&&!meals.due()&&!farm.choose(false);
     if(hearthState.cue==='call'&&!visit.busy&&farm.mode==='inside'&&(waking||['hearth-watch','nest'].includes(step.name)))heardHearth(waking||step.name==='hearth-watch');
   }
 }
 function heardHearth(waking){
   if(pendingHearthSignal||hearthState.cue!=='call')return;
   pendingHearthSignal=true;askedAt=farm.seconds;
   const resume=chosenReview==='hearth'?[go('homeward',bed,slow),wait('nest',.48),wait('lie-down',curlTime),wait('sleep',timeToWake())]:homeward();
   // Look at the sick fire first. Stand clear of the woodcutter's side path,
   // face the door, and give him time to come out before giving up.
   queue=[...(waking?[wait('hearth-rise',wakeTime)]:[]),go('hearth-door',.08,slow*.86),wait('hearth-listen',5.2),...resume];
   goal='hearth';stage(wait('hearth-check',.92,{settled:waking}));
 }
 function worldStep(dt,frozen=false,dogN=cmdDogN,dogS=cmd.s,directed=false,stillPair=false){
   if(lab)return;
   const hello=owner.clock-(home?.owner?.userData.hello??-Infinity)<1.35;
   const previousAge=farm.age;farm.advance(dt,hello||frozen||!!visit?.busy);
   advanceHearth(dt,hello||frozen,true,previousAge);
   guests?.tick(dt,visit?.busy?'outside':farm.mode,proof&&civilOffset===null?null:rhythm);
   reception?.advance(dt);
   // A visitor never moves Yolky home. He notices at a natural wake,
   // while idling on his mat, or when he comes home of his own accord.
   if(reception&&!frozen&&!hello&&!directed&&!wolfNear&&!chosenReview&&currentPath===loop&&
     (step.name==='nest'||step.name==='window-watch')&&map.metres(favorite,dogN)<.22&&
     guestNear()&&!mealCueNow()&&!farm.choose(false)){
     if(step.name==='window-watch')stage(wait('wake',wakeTime,{then:'traveler'}));
     else{
       if(!resourceSettled)farm.went(goal);
       excursion('traveler');
     }
   }
   {
     const bodyBusy=frozen||hello||directed||(['food','water','owner','chores','hearth'].includes(goal)&&step.name!=='nest')||visit?.busy;
     const cue=wolfNear?wolfN:farm.seconds<cueUntil?groundCue:step.name==='watch-doe'?guests?.deerN:null;
     const meeting=goal==='friend'&&step.name.startsWith('friend-')&&step.name!=='friend-gone';
     const passes=cmd.pace>.08&&(cmd.dir<0||map.wrappedDelta(dogS,0)<-1.55);
     const awayCue=outings?.nearby(farm.seconds,dogN);
     fr=friend.tick(stillPair?0:dt,{seconds:farm.seconds,dogN,dogPath:currentPath,dogS:outings&&currentPath!==loop?outings.junction(currentPath):dogS,
       awayCue,shore:goal==='shore-visit'&&!outings?.current?.returning&&!['homeward','nest'].includes(step.name),
       people:village?.people,traveler:reception?.visitor,sleeping:step.name==='sleep',
       busy:bodyBusy,meeting,passing:!meeting&&(directed||passes),cueN:cue,alert:wolfNear,night:dark>.62});
     if(!chosenReview&&!bodyBusy&&fr?.invite&&elapsed-lastGame>85&&!habits.recent('friend',farm.seconds)&&['sleep','window-watch','nest','sniff'].includes(step.name)&&!mealCueNow()&&!farm.choose(false)){
       excuseFriend('meet');
     }
   }
   if(homeFire&&!frozen&&!chosenReview&&!visit?.busy)farm.readyToWork(step.name==='sleep');
   // The alarm is a nearby stimulus, not a reason to run into the forest.
   if(!frozen&&wolfNear&&step.name==='sleep'&&farm.seconds-wolfSince>1.4&&map.metres(dogN,wolfN)<4.75){
     goal='ward';stage(wait('wake',wakeTime,{then:'ward'}));
   }
 }
 function excuseFriend(kind){
   if(kind==='meet'){
     const resting=step.name==='window-watch'||step.name==='sleep';
     if(step.name==='nest'&&!chosenReview&&!resourceSettled)farm.went(goal);
     excursion('friend');
     if(resting){queue.unshift(step);stage(wait('friend-rise',wakeTime));}
     return;
   }
   if(interruptedFriend)return;interruptedFriend=true;
   queue=homeward();stage(wait('friend-gone',.62));
 }
 function tick(dt,s,n,activePath=loop){
   if(lab)return tickLab(dt,s,n);
   currentPath=activePath;cmd.route=null;
   cmd.s=s;cmdDogN.copy(n);playTarget=null;
   const outing=outings?.current;
   if(outing){
     outings.checkpoint(farm.seconds,currentPath,s,step);
     const reason=recall?'recalled':!chosenReview&&(mealCueNow()?'meal':dark>.84?'dusk':outings.snow()>.9?'squall':null);
     if(!outing.returning&&reason&&step.name!=='homeward'&&step.name!=='descend'){
       if(step.name==='field-rest')advanceStep();
       if(!['field-down','field-rise'].includes(step.name)){
         queue=outings.back(currentPath,reason).concat(homeward());stage(queue.shift());
       }
     }
   }
   if(goal==='friend'&&!fr)fr=friend.tick(0,{seconds:farm.seconds,dogN:cmdDogN,sleeping:false,busy:false,night:dark>.62});
   const acknowledge=owner.clock-(home?.owner?.userData.hello??-Infinity)<1.35;
   t+=acknowledge&&(goal==='owner'||goal==='chores')?0:dt;elapsed+=dt;
   if(step.name==='sleep')slept+=dt;
   if(goal==='visitors'||goal==='fox')encounterTime+=dt;
   if(goal==='friend'&&['friend-notice','friend-meet','friend-watch','friend-share'].includes(step.name)){
     const travelling=step.name==='friend-meet';
     if(!fr?.visible||fr.phase==='leave'||fr.distance>2.65||(!chosenReview&&(!!mealCueNow()||!!farm.choose(false))))excuseFriend('return');
     else if(friendAccepted&&!fr.playing&&step.name==='friend-share'&&t>1.6)advanceStep();
     else if(travelling){
       step.s=Math.min(.70,Math.max(-1.20,fr.s+.88));
       if(fr.distance<.98||t>6.4)advanceStep();
     }else if(step.name==='friend-watch'&&!friendAccepted&&fr.distance<1.20){
       friendAccepted=friend.accept();
     }
   }
   if(goal==='visitors'&&['notice-doe','edge-walk','watch-doe'].includes(step.name)
     &&(guests.aborted||guests.phase==='retreat'||guests.phase==='edge'||farm.mode!=='inside')){
      // A startle ends the approach even when the resident left mid-step.
      queue=homeward();stage(wait('listen',1.15));
   }
   if(step.name==='watch-doe'&&encounterTime>=7.83)advanceStep();
   if(goal==='traveler'&&step.name.startsWith('guest-')&&
      (!reception.playing||wolfNear||mealCueNow()||(step.name==='guest-chase'&&t>5.25))){
     queue=homeward();stage(queue.shift());
   }
   if(step.name==='field-rest'&&!chosenReview&&(mealCueNow()||farm.choose(false)))advanceStep();
   // If mealtime began while out, walk all the way back before eating.
   if(step.name==='nest'&&(goal==='ramble'||outings?.accepts(goal))&&!chosenReview&&mealCueNow()){
     pendingMeal=mealCueNow();excursion('food');
   }
   if(step.name==='sleep'?farm.due:
      step.name==='return-porch'?lead<=.12001&&lane<=-.38999:
      step.name==='watch-wood'?farm.mode!=='wood'||farm.age>=woodRound.leave:
      step.name==='watch-door'?t>=.88&&farm.mode!=='wood':
      step.duration!==undefined&&t>=step.duration)advanceStep();
   if(outings&&currentPath!==loop&&step.name==='homeward'){
     queue=[...outings.back(currentPath,'directed'),step,...queue];stage(queue.shift());
   }
   if(step.name==='change-trail'){
     const {from,to,enter}=step;
     if(from!==currentPath||map.metres(from.read(s),to.read(enter))>.002){
       queue=outings.back(currentPath,'lost-junction').concat(homeward());stage(queue.shift());
     }else{
       currentPath=cmd.route=to;s=cmd.s=enter;advanceStep();
     }
   }
   const activity=step.name;
   if(acknowledge)owner.walking=0;else ownerMotion(dt);
   cmd.target=step.target??null;cmd.pace=0;cmd.signal=step.signal??null;
   mood.lie=null;mood.lieTime=t;mood.bow=mood.lift=mood.yaw=mood.pat=0;
   if(step.s!==undefined){
     const ahead=currentPath===loop?map.wrappedDelta(step.s,s):step.s-s;
     if(Math.abs(ahead)<.00008){
       cmd.s=step.s;advanceStep();
     }else{
       cmd.dir=Math.sign(ahead);
       const d=Math.abs(ahead);
       const v=step.pace;
       cmd.pace=Math.min(v,Math.sqrt(2*1.28*d));
       // Matching stride until the final approach; a real slow walk, never
       // the old double-speed walk, closes the last few paw lengths.
       if(v===fast&&d<.22&&step.name!=='follow')cmd.pace=Math.min(cmd.pace,slow);
       if(activity==='follow'&&lead-s<.32)cmd.pace=0;
     }
   }else if(activity.startsWith('guest-')){
     cmd.target=reception?.visitor?.dogN??null;
     const envelope=ease(t,0,.26)*(1-ease(t,step.duration-.28,step.duration));
     const sniff=activity==='guest-sniff',invite=activity==='guest-invite';
     mood.lift=sniff||invite?0:.46+.22*Math.sin(t*4.4);
     mood.bow=sniff?envelope*(.49+.14*Math.sin(t*8.5)):invite?envelope*.82:0;
     mood.pat=.67+.28*Math.sin(6.8*t);
     mood.yaw=sniff?.12*Math.sin(5.4*t):invite?.18*Math.sin(3.9*t):.06*Math.sin(t*2.3);
   }else if(activity==='catch-scent'||activity==='check-door'||activity==='neighbour-hello'||activity==='empty-door'||activity==='basket-watch'){
     const hello=activity==='neighbour-hello',miss=activity==='empty-door';
     mood.lift=(miss?.51:.78)*ease(t,0,.32)*(miss?1-ease(t,.81,1.65):1);
     mood.yaw=(miss?.38:.16)*Math.sin(t*(hello?4.3:2.89));
     if(hello)mood.pat=.85*ease(t,0,.4)*(1-ease(t,1.91,2.72));
     if(miss)mood.bow=.46*ease(t,1.14,1.78);
   }else if(activity==='notice-doe'||activity==='watch-doe'){
     cmd.target=guests.deerN;
     mood.lift=ease(t,0,.29)*.94;mood.pat=.82*ease(t,0,.33)*(.79+.21*Math.sin(t*4.12));mood.yaw=.11*Math.sin(t*2.19);
   }else if(activity==='listen-fox'&&guests?.houseFox){
     if(!foxReacted&&t>.86){guests.nudge(guests.houseFox);foxReacted=true;}
     cmd.target=watchPoint.copy(guests.houseFox.root.position).normalize();
     mood.lift=.46+.28*Math.sin(2.4*t);mood.yaw=.25*Math.sin(2.85*t);
     mood.bow=.83*ease(t,1.66,2.16)*(1-ease(t,2.56,3.04));
   }else if(['hear-door','watch-wood','watch-door','leave-cottage','return-porch','enter-cottage'].includes(activity)){
     const person=home?.owner;
     if(person?.visible&&person.position.lengthSq()>1)cmd.target=leadWatch.copy(person.position).normalize();
     else cmd.target=at(.64,-1.03,stockWatch);
     mood.lift=.62; mood.yaw=.09*Math.sin(t*2.33);
   }else if(activity==='friend-notice'||activity==='friend-watch'||activity==='friend-share'||activity==='friend-gone'){
     if(activity==='friend-gone')cmd.target=porchDoor;else if(fr?.visible)cmd.target=fr.n;
     mood.lift=.48+.34*ease(t,0,.64);mood.pat=friendAccepted?.67*ease(t,0,.54):0;
     if(fr?.playing&&(fr.phase==='bow'||fr.phase==='feint')){
       mood.bow=.24+.27*Math.max(0,Math.sin(3.8*t));mood.pat=.8;
     }
     if(['friend-watch','friend-share'].includes(activity)&&fr?.playing&&fr.distance<2.0&&Number.isFinite(fr.targetS)&&['dart','feint','chase','look-back'].includes(fr.phase)){
       const to=fr.targetS,ahead=map.wrappedDelta(to,s);
       if(Math.abs(ahead)>.13){playTarget=to;cmd.target=null;cmd.dir=Math.sign(ahead);cmd.pace=Math.min(fast*.88,Math.sqrt(2.35*Math.abs(ahead)));}
     }
   }else if(activity==='window-watch'){
     // Stay planted while following something that's actually there.
     restFocus=homeFire?'fire':'garden';restCue.copy(homeFire?hearthLook:markers.water);
     if(fr?.visible&&fr.n&&fr.distance<1.9){restFocus='friend';restCue.copy(fr.n);}
     else if(home?.owner?.visible&&home.owner.position.dot(n)>RADIUS*.970){restFocus='owner';restCue.copy(home.owner.position).normalize();}
     else if(guests?.nearby&&guests.deerN){restFocus='forest';restCue.copy(guests.deerN);}
     else if(dark>.55&&hearthState?.heat<.32){restFocus='door';restCue.copy(porchDoor);}
     cmd.target=sleepAim;restDir.copy(sleepAim).addScaledVector(n,-sleepAim.dot(n)).normalize();restSide.crossVectors(n,restDir).normalize();
     restCue.addScaledVector(n,-restCue.dot(n));
     const look=T.MathUtils.clamp(Math.atan2(restCue.dot(restSide),restCue.dot(restDir)),-.40,.40);
     restYaw+=T.MathUtils.clamp(look-restYaw,-dt*.72,dt*.72);
     mood.lie='LieIdle';mood.lift=restFocus==='fire'?.26:.52;mood.yaw=restYaw;
   }else if(['hearth-watch','hearth-check','hearth-listen'].includes(activity)){
     const planted=activity==='hearth-watch'||activity==='hearth-check'&&step.settled;
     cmd.target=activity==='hearth-listen'?porchDoor:planted?sleepAim:hearthLook;
     const signal=homeFire&&activity==='hearth-listen'?Math.max(0,Math.cos((t-.36)*13))*ease(t,0,.3)*(1-ease(t,1.62,2.29)):0;
     mood.lift=.38+seenHeat*.52+signal*.68;mood.yaw=planted?-.14:.05*Math.sin(t*1.37);
     if(planted)mood.lie='LieIdle';
   }else if(activity==='sleep'||activity==='wake'||activity==='bell-wake'||activity==='friend-rise'||activity==='hearth-rise'||activity==='lie-down'||activity==='nest'){
     cmd.target=sleepAim;
     mood.lie=activity==='sleep'?'LieIdle':(activity==='wake'||activity==='bell-wake'||activity==='hearth-rise'||activity==='friend-rise')?'LieExit':activity==='lie-down'?'LieEnter':null;
   }else if(activity==='eat'||activity==='drink'){
     const food=activity==='eat', contact=ease(t,.46,1.17)*ease(step.duration-t,.15,.70);
     mood.bow=contact*(.972+.032*Math.sin(t*(food?7.6:13.4)));
     if(food)owner.foodRemaining=1-ease(t,1.14,step.duration-.62);
   }else if(activity==='field-down'||activity==='field-rest'||activity==='field-rise'){
     mood.lie=activity==='field-down'?'LieEnter':activity==='field-rest'?'LieIdle':'LieExit';
     if(activity==='field-rest'){
       mood.lift=.19+.17*Math.cos(t*1.55);mood.yaw=.21*Math.sin(t*.93);
     }
   }else if(activity==='field-listen'){
     mood.lift=.55;mood.yaw=.31*Math.sin(t*2.4);
   }else if(activity==='sniff'||activity==='snow-inspect'||activity==='field-sniff'||activity==='threshold-sniff'){
     const contact=ease(t,0,.48)*ease(step.duration-t,0,.48);
     mood.bow=(activity==='snow-inspect'?1.02:.86)*contact;mood.yaw=.21*mood.bow*Math.sin(t*4.3);
   }else if(['recognise','meet','pat','turn-home'].includes(activity)){
     cmd.target=oN;mood.lift=activity==='recognise'?.62:activity==='turn-home'?.52:1;
     if(activity==='pat')mood.pat=ease(t,.56,.73)*ease(step.duration-t,.24,.55);
   }else if(activity==='watch-deer'||activity==='watch-birds'||activity==='listen'){
     mood.lift=ease(t,0,.36)*ease(step.duration-t,0,.41)*(activity==='watch-birds'?.93:.58);
     mood.yaw=.14*Math.sin(t*2.25)*mood.lift;
   }
   // Side-step into the dish; after the last lap the dog eases off again.
   const bowl=activity==='eat'||activity==='drink'||activity==='satisfied';
   if(bowl)cmd.target=step.target;
   const gap=bowl?0:activity==='approach-food'||activity==='approach-water'?Math.abs((step.s??s)-s):9;
   const lateral=step.lane??(-.085*(1-ease(gap,0,.26)));
   cmd.lane+=T.MathUtils.clamp(lateral-cmd.lane,-dt*.15,dt*.15);
   if(seenHeat>0&&!lab){mood.lift=Math.max(mood.lift,seenHeat*.55);seenHeat=Math.max(0,seenHeat-dt*.6);}
   const watchWolf=wolfNear&&map.metres(n,wolfN)<4.75&&['watch-ridge','window-watch','nest','hearth-watch','hearth-check','ready','friend-notice','friend-watch','friend-share'].includes(activity);
   if(watchWolf){
     if(!mood.lie&&cmd.pace<.02)cmd.target=wolfN;
     else{restDir.copy(sleepAim).addScaledVector(n,-sleepAim.dot(n)).normalize();restSide.crossVectors(n,restDir);
       mood.yaw=T.MathUtils.clamp(Math.atan2(wolfN.dot(restSide),wolfN.dot(restDir)),-.46,.46);}
     mood.lift=Math.max(mood.lift,.92);
     const alertAge=farm.seconds-wolfSince;
     if(alertAge>.65&&alertAge<5.4){
       const burst=Math.max(0,Math.sin(alertAge*11.6));
       mood.lift+=.65*burst;mood.pat=Math.max(mood.pat,.56);
       if(!warded&&farm.mode!=='inside'&&!dogWardSent&&fr?.visible&&fr.n&&map.metres(fr.n,wolfN)<5.2&&alertAge>3.7){
         wardDogs=true;dogWardSent=true;
       }
     }
   }
   if(wildWatch.active&&canWatchWildlife()){
     if(activity==='window-watch'||activity==='nest')wildForward.copy(sleepAim);
     else if(cmd.target)wildForward.copy(cmd.target);
     else{
       map.trailBed(currentPath,s,wildNormal,wildPos,wildForward);
       if(cmd.dir<0)wildForward.negate();
     }
     const look=wildWatch.sample(farm.seconds,n,wildForward);
     if(look){
       mood.yaw=T.MathUtils.clamp(mood.yaw+look.yaw,-.49,.49);
       mood.lift=Math.max(mood.lift,look.lift);
       mood.pat=Math.max(mood.pat,look.pat);
     }
   }
   return cmd;
 }
 function tickLab(dt,s,n){
   cmdDogN.copy(n);const p=lab.p=lab.person.tick(dt),d=lab.d=lab.dog.tick(dt,s,p);
   at(p.s,p.lane,oN);at(p.s+.14,p.lane,labNext);
   labTurn.copy(labNext).addScaledVector(oN,-labNext.dot(oN)).normalize();
   const angle=p.phase==='turn'?Math.PI*ease(p.age,0,.51):p.direction<0?Math.PI:0;
   oF.copy(labTurn).applyAxisAngle(oN,angle);
   const pose=p.phase==='out'||p.phase==='pause'||p.phase==='back'||p.phase==='turn';
   owner.ownerMode=pose?'outside':p.phase;owner.ownerTime=p.age;owner.walking=p.pace;
   owner.handFood=p.food;owner.foodVisible=false;owner.pat=0;
   step.name=d.phase;step.s=d.target??undefined;cmd.s=s;cmd.signal=null;cmd.pace=d.pace;cmd.lane=0;
   cmd.dir=d.target===null?1:Math.sign(d.target-s)||1;
   const look=d.phase==='inspect'&&pose;
   cmd.target=d.phase==='sleep'||d.phase==='wake'||d.phase==='lie-down'?sleepAim:look&&d.pace===0?labAim.copy(oN):null;
   mood.lie=d.phase==='sleep'?'LieIdle':d.phase==='wake'?'LieExit':d.phase==='lie-down'?'LieEnter':null;
   mood.lieTime=d.age;mood.bow=0;mood.pat=0;mood.lift=d.attention*(d.phase==='sleep'?.62:1.8);mood.yaw=d.phase==='sleep'?-.20*d.attention:0;
   return cmd;
 }
 function afterPose(clock,still=false){
   if(still)owner.walking=0;
   owner.clock=clock;if(owner.pat>0)yolky.headWorld(head);
   if(!lab){
     owner.ownerMode=farm.mode;owner.ownerTime=farm.age;owner.carryBundle=farm.carrying;owner.handFood=false;owner.activity='none';owner.activityBlend=0;
     if(home?.owner)home.owner.userData.herbs=!!(trip?.kind==='trade'&&reception?.deal?.accepted&&
       (trip.phase==='enter'||trip.phase==='work'&&trip.age>=2.75));
     if(trip&&visit.busy){
       const p=trip.phase;owner.ownerMode=['knock','exit','enter'].includes(p)?p:'outside';owner.ownerTime=trip.age;
       at(trip.s,trip.lane,oN);
       if(p==='work'&&(trip.kind==='door'||trip.kind==='ward'||trip.kind==='trade'))at(.08,.16,visitLook);
       else at(trip.s+.13,trip.lane,visitLook);
       visitUp.crossVectors(oN,visitLook.sub(oN)).normalize();
       oF.crossVectors(visitUp,oN).normalize().applyAxisAngle(oN,trip.turn*Math.PI);
       if(p==='work'&&(trip.kind==='tend'||trip.kind==='read'))oF.copy(hearthLook).addScaledVector(oN,-hearthLook.dot(oN)).normalize();
       if(p==='work'&&trip.kind==='trade'&&reception?.deal){
         visitLook.copy(reception.deal.target).addScaledVector(oN,-oN.dot(reception.deal.target)).normalize();
         oF.applyAxisAngle(oN,Math.atan2(visitUp.crossVectors(oF,visitLook).dot(oN),oF.dot(visitLook))*ease(trip.age,0,.65));
       }
       if(p==='work'&&trip.kind==='ward'&&wolfN.lengthSq()>.5){
         visitLook.copy(wolfN).addScaledVector(oN,-wolfN.dot(oN)).normalize();
         const turn=Math.atan2(visitUp.crossVectors(oF,visitLook).dot(oN),oF.dot(visitLook));
         oF.applyAxisAngle(oN,turn*trip.blend);
       }
       owner.walking=still?0:trip.walking;owner.pat=0;
       owner.activity=p==='work'?trip.kind:'none';owner.activityBlend=trip.blend;
       if(trip.kind==='tend'&&(p==='exit'||p==='approach'))owner.activity='carry-log';
     }
   }
   home?.update(owner);
 }
 function state(){
   const dish=goal==='food'||goal==='water'?markers[goal]:null;
   if(dish)yolky.mouthWorld(nose);
   return {season,byTrees:!!step.shade,farm:{...farm.state(),ownerVisible:home?.owner?.visible===true},outing:outings?.state(),
     ...(lab&&lab.p&&lab.d?{porch:{owner:lab.p.phase,ownerS:lab.p.s,foodInHand:lab.p.food,noticed:lab.d.cue,watch:lab.d.attention,stood:lab.dog.stood,passes:lab.person.pass}}:{}),
     ...(hearthState?{hearth:{fuel:hearthState.fuel,flame:hearthState.flame,heat:hearthState.heat,wood:hearthState.wood,dark,activity:hearthState.activity,cue:hearthState.cue,visit:trip?.phase??'inside',ownerActivity:home?.owner?.userData.chore||owner.activity||'none'}}:{}),
     reception:reception?.state(),rhythm:{...rhythm,dark,wind},friend:friend.state(),habits:habits?.snapshot()??[],friendAccepted,restFocus,
     cues:{knocks,bellCalls,lookedAtSnow,wolfNear,visit:trip?.kind??'none',wolfWard:warded},
     napSeconds:farm.nap,napRemaining:farm.remaining,goal,activity:step.name,time:t,target:step.s??null,sleeping:step.name==='sleep',
     progress:{runs,napCount,slept,elapsed,patCount,pounceCount,observations,mealCount},
     bed,homeDistance:map.metres(cmdDogN,favorite),lane:cmd.lane,ownerS:lead,ownerLane:lane,ownerSpeed:owner.walking,pat:owner.pat,contactWag:mood.pat,
     foodVisible:owner.foodVisible,foodRemaining:owner.foodRemaining,bow:mood.bow,
     muzzleHeight:dish?nose.dot(dish)-RADIUS-map.height(dish):null,muzzleDistance:dish?nose.distanceTo(tmp.copy(dish).multiplyScalar(RADIUS+map.height(dish)+.105)):null,
     head:owner.pat?head.toArray():null,review:chosenReview,plannedPounce:pounce};
 }
 function knockDoor(){
   if(lab||!visit||visit.busy||farm.mode!=='inside'||['owner','chores'].includes(goal)||['owner','chores'].includes(step?.then)||farm.seconds-lastKnock<10)return false;
   if(!visit.begin('door'))return false;lastKnock=farm.seconds;knocks++;return true;
 }
 function observeWolf(frame,preview=false){
   const next=!!frame?.visible&&frame.targetable&&(!frame.encounter||frame.encounter==='porch')&&frame.n?.lengthSq()>.5&&(preview||map.metres(favorite,frame.n)<4.6);
   if(next){wolfN.copy(frame.n).normalize();if(!wolfNear){wolfSince=farm.seconds;warded=dogWardSent=false;}}
   else if(wolfNear){wolfSince=-Infinity;wardSignal=wardDogs=false;}
   wolfNear=next;wolfPreview=preview;
 }
 function wardHelp(){const who=wardSignal?'owner':wardDogs?'dogs':null;wardSignal=wardDogs=false;return who;}
 function greetFriend(viewer){friend.greet?.(viewer);}
 function callFriendHome(){
   if(lab)return false;bellCalls++;friend.requestHome();return true;
 }
 function callYolkyHome(from,n){
   if(lab||!from||!n)return false;
   // Dog and farmer may be mid-errand. Let the couple finish the return
   // instead of leaving a farmer in the woods with no exit state.
   if(['owner','chores'].includes(goal)&&farm.mode!=='inside'||['eat','drink','pat'].includes(step.name))return false;
   if(goal==='bell')return true;
   if(from===loop&&map.metres(n,favorite)<.28&&['sleep','nest','window-watch','lie-down'].includes(step.name))return true;
   const {name:previous,target,lane:restLane}=step;
   goal='bell';requested=null;recall=false;playTarget=null;sniff=pounce=null;
   pendingMeal='';owner.foodVisible=false;
   const join=outings?.back(from,'door-bell')??[];
   queue=[...join,...homeward()];
   // Already settled out in the field: complete the same rigged rise the
   // autonomous route uses, then retain the active branch until its junction.
   if(previous==='sleep'&&wakeTime>0)stage(wait('bell-wake',wakeTime,{target,lane:restLane}));
   else if(previous==='field-rest'&&wakeTime>0)stage(wait('field-rise',wakeTime,{target,lane:restLane}));
   else stage(queue.shift());
   return true;
 }
 function snowCue(spot){groundCue??=new T.Vector3();groundCue.copy(spot);cueUntil=farm.seconds+6;}
 const unavailableWildSteps=new Set(['sleep','lie-down','wake','bell-wake','hearth-rise','friend-rise','field-down','field-rise','eat','drink','pat']);
 const unavailableWildGoals=new Set(['food','water','owner','chores','hearth','bell','ward','snow-tap','traveler','friend']);
 function canWatchWildlife(){
   return !lab&&!chosenReview&&!wolfNear&&!unavailableWildGoals.has(goal)&&!unavailableWildSteps.has(step.name)&&!visit?.busy;
 }
 function observeWildlife(cue,n,blocked=false){
   return wildWatch.notice(cue,n,farm.seconds,blocked||!canWatchWildlife());
 }
 function updateCompanionPose(dogN,dogS){
   if(!lab)fr=friend.tick(0,{seconds:farm.seconds,dogN,dogS,sleeping:step.name==='sleep',busy:false,night:dark>.62});
 }
 function inspectSnow(spot){
   if(lab||!spot?.lengthSq())return false;goal='snow-tap';lookedAtSnow++;
   queue=homeward();stage(wait('snow-inspect',2.6,{target:spot.clone()}));return true;
 }
 return {reset,setSeason,tick,worldStep,skipRest:farm.skip,afterPose,state,cmd,at,knockDoor,observeWolf,observeWildlife,wardHelp,inspectSnow,greetFriend,callFriendHome,callYolkyHome,snowCue,updateCompanionPose,
   observeTraveler(frame){reception?.observe(frame);},
   bearBark(focus,beat){friend.bearBark?.(focus,beat);},
   get onVisit(){return !!outings?.current;},cancelVisit(){if(outings?.current)recall=true;},
   setCivilTime(seconds){if(proof&&Number.isFinite(seconds)){civilOffset=seconds-farm.seconds;temporalSecond=-Infinity;}},
   get wallSeconds(){return farm.seconds;},get friendFrame(){return fr;},get rhythm(){return rhythm;},
   get wildlifeAttention(){return wildWatch.active;},get wildlifeNotices(){return wildWatch.count;},
   get fireLevel(){return hearthState?Math.max(hearthState.flame,Math.min(.15,hearthState.embers*.15)):homeFire;},get dark(){return dark;},
   get porch(){return !!lab;},get step(){return step.name;},get goal(){return goal;},get sleeping(){return step.name==='sleep'||step.name==='field-rest';},
   get interruptible(){return !['field-down','field-rise','lie-down','wake','bell-wake','hearth-rise','hearth-check','friend-rise','pat'].includes(step.name);},
   get currentTarget(){return playTarget??step.s??null;},get detour(){return sniff;},
   startWake(){if(lab)return;if(step.name==='field-rest')advanceStep();else if(step.name==='sleep'||step.name==='window-watch')stage(wait('wake',wakeTime));},
   noteSnowInspection(){lookedAtSnow++;},
   inspectPose(n,pose){cmdDogN.copy(n);cmd.pace=0;mood.bow=pose.bow;mood.lift=pose.lift;mood.yaw=pose.yaw;mood.pat=pose.pat;},
   finishSignal(jumped=false){
     if(step.name==='spring'&&jumped){pounceCount++;canSpringAt=elapsed+900;}
     if(step.signal)advanceStep();
   },
   returnHome(){queue=homeward();stage(queue.shift());goal='home';},
   get bed(){return bed;},get review(){return chosenReview;},
 };
}

