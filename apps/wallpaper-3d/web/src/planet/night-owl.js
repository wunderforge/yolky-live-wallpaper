import * as T from 'three';
import {Facets} from './winter-mesh.js';
import {RADIUS as LEGACY_RADIUS} from './sphere-map.js';

// Both seats are on the existing snow caps: basalt above the clearing and
// the small stone on the lake lip. The route bends around the tall west fir.
export const OWL_VIEW=[174,-16];
const seats=[[183,1.5,.302],[175.5,-25,.143]];
const PI=Math.PI, V=T.Vector3;
const ease=x=>T.MathUtils.smoothstep(x,0,1);

// Tawny owl. A single indexed draw, including the turning facial discs,
// ear tufts and the two folding fans. The irises are paper, not lights.
function makeOwl(scene){
 const f=new Facets(),edge=0x3e2831,warm=0x9c532f,down=0xffe6b3,honey=0xffb535,ink=0x171320;
 const parts=[];
 function joint(x,y,z){
   const start=f.p.length/3;
   parts.push({start,pivot:new V(x,y,z)});
 }
 f.ball(warm,0,.198,0,.292,.364,.272);
 f.ball(down,0,.188,.068,.238,.282,.175);
 for(const k of [-1,1]){
   f.chip(0xd48234,k*.055,.019,.048,.078,.056,.124);
   f.chip(edge,k*.044,.123,-.143,.127,.077,.233,[-.30,k*-.15,0]);
   for(const y of [.133,.186])f.chip(0xb36838,k*.045,y,.148,.044,.037,.017,[0,0,k*.41]);
 }
 const disc=new T.CircleGeometry(.5,12);
 joint(0,.343,.03);
 f.ball(0x713726,0,0,0,.401,.331,.322);
 for(const k of [-1,1]){
   f.barrel(edge,k*.141,.113,-.014,.112,.188,.14,.015,5,[0,0,-k*.43]);
   f.ball(down,k*.078,.006,.103,.209,.236,.124,[0,0,k*-.17]);
   f.add(disc,edge,k*.080,.013,.165,.138,.142);
   f.add(disc,honey,k*.080,.013,.166,.116,.118);
   f.add(disc,ink,k*.077,.013,.167,.078,.086);
   f.add(disc,0xfff6db,k*.077-.012,.032,.168,.020,.022);
 }
 f.barrel(0xe98826,0,-.048,.161,.009,.086,.012,7,5,[-.32,0,0]);
 for(const k of [-1,1]){
   joint(k*.108,.291,-.038);
   f.ball(0x844328,k*.176,-.031,-.014,.405,.217,.102,[0,0,k*.01]);
   for(let j=0;j<3;j++){
     const a=.312+j*.039,y=-.112+.061*j;
     f.chip(j===0?edge:0x65312a,k*a,y,-.026,.221,.102,.056,[0,0,k*.20]);
     f.chip(0xe7af70,k*(a-.026),y,-.052,.067,.081,.027,[0,0,k*.2]);
   }
 }
 const mat=new T.MeshLambertMaterial({vertexColors:true});
 mat.color.multiplyScalar(1.45);
 const mesh=f.mesh(scene,'Tawny owl · night watch',mat);
 const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal;
 const start=parts[0].start,count=p.count-start;
 p.setUsage(T.DynamicDrawUsage);n.setUsage(T.DynamicDrawUsage);
 g.boundingSphere=new T.Sphere(new V(0,.244,0),.69);
 mesh.visible=false;
 const v=new V(),m=new T.Matrix4(),q=new T.Quaternion(),angle=new T.Euler(),scale=new V(),normal=new T.Matrix3();
 function pose(id,x,y,z,length=1){
   const part=parts[id],end=parts[id+1]?.start??p.count;
   q.setFromEuler(angle.set(x,y,z,'YXZ'));
   m.compose(part.pivot,q,scale.set(length,1,1));
   normal.getNormalMatrix(m);
   for(let i=part.start;i<end;i++){
     v.fromArray(f.p,3*i).applyMatrix4(m).toArray(p.array,3*i);
     v.fromArray(f.n,3*i).applyNormalMatrix(normal).toArray(n.array,3*i);
   }
 }
 function animate(look,turn,tilt,spread,beat){
   pose(0,look,turn,tilt);
   const fold=1.49*(1-spread)-beat*spread;
   pose(1,0,0,fold,.51+.49*spread);
   pose(2,0,0,-fold,.51+.49*spread);
   p.clearUpdateRanges();n.clearUpdateRanges();
   p.addUpdateRange(start*3,count*3);n.addUpdateRange(start*3,count*3);
   p.needsUpdate=n.needsUpdate=true;
 }
 return {mesh,animate};
}

