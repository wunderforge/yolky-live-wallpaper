import {gooseProfile} from './winter-plumage.js';
import * as T from 'three';
import {RADIUS as LEGACY_RADIUS} from './sphere-map.js';

import {winterMoon} from './snow-moon.js';
import {createSkyClock} from './sky-clock.js';
import {createMelbourneSky,atmosphereAt} from './melbourne-sky.js';
import {winterSun,createWildlife} from './snow-wildlife.js';
import {createWeatherClouds,CLOUD_BASE} from './weather-clouds.js';
const polar=(lon,lat,out)=>out.set(Math.sin(lon)*Math.cos(lat),Math.sin(lat),Math.cos(lon)*Math.cos(lat));
const clamp=x=>Math.min(1,Math.max(0,x||0));

export function createSnowAmbience(scene,quality,world){
 const RADIUS=world?.map?.radius??LEGACY_RADIUS;
 const relief=world?.map?.envelope!==undefined?Math.max(0,world.map.envelope-RADIUS-1.8):0;
 const keyRange=RADIUS===LEGACY_RADIUS?17.74:3.3*RADIUS;
 const root=new T.Group(); root.name='Winter air, clouds and distant birds'; scene.add(root);
 const high=quality!=='low';
 let seed=1825;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 // Static seeds, no per-frame particle arrays or per-flake JS trigonometry.
 // Even and odd indices each span the full sphere: fading out the odd indices
 // thins snow evenly rather than leaving a bare southern hemisphere.
 const total=high?264:168, seeds=new Float32Array(total*3),marks=new Float32Array(total*3),norm=new T.Vector3();
 const tau=2*Math.PI, basis=new Float32Array(total*4), spin=new T.Vector2();
 for(let i=0;i<total;i++){
  const j=3*((i>>1)+(i%2)*total/2);
  seeds[j]=Math.fround(i*2.399963)%tau;
  seeds[j+1]=Math.asin(1-2*(i+.5)/total);
  seeds[j+2]=rand();
  const k=j/3*4;
  basis[k]=Math.cos(seeds[j]);basis[k+1]=Math.sin(seeds[j]);
  basis[k+2]=Math.cos(seeds[j+1]);basis[k+3]=Math.sin(seeds[j+1]);
  marks[j]=i%7;marks[j+1]=2.0+rand()*2.2;marks[j+2]=i;
 }
 const ink=new T.BufferGeometry(),wind=new T.Vector4(),extra={value:1};
 ink.setAttribute('position',new T.BufferAttribute(seeds,3));
 ink.setAttribute('mark',new T.BufferAttribute(marks,3));
 ink.setAttribute('basis',new T.BufferAttribute(basis,4));
 ink.boundingSphere=new T.Sphere(new T.Vector3(),RADIUS+1.75);
 // Rate, gust, flake scale and camera distance change without reallocating attributes.
 const fall=new T.Vector4(0,0,0,1);
 const snow=new T.Points(ink,new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{
   dpi:{value:Math.min(1.7,globalThis.devicePixelRatio||1)},wind:{value:wind},spin:{value:spin},fall:{value:fall},extra,radius:{value:RADIUS}
  },
  vertexShader:`
   attribute vec3 mark;
   attribute vec4 basis;
   uniform vec2 spin;
   uniform float dpi,extra,radius;
   uniform vec4 wind,fall;
   varying float vis;
   varying vec2 flake;
   // Displacements are <= .045 rad. A small-angle turn of precomputed bases
   // avoids GPU-dependent sin/cos precision changing the projected point centres.
   vec2 turn(vec2 v,float a){
    return v*(1.-.5*a*a)+vec2(-v.y,v.x)*a*(1.-a*a/6.);
   }
   void main(){
    float p=fract(position.z+wind.x*(13.+mark.x));
    vec2 start=basis.xy*spin.x+vec2(-basis.y,basis.x)*spin.y;
    vec2 lon=turn(start,sin(wind.z+mark.z*.37)*(.018+.017*fall.y));
    vec2 lat=turn(basis.zw,sin(wind.w+mark.z*.71)*(.016+.013*fall.y));
    vec3 point=vec3(lon.y*lat.x,lat.y,lon.x*lat.x)*(radius+.19+(.70+.86*fall.z)*(1.-p));
    vis=min(1.,8.*min(p,1.-p))*(.51+mark.x*.044)*mix(1.,extra,mod(mark.z,2.));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
    // Flakes in falling order, not screen-space confetti. Each one has a
    // stable birth threshold; the wind can change without respawning them.
    // A different irrational step from the golden-angle seed longitude.
    float rank=fract(mark.z*.754877666+.11);
    vis*=smoothstep(0.,.18,fall.x-rank*.82)*(1.+.27*fall.z);
    float nearSide=clamp((fall.w-gl_Position.w)/radius,0.,1.);
    float scale=mix(1.,(.71+.48*nearSide)*(1.74+1.10*fall.z),step(.0001,fall.z));
    gl_PointSize=mark.y*dpi*scale;
    flake=vec2(step(.0001,fall.z)*(.30+.61*position.z),.62*(rank-.5));
    if(vis<.0001)gl_Position=vec4(2.,2.,2.,1.);
   }`,
  fragmentShader:`
   varying float vis;
   varying vec2 flake;
   void main(){
    vec2 v=gl_PointCoord-.5;
    vec2 uv=abs(vec2(v.x+v.y*flake.y,v.y*1.13));
    float facet=max(uv.y,dot(uv,vec2(.866,.5)));
    float d=mix(length(v),facet,flake.x);
    float shape=1.-smoothstep(.12+.093*flake.x,.52,d);
    vec3 ink=mix(vec3(.96,.98,1.),vec3(.47,.61,.72),smoothstep(.17+.043*flake.x,.43,d));
    gl_FragColor=vec4(ink,shape*vis);
   }`,
 }));snow.frustumCulled=false;root.add(snow);
 // No full-screen pass. Keep fog in the same shader variants even in
 // clear weather; start beyond all geometry then, not a distance cutoff
 // on the orbiting sky discs, which sit artificially far down their rays.
 const camera=world?.camera;
 const clouds=camera?createWeatherClouds(root,RADIUS,relief):null;
 const cloudShell=RADIUS+relief+CLOUD_BASE;
 const haze=camera?new T.Fog(0x9fb6ca,101,102):null;
 if(haze)scene.fog=haze;
 const ice=new T.Color('#91abc4'),twilight=new T.Color('#647e99');
 const blue=new T.Color('#4c85b9'),overcast=new T.Color('#536b83'),dusk=new T.Color('#29384e');
 const storm=new T.Color();
 // The five geese share one small dynamic mesh instead of 15 scene nodes.
 // Coordinates live in the same world space as the clouds; no extra pass.
 const flock=5,{f:profile,body}=gooseProfile(),perGoose=profile.p.length/3;
 const feathers=new Float32Array(flock*perGoose*3),tones=new Float32Array(feathers.length);
 const feather=new T.BufferGeometry(),wings=new T.BufferAttribute(feathers,3).setUsage(T.DynamicDrawUsage);
 const indices=[],lift=new Float32Array(perGoose),sweep=new Float32Array(perGoose);
 for(let i=body;i<perGoose;i++){
  const x=profile.p[3*i];
  lift[i]=Math.max(0,Math.abs(x)-.018);
  sweep[i]=Math.sign(x)*Math.max(0,Math.abs(x)-.067)*.39;
 }
 for(let i=0;i<flock;i++){
  tones.set(profile.c,i*perGoose*3);
  for(const j of profile.i)indices.push(i*perGoose+j);
 }
 feather.setIndex(indices);
 feather.setAttribute('position',wings);feather.setAttribute('color',new T.BufferAttribute(tones,3));
 const geese=new T.Mesh(feather,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
 geese.frustumCulled=false;geese.name='Migrating geese';root.add(geese);
 const ahead=new T.Vector3(), right=new T.Vector3(), forward=new T.Vector3(),base=new T.Vector3();
 let off=0,scale;
 function vertex(x,y,z){
  feathers[off++]=base.x+(right.x*x+norm.x*y+forward.x*z)*scale;
  feathers[off++]=base.y+(right.y*x+norm.y*y+forward.y*z)*scale;
  feathers[off++]=base.z+(right.z*x+norm.z*y+forward.z*z)*scale;
 }
 geese.userData.facesPerBird=profile.i.length/3;
 const firstBird=new T.Vector3(),flockTap=Array(flock).fill(-Infinity),flockN=Array.from({length:flock},()=>new T.Vector3());
 const sun=world?.key&&winterSun(root,world);
 const moon=sun&&winterMoon(root,{...world,radius:RADIUS});
 const lodgeN=world?.landscape?.home?.lodgeN;
 const stars=camera&&lodgeN&&createMelbourneSky(root,camera,lodgeN);
 const syncSky=sun&&lodgeN?createSkyClock({lodgeN,renderer:world.renderer,key:world.key,fill:world.fill,direction:sun.direction,keyRange}):()=>null;
 const wildlife=world?.map&&createWildlife(root,world);
 for(const obj of root.children){
  if(obj.name==='Honey winter sun'||obj.name==='Paper moon')obj.material.fog=false;
 }
 const legacyDpi=snow.material.uniforms.dpi.value;
 snow.onBeforeRender=renderer=>{
  const canvas=renderer.domElement;
  snow.material.uniforms.dpi.value=fall.z>0?Math.min(2.25,Math.max(.95,Math.min(canvas.width,canvas.height)/410)):legacyDpi;
 };
 let lastSnowTime=0;
 function update(t,getStats=false,context){
  const sky=syncSky(context?.rhythm);
  const depth=camera?.position.length()||0;
  const airPath=atmosphereAt(depth,cloudShell);
  const starState=stars?.update(t,context?.rhythm,context?.weather,getStats,sky,context?.showCrux,airPath);
  const solar=sun?.update(getStats,context?.rhythm?.dark??0),lunar=moon?.update(getStats,sky),wild=wildlife?.update(t,getStats,context);
  if(sky&&solar&&lunar){
   solar.altitude=sky.solar.altitude;solar.azimuth=sky.solar.azimuth;
   lunar.altitude=sky.lunar.altitude;lunar.azimuth=sky.lunar.azimuth;
  }
  // Each frequency is periodic. Keep shader inputs small even after weeks of uptime.
  const weather=context?.weather, rate=weather?clamp(weather.snow):1;
  const gust=clamp(weather?.wind);
  snow.visible=rate>0;
  if(snow.visible||getStats){
   // Modulate displacement rather than multiplying the whole clock by wind.
   const drift=t*.012+gust*.047*Math.sin(t*.32);
   wind.set((t%125)*.008,drift%tau,(t*.72)%tau,(t*.47)%tau);
   spin.set(Math.cos(wind.y),Math.sin(wind.y));
   fall.set(rate,gust,weather?rate:0,depth);
  }
  const amount=Math.min(.1,Math.max(0,t-lastSnowTime));lastSnowTime=t;
  extra.value=context?.snowBudget===.5?Math.max(0,extra.value-amount):Math.min(1,extra.value+amount);
  ink.setDrawRange(0,!snow.visible?0:extra.value>0?total:total/2);
  const dark=clamp(context?.rhythm?.dark);
  clouds?.update(t,weather,dark);
  if(haze){
   const veil=clamp(weather?.veil);
   const extraDepth=RADIUS===LEGACY_RADIUS?0:.48*Math.max(0,depth-RADIUS*1.8);
   const clearDepth=RADIUS===LEGACY_RADIUS?101:(camera?.far??280)+1;
   haze.near=veil>0?depth-RADIUS+.57:clearDepth;
   haze.far=veil>0?haze.near+(5.65+extraDepth)/Math.sqrt(veil):clearDepth+1;
   haze.color.copy(ice).lerp(twilight,dark);

  }
  // Over the highest swaying firs, even at the low point of a wing beat.
  // Rebuild the backdrop from reference colours, never tint last frame.
  if(context?.backdrop&&scene.background?.isColor){
    scene.background.copy(context.backdrop);
    if(weather&&airPath>0)scene.background.lerp(blue,.87*clamp(weather.clear)*(1-dark)*airPath)
      .lerp(storm.copy(overcast).lerp(dusk,dark),.76*clamp(weather.cloud)*airPath);
  }
  // The ordinary flight band stays just below the snow cloud layer.
  const leadLon=-.68+t*.077,leadLat=.86+.095*Math.sin(t*.099);
  off=0;
  for(let k=0;k<flock;k++){
   const offset=k===0?0:Math.ceil(k*.5)*(k%2===1?-.035:.035);
   const u=(t-flockTap[k])/2.63,arc=u>0&&u<1?Math.sin(Math.PI*u)**2:0;
   const lon=leadLon-k*.045+.073*arc,lat=leadLat+offset+(k%2?-.105:.105)*arc,h=RADIUS+2.24+relief+.47*arc+Math.sin(t*1.3+k)*.036;
   polar(lon,lat,norm);base.copy(norm).multiplyScalar(h);flockN[k].copy(base);if(!k)firstBird.copy(base);
   polar(lon+.01,lat,ahead);forward.subVectors(ahead,norm).normalize();right.crossVectors(norm,forward).normalize();
   const beat=Math.sin(t*7.5+k*.87+arc*2.9)*(.58+.29*arc);
   scale=k===2?.76:.84;
   const flex=Math.abs(beat),p=profile.p;
   for(let i=0,j=0;i<perGoose;i++,j+=3)vertex(p[j]-sweep[i]*flex,p[j+1]+beat*lift[i],p[j+2]);
  }
  wings.needsUpdate=true;
  if(!getStats)return;
  // Only the proof harness needs a CPU witness of the seed motion.
  let visible=0;
  for(let i=0;i<ink.drawRange.count;i++){
   const p=(seeds[i*3+2]+wind.x*(13+marks[i*3]))%1;
   const rank=(marks[i*3+2]*.754877666+.11)%1;
   const weight=T.MathUtils.smoothstep(rate-rank*.82,0,.18)*(1+.27*fall.z);
   if(weight*Math.min(1,p*8,(1-p)*8)*(.51+marks[i*3]*.044)*(i<total/2?1:extra.value)>.20)visible++;
  }
  const first=polar(wind.y+Math.sin(wind.z)*(.018+.017*gust),seeds[1]+Math.sin(wind.w)*(.016+.013*gust),norm)
   .multiplyScalar(RADIUS+.19+(.70+.86*fall.z)*(1-(seeds[2]+wind.x*13)%1));
  return {snow:ink.drawRange.count,active:visible,clouds:clouds?.count??0,birds:flock,t,sun:solar,moon:lunar,wildlife:wild,airDraws:1+Number(snow.visible)+Number(!!clouds?.count),haze:haze?[haze.near,haze.far]:null,
   stars:starState,backdrop:scene.background?.isColor?scene.background.getHexString():null,firstSnow:first.toArray(),firstCloud:clouds?.first.toArray()??null,firstBird:firstBird.toArray()};
 }
 update(0);
 return {update,syncSky,moon,wildlife,flockTap,flockN,geese,interests:wildlife?.interests??[]};
}




