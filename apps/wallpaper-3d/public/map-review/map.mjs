// A single topological model shared by both terrain review views.
export const river = [[76,64],[59,51],[42,37],[39,24],[22,16],[6,8],[-17,3],[-39,-17],[-60,-26],[-85,-40],[-113,-37],[-137,-30],[-160,-27],[-181,-29],[-201,-24]];
export const trail = [[0,31],[-26,39],[-72,46],[-124,41],[-154,27],[-178,21],[-210,1],[-247,-16],[-285,-12],[-310,-8],[-325,3],[-338,16],[-348,25],[-360,31]];
export const spurs = [[[-210,1],[-215,-7],[-213,-17]]];
export const landmarks = [
 {text:"高地泉眼", p:river[0], type:"water"},
 {text:"秋日村",p:trail[0],type:"land"},
 {text:"跨河桥",p:[22,16],type:"bridge"},
 {text:"果园坡",p:[75,-12],type:"land"},
 {text:"背面静湖",p:river.at(-1),type:"water"},
];
const d=Math.PI/180;
const wrap=(a)=>((a+180)%360+360)%360-180;
const rad=(p)=>{const [x,y]=p.map(v=>v*d);return [Math.sin(x)*Math.cos(y),Math.sin(y),Math.cos(x)*Math.cos(y)];};
const ll=(p)=>[Math.atan2(p[0],p[2])/d,Math.asin(Math.max(-1,Math.min(1,p[1])))/d];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=(a)=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
const ang=(x,y)=>Math.acos(Math.max(-1,Math.min(1,dot(x,y))));
export {d,wrap,rad,ll,dot,cross,unit,ang};
export function smooth(points,closed=false){
 const out=[];
 for(let i=0;i<points.length-1;i++){
  const b=points[i],c=points[i+1];
  const a=points[i-1]??(closed?[points.at(-2)[0]+360,points.at(-2)[1]]:b);
  const e=points[i+2]??(closed?[points[1][0]-360,points[1][1]]:c);
  for(let j=0;j<16;j++){
   const f=j/16;
   out.push([0,1].map(k=>.5*((2*b[k])+(-a[k]+c[k])*f+(2*a[k]-5*b[k]+4*c[k]-e[k])*f*f+(-a[k]+3*b[k]-3*c[k]+e[k])*f*f*f)));
  }
 }
 out.push(points.at(-1));
 return out;
}
function segX(a,b,c,e){
 const ab=b.map((v,i)=>v-a[i]),cd=e.map((v,i)=>v-c[i]);
 const k=ab[0]*cd[1]-ab[1]*cd[0];
 if(Math.abs(k)<1e-10)return;
 const q=c.map((v,i)=>v-a[i]);
 const t=(q[0]*cd[1]-q[1]*cd[0])/k, s=(q[0]*ab[1]-q[1]*ab[0])/k;
 if(t>=-1e-8&&t<=1+1e-8&&s>=-1e-8&&s<=1+1e-8)return [wrap(a[0]+t*ab[0]),a[1]+t*ab[1]];
}
export function audit(){
 const r=smooth(river), roads=[smooth(trail,true),...spurs.map(x=>smooth(x))];
 const routeLength=roads[0].slice(1).reduce((n,v,i)=>n+ang(rad(v),rad(roads[0][i]))/d,0);
 const riverLength=r.slice(1).reduce((n,v,i)=>n+ang(rad(v),rad(r[i]))/d,0);
 const xs=[];
 for(const path of roads)for(let j=1;j<path.length;j++)
 for(let i=1;i<r.length;i++)for(const k of [-360,0,360]){
  const p=segX(path[j-1],path[j],[r[i-1][0]+k,r[i-1][1]],[r[i][0]+k,r[i][1]]);
  if(p&&!xs.some(q=>Math.hypot(...p.map((v,x)=>v-q[x]))<.1))xs.push(p);
 }
 const coordErr=ang(rad(trail[0]),rad(trail.at(-1)))/d;
 const maxRiverStep=Math.max(...r.slice(1).map((v,i)=>ang(rad(v),rad(r[i]))/d));
 const bridge=landmarks.find(x=>x.type==='bridge').p;
 const endpointsInWater=Math.hypot(...river[0].map((v,i)=>v-landmarks[0].p[i]))<.001&&
 Math.hypot(...river.at(-1).map((v,i)=>v-landmarks.at(-1).p[i]))<.001;
 const shoreStop=ang(rad(spurs[0].at(-1)),rad(river.at(-1)))/d;
 return {ok:shoreStop>12.5&&shoreStop<14.5&&coordErr<.0001&&maxRiverStep<3&&endpointsInWater&&xs.length===1&&Math.hypot(xs[0][0]-bridge[0],xs[0][1]-bridge[1])<.2,
 shoreStop,endpointsInWater,closedTrail:coordErr<.0001,riverLength,routeLength,maxRiverStep,intersections:xs};
}
