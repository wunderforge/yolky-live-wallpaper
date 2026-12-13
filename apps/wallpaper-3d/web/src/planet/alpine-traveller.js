// A travelling household, not a random encounter rolled each launch.
// UTC in, Melbourne civil market hours out. The single procession continues
// forwards through the longitude seam and sleeps at the same stops overnight.
import * as T from 'three';
import {Facets} from './winter-mesh.js';
import {roadside} from './alpine-town-life.js';

const V=T.Vector3,M=T.Matrix4,day=86400,tau=Math.PI*2;
const wrap=(x,b)=>((x%b)+b)%b;
const saturate=x=>Math.min(1,Math.max(0,x));
const ease=x=>{x=saturate(x);return x*x*(3-2*x);};
const mix=(a,b,x)=>a+(b-a)*x;
const cached=new WeakMap();
const local=new Intl.DateTimeFormat('en-AU',{timeZone:'Australia/Melbourne',hour:'2-digit',hourCycle:'h23'});
function offset(t){
  const dt=new Date(1000*t);
  return wrap(Number(local.format(dt))-dt.getUTCHours(),24)*3600;
}
const tradeKey='alpine.traveller.deal.v1',playKey='alpine.traveller.play.v1';
function stops(atlas){
  if(cached.has(atlas))return cached.get(atlas);
  const L=atlas.loop.length,{west,bridge,fork,den,pasture}=atlas.nodes;
  const sites=[
    ['camp','birch',den.s+6,1.02],
    ['ferry','landing',fork.s-1.82,-.84],
    ['herbs','yarrow',pasture.s-4.63,.94],
    ['camp','lee',pasture.s+1.03,-.97],
    ['workshop','sawyer',bridge.s-3.14,.84],
    ['market','bakery',bridge.s+2.74,-.83],
    ['home','homestead',L-2.31,-.83],
    ['store','forest',L+west.s-.38,-.87],
    ['camp','spruce',L+west.s+6.65,.99],
    ['herbs','juniper',L+den.s-5.76,.98],
    ['camp','birch',L+den.s+6,1.02]
  ].map(([kind,name,s,lane])=>({kind,name,s,lane}));
  cached.set(atlas,sites);return sites;
}
// A few loading bays and the outboard play lane, never a broad empty ring.
export function travellerReserve(atlas){
  const points=[],R=atlas.radius;
  function reserve(s,l,r){points.push([roadside(atlas,'loop',s,l),r]);}
  for(const stop of stops(atlas).slice(0,-1)){
    const {s,lane,kind}=stop,sign=Math.sign(lane);
    for(let j=-.64;j<=1.56;j+=.35)reserve(s+j,lane,.47);
    if(kind==='camp'||kind==='herbs'){
      for(const d of [-.55,.12,.69])reserve(s+d,sign*1.61,.51);
    }
  }
  for(let s=-1.36;s<3.78;s+=.28)reserve(s,1.03,.287);
  return (n,r=0)=>points.some(([p,m])=>n.distanceToSquared(p)*R*R<(m+r)**2);
}
function itinerary(atlas,cycle){
  const st=stops(atlas),origin=cycle*3*day;
  const jitter=slot=>Math.round(780*Math.sin(cycle*2.879+slot*46.1));

  const arrivals=[0,8.50,12.86,17.35,24+8.4,24+10.22,24+13,24+15,24+17.55,48+10.14,48+17.25];
  const visits=st.map((p,i)=>({...p,arrival:origin+arrivals[i]*3600+(i?jitter(i):0)}));
  // Midnight between rounds is one uninterrupted camp, not a new arrival.
  visits[0].arrival-=6.75*3600;
  visits.at(-1).ageLimit=16*3600;
  // Most of a day is spent doing things, not slow-motion walking. Short
  // journeys begin at their actual walking pace immediately before a stop.
  for(let i=1;i<visits.length;i++){
    const last=visits[i-1],p=visits[i];
    const pace=.49+.05*Math.sin(cycle+2*i);
    const arrival=p.arrival;
    const span=(p.s-last.s)/pace+2;
    last.departure=arrival-span;
    last.ageLimit=last.departure-last.arrival;
    if(last.kind==='home'){
      // Preserve a fifteen-minute appointment; after it the horse grazes
      // in the forest yard, rather than lingering at the family doormat.
      last.departure=last.arrival+900;last.ageLimit=900;
      p.arrival=last.departure+span;
    }
    p.span=span;
  }
  return visits;
}

const clay=0x943f28,dark=0x342631,wool=0xffe8bc,ink=0x272533,honey=0xe49a36,
  leaf=0x438163,oak=0x834626,teal=0x246464,iron=0x445058;
