// node tests/v24-still-doors.mjs
// Assert the rendered doorway stays identical during the knock, not just
// that a state flag reports "closed". A trembling duplicate once hid this bug.
import assert from 'node:assert/strict';
import * as T from 'three';
import {createHearthVisit} from '../web/src/planet/hearth-visit.js';
import {createHome} from '../web/src/planet/snow-home.js';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {createAlpineVillage} from '../web/src/planet/alpine-village.js';
const atlas=makeAlpineAtlas();
const visibleShapes=group=>{
  group.updateMatrixWorld(true);
  const snapshot=[];
  group.traverseVisible(o=>{if(o.isMesh)snapshot.push([o.name,...o.matrixWorld.elements]);});
  return snapshot;
};
const root=new T.Scene(),home=createHome(root,atlas,()=>{});
const leaf=root.getObjectByName('Pine door'),gap=root.getObjectByName('Amber threshold');
for(const hz of [20,30,60,120]){
  const trip=createHearthVisit(),dt=1/hz;
  home.update({ownerMode:'inside'});
  assert(trip.begin('door'));
  let elapsed=0,started=0,opened=false,stepped=false;
  for(let frame=0;frame<hz*5;frame++){
    const m=trip.tick(dt);
    elapsed+=dt;
    if(m.phase==='work')break;
    home.update({ownerMode:m.phase,ownerTime:m.age,clock:elapsed});
    if(elapsed<1.42-1e-7){
      assert.equal(m.phase,'knock');
      assert(!trip.begin('door'),'repeat knock restarted wait');
      assert(!leaf.parent.visible&&!gap.visible&&!home.owner.visible,
        'door/threshold or resident changed before the answer at '+elapsed);
      if(frame===3)assert.equal(trip.tick(90,true).age,elapsed);
    }
    if(leaf.parent.visible&&!started)started=elapsed;
    if(Math.abs(leaf.rotation.y)>1.4&&leaf.parent.visible)opened=true;
    if(home.owner.visible){
      assert(opened,'resident appeared before the door opened');stepped=true;
    }
  }
  assert(started>=1.42-1e-7&&started<=1.55&&opened&&stepped);
}
const village=createAlpineVillage(new T.Scene(),atlas);
const night={civilHour:22};
village.update(0,night);
for(const p of village.people){
  const group=village.root.getObjectByName(p.id),baseline=visibleShapes(group);
  assert(village.knock(p.id));assert(!village.knock(p.id));
  for(let frame=0;frame<164;frame++){
    village.update(1/120,night);
    assert.equal(p.action,'knocking');
    assert.deepEqual(visibleShapes(group),baseline,p.id+' changed during the wait');
    assert(!village.root.getObjectByName(p.role).visible);
  }
  village.update(.15,night);
  assert(p.door>0&&p.door<1);
  assert.notDeepEqual(visibleShapes(group),baseline);
  village.update(1.2,night);
  assert(village.root.getObjectByName(p.role).visible);
  assert(!village.knock(p.id));
  village.update(4.9,night);
  assert.equal(p.action,'indoors');assert(!village.knock(p.id),'early cooldown reset');
  village.update(1.5,night);
  assert.deepEqual(visibleShapes(group),baseline);
}
console.log('PASS: no pre-open motion at 20/30/60/120 Hz, delayed opening, resident exit, 4 households and debounce');
