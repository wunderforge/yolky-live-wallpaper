import {Vector3 as V,Group,BufferGeometry,Float32BufferAttribute,Mesh,MeshLambertMaterial,DoubleSide,Color,InstancedMesh,Matrix4,DynamicDrawUsage} from 'three';
import {robin} from './winter-plumage.js';
import {mountainHare} from './hare-coat.js';
import {reindeer} from './forest-coats.js';

// Surveyed from terrain-v1 and both seasonal canopies. [colony, species,
// longitude, latitude, survey keys] — sampled routes, not spawn points.
// Each key addresses a different clear strip in the patch's spiral survey.
// Never search the mountain or move a family in response to the camera.
const patches=[
  ['woodlot','hare',-64,41,[17,77,131]],
  ['ravine','hare',159,-16,[11,43,59]],
  ['brook','hare',3,21,[0,6,87]],
  ['granary','robin',-5,26,[20,38]],
  ['gate','butterfly',6,30,[3,23,34]],
  ['heath','deer',-27,20,[2,63,195,266]],
  ['timber','deer',-92,42,[53,496]],
  ['alder','deer',-154,15,[133,181,104,171]],
  ['mesa','deer',-53,-41,[15,193,290,289]],
  ['delta','deer',130,-30,[28,112,186,237]],
  ['glens','deer',16,-41,[272,352,271,631]],
  ['cedars','deer',173,33,[124,153,267]],
  ['fells','deer',52,19,[414,725,503]],
  ['fern','hare',-15,47,[13,8,47]],
  ['laurel','hare',-112,-25,[4,25,64]],
  ['stone','hare',-134,28,[5,35,134]],
  ['spruce','hare',-83,8,[0,6]],
  ['cape','hare',109,28,[8,56,64]],
  ['down','hare',83,-43,[1,14,31]],
  ['shade','hare',-166,-35,[14,59,42]],
  ['strand','hare',55,-3,[37,76]],
  ['spur','hare',160,1,[12,11,80]],
  ['birch','hare',-11,-17,[2,16,34]],
  ['pass','hare',-50,68,[13,73,138]],
  ['wind','hare',-54,-5,[147,139,203]],
  ['dawn','hare',-102,-63,[340,511,548]],
  ['fjord','hare',37,-68,[0,6]],
  ['mill','hare',34,24,[154,207]],
  ['market','robin',19,19,[134,130,157]],
  ['berry','robin',-36,41,[21,66,103]],
  ['station','robin',-118,50,[90,265,289]],
  ['frost','robin',-163,30,[10,19]],
  ['point','robin',141,-2,[13,72,77]],
  ['quay','robin',157,-27,[17,124]],
  ['roe','robin',95,-12,[6,44]],
  ['pine','robin',14,60,[1,29,79]],
  ['boulders','robin',-109,-5,[0,6,31]],
  ['falls','robin',64,-28,[2,31]],
  ['haze','robin',133,60,[1,21]],
  ['dock','butterfly',-20,7,[0,6,10]],
  ['moss','butterfly',-83,-38,[5,33,86]],
  ['tarn','butterfly',69,58,[261,265,324]],
  ['inlet','butterfly',42,37,[34,68,107]],
  ['reed','butterfly',-127,-32,[3,23,26]],
  ['grove','butterfly',-125,10,[7,18,18]],
  ['orchard','butterfly',-48,41,[51,83,107]],
  ['fen','butterfly',114,-13,[0,26,11]],
  ['south','butterfly',-178,-13,[4,7,19]],
  ['tower','butterfly',8,40,[1,9,12]],
];
export const capacity=patches.reduce((n,p)=>n+p[4].length,0);
const up=new V(0,1,0),tau=Math.PI*2;
const hash=k=>{const f=Math.sin(k*47.137+26.52)*8171.34;return f-Math.floor(f);};
const sat=x=>Math.min(1,Math.max(0,x));
const ease=x=>sat(x)**2*(3-2*sat(x));

function route(A,o,r,length,seed,j){
  const u=o.clone().cross(up).normalize(),v=u.clone().cross(o);
  const angle=seed*1.63+j*2.399963,dir=(j%11)*.91+seed;
  const d=(.23+.158*Math.sqrt(j))/A.radius;
  const mid=o.clone().addScaledVector(u,Math.cos(angle)*d).addScaledVector(v,Math.sin(angle)*d).normalize();
  const step=u.multiplyScalar(Math.cos(dir)).addScaledVector(v,Math.sin(dir));
  const span=length*(j<100?1:j<300?.84:.65),segments=Math.ceil(span/.075),samples=[],levels=[];
  for(let i=0;i<=segments;i++){
    const n=mid.clone().addScaledVector(step,(i/segments-.5)*span/A.radius).normalize();
    samples.push(n);levels.push(A.height(n));
  }
  return {samples,levels,step,span,r};
}