const cube=new T.BoxGeometry();
const block=(g,...args)=>g.add(cube,...args);
const east=[0,0,Math.PI/2];
// A wagon has one hinge at each corner, not a bar floating below the
// shoulder. Both flexible traces and ash poles share a single instanced draw.
// +Z spans [0,1] from cart hinge to horse-local hitch, even on the bridge.
function makeTraces(cart,material){
  const part=new Facets();
  part.barrel(oak,0,0,.5,.038,1,.038,.79,7,[Math.PI/2,0,0]);
  for(const z of [.043,.934])part.barrel(iron,0,0,z,.045,.073,.045,1,7,[Math.PI/2,0,0]);
  part.barrel(honey,0,0,.99,.068,.038,.068,1,8,east);
  // Brown leather, looped up beside the bench, sags between the two fittings.
  let last=new V(0,.145,-.11);
  for(let i=1;i<=5;i++){
    const u=i/5,next=new V(0,.145*(1-u)-.048*Math.sin(Math.PI*u),1.11*u-.11);
    part.bar(0x513122,last,next,.014,.014);last=next;
  }
  const pair=new T.InstancedMesh(part.geometry(),material,2);
  pair.name='Ash shafts and leather traces';pair.frustumCulled=false;
  pair.instanceMatrix.setUsage(T.DynamicDrawUsage);cart.add(pair);
  const right=new V(),up=new V(),end=new V(),at=new V(),dir=new V(),local=new M(),m=new M();
  const lift=new V(0,1,0);
  return horse=>{
    cart.updateMatrix();horse.group.updateMatrix();
    local.copy(cart.matrix).invert().multiply(horse.group.matrix);
    for(let i=0;i<2;i++){
      const sign=i===0?-1:1;
      const h=horse.hitch;
      end.set(sign*.201,.423,.086);
      if(typeof h==='function'){
        const anchor=h(sign,end);
        if(anchor&&anchor!==end)end.copy(anchor);
      }else if(h?.isVector3)end.set(sign*Math.abs(h.x),h.y,h.z);
      end.applyMatrix4(local);at.set(sign*.218,.285,.389);
      dir.subVectors(end,at);
      right.crossVectors(lift,dir).normalize();up.crossVectors(dir,right).normalize();
      pair.setMatrixAt(i,m.makeBasis(right,up,dir).setPosition(at));
    }
    pair.instanceMatrix.needsUpdate=true;
  };
}

