import { snowVisibility } from './snow-visibility.js';
import {createSnowTracks} from './snow-traces.js';
import { keepSnowOrbit } from './snow-orbit-memory.js';
import { twistController } from './snow-twist.js';
import {contactShadows} from './snow-contact.js';
import * as T from 'three';
import { createSnowPerformance } from '../render/snow-performance.js';
import { createRenderer } from '../render/renderer.js';
import { createMaterials, paperState, paperUniforms } from '../render/materials.js';
import { createPost } from '../render/post.js';
import { createLoop } from '../core/loop.js';
import { CONFIG, qualitySettings } from '../core/config.js';
import { state } from '../core/state.js';
import { installYolky } from '../player/yolky-pocket.js';
import { loadRiggedCompanion } from '../player/rigged-companion.js';
import { loadTravellerHorse } from '../player/traveller-horse.js';
import {makeSphereMap,RADIUS as LEGACY_RADIUS} from './sphere-map.js';
import {createAlpineView,ALPINE_DEFAULT_ZOOM,ALPINE_HOME_ZOOM,alpineHomeZoom} from './alpine-lens.js';
import {alpineSeason} from './alpine-season.js';
import {labSeasons,seasonLabProfile,seasonLabWeather,melbourneSeason,calendarProfile,seasonalWeather} from './season-lab.js';
import { paintPlanet,plantPlanet } from './paper-scene.js';
import {snowReactions} from './snow-reactions.js';
import { winterRabbit } from './snow-life.js';
import { createPouncePlanner } from './snow-pounce.js';
import { createSnowAmbience } from './snow-ambience.js';
import {winterWeather,winterWeatherPreset} from './winter-weather.js';
import {createNightOwl,OWL_VIEW} from './night-owl.js';
import * as wolves from './wolf-visit.js';
import {skyMoment,skyMomentLabel} from './sky-preview.js';
import {cruxView,galacticView} from './melbourne-sky.js';
import {worldRhythm} from './world-rhythm.js';
import {darkness} from './sky-clock.js';
import {makeSnowProbe} from './snow-probe.js';
import {planInspection} from './snow-inspection.js';
import { createSnowDay } from './snow-day.js';
import { createDetourPlanner } from './snow-roam.js';
import {createWildlifeAttention} from './wildlife-attention.js';
import {alpinePollinators} from './alpine-pollinators.js';

const UP=new T.Vector3(0,1,0), X=new T.Vector3(1,0,0);
const TMP=new T.Vector3(), FWD=new T.Vector3(), RIGHT=new T.Vector3();
const basis=new T.Matrix4(), q=new T.Quaternion(), dq=new T.Quaternion();

