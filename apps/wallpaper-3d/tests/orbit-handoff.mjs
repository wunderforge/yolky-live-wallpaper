import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {keepSnowOrbit} from '../web/src/planet/snow-orbit-memory.js';
import {twistController} from '../web/src/planet/snow-twist.js';
import {makeSphereMap,RADIUS} from '../web/src/planet/sphere-map.js';
import * as chart from '../public/map-review/map.mjs';
const source=fs.readFileSync('web/src/planet/approved-main.js','utf8'), V=T.Vector3,Q=T.Quaternion,UP=new V(0,1,0),X=new V(1,0,0);
const map=makeSphereMap(chart),base=map.toN([-7,15]),lodgeN=new V(.019484152657066916,.7413653673334863,.6708187235861273);
const script=source.slice(source.indexOf(' function updateCamera(){'),source.indexOf(' function dogScreen(){'))+'const resize=updateCamera,render=updateCamera;'+source.slice(source.indexOf(' const orbitMemory=keepSnowOrbit'),source.indexOf(' // The app now uses the wallpaper renderer'));
const applied='?native=1&keepOrbit=1', start=new Q().setFromRotationMatrix(new T.Matrix4().lookAt(base,new V(),UP));
function storage(){
  return {reads:0,writes:0,bytes:0,value:null,fail:false,now:0,
    getItem(key){assert.equal(key,'yolky.snow.applied.orbit.v1');this.reads++;if(this.fail)throw Error('denied');return this.value;},
    setItem(key,value){assert.equal(key,'yolky.snow.applied.orbit.v1');this.writes++;if(this.fail)throw Error('quota');this.value=value;this.bytes+=value.length;}
  };
}
function engine(store,search=applied){
 const handlers={},receiver={addEventListener:(name,fn)=>handlers[name]=fn,hidden:false,style:{},setPointerCapture(){}};
 const camera=new T.PerspectiveCamera(52,.475,.08,100),q=start.clone();
 const zoom={value:1},counts={nav:0,tap:0,greet:0};
 const ptr=new T.Vector2(),actor={},scope={T,zoom,ptr,sample(x,y){ptr.set(x/200-1,1-y/450)},mouseRay:new T.Raycaster(),hit:new V(),planetBody:new T.Sphere(new V(),RADIUS-.025),clock:0,actor,q,camera,RADIUS,UP,X,dq:new Q(),reviewScale:1,framing:.741,twistController,landscape:{home:{lodgeN}},alpine:false,alpineView:null,
   keepSnowOrbit:(q,params,options)=>keepSnowOrbit(q,params,{...options,storage:()=>store,now:()=>store.now}),location:{search},window:receiver,canvas:receiver,document:receiver,
   prime(){q.copy(start);},review:'',yaw:0,pitch:0,overDog(){return actor;},dogCandidates(){return [actor,null];},
   reactions:{fireOverlap(){return false;},resetFires(){},tap(){counts.tap++;}},askGreeting(){counts.greet++;},navigate(){counts.nav++;}
 };
 globalThis.window=receiver;new Function(...Object.keys(scope),script)(...Object.values(scope));delete globalThis.window;
 function emit(name,id=1,x=120,y=200){handlers[name]({button:0,pointerId:id,pointerType:'touch',clientX:x,clientY:y});}
 function vis(on){receiver.hidden=!on;emit('visibilitychange');}
 return {q,zoom,camera,counts,emit,vis,storageEvent:(key='yolky.snow.applied.orbit.v1',newValue=store.value)=>handlers.storage?.({key,newValue}),hasListener:!!handlers.storage,down:(...args)=>emit('pointerdown',...args),move:(...args)=>emit('pointermove',...args),up:(...args)=>emit('pointerup',...args)};
}
const close=(x,y)=>assert.ok(Math.abs(x.dot(y))>1-1e-13&&x.toArray().every((v,i)=>Math.abs(v-y.toArray()[i])<1e-14));
const status={};
// Use the real listener chain and real camera-distance formula, not synthetic
// scale state: the same projected framing must survive a WebView replacement.
function pinchStart(a){a.down(1,120,200);a.down(2,220,200);}
function cameraScale(a){
 const d=a.camera.position.length();
 assert.ok(d>RADIUS&&d+RADIUS<a.camera.far);
 return Math.tan(Math.asin(RADIUS/d))/(.741*Math.tan(T.MathUtils.degToRad(a.camera.fov/2)));
}
{
 const s=storage(),a=engine(s),peer=engine(s);
 pinchStart(a);
 for(const x of [220,223,217,224])a.move(2,x,201);
 assert.equal(a.zoom.value,1);close(a.q,start);assert.equal(s.writes,0);
 a.move(2,250);assert.ok(a.zoom.value>1.2);close(a.q,start);
 a.move(2,650);assert.equal(a.zoom.value,1.4);
 a.move(2,630);assert.ok(a.zoom.value<1.4&&a.zoom.value>1.3);
 a.move(2,180);assert.equal(a.zoom.value,.76);
 a.move(2,185);assert.ok(a.zoom.value>.76&&a.zoom.value<.85);
 const atRelease=a.zoom.value;a.up(2);a.move(1,80,230);
 assert.equal(a.zoom.value,atRelease);close(a.q,start);
 a.down(3,190,230);a.move(3,191,230);assert.equal(a.zoom.value,atRelease);
 a.move(3,225,230);assert.ok(a.zoom.value>atRelease);
 a.up(1);a.up(3);close(a.q,start);
 assert.deepEqual(a.counts,{tap:0,nav:0,greet:0});
 peer.storageEvent();
 for(const b of [a,peer,engine(s)]){
   assert.equal(b.zoom.value,a.zoom.value);assert.ok(Math.abs(cameraScale(b)-a.zoom.value)<1e-12);
 }
 const old=s.value;
 for(const suffix of ['&preview=1','&review=wolf']){
   const p=engine(s,applied+suffix);assert.equal(p.zoom.value,1);pinchStart(p);p.move(2,290);p.up(2);p.up(1);
   assert.equal(p.zoom.value,1.4);assert.equal(s.value,old);
 }
 status.pinch='jitter, both stops and reverse, reacquire, peer and cold restore, preview isolation';
}
{
 const s=storage(),a=engine(s);pinchStart(a);
 for(let i=1;i<=90;i++){
  const t=.04*i,r=100+3*Math.sin(i);
  a.move(2,120+r*Math.cos(t),200+r*Math.sin(t));assert.equal(a.zoom.value,1);
 }
 assert.ok(a.q.angleTo(start)>1);
 a.move(2,120+130*Math.cos(3.8),200+130*Math.sin(3.8));assert.ok(a.zoom.value>1.15);
 const prior=a.q.clone(),scale=a.zoom.value;
 a.emit('pointercancel',2);a.move(1,5,5);a.up(1);a.up(2);
 const b=engine(s);close(b.q,prior);assert.equal(b.zoom.value,scale);assert.equal(a.counts.greet,0);
 pinchStart(b);b.move(2,120);b.move(2,20);b.move(2,220);
 close(b.q,prior);assert.equal(b.zoom.value,scale);
 b.down(3,220,210);b.move(2,310);b.up(3);b.move(2,330);b.up(2);b.up(1);
 close(b.q,prior);assert.equal(b.zoom.value,scale);assert.equal(b.counts.greet,0);
 status.twist='pure through pi, mixed, cancel, crossing, third pointer';
}
{
 const s=storage(),legacy=new Q().setFromAxisAngle(UP,.35);
 s.value=JSON.stringify(legacy.toArray());
 const a=engine(s);close(a.q,legacy);assert.equal(a.zoom.value,1);assert.equal(s.writes,0);
 pinchStart(a);a.move(2,245);a.up(1);a.up(2);
 assert.equal(JSON.parse(s.value).zoom,a.zoom.value);
 const original=a.zoom.value;
 for(const zoom of [undefined,null,'1',false,-1,0,.759,1.401,1e90]){
  s.value=JSON.stringify({q:start.toArray(),zoom});a.storageEvent();
  close(a.q,legacy);assert.equal(a.zoom.value,original);
 }
 s.value=JSON.stringify({q:[0,0,0,0],zoom:.8});a.storageEvent();
 close(a.q,legacy);assert.equal(a.zoom.value,original);
 s.value=JSON.stringify(start.toArray());a.storageEvent();close(a.q,start);assert.equal(a.zoom.value,1);
 status.migration='legacy array to atomic, reject 10 invalid records, legacy peer';
}
{
 const s=storage(),a=engine(s);pinchStart(a);a.move(2,240);s.now=90;a.move(2,250);
 const b=engine(s);pinchStart(b);b.move(2,195);b.up(2);b.up(1);
 const saved=s.value;a.vis(false);assert.equal(s.value,saved);a.vis(true);
 assert.equal(a.zoom.value,b.zoom.value);assert.ok(b.zoom.value<1);
 status.zoomConflict='late outgoing hide preserves newer zoom';
}
for(const kind of ['pointerup','pointercancel','lostpointercapture','blur','pagehide','hidden']){
 for(const multi of [false,true]){
  const s=storage(),a=engine(s);a.down(3);if(multi)a.down(79,210,200);
  for(let i=0;i<23;i++){
    s.now+=7.5;
    if(multi)a.move(79,190,205+i*2.8);else a.move(3,145+i*6,165+i);
  }
  if(kind==='hidden')a.vis(false);else a.emit(kind,3,215,210);
  a.up(3);if(multi)a.up(79);a.emit('blur');a.emit('pagehide');a.vis(false);
  const b=engine(s);close(a.q,b.q);assert.equal(a.zoom.value,b.zoom.value);if(multi)assert.notEqual(a.zoom.value,1);assert.equal(a.counts.greet,0);
  assert.equal(s.writes,2);assert.ok(a.q.angleTo(start)>.13);
 }
}
status.termination='12 passed';
{
 const s=storage(),a=engine(s);pinchStart(a);
 for(let i=0;i<3600;i++){
   s.now=(i+1)*1000/120;
   a.move(2,220+26*Math.sin(i*.025));
 }
 a.up(2);a.up(1);close(a.q,start);
 assert.notEqual(a.zoom.value,1);assert.equal(a.zoom.value,engine(s).zoom.value);
 assert.ok(s.writes>0&&s.writes<=127);status.pinch30s120Hz={writes:s.writes,bytes:s.bytes};
}
{
 const s=storage(),a=engine(s);a.down();a.move(1,240);a.up();const orig=s.value;
 for(const scope of ['?native=1','?native=1&preview=1','?keepOrbit=1','?native=1&keepOrbit=1&review=owner','?native=1&keepOrbit=1&preview=1']){
  const b=engine(s,scope);close(b.q,start);b.down();b.move(1,335);b.up();b.vis(false);b.vis(true);
  assert.equal(s.value,orig);
 }
 assert.equal(s.writes,1);assert.equal(s.reads,1);
 const b=engine(s);b.vis(false);a.down();a.move(1,340);a.up();b.vis(true);close(a.q,b.q);
 b.down();b.up();assert.equal(b.counts.greet,1);assert.equal(s.writes,2);
 status.scopes='5, no leakage; warm refresh, tap ok';
}
{
 const s=storage();s.fail=true;
 const a=engine(s);a.down();a.move(1,225);a.move(1,230);a.up();s.fail=false;a.vis(false);close(a.q,engine(s).q);
 for(const broken of ['null','false','{}','0','[1e308,1,0,0]','[0,1,0,1]','[1,0,0]','notjson','[0,null,0,1]','[true,0,0,1]','[0,0,0,0]']){s.value=broken;close(start,engine(s).q);}
 status.faults='storage denied/recovery; 11 malformed records';
}
{
 const s=storage(),a=engine(s);a.down();
 for(let i=0;i<3600;i++){s.now=(i+1)*1000/120;a.move(1,170+100*Math.sin(i*.11),200+130*Math.cos(i*.14));}
 a.up();close(a.q,engine(s).q);assert.ok(s.writes<=127);status.drag30s120Hz={writes:s.writes,bytes:s.bytes};
}
{
 const s=storage(),a=engine(s);a.down();a.move(1,135);s.now+=80;a.move(1,250);
 const b=engine(s);a.vis(false);b.storageEvent();close(b.q,a.q);
 status.otherEngineAlreadyVisibleDeg=b.q.angleTo(a.q)*180/Math.PI;
 b.vis(true);close(a.q,b.q);
 const c=storage(),d=engine(c),e=engine(c);d.down();d.move(1,145);c.now=100;d.move(1,235);c.now=120;e.down();e.move(1,100);e.move(1,55);e.up();
 close(e.q,engine(c).q);d.storageEvent();d.vis(false);e.storageEvent();close(e.q,engine(c).q);
 status.lateHideOverwroteNewerDeg=e.q.angleTo(engine(c).q)*180/Math.PI;
}
{
 const s=storage(),a=engine(s);a.down();a.move(1,140);s.now+=95;a.move(1,265);
 status.abruptDestroyNoEndEventDeg=a.q.angleTo(engine(s).q)*180/Math.PI;
}
{
 const s=storage(),sender=engine(s),peer=engine(s),preview=engine(s,'?native=1&preview=1');
 assert.ok(sender.hasListener&&peer.hasListener&&!preview.hasListener);
 const before=s.reads;
 sender.down();sender.move(1,260);const stale=s.value;sender.move(1,370);sender.up();
 peer.storageEvent('other');assert.equal(s.reads,before);peer.storageEvent(undefined,stale);
 close(peer.q,sender.q);close(peer.camera.quaternion,sender.q);
 const last=peer.q.clone();peer.vis(false);
 sender.down();sender.move(1,170);sender.up();peer.storageEvent();close(peer.q,last);peer.vis(true);close(peer.q,sender.q);
 assert.equal(s.writes,3);
 status.observer='PASS ignored wrong key/preview; ignored hidden then restored latest; stale event reads latest';
}
{
 let checked=0;
 for(const kind of ['pointercancel','lostpointercapture','blur','pagehide','hidden']){
  for(const multi of [false,true]){
   for(const eventBeforeHide of [false,true]){
    const s=storage(),a=engine(s);a.down(1);a.move(1,200);s.now=100;a.move(1,240);
    if(multi){a.down(2,360);a.move(2,330,275);}
    const old=a.q.clone(),b=engine(s);
    b.down(4);b.move(4,60);b.move(4,33);b.up(4);
    const writes=s.writes,latest=b.q.clone();
    if(eventBeforeHide){a.storageEvent();close(a.q,old);}
    if(kind==='hidden')a.vis(false);else a.emit(kind,1);
    if(!eventBeforeHide)a.storageEvent();
    close(engine(s).q,latest);assert.equal(s.writes,writes);
    a.vis(false);a.vis(true);close(a.q,latest);
    checked++;
   }
  }
 }
 status.latePassive=checked;
}
const s=storage(),q=start.clone(),mem=keepSnowOrbit(q,new URLSearchParams(applied),{storage:()=>s,now:()=>s.now});
const perf=[];
for(let rep=0;rep<5;rep++){
 const t0=performance.now();
 for(let i=0;i<100000;i++){q.y=i/100000;s.now+=1000/120;mem.changed();}
 perf.push((performance.now()-t0)*1000/100000);
}
status.jsOnlyNoDiskMicrosPerMove=perf;
console.log(status);



