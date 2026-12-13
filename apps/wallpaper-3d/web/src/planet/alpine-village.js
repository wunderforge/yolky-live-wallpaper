import * as T from 'three';
import {Facets,card,warm} from './winter-mesh.js';
import {makeOwner} from './snow-owner.js';
import {createTownLife,villageSites} from './alpine-town-life.js';
export {villageSites};
const V=T.Vector3,M=T.Matrix4;
const timber=0x633d33,pine=0x975238,amber=0xffba55,snow=0xf1f6ff,cream=0xffe5ae,slate=0x465669;
const box=new T.BoxGeometry();
const styles={
  bakery:[0xffcd84,0xb64131,0x3d746a,1.01,.41],
  workshop:[0x799baa,0x315566,0xd29c46,.87,.49],
  store:[0xc58357,0x425958,0x43624d,.81,.38],
  boathouse:[0xc4d3c5,0x933f3a,0x285a68,.90,.48],
  stall:[0xdd7146,0x974032,cream,.76,.21]
};
// A raised bed, split-rail corner, red winter fruit and a pair of snow-laden
// firs break up the roof rectangles without filling the green with clutter.
function kitchenGarden(g,atlas,h,group,drift=g){
  group.updateMatrix();
  const local=group.matrix.clone().invert();
  for(const [i,{n,margin:r}] of h.garden.entries()){
    const x=h.x.clone().addScaledVector(n,-n.dot(h.x)).normalize();
    const z=x.clone().cross(n),p=n.clone().multiplyScalar(atlas.radius+atlas.height(n));
    const frame=new M().makeBasis(x,n,z).setPosition(p).premultiply(local);
    g.set(frame);if(drift!==g)drift.set(frame);
    if(i===0&&h.id!=='stall'){
      const tall=h.id==='workshop'?1.21:1;
      g.barrel(timber,0,.26,0,.118,.72,.126,.66,6);
      for(let j=0;j<3;j++){
        const y=(.51+j*.269)*tall,w=r*(2-j*.40);
        g.barrel([0x153e39,0x255448,0x33665a][j],0,y,0,w,.60*tall,w,.05,8);
        drift.barrel(snow,0,y+.13*tall,.016,w*.85,.45*tall,w*.81,.045,8);
      }
    }else{
      for(let j=-1;j<=1;j++){
        const X=j*r*.67;
        g.chip(j?0x486650:0x1d5348,X,.124,.04,r*.94,.31-j*.067,r*.92);
        drift.chip(snow,X,.228,.045,r*.75,.13-j*.064,r*.71);
        g.chip(j?0xb93423:0xe77135,X+.036,.25,.122,.083,.086,.085);
        g.chip(0xda4833,X-.016,.205,.137,.057,.058,.064);
      }
    }
    for(const a of [-1,1])g.add(box,0x713f29,a*r,.12,-r,.053,.47,.053);
    for(const y of [.13,.27])g.add(box,pine,0,y,-r,2*r+.08,.06,.032);
    drift.add(box,snow,0,.31,-r,2*r+.075,.023,.046);
    for(let j=0;j<3;j++)g.chip(j===1?0x676469:0x7b8285,r*(j-1),.038,r,.194,.139,.158);
  }
  g.set(new M());
}

