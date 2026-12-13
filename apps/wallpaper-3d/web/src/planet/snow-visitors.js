import * as T from 'three';
import {wildlifePulse} from './world-rhythm.js';
import {RADIUS as LEGACY_RADIUS} from './sphere-map.js';
const V=T.Vector3,PI=Math.PI,ease=T.MathUtils.smoothstep;
const russet='#db5624',sun='#ff8c38',ivory='#fff2d8',boot='#492b31';
// Body + tail / body + ears. A family shares these two draw calls, not
// a mini scene graph of dozens of opaque objects per animal.
function fox(paper){
 const b=paper('Copper foxes'),tail=paper('Snow-tipped brushes');
 b.loft([[-.42,.31,0,0],[-.34,.30,.15,.16],[.07,.30,.16,.15],[.21,.31,.17,.185],[.30,.35,0,0]],russet,ivory,7);
 for(const k of [-1,1]){
   for(const z of [-.265,.135]){
     b.stem([k*.101,.31,z],[k*.103,.119,z+.033*k],.074,.047,russet,4);
     b.stem([k*.103,.15,z+.03*k],[k*.107,.007,z+.047*k],.049,.035,boot,4);
   }
   b.stem([k*.112,.566,.237],[k*.173,.829,.17],.111,.014,boot,4);
   b.tri([k*.03,.6,.302],[k*.197,.577,.32],[k*.162,.777,.208],sun);
   b.gem([k*.124,.42,.311],.116,.086,.106,ivory);
 }
 b.loft([[.05,.5,0,0],[.135,.511,.16,.144],[.264,.484,.209,.197],[.379,.477,.166,.13],[.458,.421,.085,.071],[.544,.4,.044,.028]],sun,ivory,7);
 b.gem([0,.415,.533],.054,.047,.047,boot);
 for(const k of [-1,1])b.gem([k*.109,.519,.395],.036,.034,.03,boot);
 tail.loft([[.03,0,.074,.076],[-.227,.03,.133,.137],[-.444,.168,.117,.13]],russet,'#b84222',6);
 tail.loft([[-.444,.168,.117,.13],[-.575,.256,.077,.082],[-.688,.355,0,0]],ivory,'#efcfa7',6);
 return [b.finish(),tail.finish(),[0,.28,-.32]];
}
export function hare(paper){
 const b=paper('Mountain hares'),ears=paper('Black-tipped ears'),cream='#fff4d4',gold='#c29572';
 // Winter coat: a cool pearl-grey guard hair over a warm ivory belly keeps
 // the hare legible on snow without turning it into a flat white blob.
 const winter='#d9e1e6',shadow='#aab8c2',under='#f7f1df';
 b.loft([[-.389,.204,0,0],[-.281,.248,.167,.213],[-.015,.25,.182,.20],[.139,.237,.128,.161],[.21,.24,0,0]],winter,under,7);
 b.gem([0,.201,-.389],.091,.098,.105,cream);
 // Layered cheek and shoulder planes read as dense winter fur at phone scale.
 b.loft([[.043,.366,0,0],[.143,.366,.143,.144],[.24,.361,.15,.133],[.341,.33,.105,.08],[.391,.327,0,0]],winter,under,7);
 b.tri([-.135,.282,.106],[.135,.282,.106],[0,.365,.185],shadow);
 b.tri([-.116,.302,.145],[0,.323,.212],[.116,.302,.145],under);
 for(const k of [-1,1]){
   b.gem([k*.121,.378,.266],.035,.032,.032,boot);
   b.gem([k*.125,.097,-.123],.105,.117,.168,under);
   b.stem([k*.079,.211,.128],[k*.081,.019,.205],.055,.042,under,4);
   ears.stem([k*.063,-.02,0],[k*.123,.30,-.111],.051,.068,winter,5);
   ears.stem([k*.123,.30,-.111],[k*.139,.408,-.141],.068,.012,shadow,5);
   ears.tri([k*.05,0,.05],[k*.181,.28,-.059],[k*.082,.28,-.055],'#d98d92');
   // Short inner-ear rim and cheek tuft, staying inside the original bound.
   ears.tri([k*.075,.052,-.013],[k*.118,.255,-.094],[k*.102,.255,-.068],'#f0b2b4');
   b.gem([k*.153,.333,.30],.017,.016,.014,under);
 }
 b.gem([0,.328,.383],.021,.017,.018,shadow);
 b.gem([0,.315,.405],.013,.010,.011,'#34252b');
 return [b.finish(),ears.finish(),[0,.46,.17]];
}
export function forestGuests({map,landscape,gifts,grazers,paper,reindeer,sit,seat,smudges}){
 const R=map.radius??LEGACY_RADIUS;
 const at=landscape.home.at,forest=[],species=[],matrix=new T.Matrix4(),local=new T.Matrix4(),z=new V(),tangent=new V();
 const alpine=!!map.nodes?.pasture;
 const n0=at(3.58,-.74),n1=at(2.30,-.72);
 const walk=n1.clone().sub(n0).normalize();
 const young=reindeer(true);young.root.name='Young deer by the lodge';
 sit(young.root,n0,walk,seat(map,n0),.433);young.den=young.root.position.clone();young.rest=young.root.quaternion.clone();
 gifts.add(young.root);
 // The alpine herd lives on the pasture. Preserve the explicit porch
 // demonstration only, with no phantom grazing target or shadow at home.
 young.root.visible=!alpine;
 if(!alpine)grazers.push(young);
 const shadows=[[young.root,.156,.267]];
 // Independent pockets, a wide gap between families. Always derive the
 // centres from the terrain and discard unsafe secondary sites.
 function colony(key,model,places){
   const [body,tip,origin]=model(paper),animals=[];
   for(const [s,l,size,sign,exitS,exitLane] of places){
     const n=at(s,l);
     const radius=size*.41;
     if(Math.min(map.waterClearance(n),landscape.obstacleClearance(n),map.nearPath(n))<radius)continue;
     const base=seat(map,n),root=new T.Group(),face=at(s+.32*sign,l+.27*(l>0?-1:1)).sub(n).normalize();
     sit(root,n,face,base,size);
     const a={key,id:animals.length,n,base,root,face,size,shift:0,home:root.quaternion.clone(),stamp:-100,rest:7+forest.length*2.86,
       sign,serial:forest.length,alert:false,forage:false,startle:-100};
     // The old greedy search checked dens placed so far, not the whole
     // family's paths. Reserve both directions of every escape strip.
     const end=at(exitS,exitLane);
     a.dir=end.clone().addScaledVector(n,-end.dot(n)).normalize();
     a.escape=Math.min(.40,R*Math.tan(map.metres(n,end)/R));
     a.end=n.clone().addScaledVector(a.dir,a.escape/R).normalize();
     forest.push(a);animals.push(a);shadows.push([root,.32*size,.47*size]);
   }
   const batches=[body,tip].map(m=>{
     const mesh=new T.InstancedMesh(m.geometry,m.material,animals.length);
     mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.name=m.name;
     mesh.frustumCulled=false;gifts.add(mesh);return mesh;
   });
   species.push({key,batches,animals,pivot:new V(...origin)});
 }
 // [trail position, lane, size, facing, escape position, escape lane].
 // Leave the gate turnout open for two dogs passing shoulders.
 colony('fox',fox,[
   ...(!alpine?[R===LEGACY_RADIUS?[-1.98,-1.56,.42,1,-2.13,-1.56]:[-2.10,-1.99,.42,1,-2.35,-2.08],[-1.30,-2.31,.34,-1,-1.24,-2.03]]:[]),
   [10.54,1.68,.46,1,10.56,2.02],[11.17,.99,.33,-1,11.46,1.08],[9.90,1.04,.315,1,10.01,.81]
 ]);
 colony('hare',hare,[
   ...(!alpine?[[1.66,2.22,.347,1,1.51,2.41],[2.27,2.27,.315,-1,2.65,2.24],[1.76,2.93,.268,-1,2.13,3.05]]:[]),
   [20.20,-1.03,.36,1,19.78,-.97],[21.13,-1.11,.331,-1,21.54,-1.03],[20.75,-1.70,.292,1,20.87,-1.94]
 ]);
 const ink=smudges(shadows);ink.frustumCulled=false;gifts.add(ink);
 const pos=ink.geometry.attributes.position,source=pos.array.slice();
 if(alpine)ink.geometry.setDrawRange(36,Math.max(0,pos.count-36));
 const delta=new V(),pivot=new V(),turn=new T.Quaternion(),baseNormal=new V(),working=new V();
 function shadow(id,point){
   const start=id*36;
   baseNormal.fromArray(source,start*3);delta.copy(baseNormal).normalize();
   turn.setFromUnitVectors(delta,pivot.copy(point).normalize());
   pivot.multiplyScalar(point.length()+.004);
   for(let i=start;i<start+36;i++){
     working.fromArray(source,3*i).sub(baseNormal).applyQuaternion(turn).add(pivot);
     pos.setXYZ(i,working.x,working.y,working.z);
   }
   pos.needsUpdate=true;
 }
 const deerN=n0.clone(),foot=new V(),heading=new V(),across=new V();
 const body=young.root,restQ=body.quaternion.clone(),destQ=new T.Quaternion();
 let progress=0,pass='edge',wait=36,elapsed=0,spooked=false,visits=0,seen=0,clock=0,aborted=false;
 const houseFox=alpine?null:species[0].animals[1]??species[0].animals[0];
 // Independent phase per WebView. Hash launch time, not the household's
 // random stream; no new saved state and no changes to scheduled needs.
 function stagger(epoch){
   let x=Number(epoch)>>>0;
   x=Math.imul(x^(x>>>16),0x7feb352d);
   x=Math.imul(x^(x>>>15),0x846ca68b);
   wait=7.0+86*((x^(x>>>16))>>>0)/4294967296;
 }
 let rhythm=null,reach=1,linger=6.38,browses=0;
 const deerCue=wildlifePulse(73,1307);
 for(const group of species){
   group.cue=group.key==='fox'?wildlifePulse(43,3157):wildlifePulse(31,8453);
   group.forays=0;
 }
 function visit(stop=1,stay=6.38){
   if(pass!=='edge')return;
   reach=stop;linger=stay;
   if(reach<1)browses++;else visits++;
   pass='arriving';elapsed=0;spooked=false;aborted=false;
 }
 function away(fright){
   if(pass==='retreat'&&!fright)return;
   pass='retreat';elapsed=0;spooked=fright;aborted=fright;
 }
 function poseDeer(t,dt){
   const next=deerN.copy(n0).lerp(n1,progress).normalize();
   const direction=pass==='retreat'?-1:1;
   heading.copy(walk).multiplyScalar(direction);across.crossVectors(next,heading).normalize();heading.crossVectors(across,next);
   destQ.setFromRotationMatrix(matrix.makeBasis(across,next,heading));
   body.quaternion.rotateTowards(destQ,dt*(spooked?8.5:5.7));
   const moving=pass==='arriving'||pass==='retreat';
   const step=moving?ease(elapsed,.1,.41)*ease(Math.abs(progress-(direction>0?reach:0)),0,.076):0;
   const phase=progress*PI*(spooked?6:10);
   if(moving||young.moved){body.userData.gait(phase,.65*step);young.moved=moving;}
   foot.copy(next).multiplyScalar(R+map.height(next)+.003);
   body.position.copy(foot).addScaledVector(next,(spooked?.128:.024)*step*Math.abs(Math.sin(phase*.5)));
   if(moving||young.cast){shadow(0,foot);young.cast=moving;}
   const listen=pass==='porch'||spooked||elapsed<.84;
   const dip=listen?0:pass==='browse'?1.27+.19*Math.sin(t*2.37):.72+.70*Math.sin(t*.65);
   const h=young.head.rotation;h.x+=(dip+.041*Math.sin(t*1.9)-h.x)*(1-Math.exp(-dt*6));
   h.y+=(.19*Math.sin(t*1.1)+(pass==='porch'?.29:0)-h.y)*(1-Math.exp(-dt*5));
 }
 // World time advances whether or not the camera looks this way. No
 // per-draw logic or invisible collision proxies alter the trail.
 function tick(dt,mode,weather=null){
   rhythm=weather;
   clock+=dt;elapsed+=dt;
   const deerChoice=rhythm?deerCue(rhythm.second,rhythm.deer):-1;
   if(rhythm)for(const group of species){
     // A single explorer tests the bank; the others keep their places.
     const choice=group.cue(rhythm.second,rhythm[group.key]);
     if(choice<0)continue;
     const count=group.animals.length;
     for(let i=0;i<count;i++){
       const a=group.animals[(Math.floor(choice*count)+i)%count];
       if(a.escape<.11||clock-a.stamp<12)continue;
       a.stamp=clock;a.alert=true;a.forage=true;group.forays++;break;
     }
   }
   if(alpine&&pass==='edge'){young.root.visible=false;return;}
   if(pass==='edge'){
     if(!rhythm){
       wait-=dt;
       if(wait<=0&&mode==='inside')visit();
     }else if(deerChoice>=0&&mode==='inside'&&elapsed>9){
       // Some approaches end in a nibble, well short of the doorstep.
       if(deerChoice<.41)visit(.33+.77*deerChoice,3.8+10*deerChoice);
       else visit(1,5.14+5*deerChoice);
     }
   }else if(pass==='arriving'){
     progress=Math.min(reach,progress+dt*.286);
     if(progress>=reach){pass=reach<1?'browse':'porch';elapsed=0;}
     if(rhythm&&mode!=='inside')away(false);
   }else if(pass==='porch'||pass==='browse'){
     if(elapsed>linger||mode!=='inside')away(false);
   }else if(pass==='retreat'){
     if(elapsed>(spooked?.37:.56))progress=Math.max(0,progress-dt*(spooked?.69:.31));
     if(progress===0&&elapsed>.68){pass='edge';wait=132+Math.sin(visits*12.7)*38+visits%4*21;elapsed=0;spooked=false;}
   }
   poseDeer(clock,dt);
 }
 function nudge(a){
   if(!a||clock-a.startle<1.75)return;
   a.startle=clock;
   // A tap during a foray lifts the animal in place; never warp it back
   // to the den just to start the escape path over again.
   if(clock-a.stamp<7.52)return;
   a.stamp=clock;a.alert=true;a.forage=false;
 }
 function update(t){
   for(const group of species){
     const foxes=group.key==='fox';
     for(const a of group.animals){
       const root=a.root,id=a.id,u=clock-a.stamp,phase=t*.89+a.serial*1.71;
       // If disturbed, one animal only breaks cover in a pair of hops.
       const leaving=u<.99,r=leaving?ease(u,.16,.99):u<6?1:1-ease(u,6,7.51);
       const hop=u<.17?0:leaving?Math.abs(Math.sin(2*PI*ease(u,.17,.99))):u>=6&&u<7.51?Math.abs(Math.sin(2*PI*ease(u,6,7.51))):0;
       const motion=a.escape*r;
       const n=tangent.copy(a.n).addScaledVector(a.dir,motion/R).normalize();
       z.copy(n).multiplyScalar(R+map.height(n)+.002);
       const age=clock-a.startle;
       const surprise=age<.55&&a.startle!==a.stamp?Math.sin(PI*age/.55):0;
       const sniff=a.forage&&u<6?ease(u,1.42,1.9)*(1-ease(u,5.1,5.5)):0;
       root.position.copy(z).addScaledVector(n,(hop*(a.forage?.62:1)+surprise)*(foxes?.076:.13));
       root.quaternion.copy(a.home);
       if(u<7.52||a.alert){shadow(1+a.serial,z);a.alert=u<7.52;}
       if(u<7.52){
         across.crossVectors(n,a.dir).normalize();heading.crossVectors(across,n);
         destQ.setFromRotationMatrix(matrix.makeBasis(across,n,heading));
         if(u>5.52)destQ.multiply(turn.setFromAxisAngle(pivot.set(0,1,0),PI*ease(u,5.52,6)));
         root.quaternion.slerp(destQ,ease(u,.02,.21)*(1-ease(u,7.02,7.52)));
       }
       const notice=ease(Math.sin(phase*.39+a.serial),.54,.99)*(rhythm?.[group.key]??1);
       root.rotateY(.29*notice*Math.sin(phase*.9));
       root.rotateX((foxes?.08:.13)*notice+.014*Math.sin(t*2+a.serial)+sniff*(.105+.075*Math.cos(t*4.5))-.17*surprise);
       root.scale.y=a.size*(1+.015*Math.sin(phase*2.8));
       root.updateMatrix();group.batches[0].setMatrixAt(id,root.matrix);
       if(foxes)local.makeRotationY((.24+notice*.51+.56*hop)*Math.sin(phase*1.6+hop));
       else local.makeRotationX(.08*Math.sin(t*.9+id)+.49*notice-.42*hop);
       group.batches[1].setMatrixAt(id,local.setPosition(group.pivot).premultiply(root.matrix));
     }
     for(const m of group.batches)m.instanceMatrix.needsUpdate=true;
   }
 }
 function preview(){young.root.visible=true;if(houseFox){houseFox.stamp=-100;houseFox.startle=-100;houseFox.alert=true;houseFox.forage=false;}pass='edge';progress=0;aborted=false;wait=0;body.quaternion.copy(restQ);visit();poseDeer(0,.001);}
 function signal(){seen++;aborted=false;}
 function scare(t){young.hail=t;away(true);}
 function state(){return {pass,progress,untilVisit:!rhythm&&pass==='edge'?wait:null,visits,browses,forays:species.map(g=>g.forays),seen,aborted,doe:deerN.toArray(),fox:houseFox?.root.position.toArray(),colonies:species.map(g=>[g.key,g.animals.length])};}
 return {species,young,approach:[n0,n1],get rhythm(){return rhythm},stagger,scare,tick,update,visit,preview,nudge,signal,state,deerN,houseFox,get phase(){return pass},get nearby(){return reach===1&&(pass==='arriving'||pass==='porch'&&elapsed<1.86)},get aborted(){return aborted}};
}
