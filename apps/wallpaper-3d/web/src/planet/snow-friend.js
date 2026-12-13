import * as T from 'three';
import {Facets,card} from './winter-mesh.js';
import {RADIUS as LEGACY_RADIUS} from './sphere-map.js';
import {porchModes} from './porch-life.js';

const V=T.Vector3, smooth=T.MathUtils.smoothstep, clamp=T.MathUtils.clamp;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const GAP=.765;

// A little taller than Yolky, with a long saddle, ice-blue mask, white
// stockings, brushed-up plume and saffron scarf. Four batches; ground contact uses the shared atlas.
function husky(root){
 const actor=new T.Group();actor.name='Old friend in the saffron scarf';
 const ink=0x202735,slate=0x506071,frost=0x9cacb9,milk=0xfffbf1,scarf=0xc15e28;
 const paper=card(),b=new Facets(),h=new Facets(),a=new Facets(),paw=new Facets();
 // Matched cross-sections: the blaze is a coat boundary on the skull,
 // not a raised stripe. Build once and batch into the four moving pieces.
 function loft(target,count,rows,point,paint,reverse=false){
   const vertices=[],index=[],colors=[];
   const c=new T.Color();
   rows.forEach((row,i)=>{
     for(let j=0;j<count;j++){
       const angle=j*2*Math.PI/count;
       vertices.push(...point(row,Math.sin(angle),Math.cos(angle),j,i));
       c.set(paint(i,j));colors.push(c.r,c.g,c.b);
     }
     if(!i)return;
     for(let j=0;j<count;j++){
       const p=i*count+j,q=i*count+(j+1)%count;
       const same=(a,b)=>vertices[a*3]===vertices[b*3]&&vertices[a*3+1]===vertices[b*3+1]&&vertices[a*3+2]===vertices[b*3+2];
       if(!same(p-count,q-count))index.push(p-count,...(reverse?[p,q-count]:[q-count,p]));
       if(!same(p,q))index.push(q-count,...(reverse?[p,q]:[q,p]));
     }
   });
   const g=new T.BufferGeometry().setIndex(index);
   g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
   target.add(g,0xffffff);
 }
 const spindle=([z,y,r,d],sn,cs)=>[r*sn,y+d*cs,z];
 loft(b,12,[[-.245,-.023,0,0],[-.199,-.011,.086,.097],[-.135,.003,.116,.128],
   [-.035,.012,.108,.114],[.074,-.001,.124,.145],[.15,.015,.128,.15],[.201,.065,.082,.116],[.216,.072,0,0]],spindle,
   (i,j)=>[ink,ink,slate,slate,frost,milk,milk,milk,frost,slate,slate,ink][j],true);
 loft(b,12,[[-.095,.05,.152],[-.032,.119,.142],[.052,.145,.13],[.141,.118,.13],[.18,.089,.147],[.19,0,.147]],
   ([y,r,z],sn,cs)=>[r*sn,y-.04*cs,z+r*cs],(i,j)=>Math.min(j,12-j)<4?milk:slate);
 // Knit follows the contour of the bib. Tuck the two hems below
 // the coat rather than cutting the neckline with a rigid collar.
 loft(b,16,[[.026,.119],[.035,.146],[.047,.151],[.07,.149],[.079,.124]],
   ([y,r],sn,cs,j,i)=>{
     const drop=Math.max(0,1-Math.min(j,16-j)/2.4);
     return [r*sn,y-.04*cs-(i<2?.061:i===2?.045:.008)*drop,.135+(r+.005)*cs];
   },(i)=>i===1?0xa64220:scarf);
 const body=b.mesh(actor,'Silver saddle and tangerine scarf',paper);
 const ears=[];
 const mask=[.052,.075,.063,.015,-.025,-.032,-.04,-.04,-.04,-.04,-.04,-.032,-.025,.015,.063,.075];
 loft(h,16,[[-.101,0,0,.03],[-.08,.082,.07,.016],[-.054,.116,.097,.023],
   [.003,.14,.118,.006],[.03,.133,.118,.004],[.036,.132,.117,.004],
   [.1,.096,.088,-.004],[.13,.058,.048,-.014],[.14,0,0,-.014]],
   ([y,r,d,z],sn,cs,j,i)=>{
     const front=Math.min(j,16-j);
     if(i===3){y=Math.min(mask[j]-.006,.013);r=.133;}
     if(i===4||i===5){
       y=mask[j]+(i===5?.003:0);
       const k=Math.sqrt(Math.max(.15,1-((y-.013)/.127)**2));
       r=.14*k;d=.118*k;
     }
     if(i===6&&front<3)y=Math.max(mask[j]+.012,.103);
     return [r*sn,y,d*cs+z];
   },(i,j)=>i>=5?(i===5||i===6?ink:slate):Math.min(j,16-j)>5?slate:milk);
 for(const k of [-1,1]){
   ears.push(h.p.length/3);
   // Rounded triangular pinnae with the lining inset rather than intersecting cones.
   loft(h,8,[[.038,.078,.023,.022],[.087,.077,.05,.044],[.094,.084,.043,.033],
     [.156,.096,.019,.021],[.175,.099,.011,.011],[.181,.1,0,0]],
     ([y,x,r,d],sn,cs,j,i)=>[x*k+r*sn,y,-.012+d*cs+.08*(y-.09)-((i===2||i===3)&&!j?.007:0)],
     (i,j)=>(i===2||i===3)&&Math.min(j,8-j)<=1?(j?0x825c61:0xc28579):ink);
   // Low-profile almond sockets; dark pupils and a lower crescent of
   // glacial blue. The catchlights favour the same side in both eyes.
   const eyeX=k*.055,eyeY=.024;
   loft(h,12,[[.025,.02,-.007,0],[.022,.018,.001,0],[.0175,.014,.003,-.001],
     [.014,.012,.004,.002],[0,0,.006,0]],
     ([r,d,z,dy],sn,cs)=>{
       const dx=r*cs,py=d*sn*(1-.22*Math.abs(cs))+.047*k*dx+dy;
       return [eyeX+dx,eyeY+py,.111+z-k*.38*dx-.08*py];
     },(i,j)=>i===2?(j>=6?0x62acc4:0x23434d):0x111624);
   const gleam=new V(eyeX-.005,eyeY+.006,.118+k*.002);
   for(let i=0;i<6;i++){
     const u=i*Math.PI/3,v=u+Math.PI/3;
     h.face(0xffffff,gleam,new V(gleam.x+.0047*Math.cos(u),gleam.y+.0047*Math.sin(u),gleam.z-.001),
       new V(gleam.x+.0047*Math.cos(v),gleam.y+.0047*Math.sin(v),gleam.z-.001));
   }
 }
 // One uninterrupted lip line, wider at the smile corners. Gentle
 // taper from the bridge of the snout to the soft black nose.
 loft(h,10,[[.057,-.012,.086,.057],[.095,-.02,.08,.051],[.126,-.021,.064,.044],
   [.16,-.025,.053,.036],[.184,-.028,.045,.026],[.19,-.027,0,0]],
   ([z,y,r,d],sn,cs)=>[r*sn,y+d*cs,z],()=>milk,true);
 loft(h,8,[[.066,-.037,.068,.009],[.109,-.051,.061,.011],[.139,-.059,.047,.013],
   [.174,-.059,.04,.014],[.181,-.062,0,0]],spindle,()=>0x38242b,true);
 const jawBegin=h.p.length/3;
 loft(h,8,[[.049,-.057,.074,.034],[.105,-.073,.059,.023],[.148,-.081,.047,.018],[.18,-.077,0,0]],spindle,()=>milk,true);
 h.chip(0xe17676,0,-.068,.17,.046,.016,.033);
 const jawEnd=h.p.length/3;
 loft(h,8,[[.163,-.008,.027,.013],[.184,-.007,.036,.022],[.198,-.007,.03,.018],[.205,-.007,0,0]],
   ([z,y,r,d],sn,cs)=>[sn*r*(1+.23*cs),y+cs*d,z],()=>0x181821,true);
 const head=h.mesh(actor,'Husky mask and lake-blue eyes',paper);
 const jaw=head.geometry.attributes.position,rest=jaw.array.slice(jawBegin*3,jawEnd*3);
 let opened=false;
 // Brief, offset ear flicks. Only dirty vertices on the attack/release
 // of a flick; ear roots stay planted in the mask, including in a bow.
 const pinnae=ears.map(start=>({start,rest:jaw.array.slice(start*3,(start+48)*3),last:0}));
 function flick(clock,wag,bow,nap){
   for(let i=0;i<2;i++){
     const ear=pinnae[i],time=(clock+i*.16)%5.9;
     const a=(time<.43?Math.sin(Math.PI*time/.43)**2:0)*(.64+.36*wag)*(1-nap)+.32*bow;
     if((Math.abs(a-ear.last)<.025&&a*ear.last!==0)||a===ear.last)continue;
     ear.last=a;
     for(let k=0;k<48;k++){
       const t=Math.max(0,ear.rest[3*k+1]-.093)*a;
       jaw.setXYZ(ear.start+k,ear.rest[3*k]+(i?1:-1)*.24*t,ear.rest[3*k+1]-.08*t,ear.rest[3*k+2]-.38*t);
     }
     jaw.addUpdateRange(ear.start*3,144);jaw.needsUpdate=true;
   }
 }
 function openJaw(amount){
   if(!amount&&!opened)return;
   for(let i=jawBegin;i<jawEnd;i++){
     const k=(i-jawBegin)*3;
     jaw.setY(i,rest[k+1]-amount*.012*clamp((rest[k+2]-.075)/.09,0,1));
   }
   jaw.addUpdateRange(jawBegin*3,rest.length);jaw.needsUpdate=true;opened=amount>0;
 }
 loft(a,7,[[0,0,.057,0],[.035,-.068,.055,.43],[.105,-.101,.061,1.38],
   [.166,-.083,.063,2.06],[.19,-.025,.051,2.88],[.19,.032,.031,3.5],[.169,.059,0,3.89]],
   ([y,z,r,t],sn,cs)=>[sn*r,y+cs*r*Math.cos(t),z+cs*r*Math.sin(t)],
   (i,j)=>i>=4?milk:i===3?frost:slate);
 const tail=a.mesh(actor,'White plume',paper);
 loft(paw,6,[[-.214,.003,.031],[-.122,0,.034],[-.08,-.002,.051],[-.031,0,.061],[.012,0,.054],[.049,0,0]],
   ([y,z,r],sn,cs)=>[r*.82*sn,y,z+r*cs],(i)=>i<3?milk:frost);
 paw.chip(milk,0,-.21,.016,.085,.059,.109);
 const feet=new T.InstancedMesh(paw.geometry(),paper,4);
 feet.name='Four white stockings';feet.instanceMatrix.setUsage(T.DynamicDrawUsage);
 feet.boundingSphere=new T.Sphere(new V(0,.137,0),.46);actor.add(feet);
 root?.add(actor);
 const leg=new T.Matrix4(),scale=new V();
 function pose(clock,gait,motion,bow,sniff,look,wag,tilt,sit,lift,nap,spring){
   if(jaw.updateRanges.length>8){jaw.clearUpdateRanges();jaw.addUpdateRange(0,jaw.array.length);}
   openJaw(0);flick(clock,wag,bow,nap);
   const bounce=motion*.017*(1-Math.cos(gait*2)),breath=.005*Math.sin(clock*3.4)-.011*bow*(.5+.5*Math.sin(clock*10));
   const hip=.237+bounce-.118*sit-.13*nap+spring;
   const shoulder=.237+bounce+breath-.125*bow-.131*nap+spring;
   body.position.set(0,(hip+shoulder)*.5,-.01*bow-.028*sit);
   body.rotation.x=Math.atan2(hip-shoulder,.285);
   body.scale.x=1+breath*3+.035*bow;
   body.rotation.z=.052*motion*Math.sin(gait-.3)+.037*wag*Math.sin(clock*10.7-.7)*(1-nap);
   head.position.set(0,shoulder+.105-.047*bow-.099*sniff-.058*nap+.052*lift,.178+.019*bow+.016*sniff-.08*sit+.015*nap);
   head.rotation.set(.91*sniff-.09*bow-.084*wag+.058*motion*Math.sin(gait*2)-1.14*lift+.22*nap,look,tilt,'YXZ');
   tail.position.set(0,hip+.024+.026*bow,-.199-.03*sit);
   tail.rotation.set(.13+.19*wag+.05*Math.sin(clock*4.1)-.86*nap,(.14+.83*wag)*Math.sin(clock*10.7+.34*Math.sin(clock*3.2))+1.18*nap,0,'YXZ');
   for(let i=0;i<4;i++){
     const side=i%2?1:-1,fore=i<2?1:-1,wave=side*fore*motion;
     const stride=.083*wave*Math.sin(gait),lift=.047*Math.max(0,wave*Math.cos(gait));
     const y=fore===1?shoulder:hip;
     const dy=Math.max(.045,y-lift-spring),dz=stride+(fore===1?.133*bow+.112*nap:.103*sit+.084*nap);
     leg.makeRotationX(-Math.atan2(dz,dy)).scale(scale.set(1,Math.hypot(dy,dz)/.237,1));
     leg.setPosition(side*(.067+.017*bow+.018*nap),y,.146*fore);
     feet.setMatrixAt(i,leg);
   }
   feet.instanceMatrix.needsUpdate=true;
 }
 return {actor,pose,head,openJaw};
}

