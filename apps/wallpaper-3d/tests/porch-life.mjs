
import assert from 'node:assert/strict';
import {makePorchResident,makePorchDog} from '../web/src/planet/porch-life.js';
function run(mode,hz=60,rest=.59,random=()=>.5,duration=35){
 const person=makePorchResident(mode,{random}),dog=makePorchDog({rest});
 const route=[],ownerRoute=[],phases=new Set(),visits=new Set(),poses=[];
 let s=.65,max=.65,stopAfterTurn=false,turned=false,firstStand=null,atTurn=null;
 for(let frame=0;frame<duration*hz;frame++){
  const dt=1/hz,p=person.tick(dt),d=dog.tick(dt,s,p);
  if(d.target!==null){const gap=d.target-s;s+=Math.sign(gap)*Math.min(Math.abs(gap),d.pace*dt);}
  max=Math.max(s,max);phases.add(d.phase);
  if(dog.stood&&firstStand===null)firstStand=frame*dt;
  if(p.phase==='turn'&&!turned){turned=true;atTurn=s;}
  if(turned&&['return','lie-down'].includes(d.phase))stopAfterTurn=true;
  if(frame%hz===0){ownerRoute.push([p.phase,p.s]);poses.push([p.phase,d.phase]);}
  if(['out','back','pause'].includes(p.phase))visits.add(p.food?'food':'empty');
 }
 return {s,max,stood:dog.stood,phases:[...phases],ownerRoute,stopAfterTurn,firstStand,atTurn,poses,passes:person.pass,visits:[...visits]};
}
const a=run('life-empty'),b=run('life-food'),c=run('life-turn');
assert.deepEqual(a.ownerRoute,b.ownerRoute,'same independent owner walk for food and no food');
assert.equal(a.stood,0);assert.deepEqual(a.phases,['sleep']);
assert.equal(b.stood,1);assert.ok(b.max>1.25);assert.ok(b.stopAfterTurn);
assert.equal(c.stood,1);assert.ok(c.max+0.35<b.max,'early turn should materially shorten the follow');
assert.ok(c.stopAfterTurn);assert.ok(c.phases.includes('lie-down'));
for(const mode of ['life-empty','life-food','life-turn'])for(const hz of [30,90,120]){
 const x=run(mode),y=run(mode,hz);
 assert.equal(x.stood,y.stood);assert.ok(Math.abs(x.max-y.max)<.035);
 assert.ok(Math.abs(y.s-.65)<.019);
}
const auto=run('life-auto',60,.59,(()=>{let i=0;return ()=>[.14,.51,.84][i++%3];})(),200);
assert.ok(auto.passes>=4&&auto.visits.length===2&&auto.phases.includes('sleep'));
console.log('PASS: same owner route, no stand without food, changed outcome on turnback, bed recovery, variable independent visits, 30/60/90/120Hz.',{empty:a.max,food:b.max,short:c.max,automatic:auto.passes});