export async function openApprovedPlanet({quality,proof,chartOverride,alpine=false}){
 const base=import.meta.env.BASE_URL;
 const entryParams=new URLSearchParams(location.search);
 const seasonPreview=entryParams.get('preview')==='1'||!!proof;
 const calendar=alpine&&entryParams.get('climate')==='melbourne';
 // Availability of seasonal assets is separate from permission to change
 // a preview date. The installed wallpaper keeps its real household store.
 const seasonalArt=calendar||seasonPreview;
 const entrySeason=entryParams.get('review')?.startsWith('season-')?entryParams.get('review').slice(7):entryParams.get('seasonLab')==='1'?'summer':null;
 let seasonLab=null;
 const chart=chartOverride??await import(/* @vite-ignore */ new URL(base+'map-review/map.mjs',document.baseURI).href);
 const approved=chart.audit();
 if(!approved.ok)throw Error('Approved map no longer passes its connection checks');
 const [atlasModule,sceneryModule,villageModule,faunaModule,bearModule,travellerModule,bake]=alpine?await Promise.all([
   import('./alpine-atlas.js'),import('./alpine-terrain-render.js'),import('./alpine-village.js'),import('./alpine-fauna.js'),
   import('./alpine-bears.js'),import('./alpine-traveller.js'),
   chartOverride?null:fetch(new URL(base+'alpine/terrain-v1.bin',document.baseURI)).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null)
 ]):[];
 const map=alpine?atlasModule.makeAlpineAtlas(chart):makeSphereMap(chart),RADIUS=map.radius??LEGACY_RADIUS;
 const canvas=document.getElementById('atlas');
 document.getElementById('hint')?.remove();
 canvas.style.cursor='grab';
 const scene=new T.Scene();scene.background=new T.Color('#090b12');
 const {renderer,setSize}=createRenderer({canvas,quality});
 const perf=createSnowPerformance({renderer,quality});
 window.__snowPerf=()=>perf.snapshot();
 const materials=createMaterials({quality,preloadPaper:false});
 // Winter draws its own instanced landmarks, not the archived autumn tile pack.
 paperUniforms.uPaperHero2.value.y=0;
 let globe,scenery,village;
 if(alpine){
   const villageSites=villageModule.villageSites(map);
   const stops=travellerModule.travellerReserve(map);
   scenery=sceneryModule.createAlpineTerrain(scene,map,{bake,lab:seasonalArt,sites:villageSites,exclude:(n,r)=>map.metres(n,map.nodes.home.n)<2.65+r||stops(n,r)});
   village=villageModule.createAlpineVillage(scene,map,{seasonPreview:seasonalArt});
   // Legacy helpers use "globe" as the identity of a surface hit. The new
   // renderer additionally supplies the exact meshes of each visible sector.
   globe=scenery.groundMeshes[0];
 }else{
   const terrainTex=paintPlanet(map);
   const geo=new T.SphereGeometry(RADIUS,152,96).rotateY(-Math.PI*.5),p=geo.attributes.position;
   for(let i=0;i<p.count;i++){
     TMP.fromBufferAttribute(p,i).normalize().multiplyScalar(RADIUS+map.height(TMP));
     p.setXYZ(i,TMP.x,TMP.y,TMP.z);
   }
   geo.computeVertexNormals();
   const skin=new T.MeshStandardMaterial({map:terrainTex,roughness:1});
   skin.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*vec3(.047,.064,.098);\n#include <opaque_fragment>');};
   globe=new T.Mesh(geo,skin);globe.receiveShadow=true;scene.add(globe);
 }
 const landscape=plantPlanet(scene,map,{alpine,seasonPreview:seasonalArt});
 const ownerAttention=alpine?createWildlifeAttention(RADIUS):null,ownerAttentionN=new T.Vector3();
 if(ownerAttention)landscape.home.owner.userData.wildlifeAttention=ownerAttention;
 if(scenery){
   const prior=landscape.obstacleClearance;
   landscape.obstacleClearance=n=>Math.min(prior(n),scenery.obstacleClearance?.(n)??Infinity,village.clearance(n));
 }
 const fauna=alpine?faunaModule.createAlpineFauna(scene,map,landscape,scenery):null;
 const pollinators=alpine?alpinePollinators(scene,map,landscape.home):null;
 const bears=alpine?bearModule.createAlpineBears(scene,map,landscape):null;

 const householdStorage=!entryParams.has('preview')&&(entryParams.get('native')!=='1'||entryParams.get('keepOrbit')==='1');
 let travellerStore=null,travellerClock=null;
 if(alpine&&!proof&&householdStorage)try{travellerStore=globalThis.localStorage;}catch{}
 const planner=createDetourPlanner(map,spot=>Math.min(landscape.obstacleClearance(spot),ambience.wildlife?.clearance?.(spot)??Infinity));
 const hemi=new T.HemisphereLight('#f0f5ff','#d4e2e8',1.29);scene.add(hemi);
 const key=new T.DirectionalLight('#fff1db',2.13);key.position.set(-7,12,11);key.castShadow=true;
 const S=CONFIG.lights.shadow, Q=qualitySettings(quality), E=map.envelope??RADIUS+2.1;
 const sc=key.shadow.camera;
 sc.left=-E;sc.right=E;sc.top=E;sc.bottom=-E;sc.near=1;sc.far=alpine?4.6*RADIUS:33;sc.updateProjectionMatrix();
 key.shadow.mapSize.set(Q.shadowMapSize,Q.shadowMapSize);
 key.shadow.radius=paperState.pcss?E*2:1;
 key.shadow.bias=paperState.pcss?S.lightSize:-.00035;
 key.shadow.normalBias=S.normalBias;
 // No 20/30Hz depth pass: one cached map from the actual lodge, land,
 // and 309 conifers. Never cache a moving dog mid-stride. The compatible
 // fallback remains free of shadow textures.
 if(quality==='snowWall'){
   renderer.shadowMap.enabled=true;
   renderer.shadowMap.type=T.PCFShadowMap;
   renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
   key.shadow.mapSize.set(1024,1024);
   key.shadow.bias=-.00021;key.shadow.normalBias=.010;
   key.shadow.radius=1.52;key.shadow.intensity=.80;
   globe.castShadow=true;
 }else if(quality==='snowHD'){
   globe.castShadow=true;
   key.shadow.intensity=.79;
   landscape.home.owner.traverse(o=>{if(o.isMesh)o.castShadow=true;});
 }
 scene.add(key,key.target);
 const fill=new T.DirectionalLight('#c6ddff',.94);fill.position.set(6,-11,-8);scene.add(fill);
 const camera=new T.PerspectiveCamera(38,1,.08,alpine?280:100);
 const alpineView=alpine?createAlpineView(camera,map,q):null;
 const ambience=createSnowAmbience(scene,quality,{map,landscape,camera,key,hemi,fill,renderer});let air;
 if(proof)window.__snowMoonDate=ms=>ambience.moon?.setProofDate(ms);
 const post=createPost({renderer,scene,camera,quality});post.planet=true;
 const tracks=createSnowTracks(scene,map,RADIUS),trailFriend=new T.Vector3();
 const direct=quality==='snowSafe'||quality==='snowWall';
 if(direct){scene.background=new T.Color('#101923');renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;}
 // V16: approach along the river, with the bridge leading back to the hearth.
 // Static initial pose only. Never re-aim when sleeping, waking or resuming.
 const cottageView=new T.Quaternion().setFromRotationMatrix(
   new T.Matrix4().lookAt(map.toN(alpine?[1,25]:[-1,19]),new T.Vector3(),UP)
 ).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-Math.PI/18));
 q.copy(cottageView);
 const origin=new T.Vector3(), centreNormal=new T.Vector3();
 const zoom={value:alpine?ALPINE_HOME_ZOOM:1};
 let framing=0,reviewScale=1,yaw=0,pitch=0;
 const actor=new T.Group(), rig=new T.Group();actor.name='Yolky route actor';actor.add(rig);scene.add(actor);
 let speed=0,strideSpeed=0,paceClock=0,detour=null,detourD=0,detourCount=0,detourHold=0,meanDist=0,lastDetour=null,pendingPick=null;
 const dogRig={group:actor,rig,get position(){return actor.position;},get speed(){return strideSpeed;}};
 const [yolky,friendModelFactory,horseFactory]=await Promise.all([
   installYolky(dogRig,{},base,camera,proof),
   alpine?loadRiggedCompanion(base).catch(error=>{
     // A damaged or unsupported model should not black out the wallpaper.
     // Proof rejects this fallback for normal builds through companionModel().
     console.warn('Using companion fallback',error);return null;
   }):null,
   alpine?loadTravellerHorse(base).catch(error=>{
     console.warn('Using traveller horse fallback',error);return null;
   }):null
 ]);
 const traveller=alpine?travellerModule.createAlpineTraveller(scene,map,{store:travellerStore,horseFactory}):null;
 const height=yolky.height;
 const shadows=direct?contactShadows(scene,key,actor,landscape.home.owner):null;
 if(quality==='snowWall')actor.traverse(o=>{if(o.isMesh)o.castShadow=false;});
 const n=new T.Vector3(), walkFacing=new T.Vector3(), face=new T.Vector3(), targetRot=new T.Quaternion();
 const routeQueue=[];
 let path=map.loop,s=.51,dir=1,paused=false,greet=false,started=false,elapsed=0,clock=0;
 let rabbitT=99,rabbitPhase='none',autoRabbit=false,rabbits=0;
 let wasSleeping=false;
 const rabbit=winterRabbit();scene.add(rabbit.root);
 const wolf=wolves.createWolfVisit(scene,map,alpine?landscape:undefined),snowProbe=makeSnowProbe(scene,map);
 const owl=createNightOwl(scene,map,alpine?landscape:undefined);
 const reactions=snowReactions({scene,canvas,globe,map,landscape,ambience,rabbit,wolf,
   groundMeshes:scenery?.groundMeshes,waterMeshes:scenery?.waterMeshes,village,scenery,bears,fauna,traveller,owl,
   onDoor:()=>day.knockDoor(),onBell:queueBellRecall});
 let lastSnowProbe=-Infinity,inspection=null,invitation=null,bellPending=false;
 let speedAtGreeting=0,action='home',lastBridge=0,rests=0;
 const cameraDot=new T.Vector3(), hit=new T.Vector3(), dogP=new T.Vector3(), screen=new T.Vector3(), ptr=new T.Vector2();
 const mouseRay=new T.Raycaster();
 const planetBody=new T.Sphere(origin,RADIUS-.025);
 const rayA=new T.Ray(),occ=new T.Vector3();
 function basisOn(up,fwd){
  RIGHT.crossVectors(up,fwd).normalize();
  FWD.crossVectors(RIGHT,up).normalize();
  return targetRot.setFromRotationMatrix(basis.makeBasis(RIGHT,up,FWD));
 }
 const pos=new T.Vector3(), trialN=new T.Vector3(), trialFace=new T.Vector3();
  const pouncePlanner=createPouncePlanner(map,spot=>Math.min(landscape.obstacleClearance(spot),ambience.wildlife?.clearance?.(spot)??Infinity));
 let activePounce=null,lastPounce=null,pounceCount=0,sidePounces=0,pendingGreeting=false;
 const distance=yolky.pounceDistance(yolky.pounceDuration);
 const entryReview=new URLSearchParams(location.search).get('review')||'';
 const weatherKeys=new Set(['clear','light','heavy','flurry','auto']);
 const review=/^(weather|season)-/.test(entryReview)?'':entryReview;
 let weatherMode=entryReview.startsWith('weather-')&&weatherKeys.has(entryReview.slice(8))?entryReview.slice(8):'auto';
 let weatherSample=-Infinity;const weather={};
  let nightShow=false,owlShow=false,wolfShow=false,wolfFrame=null,bearFrame=null,skyDemo=null,skyBadge=null;
  const day=createSnowDay({map,landscape,ambience,yolky,planner,pouncePlanner,pounceDistance:distance,review,proof,village,friendModelFactory,
    wallpaper:quality==='snowWall'&&householdStorage,seasonPreview,trees:scenery?.trees});
  const trialDog=new T.Vector3(),faunaSun=new T.Vector3();
  // Chord test on unit normals; conservative for any pair of body headings.
  // Never prevent a step that increases existing clearance.
  const dogGap2=(.755/RADIUS)**2;
  const humanGap2=(.49/RADIUS)**2;
  function dogBlocks(next){
    if(traveller){
      const d=traveller.clearance(next);
      if(d<.11&&d<traveller.clearance(n)-.001)return true;
    }
    if(village)for(const h of village.households){
      if(h.index<0||h.action==='knocking')continue;
      const d=h.actorN.distanceToSquared(next);
      if(d<humanGap2&&d<h.actorN.distanceToSquared(n)-1e-9)return true;
    }
    const f=day.friendFrame;
    if(!f?.visible||!f.n)return false;
    const at=path===map.loop?map.wrappedDelta(s,0):Infinity;
    const lip=alpine?-2.43:-2.35,inner=alpine?-2.22:-2.23;
    const porchClear=alpine&&f.phase==='bell-wait'&&f.lane>.78;
    if(!inspection&&!f.away&&!porchClear&&dir>0&&at>=lip&&at<=inner&&f.lane>-.82&&(alpine||f.s<-1.09)&&f.n.distanceToSquared(n)<.09)return true;
    const after=f.n.distanceToSquared(next);
    return after<dogGap2&&after<n.distanceToSquared(f.n)-1e-9;
  }
 function beginPounce(kind){
  if(activePounce||detour||greet||paused||path!==map.loop||dir<0)return false;
  const course=pouncePlanner.plan(s,distance,kind);
   if(!course)return false;
   if(day.friendFrame?.visible)for(let i=0;i<=8;i++){
     const d=distance*i/8;
     if(kind==='rabbit')map.loop.read(s+d,trialDog);
     else pouncePlanner.poseAt(course,d,trialDog,pos,walkFacing);
     if(dogBlocks(trialDog))return false;
   }
  activePounce={course,time:0,phase:'orient',launch:kind==='rabbit'?0:.27,journey:0};
  lastPounce={kind,start:s,distance,heading:course.headingAngle,minWater:course.minWater,minProp:course.minProp,finished:false};
  speed=strideSpeed=0;autoRabbit=false;rabbit.root.visible=false;rabbitPhase='none';
  action=kind==='rabbit'?'rabbit-pounce':'side-pounce';
  pounceCount++;if(kind!=='rabbit')sidePounces++;
  yolky.startPounce();return true;
 }
 function drivePounce(dt){
  const p=activePounce, r=p.course;
  p.time+=dt;const t=Math.max(0,p.time-p.launch);
  const prev=trialFace.copy(actor.position);
  const clipTime=Math.min(t,yolky.pounceDuration);
  const jump=yolky.pounceDistance(clipTime);
  const finished=clipTime>=yolky.pounceDuration;
  const rest=.66;
  if(!finished||t<yolky.pounceDuration+rest){
    p.phase=p.time<p.launch?'orient':!finished?'clip':'land';
    if(r.kind==='rabbit')map.trailBed(map.loop,s=map.loop.trim(r.s+jump),n,pos,walkFacing);
    else {pouncePlanner.poseAt(r,jump,n,pos,walkFacing);s=map.loop.trim(r.s+jump*Math.cos(r.headingAngle));}
    actor.position.copy(pos);actor.quaternion.rotateTowards(basisOn(n,walkFacing),dt*6.6);
    speed=strideSpeed=0;
    const startBlend=T.MathUtils.smoothstep(t,0,.14),landBlend=1-T.MathUtils.smoothstep(t,yolky.pounceDuration,yolky.pounceDuration+.16);
    yolky.seekPounce(clipTime,startBlend*landBlend);
    yolky.update(dt);
    if(finished)yolky.shakeAfterPounce(Math.max(0,t-yolky.pounceDuration-.10));
  } else {
    yolky.stopPounce();
    if(r.returns){
      p.phase='return';
      p.journey=Math.min(1,p.journey+dt*yolky.walkingSpeed/Math.max(.42,r.returnLength));
      pouncePlanner.returning(r,p.journey,n,pos,walkFacing);
      actor.position.copy(pos);actor.quaternion.rotateTowards(basisOn(n,walkFacing),dt*5.5);
      const wrapped=(r.returnEnd-s+map.loop.length)%map.loop.length;
      s=map.loop.trim(s+wrapped*Math.min(1,dt*3));
      strideSpeed=prev.distanceTo(actor.position)/dt;speed=strideSpeed;
      yolky.update(dt);
      if(p.journey<1){meanDist+=prev.distanceTo(actor.position);return;}
    }
    activePounce=null;lastPounce.finished=true;s=r.returnEnd;
    strideSpeed=speed=0;action='roam';locate(false,dt);
    if(pendingGreeting){pendingGreeting=false;askGreeting();}
  }
  meanDist+=prev.distanceTo(actor.position);
 }

 function watchRabbit(dt){
  rabbitT=Math.min(2.10,rabbitT+dt);speed=0;strideSpeed=0;
  locate(false,dt);yolky.update(dt);
  const exit=T.MathUtils.smoothstep(rabbitT,1.26,2.02),emerge=T.MathUtils.smoothstep(rabbitT,0,.4);
  rabbitPhase=rabbitT<2.02?'watch':'settle';
  rabbit.root.visible=rabbitT<2.02;
  if(rabbit.root.visible){
   rabbit.hop(map,s+.44+.22*exit,.53*(1-emerge)-.70*exit,rabbitT,.83);
   rabbit.root.scale.multiplyScalar(Math.min(1,emerge*2.5+.55)*(1-.99*T.MathUtils.smoothstep(rabbitT,1.78,2.02)));
   const toHare=trialFace.copy(rabbit.root.position).sub(actor.position).normalize();
   const yaw=Math.atan2(toHare.dot(RIGHT),toHare.dot(FWD));
   yolky.lookAtHare(yaw,T.MathUtils.smoothstep(rabbitT,0,.16)*(1-T.MathUtils.smoothstep(rabbitT,1.65,2.02)));
  }
 }

 function locate(force=false,dt=0){
   if(detour)planner.read(detour,detourD,n,pos,walkFacing);
   else {
     map.trailBed(path,s,n,pos,walkFacing);
     if(path===map.loop&&Math.abs(day.cmd.lane)>.00001){
       day.at(s,day.cmd.lane,n);
       pos.copy(n).multiplyScalar(RADIUS+map.height(n));
     }
   }
   actor.position.copy(pos);
   if(dir<0)walkFacing.negate();
   const target=greet?camera.position:activePounce||autoRabbit||routeQueue.length||detour?null:day.cmd.target;
   if(target){
    face.copy(target);face.addScaledVector(n,-face.dot(n));
    if(face.lengthSq()>.00001)face.normalize();else face.copy(walkFacing);
   }else face.copy(walkFacing);
   const dest=basisOn(n,face);
   if(force)actor.quaternion.copy(dest);else actor.quaternion.rotateTowards(dest,dt*(greet?11:5.1));
   return actor.quaternion.angleTo(dest);
 }
 function beginHare(){
   reactions.endHare();
   rabbitT=0;speed=strideSpeed=0;yolky.cueHare();autoRabbit=true;rabbits++;action='rabbit';
 }
 function investigate(dt){
   const excursion=inspection;
   const facing=face.copy(excursion.aim).addScaledVector(n,-excursion.aim.dot(n)).normalize();
   const dest=basisOn(n,facing);
   actor.quaternion.rotateTowards(dest,dt*5.8);
   const d=excursion.distance,before=excursion.phase;
   const left=before==='snow-return'?d:excursion.gap-.32;
   const pace=T.MathUtils.lerp(yolky.walkingSpeed,yolky.trottingSpeed*.87,T.MathUtils.smoothstep(left,.09,.38));
   const mood=excursion.advance(dt,n,actor.quaternion.angleTo(dest)<.27,pace);
   if(excursion.distance!==d)actor.position.copy(n).multiplyScalar(RADIUS+map.height(n));
   speed=0;strideSpeed=dt?Math.abs(excursion.distance-d)/dt:0;
   meanDist+=Math.abs(excursion.distance-d);
   action=excursion.phase;
   if(before!==action&&action==='snow-inspect')day.noteSnowInspection();
   day.inspectPose(n,mood);yolky.update(dt,mood);
   if(action==='done'){inspection=null;action=day.step;strideSpeed=0;}
 }
 function lifeStep(dt){
  if(inspection){if(!paused)investigate(dt);return;}
  if(invitation){
    if(clock>invitation.until)invitation=null;
    else if(!greet&&!yolky.greeting&&!activePounce&&!autoRabbit&&!paused&&day.interruptible){
      if(day.sleeping||day.step==='window-watch')day.startWake();
      else{
        const spot=invitation.spot;invitation=null;
        const onDeck=path===map.loop&&Math.abs(map.wrappedDelta(s,map.bridge))<map.span+.08;
        if(!onDeck)inspection=planInspection(map,n,spot,
          v=>Math.min(landscape.obstacleClearance(v),ambience.wildlife?.clearance?.(v)??Infinity,traveller?.clearance(v)??Infinity),dogBlocks);
        if(inspection){investigate(dt);return;}
      }
    }
  }
  if(activePounce){drivePounce(dt);if(!activePounce)day.finishSignal(true);return;}
  if(autoRabbit){
    if(reactions.fleeing){
      // A tap short-circuits this encounter only. Preserve the original V9
      // passive state machine and never manufacture a chase on touch.
      speed=strideSpeed=0;locate(false,dt);yolky.update(dt);
      rabbitPhase='flee';
      if(reactions.hare(clock+dt)){
        rabbitT=2.10;autoRabbit=false;rabbitPhase='none';day.finishSignal();
      }
      return;
    }
    watchRabbit(dt);
    if(rabbitT>=2.10){autoRabbit=false;rabbitPhase='none';if(bellPending||!beginPounce('rabbit'))day.finishSignal();}
    return;
  }
  if(!paused&&!greet&&!yolky.greeting){
    if(bellPending&&!detour&&day.interruptible&&day.callYolkyHome(path,n)){
      bellPending=false;pendingPick=null;pendingGreeting=false;routeQueue.length=0;
    }else if(!bellPending&&pendingGreeting&&day.interruptible){
      pendingGreeting=false;askGreeting();
    }else if(!bellPending&&pendingPick&&!detour&&day.interruptible&&!day.sleeping){
      const pick=pendingPick;pendingPick=null;navigate(pick.n,pick.curious);
    }
  }
  const manual=!!routeQueue.length,active=!greet&&!paused&&!yolky.greeting;
  const previous=trialFace.copy(actor.position);
  let speedTarget=0,left=Infinity,mood=null;
  if(active){
    paceClock+=dt;
    if(manual){
      const leg=routeQueue[0];
      left=path!==leg.path?0:path.isLoop?Math.abs(map.wrappedDelta(leg.to,s)):Math.abs(leg.to-s);
      speedTarget=leg.inspect?yolky.walkingSpeed:left>.22?yolky.trottingSpeed:yolky.walkingSpeed;
    }else if(detour){
      action='sniff';detourHold=Math.max(0,detourHold-dt);
      speedTarget=detourHold?0:yolky.walkingSpeed;
      if(detourHold)mood={bow:.84*T.MathUtils.smoothstep(detourHold,0,.44)*T.MathUtils.smoothstep(2.1-detourHold,0,.54)};
    }else{
      const cmd=day.tick(dt,s,n,path);path=cmd.route??path;s=cmd.s;dir=cmd.dir;speedTarget=cmd.pace;
      mood=cmd.mood;action=day.step;
      if(cmd.signal==='rabbit'){beginHare();return;}
      if(cmd.signal==='snow-edge'){if(!beginPounce('snow-edge'))day.finishSignal();return;}
      if(cmd.signal==='scent'){
        detour=day.detour;detourD=detourHold=0;lastDetour=detour;detourCount++;
      }
      if(day.currentTarget!==null)left=Math.abs(path.isLoop?map.wrappedDelta(day.currentTarget,s):day.currentTarget-s);
      if(action==='sleep'&&!wasSleeping)rests++;
      wasSleeping=action==='sleep';
    }
    // Turning in place on a narrow trail looks much less like reversing than
    // sliding the character along the old facing while the mesh catches up.
    if(!detour&&speedTarget){
      map.trailBed(path,s,trialN,pos,walkFacing);
      const aligned=FWD.set(0,0,1).applyQuaternion(actor.quaternion).dot(walkFacing)*dir;
      speedTarget*=T.MathUtils.smoothstep(aligned,.36,.91);
    }
    const delta=speedTarget-speed;
    speed+=T.MathUtils.clamp(delta,-dt*2.7,dt*1.98);
    if(speedTarget===0&&!detour)speed=0;
    let travel=Math.min(left,speed*dt);
    if(travel>0&&day.friendFrame?.visible){
      if(detour)planner.read(detour,Math.min(detour.length,detourD+travel),trialDog,pos,walkFacing);
      else if(path===map.loop)day.at(path.trim(s+dir*travel),day.cmd.lane,trialDog);
      else path.read(path.trim(s+dir*travel),trialDog);
      if(dogBlocks(trialDog)){speed=0;travel=0;}
    }
    if(detour){
      const last=detourD;detourD=Math.min(detour.length,detourD+travel);
      if(last<detour.length*.56&&detourD>=detour.length*.56)detourHold=2.1;
      s=map.loop.trim(detour.s+detourD/detour.length*detour.along);
      if(detourD>=detour.length){s=detour.end;detour=null;day.finishSignal();}
    }else if(manual){
      const leg=routeQueue[0];
      if(left<=travel+.00001){
       s=leg.to;routeQueue.shift();
       if(routeQueue.length){const follow=routeQueue[0];if(follow.path!==path){path=follow.path;s=path===map.branch?0:map.junction;}dir=follow.dir;}
       else{action='arrived';speed=0;if(leg.inspect)day.inspectSnow(leg.inspect);else day.returnHome();}
      }else s=path.trim(s+dir*travel);
    }else if(travel>0)s=path.trim(s+dir*travel);
  }
  const remaining=locate(false,dt);
  const moved=previous.distanceTo(actor.position);
  strideSpeed=dt>0?moved/dt:0;meanDist+=moved;
  if(greet){
   elapsed+=dt;
   if(!started&&(remaining<.62||elapsed>.19))started=yolky.beginGreeting();
   else if(started&&!yolky.greeting){greet=false;action=paused?'paused':day.step;}
  }
  if(!active&&!greet&&day.sleeping)mood=day.cmd.mood;
  yolky.update(dt,mood);
 }
 const getTravellerSecond=()=>travellerClock?travellerClock.at+(clock-travellerClock.clock):undefined;
 const seasonSecond=()=>seasonLab?seasonLab.second+clock-seasonLab.start:undefined;
 function syncFauna(dt){
  fauna?.update(dt,{seconds:day.wallSeconds,weather,dark:day.dark,season:season.lab?season:null,sun:faunaSun.copy(key.position).normalize(),camera,dogN:n,
    friendN:day.friendFrame?.visible?day.friendFrame.n:null,people:village?.people,owner:landscape.home.owner,pack:wolfFrame?.pack});
  pollinators?.update(seasonSecond()??day.wallSeconds,{season,camera,sun:faunaSun,dogN:n});
 }
 function drive(dt){
  if(traveller){
    const wall=day.wallSeconds;
    const seconds=getTravellerSecond()??(seasonLab?wall:(day.rhythm.second??Math.floor(wall))+(wall%1));
    const comp=day.friendFrame,bridge=path===map.loop&&Math.abs(map.wrappedDelta(s,map.bridge))<map.span+.14;
    traveller.update(dt,{seconds,weather,camera,noCampFire:!travellerClock&&season.lab&&season.name==='summer',dogN:n,friendN:comp?.n,people:village?.people,
      owner:landscape.home.owner,bridgeOccupied:bridge||!!comp?.visible&&map.metres(comp.n,map.nodes.bridge.n)<map.span+.12});
    day.observeTraveler?.(traveller.frame??null);
  }
  const bearHold=!!bearFrame?.barking&&!paused&&!greet&&!yolky.greeting&&!activePounce&&!inspection;
  if(!paused)day.worldStep(dt,greet||!!yolky.greeting||bearHold,n,s,!!inspection||!!invitation||!!routeQueue.length||!!detour||!!activePounce||autoRabbit,bearHold);
  if(bearHold){
    speed=strideSpeed=0;
    yolky.update(dt,{lift:.24+.44*bearFrame.barkBeat});
  }else lifeStep(dt);
  clock+=dt;
  day.afterPose(clock,greet||paused);
  if(village){
    const comp=day.friendFrame;
    const onBridge=path===map.loop&&Math.abs(map.wrappedDelta(s,map.bridge))<map.span+.14;
    const friendOnBridge=comp?.visible&&map.metres(comp.n,map.nodes.bridge.n)<map.span+.12;
    village.update(dt,{seconds:day.wallSeconds,civilHour:day.rhythm.hour,dark:day.dark,weather,dogN:n,friendN:comp?.n,camera,
      bridgeOccupied:onBridge||friendOnBridge});
  }
  owl.update(day.wallSeconds,dt,{dark:nightShow?1:day.dark,preview:owlShow});
  wolfFrame=wolf.update(day.wallSeconds,dt,{dark:nightShow?1:day.dark,preview:wolfShow,sunDirection:key.position});
  syncFauna(dt);
  day.observeWildlife(fauna?.sighting,n,paused||greet||!!yolky.greeting||bearHold||!!inspection||!!invitation||!!routeQueue.length||!!detour||!!activePounce||autoRabbit);
  if(ownerAttention){
    const owner=landscape.home.owner;
    ownerAttention.notice(fauna?.humanSighting,ownerAttentionN.copy(owner.position).normalize(),clock,
      paused||!owner.visible||owner.userData.inDoorway||!!owner.userData.chore);
  }
  bearFrame=bears?.update(dt,{seconds:day.wallSeconds,weather,dark:day.dark,camera,dogN:n,
    friendN:day.friendFrame?.visible?day.friendFrame.n:null});
  if(bearFrame?.barking&&!greet&&!paused&&!inspection){
    yolky.bearBark(bearFrame.focus,bearFrame.barkBeat,clock);
    day.bearBark(bearFrame.focus,bearFrame.barkBeat);
  }
  day.observeWolf(wolfFrame??wolf.state(),wolfShow);
  const ward=day.wardHelp();if(ward)wolf.shoo(ward);
  snowProbe.update(clock);
  if(quality==='snowWall'){
    if(strideSpeed>.09&&!activePounce&&!autoRabbit)tracks.sample(0,actor.position,day.wallSeconds,{allowed:path!==map.loop||map.deckAt(s)<.025});
    const guest=day.friendFrame;if(guest?.visible&&guest.n)tracks.sample(1,trailFriend.copy(guest.n).multiplyScalar(RADIUS+map.height(guest.n)),day.wallSeconds,{small:true,allowed:map.deckAt(guest.s)<.025});
    tracks.tick(day.wallSeconds);
  }
  landscape.update(dt,n,day.fireLevel);reactions.update(clock);materials.update(dt);
  state.time=clock;state.frame++;
  if(path===map.loop&&Math.abs(map.wrappedDelta(s,map.bridge))<map.span*.77)lastBridge++;
 }
 const travellerScenes={'traveller-home':'home','traveller-camp':'camp','traveller-camp-setup':'camp-setup','traveller-camp-tend':'camp-tend','traveller-camp-pack':'camp-pack'};
 function prime(kind){
   reactions.endHare();reactions.resetFires();tracks.reset();snowProbe.reset();lastSnowProbe=-Infinity;
   zoom.value=alpine?(kind?ALPINE_DEFAULT_ZOOM:alpineHomeZoom(camera.aspect)):1;
   traveller?.reset();travellerClock=null;ownerAttention?.reset();
   bears?.clearReview?.();bearFrame=null;
   if(kind==='shore-visit')bears?.review();
   skyDemo=skyMoment(kind);
   syncSkyPreview();
   owlShow=kind==='night';
   wolfShow=['wolf','pack-den','wolf-hare','wolf-deer'].includes(kind)?kind:false;nightShow=owlShow||!!wolfShow;
   if(owlShow)owl.resetPreview?.();if(wolfShow)wolf.resetPreview?.();
   if(activePounce){activePounce=null;yolky.stopPounce();}
   inspection=invitation=null;bellPending=false;
   pendingGreeting=autoRabbit=greet=started=paused=false;
   routeQueue.length=0;detour=pendingPick=null;detourHold=speed=strideSpeed=0;
   rabbit.root.visible=false;rabbitPhase='none';path=map.loop;dir=1;
   s=day.reset(nightShow?'sleep':kind);path=day.cmd.route??map.loop;path.read(s,n);
   day.tick(0,s,n,path);action=day.step;locate(true);
   yolky.update(0,day.cmd.mood);day.afterPose(clock);
   if((landscape.home.fireLevel??1)!==day.fireLevel){landscape.home.fireLevel=day.fireLevel;landscape.home.updateFire(clock,day.fireLevel);}
   // Only an explicit scene-review URL gets a different initial angle.
   // There is never an automatic zoom or camera chase during playback.
   const focus=day.review&&day.currentTarget!==null?day.currentTarget:null;
   const pounceReview=day.review==='pounce';
   reviewScale=nightShow?1.08:pounceReview?1.38:1;
   nightRhythm.second=nightShow?skyMoment('sky-tonight').second:undefined;
   owl.update(day.wallSeconds,0,{dark:nightShow?1:day.dark,preview:owlShow});
   wolfFrame=wolf.update(day.wallSeconds,0,{dark:nightShow?1:day.dark,preview:wolfShow,sunDirection:key.position});day.observeWolf(wolfFrame??wolf.state(),wolfShow);
   day.updateCompanionPose(n,s);
   if(nightShow){
     const view=!wolfShow?OWL_VIEW:wolfShow==='wolf'?wolves.WOLF_VIEW:wolfShow==='pack-den'?wolves.DEN_VIEW: wolves.HUNT_VIEW;
     const look=wolfShow&&wolf.reviewView?wolf.reviewView(wolfShow):map.toN(view??wolves.WOLF_VIEW);
     const viewUp=alpine&&wolfShow==='pack-den'?new T.Vector3(0,-1,0):UP;
     q.setFromRotationMatrix(new T.Matrix4().lookAt(look,origin,viewUp));
   }
   else if(focus!==null&&focus>2){
     const centre=map.loop.read(focus-(pounceReview?.59:.53),trialN).clone();
     centre.y-=pounceReview?.19:.43;centre.normalize();
     q.setFromRotationMatrix(new T.Matrix4().lookAt(centre,origin,UP));
   }else q.copy(cottageView);
   if(alpine&&kind==='alpine-overview'){
     zoom.value=0;q.setFromRotationMatrix(new T.Matrix4().lookAt(map.toN([16,30]),origin,UP));
   }
   if(bears&&kind==='forest-bears'){
     const [lon,lat]=bears.review();zoom.value=.73;
     q.setFromRotationMatrix(new T.Matrix4().lookAt(map.toN([lon,lat+4]),origin,UP));
   }
   const demo=Object.hasOwn(travellerScenes,kind)?travellerScenes[kind]:proof&&kind==='traveller-road'?'road':null;
   if(alpine&&kind==='chores'){
     const block=landscape.home.at(1.04,-.66,new T.Vector3());
     zoom.value=.84;q.setFromRotationMatrix(new T.Matrix4().lookAt(block,origin,UP));
   }
   if(traveller&&demo){
     travellerClock={at:traveller.proofSeconds(demo,Date.now()/1000),clock};
     updateWeather();
     traveller.update(0,{seconds:travellerClock.at,weather,camera,dogN:n,friendN:day.friendFrame?.n});
     const look=traveller.look?.()??traveller.location;
     const coordinates=Array.isArray(look)?look:demo==='home'?map.chart.ll(map.nodes.home.n.toArray()):[105,-6];
     const focus=map.toN(coordinates);
     if(demo==='home'){
       const wagon=traveller.state().cartN;
       if(wagon?.length===3)focus.lerp(new T.Vector3(...wagon),.32).normalize();
     }
     zoom.value=demo==='home'?.60:.70;
     q.setFromRotationMatrix(new T.Matrix4().lookAt(focus,origin,UP));
   }
   if(skyDemo){
     zoom.value=alpine?.12:.76;
     reviewScale=.93*Math.min(1,.76/framing);
     syncViewport();
     if(kind==='sky-tonight'||kind==='sky-other-season'){
       // Same camera and local clock for the two seasonal observations.
       cruxView(skyMoment('sky-tonight').second,landscape.home.lodgeN,q,camera);
     }else if(kind==='sky-winter-core'){
       galacticView(skyDemo.second,landscape.home.lodgeN,q,camera);
     }else if(kind==='sky-noon'){
       const sun=ambience.syncSky?.({second:skyDemo.second})?.direction;
       if(sun){
         const eye=landscape.home.lodgeN.clone().addScaledVector(sun,-landscape.home.lodgeN.dot(sun));
         if(eye.lengthSq()<.0001)eye.copy(UP).addScaledVector(sun,-UP.dot(sun));
         eye.normalize().multiplyScalar(alpine?.78:.92).addScaledVector(sun,alpine?-.62:.39).normalize();
         q.setFromRotationMatrix(new T.Matrix4().lookAt(eye,origin,sun));
       }
     }
   }
   syncViewport();
 }

 function resize(){
  const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
  setSize(w,h);
  camera.aspect=w/h;
  // A closer perspective without enlarging the whole globe in proportion.
  // Keep enough arc on wide phones; leave the desktop lens alone.
  const portrait=1-T.MathUtils.smoothstep(camera.aspect,.5,.67);
  camera.fov=38+14*portrait;
  framing=Math.min(.53,.78*camera.aspect)*2*(1+.05*portrait);
  syncViewport();
  updateCamera();
  if(!direct)post.setSize(w,h);
 }
 function syncViewport(){
  // Sky comparison is a fixed upward composition. The ordinary orbit
  // never hides a celestial body or changes the person's stored framing.
  const raised=['sky-tonight','sky-other-season','sky-winter-core'].includes(skyDemo?.kind);
  const offset=raised?.236:.048*(1-T.MathUtils.smoothstep(camera.aspect,.5,.67));
  const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
  if(offset>0)camera.setViewOffset(w,h,0,-offset*h,w,h);
  else if(camera.view?.enabled)camera.clearViewOffset();
 }
 function updateCamera(){
  if(alpineView){alpineView.update(zoom.value,camera.aspect);return;}
  const a=Math.atan(framing*reviewScale*zoom.value*Math.tan(T.MathUtils.degToRad(camera.fov/2)));
  const distance=RADIUS/Math.sin(a);
  camera.position.set(0,0,distance).applyQuaternion(q);
  camera.quaternion.copy(q);

  camera.updateProjectionMatrix();camera.updateMatrixWorld();
 }
 function dogScreen(){
  dogP.copy(actor.position).addScaledVector(n,height*.54);screen.copy(dogP).project(camera);
  rayA.origin.copy(camera.position);rayA.direction.subVectors(dogP,camera.position).normalize();
  const oc=rayA.intersectSphere(planetBody,occ);
  const vis=(!oc||oc.distanceTo(camera.position)>dogP.distanceTo(camera.position)-.02)
    &&Math.abs(screen.x)<1.04&&Math.abs(screen.y)<1.04&&screen.z<1&&screen.z>-1;
  return vis;
 }
 const mobileDraw=quality==='snowWall'&&!alpine?snowVisibility({renderer,scene,camera,key,globe,landscape,actor,companion:()=>day.friendFrame?.actor,radius:RADIUS}):null;
 const daySky=new T.Color(direct?'#101923':'#090b12'),nightSky=new T.Color('#0c1426');
 const seasonDaySky={spring:new T.Color('#6396b5'),summer:new T.Color('#4d91c1'),autumn:new T.Color('#577fa2'),winter:new T.Color('#547fa5')};
 let lightBlend=-1,lightCloud=-1,lightClear=-1,lightSeason='';
 const ambientContext={actorN:n,friend:null,pack:null,quarry:null,people:village?.people,goal:'home',snowBudget:1,rhythm:null,weather};
 const nightRhythm={dark:1},skyBackdrop=new T.Color();
 ambientContext.backdrop=skyBackdrop;
 const demoRhythm={},localSky={},skyFace=new T.Vector3(),coverSample={},season={};
 let groundCover=0,coverMinute=-Infinity;
 let badgeMinute=-Infinity;
 function syncSkyPreview(){
   weatherSample=coverMinute=-Infinity;
   if(!skyDemo){if(skyBadge)skyBadge.hidden=true;return;}
   if(!skyBadge){
     skyBadge=document.createElement('output');skyBadge.id='melbourne-sky-time';
     skyBadge.style.cssText='position:fixed;z-index:4;top:5vh;left:0;right:0;text-align:center;color:#f4f6fa;font:500 13px system-ui;letter-spacing:.035em;pointer-events:none;text-shadow:0 1px 5px #041528';
     document.body.append(skyBadge);
   }
   badgeMinute=-Infinity;
   updateSkyBadge(skyDemo.second);
   skyBadge.hidden=false;
 }
 function updateSkyBadge(second){
   const minute=Math.floor(second/60);if(minute===badgeMinute)return;badgeMinute=minute;
   const lang=navigator.language||document.documentElement.lang||'en';
   const finder=skyDemo?.kind==='sky-tonight'?(lang.startsWith('zh')?'南十字星 · ':'Southern Cross · '):'';
   skyBadge.textContent=finder+(lang.startsWith('zh')?'墨尔本':'Melbourne')+' · '+skyMomentLabel(second,lang);
 }
 let calendarMinute=-Infinity;
 function applySeason(profile){
   for(const k in season)delete season[k];
   if(profile)Object.assign(season,profile);
   day.setSeason?.(profile);landscape.home.setSeasonLook?.(profile);village?.setSeasonLook?.(profile);
   landscape.setSeasonLook?.(profile);reactions.setSeason?.(profile);
   snowProbe.setSeason(profile);tracks.setSeason(profile);
   weatherSample=coverMinute=-Infinity;reactions.resetFires();
   if(landscape.home.fireLevel!==day.fireLevel){landscape.home.fireLevel=day.fireLevel;landscape.home.updateFire(clock,day.fireLevel);}
 }
 function syncCalendar(){
   if(!calendar||seasonLab)return;
   const ms=Date.now(),minute=Math.floor(ms/60000);
   if(minute===calendarMinute)return;
   calendarMinute=minute;
   const name=melbourneSeason(ms);
   if(season.calendar&&season.name===name)return;
   applySeason(calendarProfile(name));
   syncFauna(0);
 }
 function updateWeather(){
   syncCalendar();
   const second=Math.floor(getTravellerSecond()??(proof&&Number.isFinite(day.rhythm.second)?day.rhythm.second:day.wallSeconds));
   if(weatherSample===second)return;weatherSample=second;
   if(season.lab){
     if(skyDemo)winterWeatherPreset('clear',weather);
     else if(weatherMode==='auto'&&season.calendar)seasonalWeather(season.name,second,weather);
     else if(weatherMode==='auto')seasonLabWeather(seasonLab.name,weather);
     else if(season.name==='winter')winterWeatherPreset(weatherMode,weather);
     else {winterWeatherPreset(weatherMode,weather);weather.snow=0;weather.state=weatherMode==='clear'?'clear':'cloudy';weather.veil=Math.min(.36,weather.veil);}
     groundCover=season.cover;return;
   }
   if(season.lab){for(const k in season)delete season[k];}
   if(skyDemo)winterWeatherPreset('clear',weather);
   else if(weatherMode==='auto')winterWeather(second,weather);else winterWeatherPreset(weatherMode,weather);
   if(alpine){
     const minute=Math.floor(second/60);
     if(minute!==coverMinute||!season.name)alpineSeason(skyDemo?.second??second,season);
     if(skyDemo||weatherMode==='clear')groundCover=0;
     else if(weatherMode!=='auto')groundCover=.76*weather.snow;
     else {
       if(minute!==coverMinute){
         groundCover=.12*weather.snow+.39*winterWeather(second-720,coverSample).snow
           +.32*winterWeather(second-1680,coverSample).snow+.17*winterWeather(second-3240,coverSample).snow;
       }
     }
     coverMinute=minute;
   }
 }
 function setSeason(name){
   if(!seasonPreview||!alpine||(name!==null&&!labSeasons.includes(name)))return false;
   if((seasonLab?.name??null)===name&&!travellerClock&&!skyDemo&&!nightShow&&weatherMode==='auto'){syncCalendar();return true;}
   travellerClock=null;
   skyDemo=null;syncSkyPreview();nightShow=false;owlShow=false;wolfShow=false;
   weatherMode='auto';calendarMinute=-Infinity;
   seasonLab=name===null?null:seasonLabProfile(name);
   if(seasonLab)seasonLab.start=clock;
   if(seasonLab||!calendar)applySeason(seasonLab);
   updateWeather();syncFauna(0);
   return true;
 }
 function setWeather(mode){
   if(!weatherKeys.has(mode))return false;
   weatherMode=mode;weatherSample=coverMinute=-Infinity;updateWeather();return true;
 }
 function render(){
  perf.begin();updateCamera();updateWeather();wolf.cull?.(camera);bears?.cull?.(camera);traveller?.cull?.(camera);
  if(scenery)scenery.update(camera,groundCover,season);
  const cloud=weather.cloud??0,clear=weather.clear??0;
  const skySecond=nightShow?undefined:skyDemo?.live?Math.floor(Date.now()/1000):skyDemo?.second??getTravellerSecond()??seasonSecond();
  if(skyDemo?.live)updateSkyBadge(skySecond);
  let skyRhythm=skySecond!==undefined?worldRhythm(skySecond,demoRhythm):nightShow?nightRhythm:day.rhythm;
  const celestial=ambience.syncSky?.(skyRhythm);
  // The clock stays Melbourne's. The far side is nevertheless in the
  // planet's shadow, so looking around the globe reveals its local night.
  // Explicit astronomy demos retain the real Melbourne horizon instead.
  if(alpine&&!skyDemo&&!nightShow&&celestial){
    skyFace.set(0,0,1).applyQuaternion(q);
    localSky.second=skyRhythm.second;
    localSky.dark=darkness(skyFace.dot(celestial.direction));
    skyRhythm=localSky;
  }
  const visibleDark=skyRhythm.dark??0;
  const activeSeason=season.lab?season.name:'';
  if(visibleDark!==lightBlend||cloud!==lightCloud||clear!==lightClear||lightSeason!==activeSeason){
    lightBlend=visibleDark;lightCloud=cloud;lightClear=clear;lightSeason=activeSeason;
    skyBackdrop.copy(seasonDaySky[activeSeason]??daySky).lerp(nightSky,lightBlend);
    const dayGain=1+.085*clear-.237*cloud,nightGain=1-.105*cloud;
    key.intensity=2.13*(1-.58*lightBlend)*T.MathUtils.lerp(dayGain,nightGain,lightBlend);
    hemi.intensity=1.29*(1-.24*lightBlend)*(1+.058*cloud);fill.intensity=.94*(1-.13*lightBlend);
  }
  centreNormal.copy(camera.position).normalize().multiplyScalar(RADIUS);
  ambientContext.goal=day.goal;ambientContext.snowBudget=perf.snowBudget;ambientContext.rhythm=skyRhythm;ambientContext.showCrux=skyDemo?.kind==='sky-tonight';
  shadows?.(day.sleeping,!!activePounce,day.friendFrame);
  ambientContext.friend=day.friendFrame;ambientContext.pack=wolfFrame?.pack;ambientContext.quarry=wolfFrame?.quarry;
  air=ambience.update(clock,proof,ambientContext);
  if(direct){renderer.setRenderTarget(null);if(mobileDraw)mobileDraw();else renderer.render(scene,camera);}else{post.setFocus(centreNormal);post.render(0);}
  perf.end();
 }
 function sample(clientX,clientY){const r=canvas.getBoundingClientRect();ptr.set((clientX-r.left)/r.width*2-1,1-(clientY-r.top)/r.height*2);return r;}
  const companionPoint=new T.Vector3(),companionScreen=new T.Vector3();
  function companionInView(){
   const m=day.friendFrame;
   if(!m?.visible||!m.actor)return false;
   companionPoint.copy(m.actor.position).addScaledVector(m.n,.24);
   companionScreen.copy(companionPoint).project(camera);
   rayA.origin.copy(camera.position);rayA.direction.subVectors(companionPoint,camera.position).normalize();
   const oc=rayA.intersectSphere(planetBody,occ);
   return Math.abs(companionScreen.x)<1.04&&Math.abs(companionScreen.y)<1.04&&Math.abs(companionScreen.z)<1
     &&(!oc||oc.distanceTo(camera.position)>companionPoint.distanceTo(camera.position)-.02);
  }
 function dogCandidates(x,y){
  const r=sample(x,y);
   const lens=r.height/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)));
   const close=(p,q,radius)=>Math.hypot((ptr.x-q.x)*r.width*.5,(ptr.y-q.y)*r.height*.5)<Math.max(13,radius*lens/p.distanceTo(camera.position));
   return [dogScreen()&&close(dogP,screen,height*.81)?actor:null,
     companionInView()&&close(companionPoint,companionScreen,.34)?day.friendFrame.actor:null];
 }
 function overDog(x,y){const [yk,friend]=dogCandidates(x,y);return yk??friend;}
 // The forgiving hit circle is useful at globe scale. Nearby, its empty
 // corners are actual tappable snow. Resolve the skinned silhouette on release
 // only, never on every hover/drag.
 function dogSurface(dog){
   mouseRay.setFromCamera(ptr,camera);
   dog.updateWorldMatrix(true,true);
   const parts=[];
   dog.traverseVisible(o=>{
     if(!o.isMesh||o.material?.visible===false)return;
     if(o.isSkinnedMesh){o.skeleton.update();o.computeBoundingSphere();if(o.boundingBox)o.computeBoundingBox();}
     parts.push(o);
   });
   return mouseRay.intersectObjects(parts,false)[0]?.distance??Infinity;
 }
 function askGreeting(alsoFriend=false){
  if(inspection){pendingGreeting=true;return;}
  if(greet||day.porch)return;
  if(activePounce||!day.interruptible){pendingGreeting=true;return;}
  if(day.sleeping){day.startWake();pendingGreeting=true;return;}
  if(autoRabbit){reactions.endHare();autoRabbit=false;rabbitPhase='none';rabbit.root.visible=false;day.finishSignal();}
  greet=true;started=false;elapsed=0;speedAtGreeting=speed;speed=strideSpeed=0;action='greet';
  yolky.cueGreeting();
  if(alsoFriend||!alpine)day.greetFriend(camera.position);
 }
 function queueBellRecall(){
   if(!day.callFriendHome())return false;
   invitation=null;pendingPick=null;pendingGreeting=false;paused=false;
   bellPending=true;return true;
 }
 function navigate(n,curious=false){
  if(day.porch||inspection||invitation)return;
  if(day.onVisit){day.cancelVisit?.();return;}
  if(greet||yolky.greeting||autoRabbit||activePounce)return;
  if(day.goal==='owner'||day.goal==='chores'||day.goal==='food'||day.goal==='water')return;
  if(detour||!day.interruptible||day.sleeping){pendingPick={n:n.clone(),curious};if(day.sleeping)day.startWake();return;}
  const a=map.loop.nearest(n),b=map.branch.nearest(n);
  if(Math.min(a.m,b.m)>(curious?.44:1))return;
  const dest=b.m+.10<a.m?map.branch:map.loop;
  const end=dest===map.loop?a.s:b.s;
  const toward=(from,to,p)=>p.isLoop?(map.wrappedDelta(to,from)>=0?1:-1):(to>=from?1:-1);
  routeQueue.length=0;
  if(dest===path)routeQueue.push({path,to:end,dir:toward(s,end,path)});
  else if(path===map.loop)routeQueue.push({path,to:map.junction,dir:toward(s,map.junction,path)},{path:dest,to:end,dir:1});
  else routeQueue.push({path,to:0,dir:-1},{path:dest,to:end,dir:toward(map.junction,end,dest)});
  if(curious)routeQueue.at(-1).inspect=n.clone();
  else if(dest===map.branch)routeQueue.push({path:map.branch,to:0,dir:-1},{path:map.loop,to:day.bed,dir:toward(map.junction,day.bed,map.loop)});
  dir=routeQueue[0].dir;paused=false;action='directed';
 }
 function pokeSnow(spot){
   const nSpot=spot.clone().normalize(),d=map.metres(n,nSpot);
   if(alpine){
     if(d>1.85)return false;
     if(day.porch||paused||d<.16||map.waterClearance(nSpot)<.09||clock-lastSnowProbe<.65)return true;
     if(inspection||invitation||activePounce||autoRabbit||day.goal==='owner'||day.goal==='chores'||
        ['eat','drink','satisfied','pat','recognise'].includes(day.step))return true;
     lastSnowProbe=clock;pendingPick=null;
     snowProbe.trigger(nSpot,clock);day.snowCue(nSpot);
     invitation={spot:nSpot,until:clock+4};
     return true;
   }
   if(d>1.62)return false;
   // Very close misses are not commands to get up and take two steps.
   if(d<.37||map.waterClearance(nSpot)<.10||landscape.obstacleClearance(nSpot)<.10||(ambience.wildlife?.clearance?.(nSpot)??Infinity)<.08)return true;
   if(clock-lastSnowProbe<1.65)return true;
   lastSnowProbe=clock;snowProbe.trigger(nSpot,clock);day.snowCue(nSpot);navigate(nSpot,true);return true;
 }
 // Set the calendar before priming the household, restoring the view, or
 // drawing the first frame. No async fetch, reload, or winter placeholder.
 if(seasonPreview&&labSeasons.includes(entrySeason))setSeason(entrySeason);
 else syncCalendar();
 const orbitMemory=keepSnowOrbit(q,new URLSearchParams(location.search),alpine?{
   zoom,key:'yolky.snow.applied.orbit.alpine.v1',minZoom:0,maxZoom:1,legacyScale:z=>ALPINE_DEFAULT_ZOOM+(z-1)*.29
 }:{zoom});
 let pointer=null,dragCount=0;
 const twist=twistController({q,camera,zoom,radius:RADIUS,lodgeN:landscape.home.lodgeN,updateCamera(){updateCamera();orbitMemory.changed();},
   ...(alpineView?{minZoom:0,maxZoom:1,applyZoom(next,x,y){sample(x,y);zoom.value=next;alpineView.anchoredZoom(ptr.x,ptr.y,next);}}:{}),
   groundAt(x,y){
     sample(x,y);mouseRay.setFromCamera(ptr,camera);
     return mouseRay.ray.intersectSphere(planetBody,hit)?.normalize();
   }
 });
 canvas.style.touchAction='none';
 canvas.addEventListener('pointerdown',e=>{
   if(e.button!==0)return;
   try{canvas.setPointerCapture(e.pointerId);}catch{}
   if(twist.add(e)){pointer=null;canvas.style.cursor='grabbing';return;}
   pointer={id:e.pointerId,x:e.clientX,y:e.clientY,dx:e.clientX,dy:e.clientY,drag:false};
 });
 window.addEventListener('pointermove',e=>{
   if(twist.move(e))return;
   if(!pointer){if(e.pointerType==='mouse')canvas.style.cursor=overDog(e.clientX,e.clientY)?'pointer':'grab';return;}
   if(pointer.id!==e.pointerId)return;
   if(!pointer.drag&&Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>7){pointer.drag=true;dragCount++;canvas.style.cursor='grabbing';}
   if(pointer.drag){
    const gain=alpineView?.current?.dragScale?alpineView.current.dragScale/Math.max(160,innerWidth)*.95:.006;
    const dx=-(e.clientX-pointer.dx)*gain,dy=(e.clientY-pointer.dy)*gain;
    yaw+=dx;pitch+=dy;
    q.multiply(dq.setFromAxisAngle(UP,dx)).multiply(dq.setFromAxisAngle(X,-dy)).normalize();updateCamera();
    orbitMemory.changed();pointer.dx=e.clientX;pointer.dy=e.clientY;
   }
 });
 window.addEventListener('pointerup',e=>{
   if(twist.release(e)){orbitMemory.save();if(!twist.active&&!pointer)canvas.style.cursor='grab';return;}
   if(pointer?.id!==e.pointerId)return;
   const moved=pointer.drag||Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>7;
   pointer=null;const [yk,friend]=dogCandidates(e.clientX,e.clientY);let dog=yk??friend;canvas.style.cursor=dog?'pointer':'grab';
   if(moved){orbitMemory.save();return;}

   const greetDog=()=>{
     if(dog!==actor&&reactions.blockedByCabin(ptr,camera,companionPoint))reactions.tap(ptr,camera,clock);
     else if(!reactions.fireOverlap(ptr,camera,clock,dog)){
       if(dog===actor||!alpine)askGreeting();else day.greetFriend(camera.position);
     }
   };
   if(dog&&!alpine){greetDog();return;}
   if(dog){
     const ykHit=yk?dogSurface(yk):Infinity,friendHit=friend?dogSurface(friend):Infinity;
     const front=Math.min(ykHit,friendHit);
     if(Number.isFinite(front)){
       dog=ykHit<=friendHit?yk:friend;
       if(!reactions.tap(ptr,camera,clock,front)&&!reactions.blocked)greetDog();
       return;
     }
   }
   sample(e.clientX,e.clientY);mouseRay.setFromCamera(ptr,camera);
   if(reactions.tap(ptr,camera,clock))return;
   if(dog&&zoom.value<.29){greetDog();return;}
   if(reactions.ground){
     if(!pokeSnow(reactions.ground))navigate(hit.copy(reactions.ground).normalize());
   }
 });
 function endInput(){orbitMemory.finish();twist.reset();pointer=null;canvas.style.cursor='grab';}
 function interrupted(e){if(twist.cancel(e))endInput();}
 window.addEventListener('pointercancel',interrupted);
 canvas.addEventListener('lostpointercapture',interrupted);
 window.addEventListener('blur',endInput);
 window.addEventListener('pagehide',endInput);
 // Android may overlap the outgoing and incoming applied WebViews.
 orbitMemory.observe(()=>{if(!document.hidden&&!pointer&&!twist.active&&orbitMemory.restore())updateCamera();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){endInput();reactions.resetFires();}else if(orbitMemory.restore())updateCamera();});
 window.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat){e.preventDefault();paused=!paused;action=paused?'paused':'roam';}});
 window.addEventListener('resize',resize);
 resize();prime(review);if(alpine)orbitMemory.bindHome?.(endInput,render,landscape.home.lodgeN,alpineHomeZoom);orbitMemory.restore();render();
 // The app now uses the wallpaper renderer, not a different HDR pipeline.
 // Preview controls reset the live scene; avoid reloading the GLB and
 // recompiling every shader on every menu selection.
 if(new URLSearchParams(location.search).has('preview')){
   window.__yolkyMoment=kind=>{
     endInput();
     if(kind.startsWith('season-')){const name=kind.slice(7),ok=setSeason(name==='live'?null:name);if(ok)render();return ok;}
     if(kind.startsWith('weather-')&&weatherKeys.has(kind.slice(8))){if(skyDemo)prime('');setWeather(kind.slice(8));render();return;}
     if(!kind){setSeason(null);setWeather('auto');}prime(kind);render();
   };
   const queued=window.__yolkyPendingSeason;delete window.__yolkyPendingSeason;
   if(typeof queued==='string'&&queued.startsWith('season-'))window.__yolkyMoment(queued);
 }
 const nativeBoot=!!window.__snowBootReady, bootGl=nativeBoot?renderer.getContext():null;
 const bootPixel=nativeBoot?new Uint8Array(4):null, bootCheckFrom=performance.now();
 let bootComplete=false, lastBootCheck=-1000, bootAttempts=0;
 function bootWitness(){
   if(!nativeBoot||bootComplete)return;
   const now=performance.now();
   if(now-lastBootCheck<180)return;
   lastBootCheck=now;
   if(bootGl.isContextLost()){bootComplete=true;window.__snowBootFailure?.('WebGL context lost');return;}
   const {drawingBufferWidth:w,drawingBufferHeight:h}=bootGl;
   if(w<32||h<32)return;
   let light=0;
   for(const y of [.38,.52,.64]){
     bootGl.readPixels(Math.floor(w*.5),Math.floor(h*y),1,1,bootGl.RGBA,bootGl.UNSIGNED_BYTE,bootPixel);
     light=Math.max(light,bootPixel[0],bootPixel[1],bootPixel[2]);
   }
   if(light>=24){bootComplete=true;window.__snowBootReady();return;}
   bootAttempts++;
   if(bootAttempts>=12&&now-bootCheckFrom>6500){bootComplete=true;window.__snowBootFailure?.('First frames remained blank');}
 }
 bootWitness();
 if(!proof){
   const anim=createLoop({update:drive,render(dt){if(perf.shouldDraw(dt,action==='sleep'||action==='window-watch',!!pointer||twist.active||greet)){render();bootWitness();}}});
   if(!document.hidden)anim.start();
   document.addEventListener('visibilitychange',()=>document.hidden?anim.stop():anim.start());
 }
 else{
  window.__approvedPlanet={
   geometryUploads(){
     const gl=renderer.getContext(),real=gl.bufferSubData;
     const rangesOnly={calls:0,bytes:0,fullAlternative:0,indexCalls:0};
     gl.bufferSubData=function(target,destination,data,offset,length){
       if(arguments.length===5){
         rangesOnly.calls++;rangesOnly.bytes+=length*data.BYTES_PER_ELEMENT;rangesOnly.fullAlternative+=data.byteLength;
         if(target===gl.ELEMENT_ARRAY_BUFFER)rangesOnly.indexCalls++;
       }
       return Reflect.apply(real,this,arguments);
     };
     try{this.profile('pan',18);}finally{gl.bufferSubData=real;}
     return rangesOnly;
   },
   skyOcclusion(kind){
     const sun=kind==='sun',disc=scene.getObjectByName(sun?'Honey winter sun':'Paper moon'),mat=disc.material;
     render();const sky=air[kind],gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
     if(!disc.visible)return {submitted:false,ndc:sky.ndc};
     const [u,v]=sky.ndc, x=Math.max(0,Math.floor((u+1)/2*w-w*.50)),y=Math.max(0,Math.floor((v+1)/2*h-w*.50));
     const W=Math.min(w-x,w),H=Math.min(h-y,w),n=W*H*4;
     const capture=()=>{const rgb=new Uint8Array(n);gl.readPixels(x,y,W,H,gl.RGBA,gl.UNSIGNED_BYTE,rgb);return rgb;};
     const actual=capture();let off,uncovered;
     try{mat.colorWrite=false;render();off=capture();mat.colorWrite=true;mat.depthTest=false;render();uncovered=capture();}
     finally{mat.colorWrite=true;mat.depthTest=true;render();}
     const diff=(a,b)=>{let cnt=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>5)cnt++;return cnt;};
     return {submitted:true,ndc:sky.ndc,painted:diff(actual,off),uncovered:diff(uncovered,off)};
   },
   advanceRest(seconds){day.skipRest(seconds);tracks.tick(day.wallSeconds);return day.state();},
   civilClock(ms){day.setCivilTime(ms/1000);},
   traceCount(){return tracks.count;},
   investigation(){return inspection?{phase:inspection.phase,gap:inspection.gap,spot:inspection.target.toArray(),distance:inspection.distance}:null;},
   snowTargets(extra=false){
     const r=canvas.getBoundingClientRect(),points=[];
     for(const ds of [-.95,-.73,-.54,.53,.76,1.08])for(const lane of (extra?[.8,.98,-.72]:[0,.15,.26])){
       const locus=day.at(s+ds,lane,new T.Vector3());
       if(map.waterClearance(locus)<.10||landscape.obstacleClearance(locus)<.10)continue;
       const a=locus.clone().multiplyScalar(RADIUS+map.height(locus)).project(camera);
       if(Math.abs(a.x)<.9&&Math.abs(a.y)<.85)points.push([r.left+(a.x+1)*r.width/2,r.top+(1-a.y)*r.height/2]);
     }
     return points;
   },
   weather(mode){if(!setWeather(mode))throw Error('Invalid weather preset');render();return {...weather};},
   zoom(value){if(!Number.isFinite(value))throw Error('Invalid zoom');zoom.value=T.MathUtils.clamp(value,alpine?0:.76,alpine?1:1.40);render();return zoom.value;},
   activeRoute(){return map.routes?Object.keys(map.routes).find(k=>map.routes[k]===path):(path===map.loop?'loop':'lakeBand');},
   season(name){if(arguments.length&&!setSeason(name))return false;render();return seasonLab?{name:seasonLab.name,ice:season.waterIce,cover:groundCover,fire:landscape.home.campfire.level,snow:weather.snow}:null;},
   seasonFauna(){return fauna?.seasonalState?.(camera)??[];},
   wildlifeWorld(){return {...fauna?.worldState?.(camera),moths:pollinators?.state()??[],sighting:fauna?.sighting?.id??null,dogAttention:day.wildlifeAttention,
     ownerAttention:ownerAttention?.active??null,notices:day.wildlifeNotices};},
   bearState(){return bears?.state()??null;},
   bearReview(){return bears?.review()??null;},
   travellerState(){return traveller?.state()??null;},
   travellerHorseModel(){
     const horse=scene.getObjectByName('Traveller horse | authored model');
     if(!horse)return null;
     let triangles=0,meshes=0;
     const limbs=[];
     horse.traverse(o=>{
       if(o.isMesh){meshes++;triangles+=Math.floor((o.geometry.index?.count??o.geometry.attributes.position.count)/3);}
       if(/fore|front|hoof|hind|rear|foot|cannon|leg|knee|ankle|hock|^[LR][FH][0-9]+$/i.test(o.name))limbs.push([...o.position.toArray(),...o.quaternion.toArray()]);
     });
     return {triangles,meshes,limbs,visible:horse.visible};
   },
   travellerHorsePortrait(){
     const horse=scene.getObjectByName('Traveller horse | authored model');
     if(!horse)return null;
     const pos=camera.position.clone(),rotation=camera.quaternion.clone(),z=camera.zoom;
     try{
       camera.position.copy(horse.localToWorld(new T.Vector3(-1.9,.64,1.75)));
       camera.lookAt(horse.localToWorld(new T.Vector3(0,.48,.055)));
       camera.zoom=1.13;camera.updateProjectionMatrix();camera.updateMatrixWorld();
       if(direct){renderer.setRenderTarget(null);renderer.render(scene,camera);}else post.render(0);
       return canvas.toDataURL('image/png');
     }finally{
       camera.position.copy(pos);camera.quaternion.copy(rotation);camera.zoom=z;
       camera.updateProjectionMatrix();camera.updateMatrixWorld();
     }
   },
   atlas(){
     if(!alpine)return null;
     return {radius:RADIUS,envelope:map.envelope,path:map.loop.length,bridge:map.bridge,
       nodes:Object.fromEntries(Object.entries(map.nodes).map(([key,v])=>[key,{normal:v.n.toArray(),s:v.s}])),
       village:village.state()};
   },
   actorBounds(){
     // Proof only. Skin current positions before projecting; a proxy point
     // or static bounding sphere cannot establish close-up coverage.
     const v=new T.Vector3(),bounds=new T.Box2();
     actor.updateWorldMatrix(true,true);
     actor.traverse(o=>{
       if(!o.isMesh||!o.visible)return;
       if(o.isSkinnedMesh)o.skeleton.update();
       const p=o.geometry.attributes.position;
       for(let i=0;i<p.count;i++)bounds.expandByPoint(o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld).project(camera));
     });
     const W=renderer.domElement.width,H=renderer.domElement.height;
     return {min:bounds.min.toArray(),max:bounds.max.toArray(),w:(bounds.max.x-bounds.min.x)*W/2,h:(bounds.max.y-bounds.min.y)*H/2};
   },
   reactions(includeTargets=false){return reactions.evidence(camera,clock,includeTargets);},
   advance(k){for(let i=0;i<k;i++)drive(1/60);},
   advanceAt(k,hz){if(![20,30,60,90,120].includes(hz))throw Error('invalid proof cadence');for(let i=0;i<k;i++)drive(1/hz);},
   angle(lon,lat){q.setFromRotationMatrix(new T.Matrix4().lookAt(map.toN([lon,lat]),origin,UP));render();},
   draw(){render();return canvas.toDataURL('image/png');},
   drawWithoutPuffs(){reactions.withoutPuffs(render);},
   hareDetail(){
    const saved=camera.zoom;
    const focus=actor.position.clone().lerp(rabbit.root.position,.46).addScaledVector(n,height*.25);
    camera.zoom=3.35;camera.lookAt(focus);camera.updateProjectionMatrix();post.render(0);
    const png=canvas.toDataURL("image/png");camera.zoom=saved;updateCamera();return png;
   },
   profile(kind, frames=42){
     const gl=renderer.getContext(),N=frames|0,dt=1/30;
     const metrics={update:[],submit:[],serialized:[],tris:[],calls:[]};
     const angles=(lng,lat)=>q.setFromRotationMatrix(new T.Matrix4().lookAt(map.toN([lng,lat]),origin,UP));
     const cartScene=Object.hasOwn(travellerScenes,kind);
     prime(cartScene?kind:kind==='chorus'?'chores':kind==='den'?'pack-den':'sleep');
     if(kind==='overview'){angles(16,30);zoom.value=alpine?0:.76;}
     else if(kind==='market'){angles(20,16);zoom.value=alpine?.64:1;}
     else if(kind==='close'){
       const [lon,lat]=map.chart.ll(n.toArray());angles(lon,lat);zoom.value=alpine?1:1.4;
     }else if(kind!=='den'&&!cartScene){angles(alpine?1:-7,alpine?25:15);}
     // Warm shaders and touch-neutral cached shadow map before the timed phase.
     for(let k=0;k<12;k++){drive(dt);render();gl.finish();}
     for(let i=0;i<N;i++){
      if(kind==='pan')angles((alpine?1:-7)+52*i/(N-1),(alpine?25:15)+5*Math.sin(i*.12));
      const t0=performance.now();drive(dt);const t1=performance.now();render();const t2=performance.now();gl.finish();const t3=performance.now();
      metrics.update.push(t1-t0);metrics.submit.push(t2-t1);metrics.serialized.push(t3-t0);
      metrics.tris.push(renderer.info.render.triangles);metrics.calls.push(renderer.info.render.calls);
     }
     function band(a){const q=a.slice().sort((x,y)=>x-y),at=p=>q[Math.min(q.length-1,Math.max(0,Math.ceil(p*q.length)-1))];return {p50:at(.5),p95:at(.95),min:q[0],max:q.at(-1)};}
     return {kind,frames:N,viewport:[renderer.domElement.width,renderer.domElement.height],bands:Object.fromEntries(Object.entries(metrics).map(([k,a])=>[k,band(a)])),farm:day.state().farm.mode};
   },

   farmFrame(){
     const z=camera.zoom, priorQ=camera.quaternion.clone(), owner=landscape.home.owner;
     const focus=owner.getWorldPosition(new T.Vector3());
     focus.addScaledVector(focus.clone().normalize(),.36);
     camera.zoom=3.35;camera.lookAt(focus);camera.updateProjectionMatrix();camera.updateMatrixWorld();
     if(direct){renderer.setRenderTarget(null);renderer.render(scene,camera);}else post.render(0);
     const f=canvas.toDataURL('image/png');
     camera.zoom=z;camera.quaternion.copy(priorQ);camera.updateProjectionMatrix();camera.updateMatrixWorld();
     return f;
   },
   gazeFrame(){
     const z=camera.zoom, priorQ=camera.quaternion.clone();
     const focus=actor.position.clone().addScaledVector(n,height*.57);
     camera.zoom=7.8;camera.lookAt(focus);camera.updateProjectionMatrix();camera.updateMatrixWorld();
     if(direct){renderer.setRenderTarget(null);renderer.render(scene,camera);}else post.render(0);
     const f=canvas.toDataURL('image/png');
     camera.zoom=z;camera.quaternion.copy(priorQ);camera.updateProjectionMatrix();camera.updateMatrixWorld();
     return f;
   },
   detail(){
     camera.zoom=4.6;camera.lookAt(actor.position.clone().addScaledVector(n,height*.58));camera.updateProjectionMatrix();
     post.render(0);const png=canvas.toDataURL('image/png');camera.zoom=1;updateCamera();return png;
   },
   state(){const visible=dogScreen();updateWeather();return {perf:perf.snapshot(),weather:{...weather,mode:weatherMode},owl:owl.state(),wolf:wolf.state(),snowProbe:snowProbe.state(),day:day.state(),gait:yolky.gait,r:RADIUS,position:actor.position.toArray(),camera:camera.position.toArray(),s,strideSpeed,travelMetres:meanDist,walkPhase:yolky.phase,paceClock,detourCount,detour:detour?{id:detour.id,offset:map.nearPath(n),along:detourD}:null,lastDetour:lastDetour?{id:lastDetour.id,end:lastDetour.end,dest:lastDetour.dest.toArray(),amplitude:lastDetour.amplitude,minWater:lastDetour.minWater,minProp:Number.isFinite(lastDetour.minProp)?lastDetour.minProp:null}:null,path:path===map.loop?'loop':'lakeBand',loopLength:map.loop.length,bridge:map.bridge,deck:map.deckAt(s),lastBridge,speed,action,pause:paused,dragCount,screen:screen.toArray(),dogVisible:visible,framing,reviewScale,userZoom:zoom.value,scene:landscape.sectors,plants:landscape.heads,batches:landscape.batches,folds:landscape.folds,cabins:landscape.cabins,swaying:landscape.swaying,landmarks:landscape.landmarks,
   greeting:yolky.greetingStatus,gesture:yolky.gesture,pounceCount,sidePounces,pouncer:activePounce?{kind:activePounce.course.kind,t:activePounce.time-activePounce.launch,phase:activePounce.phase}:null,lastPounce,pounceSource:yolky.pounceSource,rabbitPhase,rabbits,autoRabbit,rabbitVisible:rabbit.root.visible,rests,direction:dir,source:'winter-facets',map:approved,speedAtGreeting};},
   air(){render();return air;},
   life(){if(pouncePlanner.plan(s,distance,'rabbit'))beginHare();},
   review(kind){prime(kind);render();return day.state();},
   greet(){askGreeting(true);},
   companionModel(){
     const model=day.friendFrame?.actor;
     if(!model)return null;
     let skinned=0,triangles=0;
     model.traverse(o=>{
       if(!o.isMesh)return;
       if(o.isSkinnedMesh)skinned++;
       triangles+=Math.floor((o.geometry.index?.count??o.geometry.attributes.position.count)/3)*(o.isInstancedMesh?o.count:1);
     });
     const head=model.getObjectByName('Head');
     return {name:model.name,skinned,triangles,head:head?.quaternion.toArray()??null,world:model.position.toArray()};
   },
   companionTapTarget(){
     if(!companionInView())return null;
     const r=canvas.getBoundingClientRect();
     return [r.left+(companionScreen.x+1)*r.width*.5,r.top+(1-companionScreen.y)*r.height*.5];
   },
   yolkyTapTarget(){
     if(!dogScreen())return null;
     const r=canvas.getBoundingClientRect();
     return [r.left+(screen.x+1)*r.width*.5,r.top+(1-screen.y)*r.height*.5];
   },
   doorPose(){
     const panel=landscape.home.cabin.parent.getObjectByName('Pine door');
     return {panel:!!panel?.parent?.visible,angle:panel?.rotation.y??0,
       opening:!!landscape.home.cabin.parent.getObjectByName('Amber threshold')?.visible};
   },
   pounceSideFrame(){
    const actual=actor.position.clone(), dir=new T.Vector3(1,0,0).applyQuaternion(actor.quaternion),fwd=new T.Vector3(0,0,1).applyQuaternion(actor.quaternion);
    camera.position.copy(actual).addScaledVector(dir,1.90).addScaledVector(n,.50).addScaledVector(fwd,.22);camera.up.copy(n);camera.lookAt(actual.clone().addScaledVector(n,height*.38));camera.updateMatrixWorld();
    if(direct)renderer.render(scene,camera);else post.render(0);
    const frame=canvas.toDataURL("image/png");camera.up.set(0,1,0);updateCamera();return frame;
   },
   pounceZones(kind){return Array.from({length:130},(_,i)=>i*.25).filter(s=>!!pouncePlanner.plan(s,distance,kind));},
   pounceAt(kind,s0){this.seek(s0);return beginPounce(kind);},
   seek(s0){if(activePounce){activePounce=null;yolky.stopPounce();}day.returnHome();day.cmd.target=null;day.cmd.lane=0;detour=null;detourHold=0;pendingPick=null;strideSpeed=0;path=map.loop;s=path.trim(s0);dir=1;locate(true);render();},
  };
 }
}







