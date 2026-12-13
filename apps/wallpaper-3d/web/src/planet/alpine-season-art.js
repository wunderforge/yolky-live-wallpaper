import * as T from 'three';
import {Facets} from './winter-mesh.js';

// Lab-only alternative pigment on exactly the same cached relief. Existing
// sward, frost, contact shadows, erosion, shallows and trail wear are carried
// by the YKT3 cache, so this adds no texture fetches or CPU vertex rebuilds.
// lab = enabled, water ice, exposed ridge dryness, flowers.
export function seasonWash(wet,radius){
  return wet?`
    if(lab.x>0.5){
      float shelf=smoothstep(.21,.76,vColor.g+wash.r*.065);
      vec3 pool=mix(vec3(.014,.119,.165),vec3(.018,.377,.37),shelf);
      pool=mix(pool,vec3(.49,.85,.72),smoothstep(.67,.92,vColor.g+.12*wash.g));
      float streak=smoothstep(.26,.63,.53*wash.r+.91*wash.g);
      pool=pool*(1.+.14*wash.r+.085*wash.g)+vec3(.20,.24,.23)*streak;
      vec3 frozen=mix(vec3(.21,.47,.66),vec3(.78,.91,.93),shelf*.79+.145*wash.r);
      float ice=smoothstep(.13,.87,lab.y+.29*wash.r+.15*shelf);
      diffuseColor.rgb=mix(pool,frozen,ice);
    }
  `:`
    if(lab.x>.5&&lab.y<.9){
      // Altitude and lee break the snow line; cooler, wet pockets remain
      // green while the exposed high country dries to straw. Never sample
      // screen coordinates: the contours stay put through zoom and orbit.
      float alt=length(atlasPoint)-${radius.toFixed(4)};
      float lee=dot(atlasPoint,vec3(.027,-.011,.018));
      float ridge=smoothstep(.13,1.16,alt+.37*wash.r+.075*wash.g);
      float scree=smoothstep(.33,.87,alt)*(1.-smoothstep(.21,.57,base.b))*(1.-pasture);
      float outcrop=max(scree,.84*smoothstep(1.47,2.3,alt+.45*wash.g));
      float trail=smoothstep(-.009,.094,base.r-base.b+.022*wash.r)*(1.-smoothstep(.15,.62,pasture));
      float bank=(1.-smoothstep(.29,.67,base.b))*(1.-pasture)*(1.-trail)*(1.-ridge);
      float light=clamp(.47+.48*wash.r+.145*wash.g+.12*lee+.10*pasture,0.,1.);
      vec3 spring=mix(vec3(.026,.19,.051),vec3(.401,.71,.112),light);
      vec3 dry=mix(vec3(.032,.141,.031),vec3(.455,.566,.108),light);
      vec3 gold=mix(vec3(.126,.145,.031),vec3(.655,.435,.097),light);
      vec3 turf=mix(spring,dry,lab.z);
      turf=mix(turf,gold,alpineSeason.y*.81);
      turf=mix(turf,vec3(.036,.192,.099),bank*.61+.18*pasture);
      vec3 straw=mix(vec3(.35,.213,.046),vec3(.95,.755,.344),light);
      turf=mix(turf,straw,ridge*(.25+.75*lab.z));
      vec3 granite=mix(vec3(.098,.119,.136),vec3(.476,.486,.47),light);
      turf=mix(turf,granite,outcrop);
      turf=mix(turf,vec3(.52,.393,.218)*(.89+.38*wash.r),trail*.87);
      turf*=.945+.205*grit;
      turf+=fleck*mix(vec3(.087,.074,.022),vec3(.187,.165,.075),lab.w);
      // The darkened green channel also carries the baked contact penumbra.
      float contact=clamp((base.g+.013)/mix(.73,.37,max(max(pasture,outcrop),max(trail,bank))),.42,1.);
      float drift=smoothstep(.32,1.02,alt*.61+.47*wash.r+.165*wash.g+lee*.28);
      float remnant=drift*(1.-outcrop*.66)*smoothstep(.0,.12,coverAmount);
      diffuseColor.rgb=mix(turf,vec3(.834,.927,.966),remnant)*contact;
    }
  `;
}

export function broadleaf(n,kind){
  const patch=.61*Math.sin(19*n.x-3*n.y+10*n.z)+.39*Math.cos(22*n.z+13*n.y);
  if(patch<.05+.08*kind||Math.abs(n.y)>.91)return null;
  const leaf=patch>.64||kind===0;
  return {
    summer:new T.Color(leaf?[0x668f50,0x7aa049,0x5d9461][kind]:[0x3b897e,0x397967,0x4e8573][kind]),
    spring:new T.Color(leaf?[0xa3c74c,0xc7da68,0x7db151][kind]:[0x508f66,0x4a886a,0x6da871][kind]),
    autumn:new T.Color(leaf?[0xe87639,0xe8a438,0xb84029][kind]:[0x428066,0x486e50,0x758851][kind])
  };
}

// One small, pooled mesh per bunch (not per petal or per flower); the
// instancer omits distant cells and all blooms during cold seasons.
export function blossom(){
  const g=new Facets();
  for(let i=0;i<5;i++){
    const a=2.4*i,r=.18+.067*i,x=Math.cos(a)*r,z=Math.sin(a)*r;
    const h=.54+.38*Math.sin(i*5.74)**2;
    const head=new T.Vector3(x,h,z);
    g.face(0x729344,new T.Vector3(x-.102,-.04,z-.05),new T.Vector3(x+.102,-.04,z+.05),head);
    for(let j=0;j<4;j++){
      const b=j*Math.PI*.5+a,c=Math.cos(b),s=Math.sin(b);
      g.face([0xfff9e2,0xffcc36,0xffeccc,0xf9b640,0xf3c8ed][i],head,
        new T.Vector3(x+.151*c+.097*s,h+.068,z+.151*s-.097*c),
        new T.Vector3(x+.151*c-.097*s,h+.068,z+.151*s+.097*c));
    }
  }
  return g.geometry();
}
export function wildflowers(atlas,random,clearance){
  const R=atlas.radius,list=[];
  const up=new T.Vector3(0,1,0),east=new T.Vector3(),north=new T.Vector3();
  function group(n,nearHome=false){
    const s=atlas.sample(n);
    if(s.pathDistance<.32||s.height>1.22||s.waterClearance<.18||clearance(n)<.12)return;
    east.crossVectors(up,n).normalize();north.crossVectors(n,east);
    for(let i=0;i<(nearHome?8:4);i++){
      const point=n.clone().addScaledVector(east,(random()-.5)*.54/R).addScaledVector(north,(random()-.5)*.30/R).normalize();
      const v=atlas.sample(point);
      if(v.pathDistance<.238||v.waterClearance<.085||clearance(point)<.05)continue;
      list.push({n:point,height:v.height,size:.089+random()*.068,spin:random()*6.283185,rank:random()});
    }
  }
  for(let i=0;i<435;i++){
    const y=2*random()-1,r=Math.sqrt(1-y*y),a=random()*6.283185;
    const n=new T.Vector3(Math.cos(a)*r,y,Math.sin(a)*r);
    if(atlas.metres(n,atlas.nodes.home.n)>3)group(n);
  }
  for(const [s,u] of [[-.68,.48],[-.13,.92],[.34,.54],[1.18,.52],[1.94,.84],[2.22,-.61],[-.58,-.63],[1.84,-.96]]){
    const n=atlas.loop.read(s),side=n.clone().cross(atlas.loop.read(s+.04)).normalize();
    group(n.addScaledVector(side,u/R).normalize(),true);
  }
  return list;
}