// Heavy canvas stretched over two low hoops. A continuous curved cloth
// replaces overlapping planks, with a turned hem above the travelling trunks.
function awning(g){
  const stripes=7;
  const pt=(i,z,edge=0)=>{
    const a=(i/stripes-.5)*2;
    return new V(.312*a,.846-.128*a*a+edge,z);
  };
  for(let i=0;i<stripes;i++){
    const c=i%2?clay:0xffd28a;
    const lo=i,hi=i+1,front=-.067,rear=-.439;
    const a=pt(lo,front),b=pt(hi,front),d=pt(lo,rear),e=pt(hi,rear);
    g.face(c,a,b,e,d);
    g.face(i%2?0x713e29:0xd49356,d,e,b,a);
    const ar=pt(lo,rear,-.04),br=pt(hi,rear,-.04);
    g.face(c,d,e,br,pt(i+.5,rear,-.062),ar);
    g.face(c,a,pt(lo,front,-.018),pt(hi,front,-.018),b);
    for(const z of [-.353,-.105])g.bar(oak,pt(lo,z,-.026),pt(hi,z,-.026),.026);
  }
  for(const k of [-1,1]){
    block(g,clay,k*.312,.693,-.253,.015,.057,.376);
    for(const z of [-.353,-.105])g.barrel(oak,k*.263,.565,z,.03,.329,.03,1,6);
  }
}
function wares(g,k){
  const x=k*.133;
  // The teal chests sit on planks, not halfway through the baskets.
  block(g,0x426f70,x,.423,-.212,.232,.264,.291);
  block(g,0x2c5158,x,.552,-.212,.242,.04,.306);
  for(const side of [-1,1])block(g,oak,x+.069*side,.576,-.212,.021,.015,.305);
  g.chip(honey,x,.528,-.366,.052,.057,.029);
  g.barrel(0xb66833,x,.394,.065,.174,.21,.186,1.22,9);
  for(const y of [.362,.476])g.barrel(0xe4a555,x,y,.065,.213,.022,.222,1,9);
  g.barrel(0x6b4227,x,.499,.065,.188,.018,.193,1,9);
  if(k<0){
    // One gathered bunch, dusty sage leaves and little yarrow tips.
    for(let j=-2;j<=2;j++){
      const u=.041*j,z=.063+.032*Math.sin(3.7*j);
      g.chip(j%2?leaf:0x729849,x+u,.55,z,.078,.173,.079,[.41*Math.sin(j),0,-j*.30]);
      if(j%2===0)g.chip(j?wool:honey,x+u*1.24,.613,z,.058,.051,.06);
    }
  }else{
    // A tied ochre packet visually matches the one the owner carries in.
    g.ball(honey,x,.557,.065,.182,.161,.155);
    block(g,wool,x,.607,.065,.021,.064,.135);
    for(const j of [-1,1])g.chip(leaf,x+j*.033,.656,.065,.047,.088,.055,[0,0,-j*.67]);
  }
}
function makeCart(root,mat){
  const g=new Facets(),w=new Facets();
  block(g,oak,0,.249,0,.58,.079,.82);
  for(const k of [-1,1]){
    block(g,oak,k*.218,.341,.276,.043,.17,.069);
    g.barrel(honey,k*.218,.277,.391,.056,.044,.056,1,7,east);
    for(let i=0;i<3;i++){
      block(g,i%2?0x965031:0xbf7040,k*.275,.31+i*.062,-.046,.041,.057,.71);
      block(g,i%2?0xa8623d:0xc07743,0,.31+i*.062,-.384,.559,.057,.042);
    }
    for(const j of [-1,1])block(g,teal,k*.286,.37,j*.253-.043,.042,.26,.05);
    wares(g,k);
    // The left and right wheels share a single rotating axle.
    const x=k*.324;
    w.add(new T.TorusGeometry(.19,.024,5,12),iron,x,0,0,1,1,1,[0,Math.PI/2,0]);
    for(let j=0;j<5;j++)block(w,0xba7641,x,0,0,.027,.037,.371,[j*Math.PI/5,0,0]);
    w.barrel(honey,x,0,0,.091,.084,.091,1,8,east);
  }
  awning(g);
  block(g,teal,0,.418,.257,.618,.054,.143);block(g,iron,0,.212,0,.672,.043,.047);
  const cart=new T.Group();root.add(cart);
  g.mesh(cart,'Saffron dry-goods wagon',mat);
  const wheels=w.mesh(cart,'Iron tyres and ash spokes',mat);wheels.position.y=.212;
  return {cart,wheels,hitch:makeTraces(cart,mat)};
}
function animal(root,material,pony){
  const group=new T.Group();root.add(group);
  const b=new Facets(),face=new Facets(),leg=new Facets(),tail=new Facets();
  const coat=pony?0x985033:0xc26a31,trim=pony?0x562f26:0xffffe9;
  if(pony){
    b.ball(coat,0,.48,0,.343,.385,.7);
    b.ball(0x87452e,0,.489,-.209,.34,.373,.362);
    b.ball(coat,0,.658,.253,.217,.513,.265,[.51,0,0]);
    for(let i=0;i<5;i++)b.chip(dark,0,.653+i*.062,.13+i*.034,.108,.183,.128,[.55,0,0]);
    block(b,teal,0,.637,-.053,.331,.052,.313);
    for(const s of [-1,1]){
      block(b,0x174640,s*.157,.523,-.053,.041,.241,.285);
      block(b,honey,s*.18,.438,-.048,.021,.028,.287);
      block(b,ink,s*.179,.482,.087,.025,.279,.042);
      b.chip(honey,s*.201,.423,.086,.049,.052,.047);
    }
    face.ball(coat,0,0,.022,.236,.226,.293);
    face.ball(0x854430,0,-.064,.145,.184,.189,.284,[.44,0,0]);
    face.ball(0x5a382f,0,-.102,.246,.174,.114,.115);
    face.chip(wool,0,.026,.129,.066,.167,.125,[.41,0,0]);
    for(const s of [-1,1]){
      face.chip(coat,s*.064,.116,-.015,.065,.155,.059,[.11,0,-s*.16]);
      face.ball(ink,s*.106,.013,.069,.035,.039,.038);
      face.chip(ink,s*.052,-.084,.291,.023,.018,.012);
      block(face,teal,s*.096,-.045,.118,.022,.149,.023,[.28,0,0]);
    }
    leg.barrel(coat,0,-.105,0,.131,.232,.134,1.33,7);
    leg.barrel(0xf1ddbf,0,-.287,0,.073,.154,.08,1.20,7);
    leg.chip(ink,0,-.381,.012,.104,.085,.116);
    tail.ball(dark,0,-.192,-.061,.095,.446,.108,[.29,0,0]);
  }else{
    b.ball(coat,0,.17,-.008,.172,.191,.33);
    b.chip(wool,0,.174,.095,.177,.176,.125);
    b.barrel(teal,0,.235,.086,.192,.049,.162,.95,8);
    face.ball(coat,0,0,.026,.196,.182,.181);
    face.ball(trim,0,-.027,.091,.13,.092,.116);
    face.chip(ink,0,-.01,.147,.052,.037,.041);
    face.chip(wool,0,.024,.101,.046,.116,.047);
    for(const s of [-1,1]){
      face.chip(ink,s*.05,.017,.097,.024,.029,.024);
      face.chip(0x713c29,s*.098,-.002,-.022,.066,.142,.076,[.25,0,s*.24]);
    }
    leg.barrel(coat,0,-.061,0,.058,.114,.064,1.13,6);
    leg.chip(wool,0,-.136,.007,.065,.072,.079);
    tail.chip(coat,0,.041,-.071,.055,.063,.177,[.55,0,0]);
    tail.chip(wool,0,.084,-.144,.055,.067,.082,[.55,0,0]);
  }
  const back=b.mesh(group,pony?'Bay pony and blanket':'Chestnut terrier',material);
  const head=face.mesh(group,pony?'White blaze':'Button nose',material);
  const brush=tail.mesh(group,'Brush',material);
  const feet=new T.InstancedMesh(leg.geometry(),material,4);group.add(feet);feet.frustumCulled=false;
  const matrix=new M();
  function pose(t,pace,bow,rest,excited){
    const phase=t*(pony?7.5:11.3),up=pony?.41:.163;
    const compression=rest*.43+bow*(pony?.018:.18),bounce=(pony?.012:.018)*pace*Math.sin(phase*2);
    const lift=bounce-up*compression+(pony?.004:.002)*Math.sin(t*2.72);
    back.position.y=lift;back.rotation.x=bow*(pony?.02:.24);
    head.position.set(0,(pony?.852:.269)+lift-bow*(pony?.19:.066),pony?.354:.128);
    head.rotation.set(bow*(pony?.89:.35)+.068*pace*Math.sin(phase-.35),.116*Math.sin(t*1.07),excited*.117);
    brush.position.set(0,(pony?.563:.208)+lift,pony?-.307:-.137);
    brush.rotation.y=(pony?.23:.33+excited*.59)*Math.sin(t*(pony?2.7:6+excited*7)-.55);
    for(let i=0;i<4;i++){
      const s=i%2?1:-1,f=i<2?1:-1;
      const stride=Math.sin(phase+(s*f<0?Math.PI:0))*pace;
      const h=up+lift-(f===1&&!pony?.042*bow:0),angle=stride*(pony?.32:.49);
      matrix.makeRotationX(angle).scale(scale.set(1,h/up*(1-.19*Math.max(0,Math.cos(phase)*s*f)*pace),1));
      matrix.setPosition(s*(pony?.097:.055),h,f*(pony?.199:.091));feet.setMatrixAt(i,matrix);
    }
    feet.instanceMatrix.needsUpdate=true;
  }
  const scale=new V();
  return {group,pose};
}


