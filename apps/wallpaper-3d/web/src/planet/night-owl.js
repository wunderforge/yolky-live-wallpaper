import {tawnyPlumage} from './winter-plumage.js';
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
export function makeOwl(scene){
 const f=new Facets();
 const parts=[];
 function joint(x,y,z){
   const start=f.p.length/3;
   parts.push({start,pivot:new V(x,y,z)});
 }
 tawnyPlumage(f,joint);
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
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
 let lastTap=-Infinity;
 function pick(raycaster){
   if(!mesh.visible||opacity<.02)return null;
   const hit=raycaster.intersectObject(mesh,false)[0];
   return hit?{distance:hit.distance,index:0}:null;
 }
 function tapIndex(index){
   if(index!==0||!mesh.visible||opacity<.02)return false;
   if(age-lastTap>.5){
     lastTap=age;
     // A perched owl turns and takes off. In flight, bank briefly without
     // restarting the route or snapping back to the departure rock.
     if(elapsed<dwell)dwell=Math.min(dwell,elapsed+.61);
   }
   return true;
 }
 function update(wallSeconds,dt,{dark,preview=false}){
   const demo=preview===true||preview==='night';
   const strength=demo?1:ease((dark-.46)/.32);
   const step=Number.isFinite(dt)?Math.max(0,Math.min(.25,dt)):0;
   if(!active||demo!==show){
     show=demo;opacity=strength;lastTap=-Infinity;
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
   const reaction=Math.sin(PI*Math.min(1,(age-lastTap)/.84));
   const bank=(side?-1:1)*(.24+.48*reaction)*airborne;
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
 return {update,state,pick,tapIndex,resetPreview(){active=false;}};
}
