import * as T from 'three';
import {ownerTrip} from './snow-chores.js';
import { Facets,card,warm } from './winter-mesh.js';
import {RADIUS as LEGACY_RADIUS} from './sphere-map.js';
import { makeOwner } from './snow-owner.js';
import {createCampfire} from './campfire.js';

const V=T.Vector3;
const pale=0xf9fbff, shade=0xb6d7f0, cocoa=0x743d32, oak=0xb85a33, cedar=0xdc8250, cream=0xffdf9f, teal=0x25857d;
const turn=Math.PI*2;
export function createHome(root,map,shadeSnow,{seasonPreview=false}={}){
  const RADIUS=map.radius??LEGACY_RADIUS;
  const gateS=.65;
  function frame(s,offset=0){
    const n=new V(),p=new V(),f=new V();map.trailBed(map.loop,s,n,p,f);
    const z=new V().crossVectors(n,f).normalize(),x=f.negate();
    n.addScaledVector(z,offset/RADIUS).normalize();
    z.crossVectors(x,n).normalize();p.copy(n).multiplyScalar(RADIUS+map.height(n));
    return new T.Matrix4().makeBasis(x,n,z).setPosition(p);
  }
  const at=(s,offset=0)=>new V().setFromMatrixPosition(frame(s,offset)).normalize();
  const bed=at(gateS),fire=at(gateS,-.54),food=at(1.12),water=at(1.4),ownerBase=at(.12,-.39);
  const foodBowl=at(1.12,-.32),waterBowl=at(1.4,-.32);
  const sleepFacing=new V(-.95,0,-.25).transformDirection(frame(gateS));
  const lodge=frame(.64,-1.50).scale(new V(1.062,1.20,1.015)),porchFacing=new V(0,0,1).transformDirection(lodge);
  const lodgeN=new V().setFromMatrixPosition(lodge).normalize();
  const home=new T.Group();home.name='The one homestead';root.add(home);
  const material=card(),lit=warm(),sculpt=new Facets(),gold=new Facets();
  const owner=makeOwner(root,map,material);
  const renderOwner=ownerTrip(home,map,lodge,at,owner,material);
  const obstacles=[{base:lodgeN,margin:.744},{base:fire,margin:.194},{base:foodBowl,margin:.106},{base:waterBowl,margin:.106}];
  const catSpot=new V(.025,.35,-.017).applyMatrix4(frame(1.26,-.553));
  const chimney=new V(-.43,1.43,-.178).applyMatrix4(lodge);

  const winterDecor=seasonPreview?new Facets():null;
  buildLodge(sculpt.set(lodge),gold.set(lodge),winterDecor?.set(lodge)??sculpt,seasonPreview);
  const bellMount=new T.Group();
  bellMount.name='Cottage bell bracket';bellMount.matrixAutoUpdate=false;bellMount.matrix.copy(lodge);home.add(bellMount);
  // To the right of the door opening, just outside the moving door leaf.
  sculpt.box(0x54463c,.274,.712,.531,.071,.119,.045);
  sculpt.bar(0x684e3b,new V(.274,.713,.523),new V(.274,.713,.692),.035,.035);
  const bell=new T.Group();bell.name='Cottage recall bell';bell.position.set(.274,.710,.686);bell.scale.setScalar(1.22);bellMount.add(bell);
  const bronze=new Facets();
  bronze.barrel(0xae7429,0,-.037,0,.092,.060,.092,.68,12);
  bronze.barrel(0xd5a34f,0,-.077,0,.143,.034,.143,.65,12);
  bronze.barrel(0x916125,0,-.098,0,.153,.012,.153,.97,12);
  bronze.ball(0x6c482a,0,-.119,0,.032,.038,.032);
  bronze.mesh(bell,'Bronze bell and clapper',material);
  // Facets appends indexed triangles in creation order. Keep the original
  // batching, but mark the house and firepit triangle ranges for picking.
  const lodgeFaces=sculpt.i.length/3,windowFaces=gold.i.length/3;
  const dinner=buildYard(home,material,lit,sculpt,gold,frame,at,obstacles,shadeSnow,RADIUS,winterDecor??sculpt);
  const pitFrom=sculpt.i.length/3;
  const campfire=createCampfire(home,{name:'Cottage hearth',bodySink:sculpt,frame:frame(gateS,-.54)});
  const cabin=sculpt.mesh(home,'Lodge, fenced courtyard and bowls',material);
  cabin.castShadow=true;cabin.receiveShadow=true;
  const litFaces=gold.mesh(home,'Hand-cut windows & lamp glow',lit);
  const snowDecor=winterDecor?.mesh(home,'Cottage winter snow and mat',material);
  if(snowDecor){snowDecor.castShadow=true;snowDecor.receiveShadow=true;}
  function setSeasonLook(season){if(snowDecor)snowDecor.visible=!season||season.name==='winter';}
  shadeSnow(lodgeN,1.21,'38,61,109',.66);
  shadeSnow(fire,.83,'251,153,51',.56);
  shadeSnow(bed,.47,'240,180,102',.25);
  const facing=new V(0,0,1).transformDirection(frame(.12,-.39));
  function update({clock=0,ownerN=ownerBase,ownerFacing=facing,walking=0,pat=0,headWorld,foodVisible=true,foodRemaining=1,ownerMode='inside',ownerTime=0,handFood=false,activity,activityBlend,carryBundle=false}={}){
    renderOwner({clock,ownerN:ownerN??ownerBase,ownerFacing:ownerFacing??facing,walking,pat,headWorld,ownerMode,ownerTime,handFood,activity,activityBlend,carryBundle});
    dinner.visible=!!foodVisible&&foodRemaining>.02;
    dinner.scale.y=.22+.78*Math.max(0,Math.min(1,foodRemaining));
  }
  update();
  return {cabin,bed,fire,food,water,foodBowl,waterBowl,ownerBase,gateS,sleepFacing,at,porchFacing,catSpot,chimney,lodgeN,obstacles,
    update,updateFire:campfire.update,campfire,setSeasonLook,owner:owner.actor,
    taps:{lodgeFaces,windowFaces,pitFrom,litFaces,lodge,bell}};
}