export function createSnowFriend({map,root,store=null,random=Math.random,modelFactory=null}){
 const RADIUS=map.radius??LEGACY_RADIUS;
 const f={visible:false,leaving:false,phase:'away',n:new V(),s:0,lane:0,invite:false,nearby:false,distance:Infinity,playing:false,
   actor:null,radius:.39,targetS:.65};
 const forward=new V(),side=new V(),toDog=new V(),basis=new T.Matrix4(),p=new V(),trial=new V(),axis=new V(),tangent=new V();
 let doll=null,review='',clock=0,age=0,limit=0,playLeft=0,round=0,q=0,next=0,quiet=0;
 let responded=false,yaw=0,gait=0,v=0,dest=0,pace=0,hand=1,plays=0,peeks=0;
 let bow=0,sniff=0,wag=0,look=0,last=0,seen=0,sit=0,lift=0,nap=0,viewer=null,asleep=false;
 const range=(lo,hi)=>lo+(hi-lo)*random();
 // The dogs share the main trail only near the yard. The Husky branches
 // out of the old passing bay and follows the far edge of the meadow.
 // q is continuous walked distance through the bend, never a spawn point.
 const alpine=RADIUS>LEGACY_RADIUS&&!!map.nodes?.bridge;
 const porchPaws=map.loop.read(.65,new V()).clone();
 const turnout=-2.34,spur=-.98;
 const bellSeatS=.17,bellSeatSide=.94;
 const river=alpine?map.wrappedDelta(map.nodes.bridge.s,0)+.089+spur:0;
 const grassy=river+2.21;
 const tripKey='yolky.snow.husky.bank.v1';
 let outgoing=0,excursions=0,drinks=0,shared=0,trip=null,resume=null,focus=null,savedAt=-Infinity,calledHome=false,bellSession=false,bellSeat=false,togetherAt=Infinity;
 const sharedN=new V(),riverAim=new V();
 function setLeg(name,duration=0,to=q,speed=0){
   phase(name,duration,to,speed);
   trip.leg=name;
 }
 function saveTrip(seconds,force=false){
   if(!alpine||!store||review||!Number.isFinite(seconds)||!trip&&!force)return;
   if(!force&&seconds>=savedAt&&seconds-savedAt<4)return;
   savedAt=seconds;
   try{
     if(!trip){store.removeItem?.(tripKey);return;}
     store.setItem(tripKey,JSON.stringify({q,yaw,at:seconds,goal:trip.goal,back:trip.back}));
   }catch{}
 }
 function resumeTrip(){
   if(!alpine||review||!store)return;
   try{
     const s=JSON.parse(store.getItem(tripKey));
     if(s&&Number.isFinite(s.q)&&s.q>=river&&s.q<=-.44&&Number.isFinite(s.yaw)&&Number.isFinite(s.at)&&
       ['water','meadow','market'].includes(s.goal))resume=s;
   }catch{}
 }
 function walkHome(){
   trip.back=true;focus=null;
   setLeg('bank-home',0,-.61,.87);
 }
 function walkOut(){
   const destination=trip.goal==='water'?river:trip.goal==='market'?grassy:grassy+.68;
   setLeg('bank-trail',0,destination,.95);
 }
 function startTrip(kind){
   endGame();excursions++;
   trip={goal:kind,leg:'',back:false,noticed:false};
   if(trip.goal==='water'&&q>grassy+.25)setLeg('meadow-trot',0,grassy+.25,.92);
   else walkOut();
   saveTrip(last,true);
 }
 function finishTrip(){
   trip=null;focus=null;outgoing=clock+range(64,149);
   next=clock+range(7,29);phase('listen',range(2,5));
   saveTrip(last,true);
 }
 function travelPlan(night,passing,dogS,dogN,awayCue,cueN,alert,dogPath){
   // The ascending ridge and descending meadow tracks cross twice. A road
   // approach from either side gets priority. Retreat along our own bank
   // until the trail is clear, then resume the original direction of travel.
   const crossing=dogPath===map.routes.ridge||dogPath===map.routes.valley;
   if(crossing&&dogN&&map.metres(dogN,map.nodes.market.n)<4.4){
     if(f.phase!=='crossing'){
       place(q-.04,trial);
       const bank=map.metres(trial,dogN)>f.distance;
       const stop=f.s> -3.75?q:bank?river:-3.66+spur;
       focus=dogN;setLeg('crossing',0,stop,.96);
     }
     return;
   }
   if(f.phase==='crossing'){
     focus=null;if(trip.back)walkHome();else walkOut();return;
   }
   const passingHome=dogS<.5&&dogS> (passing?-5.45:-2.63);
   // Rejoin at the turnout, not on top of a dog coming up the road.
   if(trip.back&&q<=turnout+.01&&passingHome){
     if(f.phase!=='pathside')setLeg('pathside',0,turnout,.87);
     return;
   }
   if(trip.back&&q>turnout+.01&&passingHome&&passing){
     if(f.phase!=='pathside')setLeg('pathside',0,turnout,1.22);
     return;
   }
   if(f.phase==='greet'&&trip.paused){
     const prior=trip.paused;trip.paused=null;
     setLeg(prior.name,prior.remaining,prior.dest,prior.pace);return;
   }
   if(f.phase==='pathside'||f.phase==='greet'){
     if(trip.back)walkHome();else walkOut();
     return;
   }
   if(alert&&cueN&&map.metres(f.n,cueN)<3.4){
     if(f.phase!=='alarm')setLeg('alarm',.55);
     focus=cueN;return;
   }
   if(f.phase==='alarm'){focus=null;walkHome();return;}
   if(f.phase==='watch-together'){
     if(age<limit)return;
     focus=null;
     if(trip.back)walkHome();else walkOut();
     return;
   }
   if(!trip.noticed&&q<turnout-.66&&f.phase!=='drink-bank'){
     const cue=awayCue?.n??cueN;
     const target=cue?.lengthSq?.()>.9&&map.metres(f.n,cue)<3.55?cue:null;
     if(target&&dogN&&map.metres(dogN,target)<3.7||f.distance<1.68&&dogS< -2.35){
       trip.noticed=true;shared++;
       focus=sharedN.copy(target??dogN);
       setLeg('watch-together',range(1.55,3.3));return;
     }
   }
   if(age<limit||pace&&Math.abs(dest-q)>.002)return;
   switch(f.phase){
     case 'meadow-trot':setLeg('meadow-sniff',range(2.3,4.9));break;
     case 'meadow-sniff':walkOut();break;
     case 'bank-trail':
       if(trip.goal==='water'){
         drinks++;place(river-.39,riverAim);focus=riverAim;setLeg('drink-bank',range(3.8,5.3));
       }
       else if(trip.goal==='market'){
         focus=sharedN.copy(map.loop.read(f.s,trial));setLeg('watch-stall',range(4.4,8.2));
       }else setLeg('meadow-rest',range(6.7,17.5));
       break;
     case 'drink-bank':setLeg('shake-dry',1.32);break;
     case 'bank-home':finishTrip();break;
     default:focus=null;walkHome();
   }
 }
 function phase(name,duration=0,target=q,speed=0){
   f.phase=name;age=0;limit=duration;dest=target;pace=speed;
 }
 // A curved turnout on the left by the firs. On the narrow path to
 // the bridge, the two can pass only if the resident first ducks in here.
 // On a long shore walk, the Husky can wait out of the way, pick up
 // Yolky's trail and stop at the old forest. Never jump between routes.
 let hike=null,shoreSeen=false,lookYaw=0,visitorArc=false;
 const forestS=alpine?map.wrappedDelta(64.63,0):0;
 function closeWalk(){
   hike=null;focus=null;outgoing=clock+range(45,95);
   phase('listen',2.4);next=clock+range(11,23);
 }
 function shoreWalk(shore,dogS,dogPath,dogN){
   const road=dogPath===map.loop;
   if(!shore)shoreSeen=false;
   if(shore&&!shoreSeen){
     shoreSeen=true;
     if(!trip&&!hike&&!visitorArc&&!f.playing&&road&&dogS>-.15&&q>turnout-.01&&(review==='shore-visit'||!review&&random()<.47)){
       hike={stage:'bay',until:clock+26};endGame();phase('forest-yield',0,turnout,1.23);
     }
   }
   if(!hike)return false;
   if(hike.stage==='bay'){
     if(!shore||clock>hike.until){closeWalk();return false;}
     if(q>turnout+.002){
       if(f.phase!=='forest-yield')phase('forest-yield',0,turnout,1.23);
       return true;
     }
     if(dogS> -3.35)return true;
     // Same exact normal at the branch point; switch parameterisation.
     q=-1.36;hike.stage='out';f.s=q;f.lane=spur;
   }
   if(hike.stage==='out'){
     if(!shore||!road||dogS>f.s+.2){
       hike.exitLane=f.lane;hike.exitQ=q;hike.stage='home';
     }else if(q<=forestS+.002){
       hike.stage='watch';hike.until=clock+9.3;
       phase('forest-watch',9.3);focus=dogN;return true;
     }else{
       const bridgeS=map.wrappedDelta(map.bridge,0);
       const onDeck=Math.abs(dogS-bridgeS)<map.span+.23;
       const goal=Math.max(forestS,dogS+1.01,onDeck?bridgeS+map.span+.25:-Infinity);
       if(f.phase!=='forest-follow')phase('forest-follow',0,goal,1.23);
       pace=q> -2.43?.81:1.23;
       dest=Math.min(q,goal);return true;
     }
   }
   if(hike.stage==='watch'){
     if(shore&&clock<hike.until){focus=dogN;return true;}
     hike.stage='home';
   }
   if(hike.stage==='home'){
     focus=null;
     if(q>=-.625){closeWalk();return true;}
     if(f.phase!=='forest-home')phase('forest-home',0,-.61,hike.exitLane?.66:1.18);
   }
   return true;
 }
 const alertDir=new V(),alertInv=new T.Quaternion();
 function bearBark(focusN,beat=0){
   if(!f.visible||!focusN||f.phase==='greet'||!doll||f.n.lengthSq()<.9)return;
   const weight=clamp(Number.isFinite(beat)?beat:0,0,1);
   alertDir.copy(focusN).applyQuaternion(alertInv.copy(f.actor.quaternion).invert());
   const angle=clamp(Math.atan2(alertDir.x,alertDir.z),-1.25,1.25);
   lookYaw+=clamp(angle-lookYaw,-.155,.155);
   if(doll.bark){doll.bark(weight,lookYaw);return;}
   doll.head.rotation.set(-.18-.21*weight,lookYaw,.045*weight,'YXZ');
   doll.openJaw(weight);
 }
 function place(z,out,commit=false){
   const bend=clamp((-z-1.1)/.52,0,1);
   const road=hike&&hike.stage!=='bay';
   const s=road?z:alpine&&z<turnout?z-spur:z>=-1.10?z:-1.1-.26*bend*(2-bend);
   const ordinary=road?(hike.stage==='out'?spur*smooth(s,-2.43,-1.36):(hike.exitLane||0)*(1-smooth(s,hike.exitQ??-2,-.64))):visitorArc?.19*smooth(s,-.81,-.37)*(1-smooth(s,-.18,.38)):z>=-1.10?.052*Math.sin(5*z)*smooth(z,-1.1,-.6):z-s;
   const lane=ordinary+(bellSeat?bellSeatSide*smooth(s,-.45,bellSeatS):0);
   map.trailBed(map.loop,s,out,p,tangent);
   axis.crossVectors(out,tangent).normalize();
   out.addScaledVector(axis,lane/RADIUS).normalize();
   if(commit){f.s=s;f.lane=lane;forward.copy(tangent);side.copy(axis);}
 }
 function reset(kind=''){
   hike=null;shoreSeen=false;lookYaw=0;visitorArc=false;
   calledHome=bellSession=bellSeat=false;togetherAt=Infinity;
   responded=false;review=kind;
   excursions=drinks=shared=0;trip=focus=resume=null;f.away=false;savedAt=-Infinity;
   outgoing=alpine?(kind==='ramble'?1.7:range(21,49)):Infinity;
   resumeTrip();f.visible=!porchModes.has(kind);f.invite=f.nearby=f.playing=false;
   f.distance=Infinity;f.targetS=.65;viewer=null;
   last=seen=clock=yaw=gait=v=bow=sniff=wag=look=peeks=playLeft=nap=lift=sit=round=plays=quiet=0;
   if(!f.visible){if(doll)doll.actor.visible=false;phase('away');return;}
   if(!doll)doll=modelFactory?modelFactory(root):husky(root);
   f.actor=doll.actor;f.actor.visible=true;
   q=kind==='friend'?-.473:range(-.78,-.46);hand=random()<.5?-1:1;
   next=range(8,18);
   place(q,f.n,true);
   phase(kind==='friend'?'invite':'listen',kind==='friend'?2.4:range(2,5));
   pose(0,null,null);
 }
 function endGame(){
   f.playing=f.invite=false;playLeft=0;next=clock+range(96,235);
 }
 function greet(viewerN){
   if(!f.visible||!viewerN||f.phase==='greet')return false;
   if(trip)trip.paused={name:f.phase,remaining:Math.max(.03,limit-age),dest,pace};
   viewer=viewerN;endGame();phase('greet',3.56);return true;
 }
 function requestHome(){
   if(!f.visible||calledHome||f.phase==='bell-wait')return false;
   viewer=null;endGame();calledHome=bellSession=true;
   return true;
 }
 function accept(){
   if(hike||trip||asleep||!f.nearby||f.phase==='alarm'||f.playing||f.distance>1.15||f.phase==='greet'||f.phase==='yield')return false;
   responded=true;f.playing=true;f.invite=false;plays++;playLeft=range(10.3,12.2);round=0;
   phase('bow',range(.95,1.48));return true;
 }
 function reception(traveler,dogS){
   const t=traveler?.playAge??-1;
   if(visitorArc&&(t<5.5||t>=9.8||dogS<.43)){
     focus=null;
     if(q>-.82){if(f.phase!=='guest-return')phase('guest-return',0,-.87,1.48);return true;}
     visitorArc=false;phase('listen',1.4);return false;
   }
   if(!traveler||f.playing||q< -1.3||dogS<.43)return false;
   if(t<0){
     if(q>-.86){if(f.phase!=='guest-side')phase('guest-side',0,-.88,.83);return true;}
     if(f.phase==='wander'&&dest>-.86)dest=-.88;
     return false;
   }
   focus=traveler.dogN;
   if(t<5.5){
     if(q>-.82){if(f.phase!=='guest-side')phase('guest-side',0,-.87,1);return true;}
     const name=t>3.83?'guest-bow':'guest-watch';
     if(name!==f.phase)phase(name,name==='guest-bow'?1.51:4);
   }else if(t<9.8){
     visitorArc=true;
     if(f.phase!=='guest-chase')phase('guest-chase',0,q,1.39);
     dest=Math.min(1.36,dogS-.93);
   }else{
     focus=null;return false;
   }
   return true;
 }
 function decide(sleeping,busy,night,passing,meeting,cueN,dogS,alert,dogN,awayCue,dogPath,shore,traveler){
   if(!meeting)responded=false;
   // The dog at home may need to vacate the narrow path to let its
   // returning friend in. A door-bell hold must not disable the turnout.
   if((calledHome||f.phase==='bell-wait'||f.phase==='bell-yield')&&!trip&&!hike&&
     !bellSeat&&dogPath===map.loop&&dogS>-5.45&&dogS<.27&&
     (f.phase==='bell-yield'||passing&&f.s<dogS-.05)){
     calledHome=true;
     if(f.phase!=='bell-yield')phase('bell-yield',0,turnout,1.32);
     return;
   }
   if(calledHome){
     // Finish existing exit geometry through its own route. Never reset q
     // or switch its coordinate system while the dog is mid-stride.
     if(hike&&shoreWalk(false,dogS,dogPath,dogN))return;
     if(visitorArc&&reception(null,dogS))return;
     if(trip){
       if(!trip.back){trip.noticed=true;trip.paused=null;walkHome();}
       travelPlan(night,passing,dogS,dogN,null,cueN,alert,dogPath);
       return;
     }
     // If already ahead in the short shared passage, go forward out of
     // its way rather than reversing into the other dog to reach the bay.
     if(alpine)bellSeat=true;
     const seat=bellSeat?bellSeatS:-.61;
     if(Math.abs(q-seat)<.012){calledHome=false;focus=null;togetherAt=Infinity;phase('bell-wait');return;}
     if(f.phase!=='bell-run'){focus=null;phase('bell-run',0,seat,1.32);}
     return;
   }
   if(bellSession&&!calledHome&&f.phase==='greet'){
     if(age<limit)return;
     viewer=null;phase('bell-wait');
   }
   if(f.phase==='bell-wait'){
     // Branch parameters can look like the homestead's loop coordinate.
     // Wait for the real world-space arrival, not a matching route number.
     if(dogN&&map.metres(dogN,porchPaws)<.36)togetherAt=Math.min(clock,togetherAt);
     else togetherAt=Infinity;
     if(age<165&&clock-togetherAt<8.5)return;
     bellSession=false;togetherAt=Infinity;
     if(bellSeat){phase('bell-release',0,-.61,.81);return;}
     phase('listen',0);
   }
   if(!bellSession&&bellSeat){
     if(f.phase==='greet'&&age<limit)return;
     if(q>-.4501){
       if(f.phase!=='bell-release'){viewer=null;phase('bell-release',0,-.61,.81);}
       return;
     }
     bellSeat=false;
     phase('home',0,-.61,.55);
   }
   if(f.phase==='greet'&&age<limit)return;
   if(f.phase==='greet')viewer=null;
   if(alpine){
     if(shoreWalk(shore,dogS,dogPath,dogN))return;
     if(trip){travelPlan(night,passing,dogS,dogN,awayCue,cueN,alert,dogPath);return;}
     if(visitorArc||!passing&&!alert&&!meeting&&!sleeping){
       if(reception(traveler,dogS))return;
     }
     if(f.phase.startsWith('guest-')){focus=null;phase('listen',1.7);}
     const trailCue=awayCue&&dogS<0&&dogS> -6.6;
     if((!review||review==='ramble')&&!(passing&&dogS> -4.35&&dogS< -1.4&&q>turnout+.01)&&!meeting&&!alert&&!f.playing&&
       (clock>=outgoing||trailCue&&outgoing-clock<35)&&(!night||review==='ramble'||clock>outgoing+58)){
       startTrip(trailCue?'market':review==='ramble'||excursions===0||random()<.52?'water':'meadow');
       return;
     }
   }
   // Let a returning dog through. Hold in the turnout until the last
   // half-body clears, even when the camera or direction changes mid-pass.
   if(passing&&dogS<.46&&dogS>-5.08||f.phase==='yield'&&dogS<.51&&dogS>-5.16&&(passing||dogS> -2.46)){
     if(f.phase!=='yield'){endGame();phase('yield',0,-2.34,1.28);}
     return;
   }
   if(f.phase==='yield')phase('home',0,-.54,.62);
   if(alert&&cueN){
     if(f.phase!=='alarm'){endGame();phase('alarm',.55);}
     return;
   }
   if(f.playing){
     if(playLeft<=0||sleeping||busy&&!meeting||f.distance>2.45){
       endGame();phase('pant',range(2.8,5));return;
     }
     if(age<limit||pace&&Math.abs(dest-q)>.002&&age<2.6)return;
     switch(f.phase){
       case 'bow':phase('dart',0,range(-1.31,-1.05),1.39);break;
       case 'dart':phase('look-back',range(.76,1.46));break;
       case 'look-back':phase('feint',range(.53,.87));break;
       case 'feint':phase('chase',0,-.455,1.26);break;
       case 'chase':phase('pause',range(.57,1.12));break;
       default:
         if(++round===1&&playLeft>3.2){if(random()<.66)phase('bow',.72);else phase('dart',0,range(-1.18,-.95),1.32);}
         else {endGame();phase('pant',3.4);}
     }
     return;
   }
   if(meeting&&!responded&&f.phase!=='pant'){
     if(f.phase!=='invite')phase('invite',1.83);
     return;
   }
   if(cueN&&f.phase!=='listen-cue'&&quiet<=0){
     phase('listen-cue',range(1.45,3));quiet=5;return;
   }
   if(!busy&&!night&&!responded&&f.nearby&&clock>=next&&(!review||review==='friend')){
     phase('invite',range(1.7,2.5));next=clock+range(85,170);return;
   }
   if(age<limit||pace&&Math.abs(dest-q)>.002&&age<4.3)return;
   peeks++;
   if(f.phase==='wander'||f.phase==='home'){phase('sniff',range(2.2,4.4));return;}
   if(f.phase==='nap'||f.phase==='sit'){phase('listen',range(2,4));return;}
   if(random()<(night?.58:sleeping?.3:.16))phase(night||random()<.5?'nap':'sit',range(6,night?53:15));
   else if(random()<.72)phase('wander',0,q<-.6?range(-.61,-.455):range(-1.18,-.78),range(.37,.57));
   else phase('listen',range(2.5,5.5));
 }
 function pose(dt,dogN,cueN){
   const actor=doll.actor;
   actor.position.copy(f.n).multiplyScalar(RADIUS+map.height(f.n)+(hike?map.deckAt(f.s):0)-.001);
   forward.addScaledVector(f.n,-forward.dot(f.n)).normalize();
   side.crossVectors(f.n,forward).normalize();
   actor.quaternion.setFromRotationMatrix(basis.makeBasis(side,f.n,forward));
   const mix=1-Math.exp(-10*dt),name=f.phase;
   const drink=name==='drink-bank'?smooth(age,.25,.88)*smooth(limit-age,0,.43):0;
   const wantBow=name==='guest-bow'||name==='bow'||name==='invite'||name==='feint';
   const watching=name.startsWith('guest-')||f.nearby&&(f.playing||name==='listen'||name==='pant'||wantBow);
   const greeting=name==='greet',moving=pace&&Math.abs(dest-q)>.002;
   const aim=greeting?viewer:focus??((name==='listen-cue'||name==='alarm')&&cueN?cueN:watching?dogN:null);
   let bearing=yaw,elevation=0,gaze=.24*Math.sin(clock*1.94);
   if(moving){
     place(q+.02*Math.sign(dest-q),trial);
     toDog.subVectors(trial,f.n);
     bearing=Math.atan2(toDog.dot(side),toDog.dot(forward));
   }else if(aim){
     toDog.copy(aim);
     if(greeting&&toDog.lengthSq()>1.5){
       toDog.sub(actor.position).addScaledVector(f.n,-.31).normalize();
       elevation=clamp(Math.asin(clamp(toDog.dot(f.n),-1,1))+.07,.15,1.2);
     }
     if(Math.abs(toDog.dot(side))+Math.abs(toDog.dot(forward))>.0001)bearing=Math.atan2(toDog.dot(side),toDog.dot(forward));
   }
   const change=clamp(wrap(bearing-yaw),-dt*(greeting?10:7.3),dt*(greeting?10:7.3));
   yaw=wrap(yaw+change);actor.rotateY(yaw);
   gait+=Math.abs(change)*1.18;
   if(aim)gaze=clamp(wrap(bearing-yaw),-.72,.72);
   const salutation=greeting?smooth(age,.12,.66)*smooth(limit-age,0,.43):0;
   look+=mix*(gaze-look);lift+=mix*(salutation*elevation/1.14-lift);
   sit+=mix*((name==='sit'?1:salutation)-sit);nap+=mix*((name==='nap'||name==='meadow-rest'?1:0)-nap);
   bow+=mix*((wantBow?smooth(age,0,.22)*smooth(limit-age,0,.22):.84*drink)-bow);
   sniff+=mix*((name==='sniff'||name==='meadow-sniff'?.89+.10*Math.sin(9*clock):drink*(.93+.044*Math.sin(14*clock)))-sniff);
   wag+=mix*((greeting||watching?1:asleep?.08:.32)-wag);
   const tilt=(name==='shake-dry'?.5*Math.sin(age*26)*Math.sin(Math.PI*age/limit):0)+(greeting?.20:watching?.19:.047)*Math.sin(2.2*clock)*hand;
   const spring=name==='alarm'?.029*Math.pow(Math.max(0,Math.sin(age*12)),4):name==='feint'?.072*Math.sin(Math.PI*clamp(age/limit,0,1)):0;
   doll.pose(clock,gait,Math.min(1,v/.54),bow,sniff,look,wag,tilt,sit,lift,nap,spring);
   return Math.max(0,Math.cos(bearing-yaw));
 }
 function tick(dt,{seconds,dogN,dogS,sleeping=false,busy=false,night=false,passing=false,meeting=false,cueN=null,alert=false,awayCue=null,dogPath=map.loop,shore=false,people=null,traveler=null}={}){
   if(!f.visible)return f;
   dt=Number.isFinite(dt)?clamp(dt,0,.15):0;
   if(!Number.isFinite(seconds))seconds=last+dt;
   const gap=seconds-last;last=seconds;
   if(resume){
     // Apply the stationary checkpoint before the first rendered frame only.
     // A cold restart cannot resurrect yesterday's drink or a stale greeting.
     if(seconds>=resume.at-5&&seconds-resume.at<480){
       q=resume.q;yaw=resume.yaw;
       place(q,f.n,true);
       trip={goal:resume.goal,leg:'',back:!!resume.back,noticed:false};
       if(trip.back||seconds-resume.at>90)walkHome();else walkOut();
     }else saveTrip(seconds,true);
     resume=null;
   }
   // Do not replay an old invitation after suspend or an overnight clock change.
   if((gap>90||gap< -30)&&clock>0){
     viewer=focus=null;endGame();
     if(bellSession){togetherAt=Infinity;if(!calledHome)phase('bell-wait');}
     else if(trip)walkHome();else phase(night?'nap':'listen',range(1.5,5));
     next=clock+range(5,22);
   }
   clock+=dt;age+=dt;asleep=sleeping;playLeft-=dt;quiet-=dt;
   if(!(dogN?.lengthSq()>.9))dogN=null;
   f.distance=dogN?map.metres(dogN,f.n):Infinity;
   f.nearby=f.distance<=1.92;
   const along=Number.isFinite(dogS)?map.wrappedDelta(dogS,0):Infinity;
   decide(sleeping,busy,night,passing,meeting,cueN,along,alert,dogN,awayCue,dogPath,shore,traveler);
   // Turn before moving; never correct an overlap by teleporting either dog.
   const aligned=pose(dt,dogN,cueN),left=dest-q,dir=Math.sign(left);
   const budget=dt*pace*aligned*(1-Math.max(sit,nap));
   let travel=Math.min(Math.abs(left),budget);
   if(bellSeat&&travel>0){
     // The curved parking spur can be steeper than its road parameter.
     // Cap real stride distance before collision checks, including at 20 Hz.
     for(let k=0;k<3;k++){
       place(q+dir*travel,trial);
       const arc=map.metres(f.n,trial);
       if(arc<=budget*1.005)break;
       travel*=budget/arc;
     }
   }
   if(travel>0&&dogN){
     place(q+dir*travel,trial);
     if(map.metres(dogN,trial)<GAP&&map.metres(dogN,trial)<f.distance){
       travel=Math.min(travel,Math.max(0,f.distance-GAP)*.96);
       if(travel<.0001&&!trip&&!hike&&f.phase!=='yield'&&f.phase!=='bell-run'&&f.phase!=='bell-yield')dest=q;
     }
   }
   if(hike&&people&&travel>0){
     place(q+dir*travel,trial);
     for(const person of people){
       if(person.index<0||!person.actorN||person.action==='knocking')continue;
       const point=person.actorN;
       if(map.metres(point,trial)<.525&&point.dot(trial)>point.dot(f.n)){travel=0;break;}
     }
   }
   let moved=travel;
   if(travel>0){
     if(bellSeat){place(q+dir*travel,trial);moved=map.metres(f.n,trial);}
     q+=dir*travel;
     place(q,f.n,true);
     f.actor.position.copy(f.n).multiplyScalar(RADIUS+map.height(f.n)+(hike?map.deckAt(f.s):0)-.001);
     gait+=moved*2*Math.PI/.54;
   }
   if(dt)v+=(1-Math.exp(-15*dt))*(moved/dt-v);
   f.distance=dogN?map.metres(dogN,f.n):Infinity;
   f.nearby=f.distance<=1.92;
   f.away=!!trip||!!hike;
   if(trip)saveTrip(seconds);
   f.invite=f.nearby&&!f.playing&&!busy&&f.phase==='invite'&&(!night||review==='friend');
   f.targetS=f.phase==='feint'||f.phase==='chase'?.352:clamp(f.s+.84,-.49,.65);
   if(f.nearby)seen+=dt;
   return f;
 }
 function state(){
   return {visible:f.visible,leaving:false,phase:f.phase,s:f.s,lane:f.lane,invite:f.invite,nearby:f.nearby,
     distance:Number.isFinite(f.distance)?f.distance:null,playing:f.playing,
     away:f.away,callingHome:calledHome,outing:hike?'forest':trip?.goal??null,excursions,drinks,shared,visits:f.visible?1:0,plays,seen,bow,peeks,next,nap,sit,lift,wag,look,targetS:f.targetS};
 }
 return {reset,tick,accept,state,greet,bearBark,requestHome};
}