// The felt brim and the striped satchel read at the same size as the farmer.
// Two anchored boot pivots allow the trader to sit on the wagon or kneel.
function merchant(root,mat){
  const group=new T.Group();root.add(group);
  const b=new Facets(),arm=new Facets(),foot=new Facets(),packet=new Facets();
  b.barrel(0x663250,0,.128,0,.291,.336,.204,.78,9);
  b.barrel(0x3c2336,0,.063,0,.282,.035,.196,.98,9);
  b.chip(honey,0,.065,.105,.045,.04,.022);
  b.ball(0x563126,0,.345,-.014,.211,.226,.176);
  b.ball(0xcd8054,0,.354,.032,.198,.188,.176);
  b.chip(0x6d4430,0,.291,.08,.157,.123,.089);
  for(const s of [-1,1])b.ball(ink,.045*s,.364,.11,.019,.021,.017);
  b.chip(0xedaa7d,0,.344,.124,.037,.038,.042);
  b.barrel(teal,0,.262,0,.271,.068,.244,.93,9);
  block(b,teal,.064,.198,.106,.049,.15,.037,[0,-.24,.15]);
  b.barrel(0x834927,0,.419,0,.348,.028,.327,.98,11,[0,0,.066]);
  b.barrel(0x7b4327,0,.469,0,.215,.112,.215,.74,9,[0,0,.066]);
  b.barrel(honey,0,.442,0,.213,.022,.211,1,9);
  b.chip(leaf,.103,.499,0,.049,.147,.05,[.27,0,-.45]);
  arm.barrel(0x783556,0,-.098,0,.088,.213,.101,1.19,8);
  arm.ball(0xb9683c,0,-.214,.014,.087,.092,.095);
  foot.barrel(iron,0,-.116,0,.098,.219,.113,1.06,7);
  foot.chip(dark,0,-.221,.023,.094,.079,.143);
  packet.chip(0xf8ae43,0,0,0,.225,.131,.148);
  block(packet,wool,0,0,0,.019,.133,.151);
  for(const s of [-1,1])packet.chip(leaf,s*.088,.069,0,.056,.126,.065,[0,0,-s*.87]);
  const trunk=b.mesh(group,'Aubergine coat and felt brim',mat);
  const goods=packet.mesh(trunk,'Yarrow in an ochre cloth',mat);
  const legs=[],arms=[];
  for(const s of [-1,1]){
    const leg=foot.mesh(group,'Riding boot',mat);legs.push(leg);
    const hand=arm.mesh(trunk,'Mitten',mat);arms.push(hand);
    hand.position.set(.142*s,.205,.008);
  }
  function pose(t,walk,sit,bend,present,hasParcel){
    const stride=Math.sin(t*9)*walk,breathe=.004*Math.sin(2.4*t);
    const y=.255+breathe+.013*stride**2-.083*bend;
    trunk.position.y=y;trunk.rotation.x=.034+.63*bend+.035*walk;
    for(let i=0;i<2;i++){
      const s=i?1:-1;
      legs[i].position.set(.068*s,y,0);
      legs[i].rotation.x=-1.09*sit+.54*s*stride;
      legs[i].scale.y=1-.31*bend;
      arms[i].rotation.set(-.08-.53*s*stride-.91*sit-1.33*present-.66*bend,0,-s*.17);
    }
    goods.visible=hasParcel;
    goods.position.set(0,.109+.061*present,.157+.128*present);
  }
  return {group,pose};
}
function bivouac(root,mat){
  const g=new Facets(),fire=new Facets(),herbs=new Facets();
  for(let i=0;i<8;i++){
    const a=i*tau/8;
    const r=.142+.011*Math.sin(i*2.9),h=.093+.017*Math.cos(i*1.73);
    g.ball(i%2?0x766661:0x545361,r*Math.sin(a),h*.29,r*Math.cos(a),.136,h,.112,[.12,a,.09*Math.sin(i)]);
    const x=Math.cos(a)*.14,z=Math.sin(a)*.14;
    herbs.chip(i%2?leaf:0x647937,x,.091,z,.071,.205,.08,[.46*Math.cos(a),0,.5*Math.sin(a)]);
    herbs.chip(i%2?0xffdf73:0xfff8ee,x,.184,z,.071,.07,.065);
  }
  for(let j=0;j<3;j++){
    const a=j*tau/3;
    g.barrel(0x683928,.018*Math.sin(a),.071,.018*Math.cos(a),.049,.289,.054,1,7,[.14,a,1.39]);
    fire.chip(j===0?0xffb346:0xea5a22,.045*Math.sin(a),.137,.045*Math.cos(a),.087,j===1?.262:.197,.094,[.18,0,j*.21-.18]);
  }
  fire.ball(0xff8d27,0,.07,0,.162,.064,.154);
  fire.chip(0xffe899,.008,.182,.008,.071,.212,.071,[.12,0,-.16]);
  const ring=g.mesh(root,'Travelling hearth',mat),blaze=fire.mesh(ring,'Evening embers',new T.MeshBasicMaterial({vertexColors:true}));
  const patch=herbs.mesh(root,'Yarrow on the verge',mat);
  return {ring,blaze,patch};
}

