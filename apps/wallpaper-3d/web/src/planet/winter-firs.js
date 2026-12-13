import * as T from 'three';
import {spruce,leafPrint} from './alpine-canopies.js';
import { Facets,card } from './winter-mesh.js';
import {RADIUS as LEGACY_RADIUS} from './sphere-map.js';
const V=T.Vector3, Y=new V(0,1,0), TAU=Math.PI*2;
const colours=[
  [0x173f42,0x1b5a4d,0x35715c,0x45836c],
  [0x173945,0x215255,0x377372,0x487b76],
  [0x183d31,0x27573e,0x42725c,0x66906c],
];
const snow=[0xc8e1eb,0xd9e9ee,0xf8fbf5,0xecf4f7];
// Each bough tier is a closed, fluted solid. Rather than painting a star
// on a cone, the outer needles droop, and the snow line varies by aspect.
function firGeometry(index){
  const green=colours[index], g=new Facets();
  const flicker=i=>.5+.5*Math.sin(index*8.12 + i*3.549);
  g.add(new T.CylinderGeometry(.025,.04,.31,5,1,true),0x754633,0,.13,0);
  for(let k=0;k<3;k++){
    const rim=[],border=[];
    const tips=k===0?6:5;
    const radius=[.302,.244,.166][k]*(index===1?.92:1);
    const top=new V(.027*Math.cos(k+index),[.64,.818,1][k],.014*Math.sin(1+k));
    const base=[.175,.397,.621][k],centre=new V(0,base+.04,0);
    for(let i=0;i<2*tips;i++){
      const a=TAU*i/(tips*2)+k*1.19+index*.46;
      const tip=(i&1)===0, r=radius*(tip?1:.752)*(.946+.137*flicker(i+k));
      const p=new V(r*Math.cos(a),base+(tip?-.031:.025)+.028*flicker(i*2),r*Math.sin(a));
      rim.push(p);
      // Broken snow skirt leaves a substantial green edge visible overhead.
      border.push(p.clone().lerp(top,.098+.212*flicker(i*.5+k)+.018*index-(k===2?.075:0)+(tip?-.02:.014)));
    }
    for(let i=0;i<rim.length;i++){
      const j=(i+1)%rim.length, shade=(i+3*k+index)%4;
      g.face(green[0],centre,rim[i],rim[j]);
      g.face(green[1+(shade===1?2:shade%2)],border[i],border[j],rim[j],rim[i]);
      g.face(snow[(i%2===0?2:0)+(shade>>1)],top,border[j],border[i]);
    }
  }
  const geo=g.geometry();
  // Lift the sky-facing parts of each snow skirt gently toward the
  // radial normal. Needles stay sharp; snow reads as a softly lit mass.
  const {position,normal}=geo.attributes,dir=new V(),soft=new V();
  for(let i=0;i<position.count;i++){
    if(normal.getY(i)<.18||position.getY(i)<.18)continue;
    dir.fromBufferAttribute(position,i);dir.y=0;
    if(dir.lengthSq()<.0025)dir.set(0,1,0);
    else{dir.normalize();dir.y=.73;dir.normalize();}
    soft.fromBufferAttribute(normal,i).lerp(dir,.64).normalize();
    normal.setXYZ(i,soft.x,soft.y,soft.z);
  }
  return geo;
}
export function growWinterFirs(root,map,locations){
 const RADIUS=map.radius??LEGACY_RADIUS;
  const t={value:0}, mat=card();
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uBirchTime=t;
    shader.vertexShader='uniform float uBirchTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 origin = instanceMatrix[3].xyz;
        float phase = dot(origin,vec3(1.51,.33,.69));
        float gust = sin(1.38*uBirchTime+phase)+.42*sin(2.15*uBirchTime-.65*phase);
        float flex = .028 * gust * max(0.,position.y) * max(0.,position.y);
        transformed.x += flex * dot(instanceMatrix[0].xyz,vec3(.78,.19,.63));
        transformed.z += flex * dot(instanceMatrix[2].xyz,vec3(.78,.19,.63));
      #endif
    `);
  };
  const perType=[[],[],[]], matrix=new T.Matrix4(), q=new T.Quaternion(), spin=new T.Quaternion(),p=new V(),scale=new V();
  for(const tree of locations)perType[tree.kind].push(tree);
  const meshes=[];let triangles=0,calls=0;
  for(let k=0;k<perType.length;k++){
    const items=perType[k];if(!items.length)continue;
    const geom=firGeometry(k), mesh=new T.InstancedMesh(geom,mat,items.length);
    mesh.name='Fluted alpine firs '+k;mesh.castShadow=true;mesh.receiveShadow=true;
    for(let i=0;i<items.length;i++){
      const {n,height,spin:angle,width}=items[i];
      q.setFromUnitVectors(Y,n).multiply(spin.setFromAxisAngle(Y,angle));
      p.copy(n).multiplyScalar(RADIUS+map.height(n)-.008);
      scale.set(height*width,height,height*width);
      mesh.setMatrixAt(i,matrix.compose(p,q,scale));
    }
    mesh.instanceMatrix.needsUpdate=true;root.add(mesh);meshes.push(mesh);calls++;triangles+=geom.index.count/3*items.length;
  }
  // The nearest saplings share the world spruce silhouette and their
  // original transforms, wind shader, shadow, and interaction identities.
  const warmMat=card();warmMat.map=leafPrint();warmMat.onBeforeCompile=mat.onBeforeCompile;
  warmMat.addEventListener('dispose',()=>warmMat.map.dispose());
  const models=meshes.map((mesh,variant)=>{
    const winter=mesh.geometry;
    const thawed=spruce(2,variant),color=thawed.attributes.color,source=color.array.slice();
    mesh.addEventListener('dispose',()=>{(mesh.geometry===winter?thawed:winter).dispose();});
    return {mesh,winter,thawed,color,source};
  });
  if(meshes.length)meshes[0].addEventListener('dispose',()=>{
    (meshes[0].material===mat?warmMat:mat).dispose();
  });
  const originalBrush=new Map();
  const low=new T.Color(),top=new T.Color(),mix=new T.Color();
  let look=null;
  function setSeasonLook(season,rocks=[]){
    const next=season?.lab&&season.name!=='winter'?season.name:null;
    if(look===next)return;
    look=next;
    const early=look==='spring',fall=look==='autumn';
    for(const {mesh,winter,thawed,color,source} of models){
      mesh.geometry=look?thawed:winter;mesh.material=look?warmMat:mat;
      if(!look)continue;
      const {position}=thawed.attributes;
      for(let i=0;i<color.count;i++){
        const y=Math.max(0,position.getY(i)-.22);
        color.setXYZ(i,source[3*i]*(1+(early?.56:fall?.72:0)*y),
          source[3*i+1]*(1+(early?.27:fall?-.11:0)*y),source[3*i+2]*(1-(early?.27:fall?.34:0)*y));
      }
      color.needsUpdate=true;
    }
    low.set(fall?0x97482b:0x417348);top.set(fall?0xfda744:early?0xbedf68:0x97b544);
    for(const mesh of rocks){
      const color=mesh.geometry.attributes.color;
      if(!color)continue;
      if(!originalBrush.has(color))originalBrush.set(color,color.array.slice());
      const source=originalBrush.get(color);
      if(!look)color.array.set(source);
      else for(let i=0;i<color.count;i++){
        if(source[3*i+1]<.55||source[3*i+2]<.49)continue;
        mix.copy(low).lerp(top,.59+.26*Math.cos(i*.041));
        color.setXYZ(i,mix.r,mix.g,mix.b);
      }
      color.needsUpdate=true;
    }
  }
  return {meshes,setSeasonLook,count:locations.length,calls,triangles,update(seconds){t.value=seconds;}};
}