function buildLodge(g,h,snow,warmSeason=false){
  const side=[-1,1];
  // Log sills are sunk at the corners so that the lodge hugs the globe.
  g.box(0x635045,0,-.033,0,1.24,.235,.94);
  g.box(cocoa,0,.337,0,1.175,.58,.86);
  for(let i=0;i<8;i++){
    g.box([oak,0xc86a3a,cedar,0xbf5b33][i%4],0,.11+i*.069,0,1.234+(i%2)*.05,.068,.885);
    if(i%2)for(const s of side)g.box(0xdc8957,s*.58,.109+i*.069,0,.061,.07,.962);
  }
  for(const s of side){
    const z=s*.44;
    g.face(0xa85735,new V(-s*.61,.615,z),new V(s*.61,.615,z),new V(0,1.081,z));
    g.box(cocoa,0,.627,z,1.27,.055,.058);
    for(const x of [-.52,.52])g.box(cocoa,x,.343,z,.047,.56,.049);
  }

  // Soft snow envelope, a gentle roll over the ridge and pillowed
  // overhangs at both eaves. Contrast on the fascia keeps a clean edge.
  const slope=Math.atan2(.54,.74);
  for(const s of side){
    const q=[0,0,-s*slope];
    g.roundBox(0x622e2a,s*.362,.843,0,1.018,.144,1.105,.058,q);
    g.roundBox(0xb74230,s*.363,.862,.547,1.031,.114,.123,.052,q);
    g.roundBox(0xe06839,s*.364,.88,-.55,1.036,.113,.121,.052,q);
    if(warmSeason){
      // Uneven slate courses are built into the exposed roof, beneath the winter cap.
      for(let row=0;row<6;row++)for(let col=0;col<8;col++){
        const u=.105+row*.147,v=(col+.5*(row%2)-3.75)*.143;
        if(Math.abs(v)>.569)continue;
        g.box([0x294651,0x385766,0x2e5360,0x426170][(row*13+col*7)%4],s*u,1.211-u*.73,v,.164,.023,.148,q);
      }
    }
    snow.roundBox(0x87b5ce,s*.384,.933,0,1.026,.173,1.194,.083,q);
    snow.roundBox(pale,s*.376,.985,0,1.091,.206,1.223,.101,q);
    for(let i=0;i<6;i++){
      const a=i*.183-.455, r=.244+.053*Math.sin(i*4.3);
      snow.ball(i%2?pale:0xe7f2f6,s*.747,.735+(i%3)*.017,a,.211,.201+.048*Math.sin(i*4.5),r,q);
    }
    for(let i=0;i<3;i++){
      const a=s*(.58+i*.093);
      snow.ball(pale,a,.993-(.405+i*.093)*.45,.534,.203,.169,.141,q);
    }
    const window=(x,y,z,w,shutters)=>{
      g.box(0x773421,x,y,z,.312*w,.302*w,.043);
      g.box(cream,x,y,z+.024,.274*w,.27*w,.044);
      h.box(0xffbd4b,x,y,z+.053,.24*w,.236*w,.02);
      h.box(0xffdf79,x,y-.056*w,z+.065,.23*w,.107*w,.008);
      g.box(0x824329,x,y,z+.074,.022*w,.24*w,.02);
      g.box(0x824329,x,y,z+.074,.242*w,.023*w,.02);
      g.box(cocoa,x,y-.155*w,z+.044,.345*w,.046*w,.122);
      snow.box(pale,x,y+.156*w,z+.035,.338*w,.033*w,.097);
      if(shutters)for(const v of side)g.box(teal,x+v*.174*w,y,z+.035,.053*w,.24*w,.07);
    };
    if(s===1){
        window(-.372,.381,.445,.89,true);window(.372,.381,.445,.89,true);
        g.barrel(cocoa,0,.904,.492,.303,.082,.303,1,16,[Math.PI*.5,0,0]);
        g.barrel(cream,0,.904,.534,.269,.061,.269,1,16,[Math.PI*.5,0,0]);
        h.barrel(0xffbc45,0,.904,.561,.215,.034,.215,1,16,[Math.PI*.5,0,0]);
        g.box(cocoa,0,.904,.587,.023,.211,.022);g.box(cocoa,0,.904,.587,.211,.023,.022);
      }
    for(const j of [-1,1]){
      g.box(cocoa,s*.635,.38,j*.203,.052,.266,.237);
      h.box(0xffc35a,s*.665,.38,j*.203,.021,.211,.177);
      g.box(cocoa,s*.678,.38,j*.203,.021,.218,.021);
      g.box(cocoa,s*.678,.38,j*.203,.021,.022,.172);
    }
  }
  if(warmSeason)g.roundBox(0x365562,0,1.205,0,.205,.055,1.168,.02);
  snow.roundBox(pale,0,1.225,0,.249,.21,1.216,.104);
  g.box(cocoa,0,.430,.465,.324,.657,.064);
  g.box(teal,0,.425,.499,.282,.625,.06);
  for(let i=0;i<4;i++)g.box(0x28918b,-.101+i*.067,.425,.534,.062,.613,.018);
  h.box(0xffc44b,0,.567,.547,.102,.117,.021);
  g.box(cocoa,0,.567,.562,.015,.117,.02);g.box(cocoa,0,.567,.562,.102,.015,.02);
  g.ball(0xf4ac4e,.10,.388,.551,.041,.041,.046);
  // A broad stoop including a timber extension just for the sleeping kitten.
  g.box(cocoa,.14,.032,.54,1.10,.134,.314);
  for(let i=0;i<5;i++)g.box(i%2?oak:cedar,.14,.115,.418+i*.062,1.09,.034,.06);
  g.box(oak,.321,.037,.748,.354,.084,.139);
  g.box(0xa85e42,.371,-.021,.845,.371,.078,.129);
  for(const e of [-1,1]){
    const x=.248*e;
    g.box(0x613528,x,.43,.61,.055,.606,.047);
    g.box(cream,x,.692,.61,.078,.087,.069);
  }
  g.box(cocoa,0,.742,.566,.539,.071,.308,[.174,0,0]);
  snow.roundBox(pale,0,.778,.566,.563,.090,.346,.055,[.175,0,0]);
  g.box(0x99402c,-.43,1.093,-.178,.214,.475,.213);
  for(const j of [0,1,2])g.box(0xb8684a,-.431,.915+j*.089,-.178,.19,.062,.183);
  g.roundBox(0x7b3023,-.43,1.336,-.178,.289,.107,.293,.036);
  snow.roundBox(pale,-.43,1.387,-.178,.292,.069,.301,.034);
  g.box(0x503631,-.43,1.422,-.178,.146,.012,.15);
}