export function createAlpineTraveller(scene,atlas,{store,horseFactory}={}){
  const root=new T.Group();scene.add(root);root.name='The travelling apothecary';root.visible=false;
  const mat=new T.MeshLambertMaterial({vertexColors:true}),{cart,wheels,hitch}=makeCart(root,mat);
  const horse=horseFactory?.(root,mat)||animal(root,mat,true),dog=animal(root,mat,false),person=merchant(root,mat);
  const {ring,blaze,patch}=bivouac(root,mat);
  const actorN=new V(),dogN=new V(),cartN=new V(),horseN=new V(),fireN=new V();
  const axis=new V(),front=new V(),scratch=new V(),basis=new M(),frustum=new T.Frustum();
  const bounds=new T.Sphere(new V(),2.24),L=atlas.loop.length;
  const occupied=[cartN,horseN,dogN,actorN];
  const radii=[.485,.416,.152,.176];
  let lastUTC=NaN,epoch=0,cycle,visits,clockHour,zone=0,trip='',age=0,ride=0;
  let where='unplaced',action='waiting',stopName='',onRoad=false,stage='away',s=0,lane=0;
  let lastDeal='',handed=-Infinity,requested=-Infinity,playStart=-Infinity,playing=false,played=false;
  let fire=false,ready=false,stalled=0,roadWait=0,atHome=false,ownerS=0;
  let legDistance=0,sheltering=false,playTrip='';
  try{lastDeal=store?.getItem(tradeKey)??'';playTrip=store?.getItem(playKey)??'';}catch{}
  function reset(){
    lastUTC=NaN;cycle=undefined;clockHour=undefined;
    atHome=playing=played=ready=fire=false;
    handed=requested=playStart=-Infinity;roadWait=stalled=0;root.visible=false;
    where='unplaced';action='waiting';stage='away';stopName='';trip='';
    if(!store)lastDeal=playTrip='';
  }
  const requestTrade=()=>{
    if(!atHome||age>855||trip===lastDeal)return false;
    if(epoch-requested>35)requested=epoch;
    return true;
  };
  function acceptTrade(){
    if(!atHome||age<15||age>855||!ready||lastDeal===trip)return false;
    lastDeal=trip;handed=epoch;
    try{store?.setItem(tradeKey,trip);}catch{}
    return true;
  }
  function play(t=0){
    if(!atHome||age<7||age>855||played)return false;
    if(!playing){
      playStart=epoch-Math.min(.16,Math.max(0,t));playing=true;playTrip=trip;
      try{store?.setItem(playKey,trip);}catch{}
    }
    return true;
  }
  const frame={actorN,dogN,n:actorN,path:'loop',requestTrade,acceptTrade,play,
    get age(){return age;},get s(){return ownerS;},get id(){return trip;},
    get phase(){return stage;},get played(){return played;},get ready(){return ready;},get tradeDone(){return trip===lastDeal;}};
  const homeVisit=()=>atHome?frame:null;
  function proofSeconds(kind,from=Date.now()/1000){
    const round=Math.floor((from+offset(from))/(3*day)),list=itinerary(atlas,round);
    let row=list.find(r=>r.kind===kind);
    if(kind==='road')row=list[1];
    if(!row)throw new RangeError('Unknown caravan stop: '+kind);
    const instant=row.arrival+(kind==='road'?-row.span*.5:kind==='home'?16:kind==='camp'?3*3600:15);
    return instant-offset(instant-offset(instant));
  }
  function locate(time){
    const utcHour=Math.floor(time/3600);
    if(utcHour!==clockHour){clockHour=utcHour;zone=offset(time);}
    const localTime=time+zone,round=Math.floor(localTime/(3*day));
    if(cycle!==round){
      cycle=round;visits=itinerary(atlas,round);trip='round-'+round;
      requested=handed=playStart=-Infinity;played=playTrip===trip;playing=false;
    }
    let index=0;
    while(index<visits.length-1&&localTime>=visits[index+1].arrival)index++;
    const prev=visits[index],next=visits[index+1];
    const moving=!!next&&localTime>=prev.departure;
    const t=moving?localTime-prev.departure:localTime-prev.arrival;
    return {prev,next,moving,t,hour:wrap(localTime,day)/3600};
  }
  const read=(s,l,n)=>roadside(atlas,'loop',s,l,n);
  function place(obj,n,dist,other=null,lift=0){
    const deck=atlas.deckAt(dist);
    obj.position.copy(n).multiplyScalar(atlas.radius+atlas.height(n)+deck+lift);
    if(obj===horse.group)front.subVectors(horseN,cartN); // align with the shafts even when parked off road
    else if(other)front.subVectors(other,n);
    else front.copy(atlas.loop.read(dist+.04,scratch)).sub(n);
    front.addScaledVector(n,-front.dot(n));
    if(front.lengthSq()<1e-11)return;
    front.normalize();axis.crossVectors(n,front).normalize();
    obj.setRotationFromMatrix(basis.makeBasis(axis,n,front));
  }
  function clearance(n){
    if(!Number.isFinite(lastUTC))return Infinity;
    let d=Infinity;
    for(let i=0;i<occupied.length;i++)d=Math.min(d,n.distanceTo(occupied[i])*atlas.radius-radii[i]);
    if(fire)d=Math.min(d,n.distanceTo(fireN)*atlas.radius-.22);
    return d;
  }

  function cull(camera){
    if(!Number.isFinite(lastUTC)){root.visible=false;return false;}
    if(!camera){root.visible=true;return true;}
    frustum.setFromProjectionMatrix(basis.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const inner=atlas.radius-.48,eye=camera.position;
    const max=Math.sqrt(Math.max(0,eye.lengthSq()-inner*inner))+
      Math.sqrt(Math.max(0,(cart.position.length()+1.23)**2-inner*inner))+2;
    bounds.center.copy(cart.position);bounds.radius=atHome?6.55:2.45;
    root.visible=(atHome||eye.distanceToSquared(cart.position)<max*max)&&frustum.intersectsSphere(bounds);
    return root.visible;
  }
  function update(dt,{seconds,camera,weather,bridgeOccupied=false,dogN:host,friendN:friend}={}){
    if(!Number.isFinite(seconds)){root.visible=false;return null;}
    const delta=Number.isFinite(dt)?Math.max(0,dt):0;
    const jump=!Number.isFinite(lastUTC)||Math.abs(seconds-lastUTC)>Math.max(delta*2,3)||seconds<lastUTC-.02;
    if(jump){roadWait=stalled=0;playing=false;played=!!trip&&playTrip===trip;playStart=requested=-Infinity;}
    if(bridgeOccupied&&!jump&&onRoad&&atlas.wrappedDelta(s,atlas.bridge)<-1.38&&atlas.wrappedDelta(s,atlas.bridge)>-2.33){
      roadWait+=delta;stalled+=delta;
    }else stalled=0;
    lastUTC=seconds;epoch=seconds-roadWait;
    const {prev,next,moving,t,hour}=locate(epoch);
    age=t;onRoad=moving;atHome=!moving&&prev.kind==='home';
    where=moving?'road':prev.kind;stopName=moving?next.name:prev.name;
    stage=atHome?(t<15?'arrive':t<=855?'exchange':'leave'):'away';
    const fraction=moving?t/next.span:0;
    const a=moving?saturate(fraction):0;
    // Ease into motion, while preserving a clear steady trot in mid-leg.
    const r=moving?Math.min(.14,1.45/next.span):0;
    const travel=moving?(a<r?a*a/(2*r):a>1-r?1-r-(1-a)**2/(2*r):a-r*.5)/(1-r):0;
    s=moving?mix(prev.s,next.s,travel):prev.s;
    const distance=moving?s-prev.s:0,remaining=moving?next.s-s:0;
    const ramp=moving?ease((t+.04)/1.05)*ease((next.span-t)/1.05):0;
    lane=moving?prev.lane*(1-ease(distance/1.63))+next.lane*(1-ease(remaining/1.63)):prev.lane;
    // The bridge is narrow. Use its centreline until the axle has cleared it.
    const bridgeDistance=atlas.wrappedDelta(s,atlas.bridge);
    if(moving)lane*=ease((Math.abs(bridgeDistance)-.79)/.77);
    const wall=wrap(epoch,65536);
    const wet=(weather?.snow??weather?.intensity??0)>.78;
    const rest=moving?0:ease(t/3.4)*ease((prev.ageLimit-t)/3.4);
    ride=1-rest;legDistance=s;
    read(s,lane,cartN);
    const lead=s+.891,horseLane=moving&&bridgeDistance<0?lane*ease((-bridgeDistance-1.17)/.95):lane;
    read(lead,horseLane,horseN);
    const sign=Math.sign(prev.lane),sinceDeal=epoch-handed;
    const isHerb=where==='herbs',camp=where==='camp',outing=atHome&&lastDeal!==trip;
    const dusk=hour>=17||hour<7.3;
    fire=camp&&dusk&&rest>.15;

    sheltering=wet&&camp;
    const wanted=outing&&(t<=55||epoch-requested<42);
    const approach=atHome?Math.min(ease(t/6.8),ease((900-t)/9),
      Math.max(outing?1-ease((t-55)/5):0,
        outing?ease((epoch-requested)/4.8)*(1-ease((epoch-requested-42)/5)):0,
        sinceDeal>=0&&sinceDeal<9?1-ease((sinceDeal-3)/5):0)):0;
    ready=atHome&&approach>=.994&&lastDeal!==trip;
    const work=wrap(t,47),collect=isHerb?ease((work-8)/1.2)*(1-ease((work-14)/1.5)):0;
    const side=sign*(camp||isHerb?1.626:.394);
    const settleS=s-.33+(isHerb?.38*(1-Math.cos(work*tau/47)):0);
    let manS=mix(s+.234,settleS,rest),manLane=mix(lane,side,ease(rest/.64));
    if(atHome){
      manS=mix(mix(s+.234,s-.42,rest),L-.30,approach);
      manLane=mix(mix(lane,-.37,ease(rest/.55)),-.39,approach);
    }
    ownerS=atlas.loop.trim(manS);read(manS,manLane,actorN);
    const deal=atHome&&sinceDeal>=0&&sinceDeal<1.55;
    action=moving?(stalled?'yield':'travel'):rest<.96?'dismount':
      atHome?(deal?'handoff':ready?'offer':approach>.02?'walk':'waterHorse'):
      camp?(fire?(hour<5||hour>=23?'sleep':'warm'):'unpack'):
      isHerb?(collect>.1?'pick':'search'):work<8?'barter':'sort';
    const away=atHome?ease((t-2.4)/3.15)*ease((900-t-2.4)/3.15):0;
    let dogS=mix(s-.83,s-.92+.076*Math.sin(.62*wall),rest),dogLane=mix(lane,sign*(camp?1.26:.83),rest);
    let bow=0,excited=0,dogPace=stalled?0:ramp;
    if(atHome){
      dogS=mix(dogS,L-.76,away);
      dogLane=mix(dogLane,.77,ease(t/2.4)*ease((900-t)/2.4));
      if(t<5.6||t>894.4)dogPace=1;
      const pt=epoch-playStart;
      if(playing&&pt>=14){playing=false;played=true;}
      if(playing&&pt>=0){
        const u=ease((pt-1.5)/2.3),dash=ease((pt-5.5)/3.1),back=ease((pt-10.6)/3.4);
        dogS+=1.41*u+2.77*dash-4.18*back;
        dogLane+=.259*ease((pt-1.12)/.77)*(1-ease((pt-13.47)/.49));
        bow=ease((pt-3.8)/.61)*(1-ease((pt-4.83)/.57));
        excited=1;dogPace=(pt>1.5&&pt<3.8||pt>5.5&&pt<8.6||pt>10.6)?1:0;
      }
    }
    read(dogS,dogLane,dogN);
    read(s+.36,sign*1.68,fireN);
    place(cart,cartN,s,horseN);place(horse.group,horseN,lead);
    const walking=stalled?0:ramp;
    wheels.rotation.x=legDistance/.212;
    const opposite=playing&&epoch-playStart>9.4;
    const aim=atHome&&approach>.98?read(L+.12,-.39,new V()):camp||isHerb?fireN:cartN;
    place(person.group,actorN,manS,ride>.68?horseN:aim,ride*.192+.09*Math.sin(ride*Math.PI));
    const nose=playing?(opposite?read(dogS-.31,dogLane,new V()):read(dogS+.3,dogLane,new V())):
      atHome?(friend??host??actorN):moving?cartN:actorN;
    place(dog.group,dogN,dogS,nose);
    ring.visible=fire;patch.visible=isHerb;
    if(fire||isHerb){
      place(fire?ring:patch,fireN,s+.36);
      blaze.scale.y=(wet?.67:.97)+.14*Math.sin(wall*12)+.13*Math.sin(wall*19);
    }
    const grazes=rest*(.47+.44*Math.sin(wall*.72));
    horse.pose(wall,walking,grazes,0,0,legDistance);hitch(horse);
    dog.pose(wall,dogPace,bow||(!playing&&!moving?.34+.28*Math.sin(.85*wall):0),fire?.98:0,excited);
    const reach=deal?ease(sinceDeal/.87):wanted&&ready?.32:0;
    person.pose(wall,approach>.02&&approach<.98?1:0,ride,
      action==='sleep'?.74:action==='warm'?.32:collect,reach,atHome&&(outing||deal));
    cull(camera);
    return homeVisit();
  }
  function state(){
    return {kind:where,site:stopName,action,s:atlas.loop.trim(s),lane,
      actorN:actorN.toArray(),dogN:dogN.toArray(),cartN:cartN.toArray(),horseN:horseN.toArray(),
      age,phase:stage,tradeDone:!!trip&&lastDeal===trip,ready,playing,played,fire,visible:root.visible,trip,
      packed:ride,weatherShelter:sheltering};
  }
  function look(){return atlas.chart.ll((atHome?actorN:cartN).toArray());}
  return {root,update,cull,state,homeVisit,acceptTrade,clearance,actorN,dogN,cartN,horseN,
    get frame(){return homeVisit();},proofSeconds,reset,look};
}