function architecture(scene,atlas,h,material,warmMat,seasonPreview){
  const [wall,roof,accent,H,rise]=styles[h.id],{w,d,n,x,z}=h,Z=d/2;
  const group=new T.Group();group.name=h.id;
  group.position.copy(n).multiplyScalar(atlas.radius+atlas.height(n));
  group.setRotationFromMatrix(new M().makeBasis(x,n,z));scene.add(group);
  const g=new Facets(),light=new Facets(),leaf=new Facets();
  const drift=seasonPreview?new Facets():g;
  const block=(...args)=>g.add(box,...args),cap=(...args)=>drift.add(box,...args);
  const stall=h.id==='stall',bake=h.id==='bakery',boat=h.id==='boathouse',work=h.id==='workshop';
  const e=w/2+.11,slope=Math.atan2(rise,e);
  for(const sign of [-1,1]){
    const tilt=[0,0,-sign*slope],len=Math.hypot(e,rise);
    const y=H+rise*.5;
    block(roof,sign*e*.5,y,0,len+.035,.092,d+.33,tilt);
    if(stall){
      for(let i=0;i<7;i++)block(i%2?cream:0xd74e35,sign*e*.5,y+.052,(i-3)*(d+.33)/7,len,.025,(d+.33)/7,tilt);
    }else{
      // Thaw starts on the sunward pitch: reveal the eaves in irregular
      // lengths so the roof still reads from a straight-down wallpaper view.
      const strip=(d+.306)/7,base=bake?0xce5d3c:work?0x44718b:boat?0x945344:0x394e50;
      for(let k=-3;k<=3;k++){
        const thaw=(sign===1?.20:.055)+.054*Math.sin(k*2.25+w*13);
        const a=(len-thaw)*.5;
        block(k%2?base:roof,sign*e*.5,y+.052,k*strip,len,.024,strip-.009,tilt);
        cap(k%3?0xf5f7fb:0xe5edf7,sign*(a*Math.cos(slope)+.033),H+rise-a*Math.sin(slope)+.095,k*strip,len-thaw,.071,strip+.006,tilt);
      }
      block(roof,sign*(e+.017),H+.033,0,.055,.068,d+.34,tilt);
      for(let i=0;i<5;i++)drift.chip(snow,e*sign,H+.026,(i-2)*d*.228,.116+.035*Math.cos(i),.102,.345);
    }
    for(const side of [-1,1]){
      block(timber,(w/2-.028)*sign,H*.47,(Z-.024)*side,.083,H+.23,.083);
      block(timber,sign*e*.50,y-.009,(Z+.166)*side,len+.056,.082,.041,tilt);
    }
    block(accent,sign*e*.50,y-.008,Z+.189,len-.016,.029,.011,tilt);
  }
  if(stall){
    // Produce crates peeking out from the market canvas.
    for(const side of [-1,1]){
      const u=.567*side;
      block(pine,u,.083,Z+.068,.184,.192,.224,[0,.14*side,0]);
      block(0xe8a74a,u,.172,Z+.068,.191,.034,.231,[0,.14*side,0]);
      for(const v of [-.052,.047])for(const t of [-.063,.062])g.chip(side===1?0xd44b31:0xf9bd42,u+v,.207,Z+.068+t,.095,.094,.103);
    }
    block(timber,0,.20,.202,w,.415,.24);
    for(let i=0;i<9;i++)block(i%2?0xc77840:0xad6634,(i-4)*.103,.213,.331,.095,.36,.027);
    block(cream,0,.418,.21,w+.05,.043,.30);
    for(let i=-3;i<=3;i++)g.chip(i%2?amber:cream,i*.12,.66,.39,.095,.132,.094);
    block(timber,0,.72,.392,w,.019,.023);
  }else{
    // Low stone footing sinks below the four sampled corners. Recessed central
    // doorway leaves a passage for articulated residents; no painted-on portal.
    block(slate,0,-.063,0,w+.032,.237+h.range,d+.022);
    block(wall,0,H*.5,-.053,w,H,d-.106);
    for(const sign of [-1,1]){
      block(wall,sign*(w+.354)/4,H*.5,Z-.055,(w-.354)/2,H,.111);
      const v=sign*Z;
      g.face(wall,new V(-sign*w*.5,H-.01,v),new V(sign*w*.5,H-.01,v),new V(0,H+rise,v));
      const winX=sign*(w*.25+.099);
      block(timber,winX,.491,Z+.008,.264,.321,.035);
      light.box(amber,winX,.50,Z+.029,.218,.246,.016);
      block(pine,winX,.50,Z+.043,.023,.261,.017);
      block(pine,winX,.50,Z+.043,.239,.022,.017);
      block(accent,winX,.335,Z+.047,.30,.049,.094);
      block(timber,sign*.184,.395,Z+.027,.042,.76,.047);
      // Lit side windows, with an upper rail & two diagonal braces.
      block(timber,sign*(w/2+.005),.483,0,.031,.317,.326);
      light.box(0xffd681,sign*(w/2+.023),.483,0,.014,.254,.266);
      block(timber,sign*(w/2+.032),.483,0,.018,.27,.029);
      block(timber,sign*(w/2+.032),.483,0,.018,.026,.29);
      block(timber,0,H-.036,v,w+.065,.075,.10);
      block(pine,sign*(w/2-.154),H+.055,Z+.055,.047,.235,.039,[0,0,sign*.89]);
    }
    block(timber,0,.407,Z-.012,.367,.78,.015);
    block(timber,0,.756,Z+.035,.418,.055,.066);
    block(slate,0,.033,Z+.095,.46,.10,.202);
    leaf.box(accent,.163,.391,.015,.326,.715,.04);
    for(const y of [.138,.636])leaf.box(timber,.162,y,.048,.316,.027,.017);
    leaf.ball(amber,.277,.387,.063,.039,.039,.048);
    // Peak medallion doubles as a house colour from the bird's-eye view.
    g.barrel(timber,0,H+.112,Z+.039,.204,.048,.204,1,8,[Math.PI/2,0,0]);
    light.barrel(0xffdf88,0,H+.112,Z+.067,.143,.022,.143,1,8,[Math.PI/2,0,0]);
    // The bakery is known by its little lantern dormer; the sawyer
    // has a broad shed skylight, and the landing a lifebuoy on the roof.
    block(roof,0,H+rise+.117,0,.101,.074,d+.37);
    cap(0xfdf8ed,0,H+rise+.159,-.038,.073,.021,d+.267);
    const dx=e*.615,dy=H+rise*.49+.164,u=.095;
    if(bake||boat){
      block(wall,dx,dy-.055,u,.317,.286,.355);
      for(const sign of [-1,1]){
        block(accent,dx,dy+.109,u+sign*.105,.404,.049,.253,[sign*.46,0,0]);
        cap(snow,dx-.015,dy+.145,u+sign*.114,.365,.047,.232,[sign*.46,0,0]);
      }
      light.box(0xffb345,dx+.162,dy+.001,u,.021,.141,.259);
      block(timber,dx+.181,dy+.001,u,.022,.148,.025);
      block(timber,dx+.18,dy-.082,u,.03,.036,.314);
    }else if(work){
      const q=[0,0,-slope];
      block(slate,dx,dy-.041,u,.345,.078,.514,q);
      for(let k=-1;k<=1;k++)light.box(0xffc778,dx+.026,dy+.002,u+k*.151,.28,.022,.13,q);
    }else{
      for(let k=0;k<3;k++)block(timber,.33+k*.076,H+rise-k*.043,-.11,.061,.054,.831,[.005,.036,-slope]);
    }
    // Sill boxes of alpine evergreen and berries, just above the porch.
    for(const side of [-1,1]){
      const xx=side*(w*.25+.099);
      block(pine,xx,.292,Z+.114,.321,.094,.118);
      for(let i=-1;i<=1;i++)g.chip(i===0?0x44755b:0x244f46,xx+i*.095,.356,Z+.116,.136,.129,.113);
      for(const i of [-1,1])g.chip(bake?0xe74823:0xe5aa43,xx+i*.076,.402,Z+.154,.052,.055,.044);
    }
    block(pine,-.33,H+rise-.021,-.20,.19,.51,.188);
    block(timber,-.33,H+rise+.207,-.20,.238,.092,.23);
    cap(snow,-.33,H+rise+.268,-.20,.236,.039,.231);
    block(0x392f32,-.33,H+rise+.289,-.20,.147,.014,.141);
    if(bake){
      for(let i=-3;i<=3;i++)block(i%2?cream:roof,i*.16,.835,Z+.133,.161,.038,.248,[.26,0,0]);
      g.ball(0xc76e24,.393,.72,Z+.083,.258,.10,.079);
      for(let i=-1;i<=1;i++)block(cream,.393+i*.058,.738,Z+.12,.015,.052,.012,[0,0,-.45]);
    }else if(boat){
      for(const sign of [-1,1]){
        const a=sign*.36;
        block(timber,sign*.25,.52,-Z-.06,.035,.919,.045,[0,0,a]);
        g.chip(roof,sign*.39,.156,-Z-.06,.137,.29,.053,[0,0,a]);
      }
      g.add(new T.TorusGeometry(.102,.027,5,14),0xe95b34,.369,.489,Z+.095);
    }else{
      for(let j=0;j<3;j++)for(let k=0;k<3-j;k++){
        const px=-w/2-.083-j*.126,py=.073+k*.127;
        g.barrel(timber,px,py,.08,.14,.64,.14,1,7,[Math.PI/2,0,0]);
        g.barrel(0xf1b979,px,py,.406,.117,.018,.117,1,7,[Math.PI/2,0,0]);
      }
      if(work){
        // Wide lean-to over the woodlot, sloping away from the gable.
        block(0x2f495b,-w/2-.196,.63,.076,.544,.062,.848,[0,0,.23]);
        cap(0xdbecfc,-w/2-.171,.662,.087,.47,.048,.82,[0,0,.23]);
        for(const z of [-.278,.43])block(timber,-w/2-.402,.25,z,.05,.619,.05);
      }
      if(work)for(const q of [-1,0,1])block(0xd1914b,.308+q*.107,.352,-Z-.09,.10,.77,.071,[-.21,0,0]);
    }
  }
  kitchenGarden(g,atlas,h,group,drift);
  const shell=g.mesh(group,h.id+' chalet',material);shell.castShadow=shell.receiveShadow=true;
  if(!stall)light.mesh(group,'Stove light',warmMat);
  const door=stall?null:leaf.mesh(group,'Hinged door',material);
  if(door)door.position.set(-.162,0,Z+.021);
  const prop=new Facets();
  if(bake){
    prop.box(0x356054,.437,.495,Z+.086,.274,.317,.036);
    for(const i of [-1,0,1])prop.box(0x57837a,.437,.51+i*.079,Z+.112,.245,.055,.022);
  }else if(stall){
    for(let i=-2;i<=2;i++)prop.ball(i%2?0xe8a042:0xb76429,i*.169,.493,.219,.168,.117,.245);
  }
  if(bake){
    // The side hatch and shop sign give the same open/closed cue from above.
    prop.add(box,0x285749,e*.615+.169,H+rise*.49+.164,.095,.036,.169,.279);
  }
  const hatch=prop.p.length?prop.mesh(group,bake?'Oven shutters':'Fresh loaves',material):null;
  const winter=seasonPreview&&drift.p.length?drift.mesh(group,'Roof and garden snow',material):null;
  if(winter)winter.castShadow=winter.receiveShadow=true;
  return {group,door,hatch,shell,winter};
}