export function createNightOwl(scene,map,landscape){
 const RADIUS=map.radius??LEGACY_RADIUS;
 const {mesh,animate}=makeOwl(scene);
 const normal=new V(),east=new V(),south=new V(),basis=new T.Matrix4(),euler=new T.Euler(),q=new T.Quaternion();
 const flightTime=3.04;
 const chosen=seats.map(x=>[...x]);
 if(map.radius>LEGACY_RADIUS&&landscape){
   const rock=new Facets(),Y=new V(0,1,0),M=new T.Matrix4();
   for(let i=0;i<chosen.length;i++){
     const [lon,lat]=seats[i],h=i?.27:.38;
     const candidates=[[lon,lat],...Array.from({length:24},(_,k)=>{
       const a=k*2.4,r=2.3+k*.26;return [lon+r*Math.cos(a),lat+r*Math.sin(a)];
     })];
     const v=candidates.find(ll=>{
       const n=map.toN(ll);return map.waterClearance(n)>.55&&map.nearPath(n)>.66&&landscape.obstacleClearance(n)>.38;
     });
     if(!v)continue;
     chosen[i]=[v[0],v[1],h];
     const n=map.toN(v);
     M.compose(n.clone().multiplyScalar(RADIUS+map.height(n)),new T.Quaternion().setFromUnitVectors(Y,n),new V(1,1,1));
     rock.set(M).ball(0x90a7ba,0,h*.33,0,.66,h*1.33,.47);
     rock.ball(0xd9e5f1,.016,h*.76,0,.52,h*.45,.38);
   }
   if(rock.i.length)rock.mesh(scene,'Owl snowcap perches',new T.MeshLambertMaterial({vertexColors:true}));
 }
 let active=false,show=false,opacity=0,age=0,seed=0,side=0,flights=0,elapsed=0,dwell=0,phase='asleep';
 function update(wallSeconds,dt,{dark,preview=false}){
   const demo=preview===true||preview==='night';
   const strength=demo?1:ease((dark-.46)/.32);
   const step=Number.isFinite(dt)?Math.max(0,Math.min(.25,dt)):0;
   if(!active||demo!==show){
     show=demo;opacity=strength;
     seed=demo?0:Math.floor((wallSeconds||0)/37);
     age=elapsed=flights=0;side=demo?0:Math.abs(seed)%2;
     dwell=demo?2.1:4+13*(.5+.5*Math.sin(seed*2.81));
     active=true;
   }else{
     // The local clock chooses dusk. A clock jump never fast-forwards a
     // flight, changes perches, or queues a burst of missed events.
     const delta=step*.56;
     opacity+=T.MathUtils.clamp(strength-opacity,-delta,delta);
   }
   mesh.visible=opacity>0;
   if(!mesh.visible){phase='asleep';return;}
   mesh.material.opacity=opacity;mesh.material.transparent=opacity<1;
   age+=step;elapsed+=step;
   if(elapsed>=dwell+flightTime){
     elapsed-=dwell+flightTime;side=1-side;flights++;
     dwell=demo?5.7:18+19*(.5+.5*Math.sin(seed+flights*2.36));
   }
   const u=Math.max(0,(elapsed-dwell)/flightTime),progress=ease(u);
   const path=side?1-progress:progress;
   const a=chosen[0],b=chosen[1],bend=Math.sin(path*PI);
   const lon=(a[0]+(b[0]-a[0])*path+3.75*bend)*PI/180,lat=(a[1]+(b[1]-a[1])*path)*PI/180;
   normal.set(Math.sin(lon)*Math.cos(lat),Math.sin(lat),Math.cos(lon)*Math.cos(lat));
   east.set(Math.cos(lon),0,-Math.sin(lon));south.crossVectors(east,normal);
   const lift=Math.sin(PI*u),rise=(map.radius>LEGACY_RADIUS?2.32:.96)*lift;
   mesh.position.copy(normal).multiplyScalar(RADIUS+map.height(normal)+a[2]+(b[2]-a[2])*path+rise);
   const airborne=ease(u/.25)*ease((1-u)/.22);
   const spread=ease(u/.19)*ease((1-u)/.20);
   // Turn before leaving the stone, brake on approach, then fold.
   const steer=ease((elapsed-dwell+.62)/.82)*ease((1-u)/.25);
   const heading=Math.atan2(b[0]-a[0]+3.75*PI*Math.cos(PI*path),a[1]-b[1])+(side?PI:0);
   const rest=-.18+.46*path+.035*Math.sin(age*1.38);
   const bank=(side?-.24:.24)*airborne;
   mesh.quaternion.setFromRotationMatrix(basis.makeBasis(east,normal,south))
      .multiply(q.setFromEuler(euler.set(1.29*airborne,rest+(heading-rest)*steer,bank,'YXZ')));
   const scan=age+seed*.211;
   const turn=.51*Math.tanh(2.1*Math.sin(scan*1.41)+.88*Math.sin(scan*2.82));
   const listen=.5+.5*Math.sin(scan*.92);
   const look=-.94-.49*path-.18*listen;
   const beat=.41*Math.sin(u*PI*12)*(.17+.83*Math.pow(Math.cos(PI*u),2));
   animate(look*(1-airborne)-1.66*airborne,turn*(1-steer),.19*Math.sin(scan*2.11)*(1-steer),spread,beat);
   phase=u>0?(u<.22?'launch':u>.78?'land':'glide'):steer>0?'turn':'watch';
 }
 function state(){
   return {visible:mesh.visible,phase,flights,position:mesh.position.toArray(),opacity,
     draws:+mesh.visible,triangles:mesh.visible?mesh.geometry.index.count/3:0};
 }
 return {update,state,resetPreview(){active=false;}};
}
