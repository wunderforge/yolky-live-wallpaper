import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createAlpineTerrain} from '../web/src/planet/alpine-terrain-render.js';
import {createAlpineView} from '../web/src/planet/alpine-lens.js';
import {villageSites} from '../web/src/planet/alpine-town-life.js';
import {seasonLabProfile} from '../web/src/planet/season-lab.js';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {growWinterFirs} from '../web/src/planet/winter-firs.js';
const atlas=makeAlpineAtlas(),scene=new T.Scene();
const bake=readFileSync((process.env.YOLKY_WEB_ROOT||'dist/web')+'/alpine/terrain-v1.bin');
const options={sites:villageSites(atlas),bake};
const baseline=createAlpineTerrain(scene,atlas,options),lab=createAlpineTerrain(scene,atlas,{...options,lab:true});
const camera=new T.PerspectiveCamera(),q=new T.Quaternion(),view=createAlpineView(camera,atlas,q);
const presets=Object.fromEntries(['spring','summer','autumn','winter'].map(s=>[s,seasonLabProfile(s)]));
function check(t){
  let calls=0,tri=0,flowers=0,trees=0,groups=0;
  const ids=new Set();
  t.group.traverseVisible(m=>{
    if(!m.geometry)return;
    const g=m.geometry;
    tri+=(m.isInstancedMesh?m.count:1)*Math.min(g.drawRange.count,g.index.count)/3;
    calls++;
    if(m.name==='Alpine wildflowers')flowers+=m.count;
    if(m.name==='Snow gum groves')groups+=m.count;
    if(!t.treeMeshes.includes(m))return;
    for(let i=0;i<m.count;i++){
      const tree=t.treeAt(m,i);
      assert.equal(tree.mesh,m);assert.equal(tree.index,i);
      assert.equal(t.trees[tree.pickId],tree);assert.ok(!ids.has(tree.pickId));
      ids.add(tree.pickId);trees++;
    }
  });
  return {tri,calls,trees,flowers,groups,ids};
}
const versions=t=>t.group.children.map(m=>[m.geometry?.uuid,m.geometry?.index.version,m.instanceMatrix?.version,m.instanceColor?.version]);
for(const [lon,lat,z] of [[1,27,.59],[2,27,.81],[16,30,0],[21,17,.48],[-167,72,.49],[177,-70,.59],[179,0,1]]){
  q.setFromUnitVectors(new T.Vector3(0,0,1),atlas.toN([lon,lat]));
  view.update(z,.475);
  baseline.update(camera);
  const original=check(baseline);
  for(const season of [presets.spring,presets.summer,presets.autumn,presets.winter,presets.summer,null]){
    lab.update(camera,season?.cover,season);
    const now=check(lab);
    assert.deepEqual(now.ids,original.ids,'tap identities lost on season switch');
    assert.ok(now.calls<=original.calls+3);
    assert.ok(now.tri<original.tri*1.14+4000,'season mesh overflow');
    if(!season||season.name==='winter')assert.deepEqual(now,original);
    if(!season||season.flower<.1||z===0)assert.equal(now.flowers,0);
    if(z===.59&&lat===27&&season?.flower>.1)assert.ok(now.flowers>=10);
    const before=versions(lab);
    for(let i=0;i<80;i++)lab.update(camera,season?.cover,season);
    assert.deepEqual(versions(lab),before,'idle resubmission');
  }
}
baseline.update(camera,0,presets.summer);
assert.equal(baseline.treeMeshes.length,2,'applied wallpaper gained seasonal geometry');
assert.equal(check(baseline).flowers,0);
const firs=growWinterFirs(scene,atlas,lab.trees.slice(0,3));
const colours=()=>firs.meshes.map(m=>m.geometry.attributes.color.array.slice());
const original=colours();
firs.setSeasonLook(presets.summer);const painted=colours();assert.notDeepEqual(painted,original);
firs.setSeasonLook(presets.autumn);assert.notDeepEqual(colours(),painted);
firs.setSeasonLook(presets.winter);assert.deepEqual(colours(),original);
firs.setSeasonLook(presets.spring);firs.setSeasonLook(null);assert.deepEqual(colours(),original);
for(const m of firs.meshes){m.geometry.dispose();m.material.dispose();m.dispose();m.removeFromParent();}
baseline.dispose();lab.dispose();assert.equal(scene.children.length,0);
console.log('PASS 42 transitions / 3360 idle updates, V31 tap IDs and cold return, <=3 additional terrain draws, no idle buffer uploads.');