function buildYard(root,material,lit,g,h,frame,at,obstacles,shadeSnow,RADIUS,snow){
  // Warm unbroken core, apricot bolsters and a darker seam. Keeping the
  // centre quiet prevents high-frequency patterns crossing the dog's fur.
  snow.set(frame(.655,.02).multiply(new T.Matrix4().makeRotationY(-.445)));
  const oval=(r,y,c)=>{
    const ring=(i,lift=y)=>{
      const a=i*turn/28,x=.461*r*Math.cos(a),z=.312*r*Math.sin(a);
      return new V(x,lift-(x*x+z*z)/(2*RADIUS),z);
    };
    return {ring,c};
  };
  const rolls=[oval(.001,.003,0xffe1a3),oval(.48,.003,0xffdfa0),oval(.80,.006,0xffd790),oval(.83,.011,0xf6ac62),oval(.885,.029,0xf9a351),oval(.973,.024,0xdc6338),oval(1,.001,0xa83e2a)];
  for(let j=1;j<rolls.length;j++){
    const a=rolls[j-1],b=rolls[j];
    for(let i=0;i<28;i++)snow.face(b.c,a.ring(i),a.ring(i+1),b.ring(i+1),b.ring(i));
  }
  const anchor=new T.Matrix4();
  const toWorld=(s,u,y)=>new V(0,y,0).applyMatrix4(frame(s,u));
  function fence(points){
    const prev=[];
    for(const [k,[s,u]] of points.entries()){
      const base=at(s,u);
      obstacles.push({base,margin:.06});
      shadeSnow(base,.25,'58,74,99',.30);
      g.set(frame(s,u));
      g.barrel(0x975337,0,.115,0,.087,.264,.087,1,8);
      g.box(0xbd7951,0,.238,0,.078,.049,.082);
      snow.set(frame(s,u)).ball(0xf0f6f7,0,.27,0,.138,.112,.143);
      g.set(anchor);
      for(let j=0;j<2;j++){
        const p=toWorld(s,u,j?.163:.072);
        if(k)g.bar(j?0xb56c4d:oak,prev[j],p,.036,.037);
        prev[j]=p;
      }
      if(k){
        const [os,ou]=points[k-1];
        snow.set(anchor).bar(shade,toWorld(s,u,.189),toWorld(os,ou,.189),.018,.042);
        obstacles.push({base:at((s+os)*.5,(u+ou)*.5),margin:.12});
      }
    }
  }
  // Leave a full-width waiting bay outside the shared path so the
  // companion can step in front into the yard without crossing a rail.
  const waitingBay=RADIUS>LEGACY_RADIUS?.95:0;
  for(const sign of [-1,1]){
    const s=.65+sign*1.29;
    fence([[.65+sign*.83,-2.02],[s-.05*sign,-1.88],[s,-1.54],[s+.025*sign,-1.16],[s,-.74],[s-.03*sign,-.45]]);
    fence([[s-.18*sign,.50+waitingBay],[s-.48*sign,.575+waitingBay],[s-.78*sign,.58+waitingBay]]);
  }
  // One brass welcome lamp on the front gate. Cabin and snow share a warm
  // reflected pool without adding an expensive dynamic light per window.
  const lamp=frame(-.16,.575+waitingBay);g.set(lamp);h.set(lamp);
  g.box(cocoa,0,.321,0,.048,.29,.048);g.box(cocoa,0,.423,0,.112,.027,.11);
  h.barrel(0xffc454,0,.501,0,.092,.132,.092,1.12,6);
  g.barrel(teal,0,.582,0,.173,.068,.173,.31,6);snow.set(lamp).ball(pale,0,.614,0,.098,.044,.098);
  shadeSnow(at(-.16,.575+waitingBay),.38,'255,175,69',.31);
  // Stepping stones arrive to the right of the fire, not through it.
  for(let k=0;k<4;k++){
    const s=.29-.018*k+.02*Math.sin(k*3.6),u=-.801+.148*k;
    g.set(frame(s,u));
    g.ball([0xb29d85,0x9d8b81,0x917b69,0xc4b4a0][k],0,.003,0,.221,.035,.148,[0,k,0]);
  }
  // The breakfast station has a timber windbreak and small sloping hood;
  // don't roof over both bowls or the dog would eat through it.
  g.set(frame(1.26,-.553));
  g.box(cocoa,0,.124,0,.583,.238,.044);
  for(let i=0;i<4;i++)g.box(i%2?oak:cedar,0,.048+.055*i,.025,.586,.047,.02);
  for(const s of [-1,1])g.box(0x784132,s*.279,.133,.027,.046,.282,.08);
  g.box(teal,0,.286,-.033,.667,.049,.281);
  snow.set(frame(1.26,-.553)).roundBox(pale,0,.311,-.033,.692,.076,.301,.037);
  const kibble=new Facets();
  for(const isFood of [true,false]){
    const s=isFood?1.12:1.40;
    g.set(frame(s,-.32));
    shadeSnow(at(s,-.32),.205,'80,54,42',.45);
    g.barrel(isFood?0xa63826:0x336773,0,.048,0,.177,.086,.177,1.24,11);
    g.barrel(isFood?0xf19d4d:0x9bcbcb,0,.095,0,.228,.022,.228,1,11);
    g.barrel(isFood?0x4a291d:0x469dba,0,.107,0,.179,.009,.179,1,11);
    if(!isFood)g.barrel(0xc7fcf9,-.026,.112,-.035,.074,.004,.022,1,6);
    else for(let i=0;i<15;i++){
      const a=2.39996*i, r=.073*Math.sqrt(i/16);
      kibble.chip([0xc08034,0xedaa49,0xa46428][i%3],r*Math.cos(a),.024-.0009*i,r*Math.sin(a),.045,.028,.037,[0,i,0]);
    }
  }
  const supply=kibble.mesh(root,'Morning kibble',material);
  frame(1.12,-.32).decompose(supply.position,supply.quaternion,supply.scale);
  supply.position.addScaledVector(at(1.12,-.32),.107);
  // Chopping stump aligns with the workpiece and the two-handed strike.
  g.set(frame(1.674,-1.0));
  g.barrel(0x734029,0,.071,0,.225,.16,.22,.93,9);
  g.barrel(0xde934c,0,.158,0,.21,.017,.209,.99,9);
  g.barrel(0xf2c47d,0,.168,0,.162,.005,.162,1,9);
  // A split-log stack with contrasting cut ends, tucked behind the kitchen.
  g.set(frame(1.674,-1.245));
  for(let j=0;j<3;j++)for(let i=0;i<3-j;i++){
    const x=(i-1+j*.5)*.114,y=.044+.102*j;
    g.barrel(0x653822,x,y,0,.115,.401,.115,1,7,[Math.PI/2,0,0]);
    g.barrel(0xce8c4e,x,y,.206,.084,.012,.084,1,7,[Math.PI/2,0,0]);
  }
  g.ball(pale,0,.308,0,.271,.077,.49);
  obstacles.push({base:at(1.674,-1.245),margin:.194});
  return supply;
}
