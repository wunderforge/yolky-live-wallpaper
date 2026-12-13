import { chimneyVapour } from './chimney-vapour.js';
import { carve, sculptBanks } from './snow-terrain.js';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {RADIUS as LEGACY_RADIUS} from './sphere-map.js';

import { createHome } from './snow-home.js';
import { growWinterFirs } from './winter-firs.js';
import { Facets, card, spun } from './winter-mesh.js';

const terrain=new WeakMap();
export function paintPlanet(map){
 const {rad}=map.chart;
 const W=2048,H=1024,C=document.createElement('canvas');C.width=W;C.height=H;
 const g=C.getContext('2d'), image=g.createImageData(W,H),a=image.data;
 const noise=(x,y)=>((Math.sin(x*93.33+y*38.55)*33532.236)%1+1)%1;
 const palette=[[226,239,254],[168,208,239],[243,236,229],[179,211,243],[222,232,245]];
 const poles=[rad([-4,45]),rad([105,4]),rad([-134,-18]),rad([35,-63]),rad([157,42])];
 // The chart uses [sin(lon)cos(lat), sin(lat), cos(lon)cos(lat)].
 // Reuse longitude over rows and latitude over columns; keep Double
 // precision, noise seeds, per-pixel operation order and RGBA exactly.
 const sinLon=new Float64Array(W),cosLon=new Float64Array(W);
 for(let x=0;x<W;x++){
  const equator=rad([x/W*360-180,0]);
  sinLon[x]=equator[0];cosLon[x]=equator[2];
 }
 for(let y=0;y<H;y++){
  const n=rad([0,90-y/H*180]),cosLat=n[2];
  for(let x=0;x<W;x++){
  n[0]=sinLon[x]*cosLat;n[2]=cosLon[x]*cosLat;
  let w=0,r=0,gr=0,b=0;
  for(let j=0;j<poles.length;j++){
   const p=poles[j], k=.018+Math.exp((n[0]*p[0]+n[1]*p[1]+n[2]*p[2]-1)*13);
   w+=k;r+=palette[j][0]*k;gr+=palette[j][1]*k;b+=palette[j][2]*k;
  }
  const i=(y*W+x)*4;
  const mott=Math.sin(n[0]*42+n[1]*31)*Math.cos(n[2]*38)+Math.sin(n[2]*71-n[0]*54)*.43;
  const tick=noise(x,y), grain=4.2*mott+4*(tick-.5)-(tick<.019?14:0);
  a[i]=r/w+grain;a[i+1]=gr/w+grain;a[i+2]=b/w+grain*.82;a[i+3]=255;
  }
 }
 carve(map,image);
 g.putImageData(image,0,0);
 const t=new T.CanvasTexture(C);t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;t.anisotropy=8;
 terrain.set(map,{t,g,W,H});
 return t;
}
function snowShade(map){
 const RADIUS=map.radius??LEGACY_RADIUS;
 // Soft, world-locked contact only: actual geometry above every trunk.
 // Bake once into existing albedo; no decals, alpha overdraw or shadow maps.
 const sheet=terrain.get(map);
 if(!sheet)return ()=>{};
 const {g,t,W,H}=sheet;
 t.needsUpdate=true;
 return (n,radius,rgb='35,63,76',alpha=.38)=>{
    const [lng,lat]=map.chart.ll(n.toArray()),x=(lng+180)*W/360,y=(90-lat)*H/180;
    const w=radius*H/(Math.PI*RADIUS),sx=w/Math.max(.067,Math.cos(lat*map.chart.d));
    if(!Number.isFinite(x+y+sx))return;
    for(const off of [0,-W,W]){
      if(x+off+sx<0||x+off-sx>W)continue;
      g.save();g.translate(x+off,y);g.scale(sx,w);
      const d=g.createRadialGradient(0,0,.015,0,0,1);
      d.addColorStop(0,'rgba('+rgb+','+alpha+')');
      d.addColorStop(.42,'rgba('+rgb+','+alpha*.49+')');
      d.addColorStop(1,'rgba('+rgb+',0)');
      g.fillStyle=d;g.fillRect(-1,-1,2,2);g.restore();
    }
 };
}