function pier(scene,atlas,material,seasonPreview){
  const path=atlas.branch,n=path.read(path.length),z=atlas.lake.clone().addScaledVector(n,-atlas.lake.dot(n)).normalize();
  const x=n.clone().cross(z),origin=n.clone().multiplyScalar(atlas.radius+atlas.height(n));
  const frame=new M().makeBasis(x,n,z).setPosition(origin);
  const pier=new Facets().set(frame), rime=seasonPreview?new Facets().set(frame):pier;
  for(let i=0;i<10;i++)pier.box(i%2?0x9e6949:0xb98054,0,.007,.114*i,.52,.035,.108);
  for(const s of [-1,1])for(const u of [.05,.53,1.04]){
    pier.barrel(timber,.241*s,-.066,u,.068,.426,.068,1,7);
    rime.chip(snow,.241*s,.147,u,.076,.042,.076);
  }
  pier.mesh(scene,'Lake landing',material);
  return seasonPreview?rime.mesh(scene,'Lake landing rime',material):null;
}


// Dress each neighbour before baking. No recolour pass, no separate hat draw.
function neighbour(scene,atlas,p,material){
  const model=makeOwner(scene,atlas,material,p.role),{actor,wood}=model;
  actor.name=p.role;
  const goods=new Facets();
  if(p.role==='baker'){
    goods.barrel(0xa75827,0,0,0,.422,.187,.289,1.34,10);
    for(let i=-1;i<=1;i++)goods.ball(0xe4a047,i*.119,.103,0,.134,.147,.247);
    goods.barrel(0xffbf64,0,.06,0,.548,.032,.375,1,10);
  }else if(p.role==='woodworker'){
    for(let i=0;i<2;i++)goods.box(i?0xcd8549:0x9a572c,0,i*.074,0,.706,.072,.19);
  }
  if(goods.p.length){wood.geometry.dispose();wood.geometry=goods.geometry();wood.name=p.role+' cargo';}
  const feet=new V();
  const bounds=new T.Sphere(new V(),.61);
  return (clock,camera,frustum)=>{
    const active=!['indoors','knocking','unlatch','latch'].includes(p.action);
    actor.visible=active;wood.visible=active&&p.carry;
    if(!active)return;
    const n=p.actorN,s=p.positionS;
    feet.copy(n).multiplyScalar(atlas.radius+atlas.height(n)+(p.path==='loop'?atlas.deckAt(s):0));
    if(camera){
      bounds.center.copy(feet).addScaledVector(n,.36);
      const inner=atlas.radius-.49;
      const max=Math.sqrt(Math.max(0,camera.position.lengthSq()-inner*inner))+
        Math.sqrt(Math.max(0,(feet.length()+1.04)**2-inner*inner))+.53;
      if(camera.position.distanceToSquared(feet)>max*max||!frustum.intersectsSphere(bounds)){
        actor.visible=wood.visible=false;return;
      }
    }
    const doorDistance=atlas.metres(n,p.doorN);
    if(doorDistance<.21)feet.lerp(n.clone().multiplyScalar(atlas.radius+atlas.height(p.n)+.079),1-T.MathUtils.smoothstep(doorDistance,.135,.21));
    const hello=(p.action==='hello'||p.greet>0)&&!p.carry;
    const busy=['repair','inspect','unpack','unload','collect','load','liftBasket'].includes(p.action);
    model.update({clock,ownerN:n,ownerFacing:p.face,feet,walking:p.walkSpeed,
       firewood:p.carry,lift:p.carry?1:0,grip:p.carry?1:0,crouch:busy?.50-.32*Math.cos(p.elapsed*4.2):0,
       activity:hello?'door':'',ownerTime:p.greet>0?2.9-p.greet:p.elapsed});
  };
}

