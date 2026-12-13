import assert from 'node:assert/strict';
import * as T from 'three';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {createAlpineTerrain} from '../web/src/planet/alpine-terrain-render.js';
import {villageSites} from '../web/src/planet/alpine-town-life.js';
const scene=new T.Scene(),atlas=makeAlpineAtlas(),sites=villageSites(atlas);
const before=performance.now();
const t=createAlpineTerrain(scene,atlas,{sites});
const ms=performance.now()-before;
const a=new T.Vector3(),b=a.clone(),c=a.clone();
function topology(meshes){
  const edges=new Map();let inverted=0,triangles=0;
  function edge(i,j){
    if(i===j)return;
    const id=i<j?i+'/'+j:j+'/'+i;
    if(!edges.delete(id))edges.set(id,true);
  }
  for(const {geometry:g} of meshes){
    const p=g.attributes.position,idx=g.index.array;
    const keys=Array.from({length:p.count},(_,i)=>a.fromBufferAttribute(p,i).toArray().map(v=>Math.round(1e5*v)).join(','));
    for(let i=0;i<idx.length;i+=3){
      const u=idx[i],v=idx[i+1],w=idx[i+2];
      a.fromBufferAttribute(p,u);b.fromBufferAttribute(p,v);c.fromBufferAttribute(p,w);
      if(b.sub(a).cross(c.sub(a)).dot(a)<-1e-6)inverted++;
      edge(keys[u],keys[v]);edge(keys[v],keys[w]);edge(keys[w],keys[u]);triangles++;
    }
  }
  console.log({triangles,inverted,open:edges.size,first:[...edges.keys()].slice(0,3)});
  assert.equal(inverted,0);assert.equal(edges.size,0);
}
console.log({ms,trees:t.trees.length,rocks:t.rocks.length});
topology([...t.groundMeshes,...t.waterMeshes]);
import {bakeAlpineTerrain} from '../web/src/planet/alpine-terrain-render.js';
import {createAlpineView} from '../web/src/planet/alpine-lens.js';
const bake=bakeAlpineTerrain(atlas),begin=performance.now();
const cached=createAlpineTerrain(scene,atlas,{sites,bake});
console.log({loadMS:performance.now()-begin,bytes:bake.byteLength});
assert.ok(cached.baked);
assert.equal(cached.trees.length,t.trees.length);
const camera=new T.PerspectiveCamera(),q=new T.Quaternion(),view=createAlpineView(camera,atlas,q);
for(const [lon,lat,zoom] of [[0,31,.59],[22,16,.57],[65,64,.36],[0,31,1],[1,27,0],[159,-24,.48]]){
  q.setFromUnitVectors(new T.Vector3(0,0,1),atlas.toN([lon,lat]));
  view.update(zoom,.475);
  cached.update(camera);
  let tri=0,calls=0;
  cached.group.traverseVisible(o=>{
    if(!o.geometry)return;
    const g=o.geometry;
    tri+=(o.isInstancedMesh?o.count:1)*Math.min(g.drawRange.count,g.index.count)/3;
    calls++;
  });
  console.log({lon,lat,zoom,tri,calls});
  assert.ok(calls<=6);
}

// Reproject the actual cache from the centreline, not a second drawing.
const ray=new T.Raycaster(),n=new T.Vector3();
let count=0,miss=0,maxError=0;
for(const route of [atlas.river,...atlas.rills]){
  for(let s=0;s<route.length;s+=.057){
    route.read(s,n);
    ray.ray.origin.copy(n).multiplyScalar(26);ray.ray.direction.copy(n).negate();
    const hit=ray.intersectObjects(cached.waterMeshes,false)[0];
    count++;
    if(!hit){miss++;continue;}
    maxError=Math.max(maxError,Math.abs(hit.point.length()-atlas.radius-atlas.sample(n).waterHeight));
  }
}
console.log({count,miss,maxError});
for(const s of sites){
  for(const item of [...cached.trees,...cached.rocks])assert.ok(atlas.metres(s.n,item.n)>s.margin+item.radius);
}
assert.equal(miss,0);
assert.ok(maxError<.065);

// Surface continuity and support on every named road, including the chart
// wrap and the hill paths. Deck supports are authored by the village.
let roadChecks=0,roadMiss=0,roadError=0;
for(const route of Object.values(atlas.routes))for(let s=0;s<route.length;s+=.083){
  route.read(s,n);
  if(atlas.waterClearance(n)<.02)continue;
  ray.ray.origin.copy(n).multiplyScalar(26);ray.ray.direction.copy(n).negate();
  const hit=ray.intersectObjects(cached.groundMeshes,false)[0];
  roadChecks++;
  if(!hit)roadMiss++;
  else roadError=Math.max(roadError,Math.abs(hit.point.length()-atlas.radius-atlas.height(n)));
}
console.log({roadChecks,roadMiss,roadError});
assert.equal(roadMiss,0);assert.ok(roadError<.055);
for(let s=-1.36;s>=-7.06;s-=.03){
  atlas.loop.read(s,n);
  const side=n.clone().cross(atlas.loop.read(s+.02)).normalize();
  assert.ok(cached.obstacleClearance(n.addScaledVector(side,-.98/atlas.radius).normalize())>.45);
}
const lowWater=cached.group.children.filter(o=>o.name==='Glacial water').at(-1);
lowWater.geometry.setDrawRange(0,lowWater.geometry.index.count);
let farMiss=0;
for(const route of [atlas.river,...atlas.rills]){
  for(let s=0;s<route.length;s+=.14){
    route.read(s,n);
    q.setFromUnitVectors(new T.Vector3(0,0,1),n);view.update(0,.475);cached.update(camera);
    ray.ray.origin.copy(n).multiplyScalar(26);ray.ray.direction.copy(n).negate();
    if(!ray.intersectObject(lowWater,false).length)farMiss++;
  }
}
console.log({farMiss});
assert.equal(farMiss,0);
assert.equal(scene.children.length,2);
t.dispose();cached.dispose();assert.equal(scene.children.length,0);