// A notched forewing and scalloped hindwing. The two surfaces fold over
// the body at rest and open separately in flight, even on the small kit.
function butterflies(){
  const mat=new MeshLambertMaterial({vertexColors:true,side:DoubleSide});
  const shape=new BufferGeometry(),p=[],c=[],tint=new Color();
  function vertex(x,z,y,color){
    p.push(x,y,z);tint.setHex(color);c.push(tint.r,tint.g,tint.b);
  }
  const ink=0x392032;
  const edge=[[0,.05],[.058,.096],[.129,.126],[.148,.084],[.135,.031],[.098,.008],
    [.119,-.025],[.095,-.075],[.051,-.093],[.033,-.071],[.008,-.016]];
  for(let i=1;i<edge.length;i++){
    const [ax,az]=edge[i-1],[bx,bz]=edge[i];
    const middle=i===5||i===8?0xffd74a:0xff8b23;
    vertex(.01,0,0,ink);vertex(ax*.83,az*.83,.009,middle);vertex(bx*.83,bz*.83,.009,middle);
    for(const [x,z,k] of [[ax,az,1],[ax,az,.83],[bx,bz,1],[bx,bz,.83],[bx,bz,1],[ax,az,.83]])
      vertex(x*k,z*k,k===1?0:.009,i===3||i===7?0xfffbdf:ink);
  }
  shape.setAttribute('position',new Float32BufferAttribute(p,3));
  shape.setAttribute('color',new Float32BufferAttribute(c,3));shape.computeVertexNormals();
  const left=shape.clone().scale(-1,1,1);
  const root=new Group();root.add(new Mesh(shape,mat),new Mesh(left,mat));return root;
}

export function populate(A,small,register){
  const finch=robin().root,ember=butterflies();
  for(const [name,kind,lon,lat,keys] of patches){
    const origin=A.toN([lon,lat]),seed=lon*117+lat*13;
    const deer=kind==='deer',hare=kind==='hare',bird=kind==='robin';
    for(const [i,key] of keys.entries()){
      const young=deer?i>=2:i===2;
      const rig=deer?reindeer(young,i===0):hare?mountainHare(small,young?'kit':'adult'):
        {root:(bird?finch:ember).clone()};
      const r=deer?[.47,.418,.34,.34][i]:hare?i?.187:.208:bird?.199:.13;
      const size=deer?[.402,.368,.292,.268][i]:hare?[1.08,.993,.836][i]:bird?[.279,.242,.207][i]:[.84,.669,.71][i];
      const range=route(A,origin,r,deer?2.44:hare?1.5:bird?1.37:.79,i+1,key);
      const role=deer?['stag','doe','fawn','yearling'][i]:hare?['scout','forager','leveret'][i]:
        bird?['caller','gleaner','fledgling'][i]:['nectar','pursuit','sunbathe'][i];
      const phase=tau*hash(seed+i*23);
      const a=register(rig,name+'-'+i,kind,range,r,phase,size);
      // The family pair stays over winter. First broods emerge in spring;
      // late nests, summer calves and the high-country hatch join later.
      a.firstSeason=deer?i===3?2:i===2?1:0:hare||bird?i===2?1+Number(hash(seed)<.65):0:
        (i===2||hash(seed)<.33?2:1);
      Object.assign(a,{role,rank:i,young,seed:seed+i*29,patch:seed,enabled:false,
        pulse:hash(seed),tempo:.83+.42*hash(seed+i*41+1),residence:name});
    }
  }
  return ()=>{finch.children[0].material.dispose();ember.children[0].material.dispose();};
}

// The anchor of each feeding bout changes. The scout moves to cover,
// the young follow at a delay, a second adult occasionally stands guard.
// The clock advances off screen; delay and destination are stable over
// the whole bout, not random per draw or tied to the render frame count.
export function forage(a,t,shade,storm){
  const deer=a.kind==='deer',hare=a.kind==='hare',bird=a.kind==='robin';
  const insect=!deer&&!hare&&!bird;
  const pace=(deer?13:hare?7.3:bird?5.7:3.2)*(1+a.pulse*.49);
  const offset=a.rank*(a.young?.79:1.33)+a.phase*.31;
  const time=t+91*a.pulse-offset,slot=Math.floor(time/pace),age=time-slot*pace;
  const key=a.seed+slot,random=hash(key),leader=hash(a.patch+slot);
  const social=a.young?.75:a.rank?.35:1;
  const start=.08+.84*(social*hash(a.patch+slot-1)+(1-social)*hash(key-1));
  const end=.08+.84*(social*leader+(1-social)*random);
  const travel=Math.abs(end-start)*a.range.span;
  const speed=(deer?.36:hare?.59:bird?.94:.57)*a.tempo;
  const duration=Math.min(.76*pace,.34+travel/speed);
  const f=ease(age/duration);
  const guard=deer&&a.rank===Math.floor(leader*2);
  const hide=storm>.74||bird&&shade>.68||deer&&shade>.86&&random<.52||
    hare&&shade<.12&&random<.25||insect&&shade>.64;
  const move=age<duration&&!hide;
  a.state=hide?(deer?'listen':bird?'roost':hare?'crouch':'settle'):move?
    deer?'walk':hare?'hop':bird?'fly':'drift':deer?guard?'listen':'graze':
    hare?random<.22?'crouch':random<.49?'listen':'nibble':
    bird?random<.45?'peck':'call':random<.35?'bask':'hover';
  a.lift=bird&&move?Math.sin(Math.PI*f)*(.14+.41*random):0;
  a.rate=speed*1.55;
  return hide&&a.ready?a.u:start+(end-start)*f;
}

