import assert from 'node:assert/strict';
import * as T from 'three';
import {darkness} from '../web/src/planet/sky-clock.js';
import {winterWeather,winterWeatherPreset} from '../web/src/planet/winter-weather.js';
import {createMelbourneSky,cruxView,galacticView,atmosphereAt} from '../web/src/planet/melbourne-sky.js';

const root=new T.Group(),camera=new T.PerspectiveCamera(52,678/1428,.08,100),up=new T.Vector3(.4,.8,.35).normalize();
const sky=createMelbourneSky(root,camera,up);
const epoch=date=>Date.parse(date)/1000;
const summer=epoch('2026-12-13T22:30:00+11:00'),winter=epoch('2026-07-13T22:30:00+10:00');
const state=(second,dark=1,weather={},t=0,clock)=>sky.update(t,{second,dark},weather,true,clock);
const a=state(summer),b=state(winter),group=root.children[0];
assert.equal(a.stars,5957);
assert.ok(a.crux.altitude>10&&a.crux.altitude<13&&a.crux.azimuth>160&&a.crux.azimuth<170);
assert.ok(b.crux.altitude>37&&b.crux.altitude<41&&b.crux.azimuth>215&&b.crux.azimuth<220);
assert.ok(a.galacticCentre.altitude<0&&b.galacticCentre.altitude>79);
assert.deepEqual(state(summer),a);
assert.equal(sky.update(0,{second:summer,dark:1},{},true,null,true).guide,true);
assert.equal(root.children[0].getObjectByName('Southern Cross finder').geometry.attributes.position.count,12);
assert.equal(state(summer).guide,false,'Live night never draws constellation guides');
assert.equal(sky.update(0,{second:summer,dark:0},{},true,null,true).guide,false);
assert.equal(state(summer,0).visible,false);
assert.equal(group.visible,false);
assert.ok(state(summer,1,{snow:1,cloud:1}).light>.16,'Open sky between opaque cloud silhouettes remains visible');
assert.ok(state(summer,1,{cloud:.5}).light<a.light);
const reported=epoch('2026-12-13T18:35:43+11:00');
const snowAtReport=winterWeather(reported), snowedNight=state(reported,1,snowAtReport);
assert.equal(snowAtReport.state,'light');
assert.ok(snowedNight.light>a.light*.5&&snowedNight.light<a.light*.72,'The bright stars should be legible between light snow clouds');
assert.ok(snowedNight.milkyWay>a.milkyWay*.38&&snowedNight.milkyWay<a.milkyWay*.54,'Snow dims the galactic band but should not erase it everywhere');
assert.equal(state(reported,0,snowAtReport).visible,false,'Do not turn an afternoon into night');
const storm=state(reported,1,winterWeatherPreset('heavy'));
assert.ok(storm.visible&&storm.light<.2&&storm.milkyWay>.09&&storm.milkyWay<snowedNight.milkyWay*.4,'Snowstorm attenuates the sky without toggling entire celestial sphere');
assert.ok(state(summer,1,{},0,{lunar:{up:1},cycle:.5}).milkyWay<a.milkyWay*.35);
assert.equal(sky.update(0,null,null,true),null);
assert.equal(group.visible,false);
const field=group.children.find(c=>c.isPoints);
assert.match(field.userData.attribution,/CC BY-SA 4\.0/);
const pos=field.geometry.attributes.position;
const crux=[[12.443311,-63.099092],[12.519429,-57.113212],[12.795359,-59.688764],[12.252427,-58.748928],[12.356031,-60.401147]].map(([h,d])=>{
 const a=h*Math.PI/12,b=d*Math.PI/180;
 const p=new T.Vector3(Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),Math.sin(b));
 const v=new T.Vector3();
 for(let i=0;i<pos.count;i++)if(v.fromBufferAttribute(pos,i).distanceTo(p)<.0001)return v;
 assert.fail('Missing Southern Cross member');
});
for(const [w,h,fov] of [[678,1428,52],[1920,1080,38]]){
 const cam=new T.PerspectiveCamera(fov,w/h,.08,100);
 cam.setViewOffset(w,h,0,-.236*h,w,h);
 galacticView(winter,up,cam.quaternion,cam);
 cam.updateMatrixWorld();
 const core=new T.Vector3().fromArray(b.galacticCentre.direction).project(cam);
 assert.ok(Math.abs(core.x)<1e-6&&Math.abs(core.y-.558)<.001,'Midwinter centre framed above globe');
 for(let k=0;k<365;k++){
   const second=summer+k*86400,s=state(second);
   assert.ok(s.crux.altitude>7,'Crux never sets at Melbourne');
   cruxView(second,up,cam.quaternion,cam);
   cam.updateMatrixWorld();
   for(const v of crux){
     const p=v.clone().applyQuaternion(group.quaternion).project(cam);
     assert.ok(Math.abs(p.x)<.5&&p.y>.25&&p.y<.87,'Crux inside sky framing');
   }
 }
}
let flashes=0,active=false;
for(let t=0;t<450;t+=.1){
 const event=state(summer+t,1,{},t).meteor;
 if(!active&&event)flashes++;
 active=event;
}
assert.equal(flashes,4);
assert.equal(field.geometry.attributes.position,pos);
let combinations=0,priorWeather=null,maxJump=0;
const states=new Set();
const shell=20;
assert.equal(atmosphereAt(shell-1,shell),1);
assert.equal(atmosphereAt(shell+1,shell),0);
assert.ok(atmosphereAt(shell,shell)>0&&atmosphereAt(shell,shell)<1);
for(const second of [summer,winter,...Array.from({length:11*24*60},(_,i)=>reported+i*60)]){
 if(second<reported){priorWeather=null;continue;}
 const wx=winterWeather(second);states.add(wx.state);
 for(const solar of [-18,-3,0,1,12]){
   const dark=darkness(Math.sin(solar*Math.PI/180));
   for(const moonPhase of [0,.25,.5,.75]){
     const moon={lunar:{up:.96},cycle:moonPhase};
     const white=sky.update(0,{second,dark},wx,true,moon,false,0);
     const clearSpace=sky.update(0,{second,dark},winterWeatherPreset('clear'),true,null,false,0);
     assert.equal(white.visible,clearSpace.visible);
     assert.equal(white.light,clearSpace.light);
     assert.equal(white.milkyWay,clearSpace.milkyWay);
     const below=sky.update(0,{second,dark},wx,true,moon,false,1);
     assert.ok(below.light<=white.light+1e-10&&below.milkyWay<=white.milkyWay+1e-10);
     if(solar< -10)assert.ok(below.visible&&below.milkyWay>.012);
     if(solar>6)assert.equal(below.visible,false);
     combinations++;
   }
 }
 if(priorWeather)maxJump=Math.max(maxJump,Math.abs(priorWeather.cloud-wx.cloud),Math.abs(priorWeather.snow-wx.snow));
 priorWeather=wx;
}
assert.deepEqual([...states].sort(),['clear','flurry','heavy','light']);
assert.ok(maxJump<.17,'weather samples should transition instead of jumping');
console.log('PASS atmosphere: '+combinations+' weather/solar/lunar combinations, smooth fronts and no outer-space climate tint');
console.log('PASS Melbourne: 5957 HYG, 5 Crux positions × 365 days × 2 lenses, seasonal alt/az, day hiding, weather, meteors');