const UP=new T.Vector3(0,1,0);
export function plantPlanet(scene,map,{alpine=false,seasonPreview=false}={}){
 const RADIUS=map.radius??LEGACY_RADIUS;
 const root=new T.Group(), staticRoot=new T.Group();
 root.add(staticRoot);scene.add(root);
 const pos=[],clearBands=[],clusters=[];
 const shade=snowShade(map),home=createHome(root,map,shade,{seasonPreview});
 const reserve=n=>map.metres(n,home.bed)<1.72||map.metres(n,home.lodgeN)<1.47;
 clearBands.push(...home.obstacles);
 let elapsed=0,coldChimney=false;
 const smokeTex=chimneyVapour();
 const flue=home.chimney.clone().normalize();
 const chimneys=[{p:home.chimney,n:flue,d:new T.Vector3().crossVectors(flue,UP).normalize(),
  puff:Array.from({length:4},()=>{const o=new T.Sprite(new T.SpriteMaterial({map:smokeTex,opacity:0,transparent:true,depthWrite:false}));root.add(o);return o;}),seed:.729}];
 let salt=253, heads=0;const rand=()=>{salt=(Math.imul(1664525,salt)+1013904223)>>>0;return salt/4294967296;};
 const sectors={north:0,south:0,west:0,east:0};
 function place(id,n,s){
  clusters.push({id,n,s,spin:rand()*Math.PI*2});
  pos.push(n.clone());heads++;
  sectors[n.y>0?'north':'south']++;sectors[n.x>=0?'east':'west']++;
 }
 const dry=(n,clearance,space)=> !reserve(n)&&map.waterClearance(n)>clearance&&map.nearPath(n)>clearance+.11
  &&!pos.some(p=>n.dot(p)>Math.cos(space/RADIUS));
 // Neighbourhoods are pine groves now; there is only one actual house.
 const settlements=[[0,31],[-86,45],[74,-12],[149,-1],[-157,25],[-125,-42],[40,-52],[38,51]];
 for(const [x,y] of alpine?[]:settlements){
  for(let i=0;i<15;i++){
   const a=i*2.39996, r=i<2?4:6+.53*i, n=map.toN([x+Math.sin(a)*r/Math.max(.4,Math.cos(y*Math.PI/180)),y+Math.cos(a)*r]);
   if(dry(n,.67,1.29))place(i%5===0?'snow_drifts':i%4===0?'deep_pines':'snow_pines',n,.69+rand()*.19);
  }
 }
 // Equal-area candidates fill the polar and rear surfaces as well. A spacing
 // test, water keepout and trail keepout are all in world metres.
 for(let i=0;i<(alpine?0:260);i++){
   const y=1-2*(i+.5)/260,a=i*2.39996323,r=Math.sqrt(1-y*y);
   const n=new T.Vector3(Math.cos(a)*r,y,Math.sin(a)*r);
   if(!dry(n,.52,1.16))continue;

   const kind=i%7===0?'snow_drifts':i%4===0?'deep_pines':'snow_pines';
   place(kind,n,.60+rand()*.24);
 }
 // Stacked alpine outcrops: rounded blue stone under thick scalloped snowcaps.
 const localMats=['#7896a5','#526f82','#eef5f1','#bfdbe6'].map(color=>new T.MeshStandardMaterial({color,roughness:1,flatShading:false,side:T.FrontSide}));
 const crags=new Facets();
 const peaks=[];
 for(const [lng,lat,seed] of alpine?[]:[[-29,48,11],[26,47,31],[99,49,59],[-109,23,81],[163,3,98],[-128,-54,131],[44,-51,146],[-2,-53,159]]){
  for(const [dx,dy] of [[0,0],[-6,3],[7,3],[0,8],[-6,10]]){
   const n=map.toN([lng+dx,lat+dy]);
   if(reserve(n)||map.nearPath(n)<1.0 || map.waterClearance(n)<.72)continue;
   const q=new T.Quaternion().setFromUnitVectors(UP,n).multiply(new T.Quaternion().setFromAxisAngle(UP,seed*.39));
   const scale=.795+.122*Math.sin(seed);
   crags.set(new T.Matrix4().compose(n.clone().multiplyScalar(RADIUS+map.height(n)-.105),q,new T.Vector3(scale,scale,scale)));
   for(const [px,pz,w,h,side] of [[-.39,.05,.52,.84,1],[.14,-.11,.65,1.22,-1],[.54,.08,.45,.70,1]]){
    const shape=spun([
      [-.18,0,0x466689],[-.033,1.03,0x52769e,-.034,.096],
      [.222,.953,0x6b94b1,.071,.078],[.46,.773,0x89adc4,.048,.084,side*.065],
      [.494,.808,0xb2d5e7,.049,.08,side*.065],[.626,.742,0xe9f6fd,.042,.084,side*.093],
      [.876,.417,0xf9fcff,.024,.075,side*.13],[.964,.208,0xffffff,.012,.036,side*.137],[.99,0,0xf9fdff,0,0,side*.137]
    ],8,seed+px*8);
    crags.add(shape,0xffffff,px,pz*.09,pz,w*.92,h,w*.71);
   }
   shade(n,1.07,'67,91,151',.5);
   peaks.push(n);break;
  }
 }

 if(crags.p.length)crags.mesh(staticRoot,"Snow-capped outcrops",card());
 // Larger rounded rocks and soft snow mounds break up blank snow,
 // at a safe distance from the trail, river, and cabin groups.
 const moreLand=[];
 for(const [lon,lat,kind,size] of alpine?[]:[[-6,-10,'rock',1.0],[23,-17,'hill',.9],[-49,14,'hill',.78],[-62,-13,'rock',1.05],[97,14,'hill',1.05],[-118,-56,'rock',.85],[-176,3,'rock',1.22],[162,-42,'hill',1.12],[-15,58,'rock',1.08],[48,31,'rock',.75]]){
  const n=map.toN([lon,lat]);if(reserve(n)||map.nearPath(n)<.72||map.waterClearance(n)<.56||peaks.some(p=>map.metres(p,n)<.7))continue;
  const mount=new T.Group();mount.position.copy(n).multiplyScalar(RADIUS+map.height(n)-.105);mount.quaternion.setFromUnitVectors(UP,n);mount.rotateY(lon*.53);staticRoot.add(mount);
  const rock=kind==='rock';
  function add(geom,material,x,y,z,sx,sy,sz){
    const o=new T.Mesh(geom,material);o.position.set(x,y,z);o.scale.set(sx*size,sy*size,sz*size);mount.add(o);
  }
  if(rock){
    add(new T.SphereGeometry(1,8,5),localMats[0],0,.10,0,.38,.29,.27);
    add(new T.SphereGeometry(1,9,5),localMats[3],.018,.267,-.015,.305,.132,.198);
    add(new T.SphereGeometry(1,8,5),localMats[1],.27,.05,.11,.18,.15,.13);
    add(new T.SphereGeometry(1,9,5),localMats[2],.27,.146,.105,.135,.078,.09);
  }else{
    add(new T.SphereGeometry(1,10,5),localMats[2],0,.02,0,.58,.28,.42);
    add(new T.SphereGeometry(1,10,5),localMats[3],.26,-.019,.095,.47,.22,.33);
  }
  moreLand.push(n);
 }

 // The same trail-side stands remain upright and are baked into the static mesh batches.
 for(let i=0;i<(alpine?0:9);i++){
  const n=map.loop.read(map.loop.length*(i+.18)/9,new T.Vector3());
  const b=map.loop.read(map.loop.length*(i+.22)/9,new T.Vector3());
  const side=new T.Vector3().crossVectors(n,b).normalize();
  for(const dir of [-1,1]){
   const q=n.clone().addScaledVector(side,.16*dir).normalize();
   if(dry(q,.37,.78)){place('snow_pines',q,.66);break;}
  }
 }

 const plank=new T.MeshStandardMaterial({color:'#a56a3b',roughness:.92});
 const rail=new T.MeshStandardMaterial({color:'#754a2d',roughness:.92});
 const pn=new T.Vector3(),pp=new T.Vector3(),pf=new T.Vector3(),px=new T.Vector3(),m=new T.Matrix4();
 const bridge=new T.Group();staticRoot.add(bridge);
 for(let i=0;i<16;i++){
  const s=map.bridge+(i/15*2-1)*map.span;
  map.trailBed(map.loop,s,pn,pp,pf);px.crossVectors(pn,pf).normalize();
  const set=new T.Group();set.position.copy(pp);set.setRotationFromMatrix(m.makeBasis(px,pn,pf));bridge.add(set);
  function box(w,h,l,x,y,mat){const o=new T.Mesh(new T.BoxGeometry(w,h,l),mat);o.position.set(x,y,0);set.add(o);}
  box(.56,.030,.065,0,-.015,plank);
  for(const sign of [-1,1]){box(.030,.027,.067,sign*.255,.082,rail);if(i%3===0)box(.037,.103,.036,sign*.255,.041,rail);}
 }

 // Ground each tree independently on the spherical terrain. No folded,
 // two-card or camera-facing trees remain, even at the far poles.
 const forest=[], undergrowth=new Facets(), scatterQ=new T.Quaternion(),scatterM=new T.Matrix4(),sizeV=new T.Vector3();
 function sprout(p,h,kind){
   if(reserve(p)||map.waterClearance(p)<.18||map.nearPath(p)<.40||
     peaks.some(n=>map.metres(p,n)<.64)||moreLand.some(n=>map.metres(p,n)<.32))return;
   const width=.82+.245*rand();
   if(forest.some(a=>a.n.dot(p)>Math.cos(.24*(a.height+h)/RADIUS)))return;
   forest.push({n:p,height:h,width,kind,spin:rand()*Math.PI*2});
   clearBands.push({base:p,margin:.073*h});
   shade(p,.506*h,'40,85,122',.56);
 }
 for(const {id,n,s,spin} of clusters){
   if(peaks.some(p=>map.metres(n,p)<.64))continue;
   const dryRock=id==='snow_drifts', tall=id==='deep_pines';
   const count=dryRock?2:tall?4:3;
   scatterQ.setFromUnitVectors(UP,n);
   for(let i=0;i<count;i++){
     const a=spin+i*(Math.PI*2/count+.33*rand()),radius=(.42+.29*rand())*s;
     const p=new T.Vector3(radius*Math.cos(a),RADIUS,radius*Math.sin(a)).normalize().applyQuaternion(scatterQ);
     const h=(dryRock?.65:tall?1.39:1.22)*s*(1.3-.78*rand());
     sprout(p,h,Math.floor(rand()*3));
   }
   if(!dryRock&&rand()>.53)continue;
   const sz=s*(dryRock?1:.64);
   scatterM.compose(n.clone().multiplyScalar(RADIUS+map.height(n)),scatterQ,sizeV.setScalar(sz));
   undergrowth.set(scatterM);
   undergrowth.chip(0x6f8794,0,.053,0,.56,.286,.38,[0,spin,.12]);
   undergrowth.chip(0xe4efee,.015,.144,0,.491,.193,.36,[0,spin,.11]);
   undergrowth.chip(0x9cafb0,-.195,.046,.073,.245,.171,.26);
   shade(n,.39*sz,'47,85,100',.29);
   clearBands.push({base:n,margin:.151*sz});
 }
 // A small asymmetrical windbreak behind the woodpile frames the cabin.
 for(const [s,d,h] of [[-.92,-1.48,.90],[-.74,-1.96,1.10],[2.20,-1.31,1.16],[2.04,-1.89,.84],[1.62,-2.52,.74],[.34,-2.57,.98]])sprout(home.at(s,d),h,1);
 // Close to the gate: frosted brush, a few young firs and windblown
 // snowbanks. The approach corridor along the trail always stays open.
 for(const [s,d,h] of [[1.94,.93,.66],[1.68,.811,.41],[1.29,1.154,.62],[-.45,.773,.52],[-.75,.928,.674],[-.84,.674,.394],[.16,1.391,.37]]){
   const p=home.at(s,d);
   if(map.waterClearance(p)<.21||map.nearPath(p)<.54||forest.some(a=>map.metres(p,a.n)<.32))continue;
   forest.push({n:p,height:h,width:1.1,kind:0,spin:1.7*s});
   clearBands.push({base:p,margin:.061});shade(p,h*.412,'39,70,86',.41);
 }
 for(const [s,d,size] of [[-.14,.65,.79],[1.58,.65,.86],[1.85,-.675,.89],[-.58,-.91,1.11],[.63,1.59,.65],[1.58,1.58,.69],[-.14,.93,.75]]){
   const p=home.at(s,d);if(map.waterClearance(p)<.13)continue;
   scatterM.compose(p.clone().multiplyScalar(RADIUS+map.height(p)),scatterQ.setFromUnitVectors(UP,p),sizeV.setScalar(size));
   undergrowth.set(scatterM);
   for(let i=0;i<4;i++){
     const a=i*2.4, x=i===0?0:.133*Math.cos(a), z=i===0?0:.119*Math.sin(a), h=i===0?.213:.17;
     undergrowth.chip(i%2?0x375b4c:0x466e5c,x,.071,z,.211,h,.211,[.33,a,.4]);
     undergrowth.chip(0xd3e2e1,x,h*.68,z,.197,.106,.192,[.16,a,.21]);
   }
   shade(p,.36*size,'73,86,109',.36);clearBands.push({base:p,margin:.141});
 }
 
 // Keep the complete existing distribution, wildlife paths and clearances.
 // Slim the silhouette by lifting crowns more than widening lower boughs.
 // Leave distinctly tiny saplings in the foreground; never scale the globe.
 for(const tree of forest){
    const h=tree.height;
    const grown=h<.43?h*1.13:Math.min(1.78,.33+1.11*h);
    tree.width*=h*(h<.43?1.08:1.17)/grown;
    tree.height=grown;
 }
 if(!alpine)sculptBanks(map,undergrowth,shade,home,forest,clearBands);
 const firs=growWinterFirs(root,map,forest);
 if(undergrowth.p.length)undergrowth.mesh(staticRoot,'Glacial erratics',card());
 // One draw per material, not per twig, mountain face or bridge railing.
 staticRoot.updateMatrixWorld(true);
 const batches=new Map();
 staticRoot.traverse(o=>{
   if(!o.isMesh||Array.isArray(o.material))return;
   const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);
   const id=o.material.uuid+'|'+!!g.index+'|'+Object.keys(g.attributes).sort().map(k=>k+':'+g.attributes[k].itemSize+':'+g.attributes[k].array.constructor.name+':'+g.attributes[k].normalized).join('|');
   if(!batches.has(id))batches.set(id,{material:o.material,list:[]});batches.get(id).list.push(g);
 });
 staticRoot.removeFromParent();const rocks=[];
 for(const b of batches.values()){
   const geometry=mergeGeometries(b.list,false);
   if(!geometry)throw Error('Could not batch a terrain prop layout');
   const o=new T.Mesh(geometry,b.material);rocks.push(o);o.castShadow=true;o.receiveShadow=true;root.add(o);
 }
 function setSeasonLook(season){firs.setSeasonLook?.(season,rocks);coldChimney=season?.name==='summer';for(const {puff} of chimneys)for(const p of puff)p.visible=!coldChimney;}
 function update(dt,n,fireLevel=1){
  elapsed+=dt;
  home.fireLevel=fireLevel;
  firs.update(elapsed); home.updateFire(elapsed,fireLevel);
  if(!coldChimney)for(const {p,n,d,puff,seed} of chimneys){
    for(let i=0;i<puff.length;i++){const a=(elapsed*.37+i*.25+seed)%1,o=puff[i],size=.066+a*.223;
      o.position.copy(p).addScaledVector(n,.014+a*.44).addScaledVector(d,a*a*.245+.021*a*Math.sin(elapsed*2.14+i));o.scale.set(size,size*(.68+.12*Math.sin(i+4*a)),1);
      o.material.rotation=.46*Math.sin(i*2.4+a*4);
      o.material.opacity=.43*Math.sin(Math.PI*a)**1.35;
    }
  }
 }
 return {home,firs,chimneys,rocks,update,setSeasonLook,heads,sectors,batches:batches.size+firs.calls,folds:0,obstacleClearance(n){let best=Infinity;for(const {base,margin} of clearBands)best=Math.min(best,map.metres(n,base)-margin);for(const p of peaks)best=Math.min(best,map.metres(n,p)-.42);for(const p of moreLand)best=Math.min(best,map.metres(n,p)-.18);return best;},mountains:peaks.length,cabins:chimneys.length,swaying:firs.count,landmarks:moreLand.length};
}
