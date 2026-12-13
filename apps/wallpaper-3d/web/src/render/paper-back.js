import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createFoldInstance } from '../world/fold.js';

// A second chart centred on the south pole. Unlike the north-side page
// projection, it is regular at the bottom and can be painted/placed there.
export function createPaperBack(assets,radius) {
  const group=new T.Group();group.name='native-paper-back';
  const up=new T.Vector3(0,1,0);
  function normal(x,z){
    const r=Math.hypot(x,z), a=r/radius, k=Math.sin(a)/Math.max(1e-6,r);
    return new T.Vector3(x*k,-Math.cos(a),z*k);
  }
  const material=new T.MeshStandardMaterial({color:'#a39562',roughness:.98,transparent:true,depthWrite:true});
  material.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSouth;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvSouth=normalize(position);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSouth;
      float sheetN(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float wash(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(sheetN(i),sheetN(i+vec2(1,0)),f.x),mix(sheetN(i+vec2(0,1)),sheetN(i+1.),f.x),f.y);}
      `).replace('#include <color_fragment>', `#include <color_fragment>
      vec3 n=normalize(vSouth);
      float a=acos(clamp(-n.y,-1.,1.));
      float edge=1.-smoothstep(1.48,1.83,a);
      if(edge<.003)discard;
      vec2 p=n.xz*(a*${radius.toFixed(2)}/max(.0001,length(n.xz)));
      float m=wash(p*1.3)+.34*wash(p*3.8);
      float paper=(wash(p*78.)-.5)*.14+(wash(p*19.)-.5)*.08;
      vec3 turf=mix(vec3(.38,.34,.15),vec3(.54,.49,.24),smoothstep(.32,1.,m));
      float river=abs(p.y-(.88*sin(p.x*.65)+.37*cos(p.x*.34)));
      float bank=1.-smoothstep(.57,.72,river);
      float water=1.-smoothstep(.43,.55,river);
      turf=mix(turf,vec3(.59,.46,.26),bank);
      vec3 blue=mix(vec3(.045,.24,.205),vec3(.085,.36,.34),wash(p*3.));
      blue+=vec3(.065,.094,.09)*smoothstep(.75,.98,wash(vec2(p.x*2.,p.y*23.)));
      turf=mix(turf,blue,water);
      float track=abs(p.y-(-2.1+.36*sin(p.x*.78)));
      turf=mix(turf,vec3(.61,.49,.30),1.-smoothstep(.16,.245,track+(wash(p*13.)-.5)*.08));
      // Quilted wheat fields and flecks of printed ground cover, separate from
      // the standing trees. These are paper texture, not flattened tree stamps.
      vec2 fieldUV=vec2(.93*p.x+.37*p.y,-.37*p.x+.93*p.y);
      float shape1=1.-smoothstep(.9,1.2,length((fieldUV-vec2(-1.7,.9))/vec2(1.3,.86)));
      float shape2=1.-smoothstep(.91,1.23,length((fieldUV-vec2(3.3,-.95))/vec2(.87,1.28)));
      float fields=max(shape1,shape2)*(1.-bank);
      float rows=.91+.11*pow(.5+.5*sin(fieldUV.x*23.+wash(p*3.)*2.),4.);
      turf=mix(turf,vec3(.56,.44,.21)*rows,fields*.72);
      vec2 cell=floor(p*19.), f=fract(p*19.)-.5;
      float seed=sheetN(cell);
      float fleck=(1.-smoothstep(.09,.23,length(f+vec2(seed-.5,sheetN(cell+2.)-.5)*.55)))*step(.68,seed);
      turf*=1.+paper-fleck*.12*(1.-bank);
       
      diffuseColor.rgb=turf;
      diffuseColor.a=edge;
      `).replace('#include <opaque_fragment>',`outgoingLight+=diffuseColor.rgb*.27;
      #include <opaque_fragment>`);
  };
  const shell=new T.Mesh(new T.SphereGeometry(radius+.022,112,80),material);
  shell.name='back-paper-surface'; shell.renderOrder=2;
  shell.userData.globeNative=true;
  group.add(shell);
  const palette=new Map();
  function nativeMat(m){
    if(!palette.has(m)){
      const c=m.clone(), key=m.customProgramCacheKey.call(m);
      c.onBeforeCompile=m.onBeforeCompile;
      c.customProgramCacheKey=()=>key+'|south-chart';
      palette.set(m,c);
    }
    return palette.get(m);
  }
  let count=0;
  const bridgeWood=new T.MeshStandardMaterial({color:'#a66b3c',emissive:'#331609',emissiveIntensity:.34,roughness:1});
  const bridgeRail=new T.MeshStandardMaterial({color:'#6d472c', roughness:1});
  function bridgeBox(w,h,l,x,z,lift,m){
    const n=normal(x,z);const o=new T.Mesh(new T.BoxGeometry(w,h,l),m);
    o.position.copy(n).multiplyScalar(radius+lift);o.quaternion.setFromUnitVectors(up,n);
    o.userData.globeNative=true;o.castShadow=true;group.add(o);count++;
  }
  for(let i=0;i<13;i++){
    const z=-.47+i*.115, lift=.053+.045*Math.sin(i*Math.PI/12);
    bridgeBox(.59,.027,.114,0,z,lift,bridgeWood);
    for(const x of [-.276,.276]){
      bridgeBox(.033,.032,.119,x,z,lift+.105,bridgeRail);
      if(i%3===0)bridgeBox(.038,.12,.038,x,z,lift+.048,bridgeRail);
    }
  }
  function place(id,re,x,z,yaw,scale=1){
    if(!assets.modelIds.includes(id))return;
    const clone=assets.getTilePrototype(id).clone(true);
    createFoldInstance(clone,{tileId:id}).snap(1);
    const n=normal(x,z);
    const sector=new T.Group();
    sector.position.copy(n).multiplyScalar(radius+.024);
    sector.quaternion.setFromUnitVectors(up,n);
    sector.rotateY(yaw);
    sector.scale.setScalar(scale);
    clone.updateMatrixWorld(true);
    // Keep just the cutout props. Re-using the flat tile floor would put
    // a rectangle of ground through the spherical paper skin.
    for(const entry of clone.children){
      if(!re.test('__'+entry.name))continue;
      entry.traverse(o=>{
        if(!o.isMesh)return;
        const m=new T.Mesh(o.geometry,Array.isArray(o.material)?o.material.map(nativeMat):nativeMat(o.material));
        m.matrix.copy(o.matrixWorld);m.matrixAutoUpdate=false;
        m.userData.globeNative=true;m.castShadow=true;m.receiveShadow=true;
        sector.add(m);count++;
      });
    }
    group.add(sector);
  }
  const trees=/__(tree|pine|bush|flowers|rock)/;
  const village=/__(house|cottage|fence|lantern|cart|tree|barrels)/;
  place('village',village,-2.9,-2.95,.35,.85);
  place('village_b',village,-.7,-2.95,-.25,.86);
  place('village',village,1.7,-2.95,.95,.9);
  place('village_green',/__(well|bench|lamp|tree|flowers)/,3.8,-3.1,1.1,.78);
  for(const [x,z,y,s] of [[-4.8,2.65,.3,.95],[-2.7,2.9,1.5,.9],[-.2,2.75,2.8,.86],[2.65,3.25,-1,.96],[4.95,3.3,-.6,1],[-5.2,-2.8,.72,.88],[5.5,-2.1,1.7,.85],[-.5,5.25,.9,.94],[2.4,5.1,.2,.88],[-2.6,-5.1,1.4,.88],[2.2,-5.1,-.7,.92]]){
    place(s>.91?'forest':'grove',trees,x,z,y,s);
  }
  place('meadow_flowers', /__(flowers|bush|tuft)/,-.2,-.95,.1,.64);
  place('meadow_flowers', /__(flowers|bush|tuft)/,3,1.68,-.4,.64);
  // Mid-latitudes are what you see when first rotating away from the original
  // village. Populate those lanes explicitly as well as the pole itself.
  const seam=[
    [-6.3,.9,.25],[6.3,-.1,-1.65],[-5.8,4.3,-.7],[5.8,4.1,2.2],
    [-6.6,-2.4,1.5],[6.3,-3.1,-.45],[.3,6.95,.22],[.1,-6.9,-1.44],
    [-4.8,5.9,1.3],[4.8,5.9,-1.1],[-5.7,-4.9,.4],[5.1,-5.7,2.9],
  ];
  for(let i=0;i<seam.length;i++){const [x,z,r]=seam[i];place(i%3===0?'forest':'grove',trees,x,z,r,.75+.06*(i%3));}
  // Place landmarks within the face of the globe, not only round its rim.
  place('village_green',/__(well|bench|lamp|tree|flowers)/,1.05,2.1,.65,.8);
  place('village_b',village,-3.8,1.25,-.9,.74);
  place('village', /__(cottage|flowers|bush|cart)/,3.70,2.48,2.4,.72);
  place('grove',trees,-2.45,1.24,1.6,.72);
  place('forest',trees,2.25,-.95,2.2,.63);
  place('grove',trees,4.5,.3,.8,.7);
  place('meadow',/__(hay|flowers|bush|tree)/,-.95,3.75,-.65,.78);
  place('meadow_flowers',/__(beehive|flowers|bush|tuft)/,4.55,-1.45,1.8,.72);
  place('village_green',/__(well|lamp|tree|bench)/,-4.35,-5.65,2.2,.66);
  place('village_b',/__(bed|flowers|beehive)/,-1.7,2.3,-.45,.80);
  place('village_b',/__(bed|flowers|barrels)/,1.95,-4.65,1.14,.77);
  place('meadow',/__(hay|fence|flowers)/,-5.0,3.35,.91,.66);
  place('grove',/__(tree|bush|bench|flowers)/,-5.95,-.85,1.4,.67);
  place('grove',/__(tree|bush|bench|flowers)/,5.95,1.25,-.61,.66);

  // This art is fixed. Bake native props by material/vertex layout so adding
  // dense forests does not add hundreds of per-object draws to a wallpaper.
  group.updateMatrixWorld(true);
  const batches=new Map();
  const dispositions=[];
  group.traverse(o=>{
    if(!o.isMesh||o===shell||Array.isArray(o.material))return;
    const g=o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    const signature=Object.keys(g.attributes).sort().map(k=>k+':'+g.attributes[k].itemSize+':'+g.attributes[k].array.constructor.name+':'+g.attributes[k].normalized).join('|');
    const key=o.material.uuid+'|'+Boolean(g.index)+'|'+signature+'|'+o.receiveShadow;
    if(!batches.has(key))batches.set(key,{material:o.material,receive:o.receiveShadow,entries:[]});
    batches.get(key).entries.push({o,g});
  });
  let drawBatches=0;
  for(const b of batches.values()){
    const g=mergeGeometries(b.entries.map(x=>x.g),false);
    for(const e of b.entries)e.g.dispose();
    if(!g)continue;
    for(const e of b.entries)dispositions.push(e.o);
    const m=new T.Mesh(g,b.material);
    m.userData.globeNative=true;m.castShadow=true;m.receiveShadow=b.receive;
    group.add(m);drawBatches++;
  }
  for(const o of dispositions)o.removeFromParent();
  return {group,count,drawBatches};
}
