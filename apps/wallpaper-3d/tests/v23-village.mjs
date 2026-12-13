// node tests/v23-village.mjs — real mesh picking, movements, collision and cues.
import assert from 'node:assert/strict';
import * as T from 'three';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {createTownLife,roadside} from '../web/src/planet/alpine-town-life.js';
import {createAlpineVillage} from '../web/src/planet/alpine-village.js';
const atlas=makeAlpineAtlas(),scene=new T.Scene(),v=createAlpineVillage(scene,atlas);
assert.equal(v.sites.length,5);assert.equal(v.people.length,4);
const day={civilHour:10,weather:{snow:.12}},night={civilHour:22};
const first=v.people[0];
v.update(0,night);
for(const h of v.sites){
  assert(h.clearance>0,h.id+' encroaches water, path or another footprint');
  assert(h.range<.19,h.id+' cannot be supported by plinth');
  assert(atlas.metres(h.doorN,atlas.routes[h.path].read(h.s))>.65);
}
assert(!v.consume('bakery:1','Yolky'));assert(!v.knock('stall'));
assert(!v.cues().length);assert(!first.open);
const hit=(h,u=0)=>new T.Ray(
  scene.getObjectByName(h.id).localToWorld(new T.Vector3(u,.43,h.d*.5+1)),h.z.clone().negate());
assert(!v.tap(hit(first),.18),'opaque scenery in front');
assert(!v.tap(hit(first,.34)),'a window is not a door');
assert(v.tap(hit(first)));assert(!v.tap(hit(first)));
v.update(1.22,night);assert.equal(first.door,0);
assert.equal(first.action,'knocking');
assert(v.people.slice(1).every(p=>p.index===-1),'only the selected home responds');
v.update(.47,night);assert(first.door>0&&first.door<1);
v.update(1.1,night);assert.equal(first.action,'hello');assert(!v.knock(first.id));
v.update(7,night);assert.equal(first.index,-1);assert.equal(first.door,0);
assert.equal(v.cues().length,0);
for(const p of v.people.slice(1))assert(v.tap(hit(p)),p.id+' door unreachable');

const town=createAlpineVillage(new T.Scene(),atlas);
const seen=new Set(),acts=new Set();
let nearestWater=Infinity,spacing=Infinity,maxStep=0,foresterReached=false;
town.update(0,day);
const dt=.1;
for(let i=0;i<1150;i++){
  const prior=town.people.map(p=>p.actorN.clone());
  town.update(dt,day);
  town.people.forEach((p,index)=>{
    if(p.index===-1)return;
    acts.add(p.action);
    assert(!town.knock(p.id),'cannot summon an absent neighbour');
    nearestWater=Math.min(nearestWater,atlas.waterClearance(p.actorN));
    maxStep=Math.max(maxStep,atlas.metres(prior[index],p.actorN));
    for(const other of town.people)if(other!==p&&other.index!==-1)
      spacing=Math.min(spacing,atlas.metres(p.actorN,other.actorN));
    if(p.action==='exchange')foresterReached=p.positionS<0&&atlas.metres(p.actorN,town.sites[1].doorN)<.6;
  });
  for(const cue of town.cues('Yolky')){
    assert(cue.targetN.isVector3&&Number.isFinite(cue.targetS)&&cue.path&&cue.namedAnchor);
    assert(town.consume(cue.id,'Yolky'));assert(!town.consume(cue.id,'Yolky'));
    assert(town.cues('Husky').some(other=>other.id===cue.id));
    seen.add(cue.kind);
  }
}
assert.deepEqual([...seen].sort(),['chips','delivery','flush','freshBread']);
assert(nearestWater>.17);assert(spacing>.35);assert(maxStep<.065);
assert(foresterReached&&town.facts.marketStock&&town.facts.woodStock&&town.facts.repaired);
assert(town.people.every(p=>p.index===-1));
assert.equal(town.cues('Husky').length,0,'stale cues must expire');
town.update(.04,night);assert(!town.facts.marketStock);
assert(town.root.getObjectByName('Oven shutters').visible);
assert(!town.root.getObjectByName('Fresh loaves').visible);

const life=createTownLife(atlas),worker=life.people[1];
life.update(0,day);
for(let i=0;i<300&&worker.action!=='carryBoard';i++)life.update(.1,day);
assert(worker.carry);
const spot=worker.actorN.clone();
life.update(1.5,{...day,weather:{snow:1}});
assert.equal(worker.action,'carryBoard');assert(worker.carry&&worker.walkSpeed===0);
assert(atlas.metres(spot,worker.actorN)<.0001);
life.update(12,{...day,bridgeOccupied:true});assert(!life.facts.repaired);
life.update(20,day);assert(life.facts.repaired);
const dog=roadside(atlas,'loop',first.s+.79);
const encounter=createTownLife(atlas);
let closest=Infinity;
for(let i=0;i<420;i++){
  encounter.update(.08,{...day,dogN:dog});
  closest=Math.min(closest,atlas.metres(dog,encounter.people[0].actorN));
}
assert(closest>.35,'baker should give the dog room');
console.log('village PASS',{seen:[...seen],nearestWater,spacing,maxStep,closest,actions:acts.size});

// Right of way: if the bridge is claimed during repairs, use the dry pocket,
// keep the plank, and resume after the dog leaves.
const pause=createTownLife(atlas),builder=pause.people[1];
pause.update(0,day);
for(let i=0;i<400&&builder.action!=='repair';i++)pause.update(.1,day);
assert.equal(builder.action,'repair');
const before=builder.elapsed;
for(let i=0;i<20;i++)pause.update(.06,{...day,bridgeOccupied:true,dogN:atlas.nodes.bridge.n});
assert.equal(builder.elapsed,before);assert(builder.carry);
assert(atlas.waterClearance(builder.actorN)>.4);
assert(atlas.metres(builder.actorN,atlas.loop.read(builder.positionS))>.5);
pause.update(6,day);assert(pause.facts.repaired);
const squall=createTownLife(atlas),stuck=squall.people[1];
squall.update(0,day);
for(let i=0;i<300&&stuck.action!=='carryBoard';i++)squall.update(.1,day);
for(let i=0;i<300;i++)squall.update(.1,{civilHour:11,weather:{snow:1}});
assert(stuck.index===-1&&!squall.facts.repaired,'storm shelter preserves unfinished work');
for(const s of town.sites){
  assert(s.garden.length);
  for(const {n,margin} of s.garden){
    assert(atlas.waterClearance(n)>margin);
    assert(town.clearance(n)<0);
  }
}

for(const h of v.sites){
  assert(h.contactShade(h.n)>.4);
  assert.equal(h.contactShade(atlas.routes[h.path].read(h.s)),0,'contact pad obstructs lane');
  assert.equal(h.contactShade(atlas.nodes.home.n),0,'home yard altered');
  for(const g of h.garden){
    assert(h.contactShade(g.n)>.35);
    assert(atlas.nearPath(g.n)>g.margin+.36);
    assert(atlas.metres(g.n,atlas.nodes.home.n)>2.65+g.margin);
  }
}
