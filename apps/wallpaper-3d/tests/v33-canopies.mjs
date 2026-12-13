import * as T from 'three';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {villageSites} from '../web/src/planet/alpine-town-life.js';
import {createAlpineView} from '../web/src/planet/alpine-lens.js';
import {seasonLabProfile} from '../web/src/planet/season-lab.js';
import {createAlpineTerrain} from '../web/src/planet/alpine-terrain-render.js';
import {spruce,snowGum} from '../web/src/planet/alpine-canopies.js';

const v=new T.Vector3(),centre=new T.Vector3(0,.45,0),rot=new T.Matrix4();
for(const species of [snowGum,spruce]){
  for(const detail of [0,1,2]){
    const model=species(detail),p=model.attributes.position;
    model.computeBoundingBox();
    assert(model.boundingBox.min.y<-.08&&model.boundingBox.max.y>=.99,'missing trunk or crown');
    assert(model.index.count/3<=[16,36,250][detail],'tree detail budget');
    assert(model.attributes.uv.array.every(Number.isFinite));
    for(const angle of [-.285,0,.285]){
      rot.makeRotationZ(angle);
      for(let i=0;i<p.count;i++){
        const point=v.fromBufferAttribute(p,i).applyMatrix4(rot);
        assert(point.distanceTo(centre)<.71,'shaken tree extends outside the conservative sphere');
      }
    }
    model.dispose();
  }
}
const atlas=makeAlpineAtlas(),scene=new T.Scene();
const bake=fs.readFileSync((process.env.YOLKY_WEB_ROOT||'dist/web')+'/alpine/terrain-v1.bin');
const terrain=createAlpineTerrain(scene,atlas,{sites:villageSites(atlas),bake,lab:true});
const camera=new T.PerspectiveCamera(),q=new T.Quaternion(),view=createAlpineView(camera,atlas,q);
const forward=new T.Vector3(0,0,1),frustum=new T.Frustum(),projection=new T.Matrix4();
const profiles=['summer','spring','autumn','winter'].map(name=>seasonLabProfile(name));
let checked=0,submitted=0;
for(let frame=0;frame<144;frame++){
  const season=profiles[frame%4],lon=(frame*63.28)%360-180,lat=89.8*Math.sin(.205*frame);
  q.setFromUnitVectors(forward,atlas.toN([lon,lat]));
  view.update([0,.22,.47,.59,.89,1][frame%6],[.32,.475,.8,1.6][(frame>>2)%4]);
  terrain.update(camera,season.cover,season);
  frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const visible=new Set(),m=new T.Matrix4();
  for(const mesh of terrain.treeMeshes)if(mesh.visible){
    for(let j=0;j<mesh.count;j++){
      const item=terrain.treeAt(mesh,j);
      assert.equal(item.mesh,mesh);assert.equal(item.index,j);
      assert(!visible.has(item.pickId),'duplicate tree across LOD');
      visible.add(item.pickId);
      mesh.getMatrixAt(j,m);
      for(let k=0;k<16;k++)assert(Math.abs(m.elements[k]-item.transform.elements[k])<.00001,'old instance after packing');
    }
  }
  submitted+=visible.size;
  for(const item of terrain.trees){
    for(const [x,y,z] of [[0,.99,0],[0,.22,0],[.21,.62,0],[-.21,.62,0]]){
      v.set(x,y,z).applyMatrix4(item.transform);
      if(v.dot(camera.position)<v.lengthSq()||!frustum.containsPoint(v))continue;
      assert(visible.has(item.pickId),'culled a visible stem or tip at frame '+frame);
      checked++;break;
    }
  }
}
assert(checked>500);
terrain.dispose();assert.equal(scene.children.length,0);
console.log('PASS 144 narrow/wide/polar/LOD views; verified visible stems or tips:',checked,'correctly packed:',submitted);