export function createAlpineVillage(scene,atlas,{seasonPreview=false}={}){
  const root=new T.Group();root.name='The alpine households';scene.add(root);
  const sites=villageSites(atlas),life=createTownLife(atlas,sites);
  const material=card(),warmMat=warm();
  const architectureById=new Map(sites.map(h=>[h.id,architecture(root,atlas,h,material,warmMat,seasonPreview)]));
  // Batch static surfaces by district, not entire planet: frustum culling
  // still rejects the remote shore and forest when standing in the market.
  for(const mat of [material,warmMat]){
    const batch=new Facets();
    for(const h of sites.slice(0,3)){
      const a=architectureById.get(h.id);a.group.updateMatrix();
      const m=mat===material?a.shell:a.group.getObjectByName('Stove light');
      if(!m)continue;
      batch.set(a.group.matrix).add(m.geometry,0xffffff);
      m.removeFromParent();m.geometry.dispose();
    }
    const mesh=batch.mesh(root,mat===material?'Three roofs beside the bridge':'Bridge market lights',mat);
    mesh.castShadow=mesh.receiveShadow=mat===material;
  }
  const actors=life.people.map(p=>neighbour(root,atlas,p,material));
  const pierRime=pier(root,atlas,material,seasonPreview);
  const snowBits=[];
  if(seasonPreview){
    const district=new Facets();
    for(const h of sites){
      const a=architectureById.get(h.id),m=a.winter;if(!m)continue;
      if(sites.indexOf(h)<3){a.group.updateMatrix();district.set(a.group.matrix).add(m.geometry,0xffffff);m.removeFromParent();m.geometry.dispose();}
      else snowBits.push(m);
    }
    if(district.p.length){const m=district.mesh(root,'Market roofs winter caps',material);m.castShadow=m.receiveShadow=true;snowBits.push(m);}
    if(pierRime)snowBits.push(pierRime);
  }
  function setSeasonLook(season){for(const m of snowBits)m.visible=!season||season.name==='winter';}
  const raycaster=new T.Raycaster(),visibleOnly=[];
  const frustum=new T.Frustum(),vp=new M();
  let weather=null;
  function update(dt,context={}){
    weather=context.weather??null;
    life.update(dt,context);
    const camera=context.camera;
    if(camera)frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const [i,p] of life.people.entries()){
      const {door,hatch}=architectureById.get(p.id);
      door.rotation.y=-p.door*1.49;
      if(hatch)hatch.visible=!p.open;
      actors[i](life.clock,camera,frustum);
    }
    architectureById.get('stall').hatch.visible=life.facts.marketStock;
  }
  function tap(ray,maxDistance=Infinity){
    root.updateWorldMatrix(true,true);
    raycaster.ray.copy(ray);raycaster.far=maxDistance+.001;
    visibleOnly.length=0;
    root.traverseVisible(o=>{if(o.isMesh)visibleOnly.push(o);});
    const hit=raycaster.intersectObjects(visibleOnly,false)[0];
    if(!hit)return false;
    for(const [id,house] of architectureById){
      if(hit.object===house.door)return life.knock(id);
    }
    return false;
  }
  function clearance(n){
    let result=Infinity;
    for(const h of sites){
      result=Math.min(result,atlas.metres(h.n,n)-h.margin);
      for(const g of h.garden)result=Math.min(result,atlas.metres(g.n,n)-g.margin);
    }
    for(const p of life.people)if(p.index>=0)result=Math.min(result,atlas.metres(p.actorN,n)-.17);
    return result;
  }
  function state(){
    return {...life.facts,residents:life.people.map(p=>({id:p.id,role:p.role,action:p.action,open:p.open,
      atHome:p.index===-1||p.action==='knocking',door:p.door,carry:p.carry,positionS:p.positionS,path:p.path,
      n:p.actorN.toArray(),elapsed:p.elapsed,walkSpeed:p.walkSpeed})),cues:life.cues().map(c=>c.kind)};
  }
  return {root,update,tap,state,clearance,sites,setSeasonLook,people:life.people,get facts(){return life.facts;},get weather(){return weather;},targets:sites,households:life.people,cues:life.cues,consume:life.consume,knock:life.knock};
}

