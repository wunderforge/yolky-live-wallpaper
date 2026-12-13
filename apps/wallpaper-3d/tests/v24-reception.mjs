import assert from 'node:assert/strict';
import {Group} from 'three';
import {createAlpineTraveller} from '../web/src/planet/alpine-traveller.js';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {createHome} from '../web/src/planet/snow-home.js';
import {createSnowDay} from '../web/src/planet/snow-day.js';
import {travelerReception} from '../web/src/planet/traveler-reception.js';

process.env.TZ='Australia/Melbourne';
const map=makeAlpineAtlas(),scene=new Group(),home=createHome(scene,map,()=>{});
const base=+new Date(2026,11,18,12);
const n=home.bed.clone(),dt=.05;
const day=createSnowDay({map,landscape:{home,obstacleClearance:()=>Infinity},ambience:{},
  planner:{build:()=>null},pouncePlanner:{plan:()=>null},proof:true,now:()=>new Date(base),
  yolky:{walkingSpeed:.158,trottingSpeed:.608,lieDuration:k=>k==='LieExit'?1.04:1.28,headWorld(){},mouthWorld(){}}});
let s=day.reset(),requests=0,calls=0,starts=0;
const frame={id:'herbs-1',phase:'exchange',path:'loop',age:21,tradeDone:false,
 actorN:home.at(-.30,-.39),dogN:home.at(-.76,.77),ready:false,
 requestTrade(){requests++;},
 acceptTrade(){calls++;this.tradeDone=true;return true;},
 play(age){
   if(age===0)starts++;
   const u=Math.min(1,Math.max(0,(age-1.5)/2.3)),v=Math.min(1,Math.max(0,(age-5.5)/3.1)),w=Math.min(1,Math.max(0,(age-10.6)/3.4));
   this.dogN.copy(home.at(-.76+1.41*u+2.77*v-4.18*w,age>5.5?1.01:.77));
 }};
const phases=new Set(),beats=new Set(),friend=new Set();
let handoff=0,carried=0,gap=Infinity,maxTravel=0,previous=home.owner.position.clone(),visible=false;
day.setCivilTime(base/1000);
for(let i=0;i<1320;i++){
 const t=i*dt;
 frame.age=21+t;frame.ready=t>2.1;
 day.observeTraveler(frame);
 day.worldStep(dt,false,n,s);
 const c=day.tick(dt,s,n,map.loop);
 const left=day.currentTarget===null?Infinity:Math.abs(map.wrappedDelta(day.currentTarget,c.s));
 const trial=map.loop.trim(c.s+c.dir*Math.min(left,dt*c.pace));
 const next=day.at(trial,c.lane,n.clone()),f=day.friendFrame;
 if(!f?.visible||map.metres(next,f.n)>.755||map.metres(next,f.n)>=map.metres(n,f.n)){s=trial;n.copy(next);}
 if(c.signal)day.finishSignal();
 day.afterPose(t);
 const st=day.state();
 if(t<2)assert.equal(calls,0);
 if(t<4)assert.equal(st.reception.games,0);
 if(st.hearth.visit!=='inside')phases.add(st.hearth.visit);
 if(day.step.startsWith('guest-'))beats.add(day.step);
 if(st.reception.playAge>=0){
   friend.add(f.phase);gap=Math.min(gap,map.metres(n,f.n));
   maxTravel=Math.max(maxTravel,map.metres(home.bed,n));
 }
 if(home.owner.visible&&visible)assert.ok(home.owner.position.distanceTo(previous)<.11,'farmer jumped');
 previous.copy(home.owner.position);visible=home.owner.visible;
 if(st.hearth.ownerActivity==='trade'&&calls>0)handoff++;
 const packet=home.owner.getObjectByName('Ochre parcel of mountain herbs');
 if(home.owner.visible&&packet?.visible&&st.hearth.visit==='enter')carried++;
}
assert.equal(requests,1);assert.equal(calls,1);assert.equal(starts,1);
assert.equal(day.state().reception.trades,1);assert.equal(day.state().reception.games,1);
for(const k of ['exit','work','enter'])assert.ok(phases.has(k),k);
for(const k of ['guest-listen','guest-sniff','guest-invite','guest-chase','guest-look-back'])assert.ok(beats.has(k),k);
assert.ok(handoff>10&&carried>5,'packet never carried inside');
assert.ok(gap>.74&&maxTravel>1.45,'social route spacing');
const r=travelerReception(map,null),visit={begin:()=>true};
r.observe({...frame,id:'unavailable',play:()=>false});
assert.equal(r.begin(),false,'no imaginary game');
assert.equal(r.state().games,0);
r.observe({...frame,id:'absent',tradeDone:false,requestTrade:()=>true,actorN:home.at(6,0)});
assert.ok(r.request(visit));
r.exchange({phase:'work',kind:'trade',age:2},home.ownerBase);
assert.equal(calls,1,'no long-distance trade');
r.observe({...frame,id:'late',age:862,tradeDone:false});
assert.equal(r.request(visit),false);assert.equal(r.canPlay(),false);
for(const k of ['guest-watch','guest-bow','guest-chase','guest-return'])assert.ok(friend.has(k),k);
console.log({requests,calls,starts,handoff,carried,gap,maxTravel,beats:[...beats],friend:[...friend]});

// Real procession: replay at the initial visit and a late join when a call
// must bring the merchant from the cart back to the doorstep.
const cart=createAlpineTraveller(scene,map);
for(const offset of [0,435]){
 cart.reset();s=day.reset('traveller-home');n.copy(home.bed);
 const t0=cart.proofSeconds('home',base/1000)+offset;
 day.setCivilTime(t0);
 const phases=new Set(),dogBeats=new Set();
 let minVisitor=Infinity,carrying=0,pickup=false;
 for(let i=0;i<600;i++){
   const t=i*dt;
   cart.update(dt,{seconds:t0+t,dogN:n,friendN:day.friendFrame?.n});
   day.observeTraveler(cart.frame);
   day.worldStep(dt,false,n,s);
   const c=day.tick(dt,s,n,map.loop);
   const left=day.currentTarget===null?Infinity:Math.abs(map.wrappedDelta(day.currentTarget,c.s));
   const trial=map.loop.trim(c.s+c.dir*Math.min(left,dt*c.pace));
   const next=day.at(trial,c.lane,n.clone()),f=day.friendFrame;
   if((!f?.visible||map.metres(next,f.n)>.755||map.metres(next,f.n)>=map.metres(n,f.n))&&
       (cart.clearance(next)>=.11||cart.clearance(next)>=cart.clearance(n)-.001)){s=trial;n.copy(next);}
   if(c.signal)day.finishSignal();
   day.afterPose(t);
   if(day.step.startsWith('guest-'))dogBeats.add(day.step);
   if(f?.phase.startsWith('guest-'))dogBeats.add('husky-'+f.phase);
   const st=cart.state();
   phases.add(st.action);
   minVisitor=Math.min(minVisitor,map.metres(n,cart.dogN),map.metres(f.n,cart.dogN));
   if(st.action==='handoff')pickup=true;
   if(home.owner.userData.herbs&&home.owner.visible){
     assert.ok(pickup,'parcel appeared before handoff');carrying++;
   }
 }
 const result=day.state().reception;
 console.log({offset,phases:[...phases],dogBeats:[...dogBeats],minVisitor,carrying,result});
 assert.ok(phases.has('handoff')&&result.trades===1&&result.games===1&&carrying>20);
 assert.ok(dogBeats.has('guest-chase')&&dogBeats.has('husky-guest-chase')&&minVisitor>.56);
 if(offset)assert.ok(phases.has('walk'));
}