// Beyond the local view use a single small, coloured instance buffer per
// species. Angular silhouettes still show antlers, folded wings and long
// ears. Fine coats, shadows and animated knees stay at inspection distance.
function outline(kind){
  const p=[],c=[],tint=new Color();
  function wedge(y,z,w,h,d,color,x=0,tilt=0){
    tint.setHex(color);
    const belt=[[x-w,y,z],[x,y,z+d],[x+w,y,z],[x,y,z-d]];
    for(let i=0;i<4;i++){
      const a=belt[i],b=belt[(i+1)%4];
      p.push(...a,...b,x+tilt,y+h,z,...b,...a,x-tilt,y-h,z);
      for(let j=0;j<6;j++)c.push(tint.r,tint.g,tint.b);
    }
  }
  if(kind==='deer'){
    wedge(.69,-.04,.26,.29,.66,0xc5834a);wedge(1,.35,.153,.4,.206,0xae6a36);
    wedge(1.31,.477,.18,.19,.32,0xd99556);
    for(const s of [-1,1]){
      wedge(1.51,.41,.05,.17,.06,0xffdaa2,s*.17,s*.12);
      for(const t of [-1,1])wedge(.34,.35*t,.07,.36,.09,0x763d26,.103*s);
    }
  }else if(kind==='hare'){
    wedge(.085,-.012,.083,.087,.161,0xfee8c8);wedge(.15,.086,.064,.066,.076,0xfff4e0);
    for(const s of [-1,1])wedge(.224,.07,.026,.081,.024,0xe5bc9e,s*.033,s*.012);
  }else{
    wedge(.31,-.1,.275,.257,.522,0x78859c);wedge(.512,.152,.202,.204,.206,0xef8645);
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(p,3));
  g.setAttribute('color',new Float32BufferAttribute(c,3));g.computeVertexNormals();return g;
}
export function distantHerd(group,material){
  const batches={},stamp=new Matrix4(),shared=new Map();
  for(const kind of ['deer','hare','robin']){
    const m=new InstancedMesh(outline(kind),material,capacity);
    m.instanceMatrix.setUsage(DynamicDrawUsage);m.name='Far '+kind;m.frustumCulled=false;m.visible=false;m.count=0;
    m.userData.actors=[];group.add(m);batches[kind]=m;
  }
  const meshes=Object.values(batches);
  function place(a){
    const m=batches[a.kind];
    if(!m)return;
    m.userData.actors[m.count]=a;
    m.setMatrixAt(m.count++,stamp.compose(a.root.position,a.root.quaternion,a.root.scale));
  }
  // Small animals have rigid, independently posed pieces. Keep the actual
  // high detail geometry at every local zoom but submit each piece once.
  // Deer legs deform per animal and deliberately do not use this batch.
  function bind(a){
    if(a.kind==='deer')return;
    group.remove(a.root);
    a.parts=a.root.children.map(part=>{
      if(!shared.has(part.geometry)){
        const m=new InstancedMesh(part.geometry,part.material,capacity);
        m.instanceMatrix.setUsage(DynamicDrawUsage);
        m.name='Colony '+a.kind+' / '+part.name;
        m.frustumCulled=false;m.visible=false;m.count=0;group.add(m);
        shared.set(part.geometry,m);meshes.push(m);
      }
      return shared.get(part.geometry);
    });
  }
  function stampParts(a){
    a.root.updateMatrixWorld(true);
    for(let j=0;j<a.parts.length;j++){
      const batch=a.parts[j];
      batch.setMatrixAt(batch.count++,a.root.children[j].matrixWorld);
    }
  }
  function begin(){for(const m of meshes)m.count=0;}
  function flush(){for(const m of meshes){
    m.visible=m.count>0;
    if(m.visible){m.instanceMatrix.needsUpdate=true;m.boundingSphere=null;}
  }}
  function pick(raycaster,hits){
    hits.length=0;
    for(const m of meshes)if(m.visible&&m.userData.actors)raycaster.intersectObject(m,false,hits);
    if(!hits.length)return null;
    const h=hits[0];
    return {index:h.object.userData.actors[h.instanceId].index,distance:h.distance};
  }
  return {begin,place,flush,pick,bind,stampParts,dispose(){for(const m of meshes)m.dispose();}};
}
