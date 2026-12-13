import * as T from 'three';
import {melbourneBasis,melbourneSidereal} from './sky-clock.js';
import {catalogue,credit} from './melbourne-stars.js';

const rad=Math.PI/180,tau=2*Math.PI;
const source=(ra,dec)=>new T.Vector3(Math.cos(ra*rad)*Math.cos(dec*rad),Math.sin(ra*rad)*Math.cos(dec*rad),Math.sin(dec*rad));
const cross=source(187.3,-60.1),centre=source(266.4051,-28.936175),pole=source(192.85948,27.12825);
const galacticY=new T.Vector3().crossVectors(pole,centre).normalize();
const equatorialNorth=new T.Vector3(0,0,1),axisY=new T.Vector3(0,1,0);
const sinLat=Math.sin(-37.8136*rad),cosLat=Math.cos(-37.8136*rad);

// USNO /faq/alt_az: east, north, up for the RA=0, RA=6h and NCP axes.
// Apply a first-order J2000 -> mean-of-date precession, not a proper-motion ephemeris.
function orientation(axes){
 const {east,north,up}=axes;
 const meridian=north.clone().multiplyScalar(-sinLat).addScaledVector(up,cosLat);
 const polar=north.clone().multiplyScalar(cosLat).addScaledVector(up,sinLat);
 const x=new T.Vector3(),y=new T.Vector3(),m=new T.Matrix4(),q=new T.Quaternion();
 return (seconds,out)=>{
   const angle=melbourneSidereal(seconds),c=Math.cos(angle),s=Math.sin(angle);
   x.copy(meridian).multiplyScalar(c).addScaledVector(east,-s);
   y.copy(meridian).multiplyScalar(s).addScaledVector(east,c);
   const centuries=(seconds-946728000)/(36525*86400);
   return out.setFromRotationMatrix(m.makeBasis(x,y,polar))
    .multiply(q.setFromAxisAngle(equatorialNorth,1.28123*rad*centuries))
    .multiply(q.setFromAxisAngle(axisY,-.55675*rad*centuries));
 };
}

export function cruxView(seconds,lodgeN,outQuaternion=new T.Quaternion(),camera){
 return frame(cross,seconds,lodgeN,outQuaternion,camera);
}
export function galacticView(seconds,lodgeN,outQuaternion=new T.Quaternion(),camera){
 return frame(centre,seconds,lodgeN,outQuaternion,camera);
}
function frame(target,seconds,lodgeN,outQuaternion,camera){
 const axes=melbourneBasis(lodgeN),aim=target.clone().applyQuaternion(orientation(axes)(seconds,new T.Quaternion()));
 const look=new T.Matrix4().lookAt(new T.Vector3(),aim,axes.up);
 // Ignore film offsets: entering from a raised crop or a normal orbit must
 // yield exactly the same orientation in the two seasonal comparisons.
 const pitch=camera?Math.atan(1.03*Math.tan(camera.fov*rad/2)):.412;
 return outQuaternion.setFromRotationMatrix(look).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-pitch));
}

function cruxGuide(){
 const a=source(12.443311*15,-63.099092),g=source(12.519429*15,-57.113212);
 const b=source(12.795359*15,-59.688764),d=source(12.252427*15,-58.748928);
 const v=(p,q,t)=>p.clone().lerp(q,t).normalize().multiplyScalar(.998);
 const lines=[];
 for(const [p,q] of [[a,g],[d,b]])for(const [x,y] of [[.15,.36],[.40,.60],[.64,.85]])lines.push(v(p,q,x),v(p,q,y));
 const line=new T.LineSegments(new T.BufferGeometry().setFromPoints(lines),new T.LineBasicMaterial({
  color:0xa6cce9,opacity:.45,transparent:true,depthWrite:false,depthTest:true,toneMapped:false,fog:false
 }));
 line.name='Southern Cross finder';line.renderOrder=-96;return line;
}

function horizontal(v,rotation,axes){
 const p=v.clone().applyQuaternion(rotation);
 return {altitude:Math.asin(p.dot(axes.up))/rad,azimuth:(Math.atan2(p.dot(axes.east),p.dot(axes.north))/rad+360)%360,direction:p.toArray()};
}
const material={transparent:true,depthWrite:false,depthTest:true,fog:false,toneMapped:false,blending:T.AdditiveBlending};

function stars(uniforms){
 const bytes=Uint8Array.from(atob(catalogue),c=>c.charCodeAt(0)),records=new DataView(bytes.buffer);
 const count=bytes.length/6,positions=new Float32Array(3*count),photometry=new Float32Array(2*count);
 for(let i=0;i<count;i++){
   const n=i*6,ra=records.getUint16(n,true)*tau/65535,dec=records.getInt16(n+2,true)*Math.PI/65534;
   positions[i*3]=Math.cos(ra)*Math.cos(dec);positions[i*3+1]=Math.sin(ra)*Math.cos(dec);positions[i*3+2]=Math.sin(dec);
   photometry[i*2]=bytes[n+4]/30-2;photometry[i*2+1]=bytes[n+5]/100-.5;
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(positions,3));
 g.setAttribute('photo',new T.BufferAttribute(photometry,2));
 const points=new T.Points(g,new T.ShaderMaterial({...material,uniforms,
  vertexShader:`
   attribute vec2 photo;
   uniform float light,time,dpi;
   varying vec4 tint;
   void main(){
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     float power=clamp((6.6-photo.x)/6.8,0.,1.);
     gl_PointSize=max(2.1,dpi*(2.05+2.35*power+6.4*power*power));
     vec3 rgb=mix(vec3(.69,.82,1.),vec3(1.,.88,.64),smoothstep(-.18,.95,photo.y));
     rgb=mix(rgb,vec3(1.,.65,.39),smoothstep(.85,1.72,photo.y));
     tint=vec4(rgb,light*(.29+1.04*power)*(.94+.06*sin(time*2.+position.x*923.)));
   }`,
  fragmentShader:`varying vec4 tint;
   void main(){
     vec2 v=gl_PointCoord-.5; float r=dot(v,v);
     gl_FragColor=vec4(tint.rgb,tint.a*(.84*exp(-32.*r)+.16*exp(-10.*r)));
   }`}));
 points.name='Melbourne • HYG J2000';points.userData.attribution=credit;
 points.onBeforeRender=renderer=>{uniforms.dpi.value=T.MathUtils.clamp(renderer.domElement.height/930,.78,2.6);};
 return points;
}

// Original procedural star light, not a photograph. The same small periodic tile
// supplies independent dust waves (RG) and two unresolved star populations (BA).
// Mipmaps integrate faint pinpoints when the phone reduces its render resolution.
function stellarGrain(){
 const bytes=new Uint8Array(256*256*4);
 let seed=329707;
 function rnd(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;}
 for(let i=0;i<bytes.length;i+=4){
   bytes[i]=rnd()*256;bytes[i+1]=rnd()*256;
   const bright=rnd(),faint=rnd();
   bytes[i+2]=bright>.976?95+160*rnd():0;
   bytes[i+3]=faint>.84?45+210*rnd():0;
 }
 const texture=new T.DataTexture(bytes,256,256);
 texture.wrapS=texture.wrapT=T.RepeatWrapping;
 texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipMapLinearFilter;
 texture.generateMipmaps=true;texture.needsUpdate=true;
 return texture;
}

// Galaxy centre and projected plane use J2000 coordinates. Model the brighter
// central bulge behind a fragmented dust lane, rather than a translucent fog.
function milkyWay(uniforms){
 const g=new T.PlaneGeometry(1,1,144,6),p=g.attributes.position,uv=g.attributes.uv,v=new T.Vector3();
 for(let i=0;i<p.count;i++){
   const l=tau*uv.getX(i),b=(uv.getY(i)-.5)*.36;
   v.copy(centre).multiplyScalar(Math.cos(l)*Math.cos(b)).addScaledVector(galacticY,Math.sin(l)*Math.cos(b)).addScaledVector(pole,Math.sin(b));
   p.setXYZ(i,v.x,v.y,v.z);
 }
 const grain=stellarGrain();
 const band=new T.Mesh(g,new T.ShaderMaterial({...material,side:T.BackSide,uniforms:{haze:uniforms.haze,grain:{value:grain}},
   vertexShader:`varying vec2 coord;
    void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`uniform float haze;uniform sampler2D grain;varying vec2 coord;
    void main(){
      // Integer repeats in longitude: no seam through the centre in Sagittarius.
      float l=coord.x*6.2831853,b=(coord.y-.5)*.36;
      vec2 p=vec2(coord.x,b*.159155);
      vec2 low=texture2D(grain,p+vec2(.274,.182)).rg-.5;
      vec2 mid=texture2D(grain,p*3.+vec2(.292,.58)).rg-.5;
      vec4 fine=texture2D(grain,p*8.+vec2(.76,.59));
      vec4 glints=texture2D(grain,p*17.+vec2(.41,.83));
      vec4 grit=texture2D(grain,p*33.);
      vec2 noise=.38*low+.27*mid+.18*(fine.rg-.5)+.11*(glints.rg-.5)+.06*(grit.rg-.5);
      float core=pow(.5+.5*cos(l),26.);
      float r=b+.012*sin(11.*l)+.056*noise.x;
      float wide=exp(-b*b*(220.-114.*core));
      float narrow=exp(-r*r*680.);
      float lane=r+.007*sin(49.*l)+.049*noise.y;
      float dust=smoothstep(.003,.023,abs(lane)+noise.y*.013);
      float fork=smoothstep(.0,.013,abs(r+.022+.014*sin(19.*l)+.066*noise.x));
      float knots=smoothstep(-.22,.22,noise.y+.35*noise.x);
      float glow=((.26+.11*core)*wide+narrow*(.64+.74*knots))*(.34+.81*knots)*(.09+.91*dust)*(.34+.66*fork);
      float edge=1.-smoothstep(.105,.18,abs(b));
      float density=(.47+.53*core)*glow;
      // Warm bulge, slate-violet fringes and sparse golden flecks. Tint the
      // fine structure itself without filling the dark lanes or painting clouds.
      float warmth=core*(.46+.54*knots);
      vec3 silver=mix(vec3(.82,.55,1.),vec3(1.,.67,.33),warmth);
      vec3 unresolved=silver*density*(.145+.25*grit.a+.18*glints.a+.087*grit.g);
      float starGain=.098*wide+.64*density;
      float flecks=.84*glints.b+.18*fine.b+1.4*grit.b+.16*glints.a;
      float fleckWarmth=mix(.11,.83,warmth)*(.62+.38*glints.r);
      vec3 pinpoints=mix(vec3(.83,.73,1.),vec3(1.,.76,.44),fleckWarmth)*flecks;
      gl_FragColor=vec4(unresolved+pinpoints*starGain,haze*edge);
    }`}));
 band.material.addEventListener('dispose',()=>grain.dispose());
 band.name='Milky Way • galactic plane';return band;
}

// Illustrative sporadic meteors, not notifications or a forecast. Only submit
// the small tapered quad during its brief flight; the depth buffer still wins.
function meteor(uniforms){
 const trail=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({...material,uniforms,
  vertexShader:`uniform vec4 flight;varying vec2 coord;
   void main(){
     coord=uv;
     vec2 p=flight.xy-(1.-uv.x)*flight.zw;
     p.y+=.006*(uv.y-.5);
     gl_Position=vec4(p,.99995,1.);
   }`,
  fragmentShader:`uniform float flash;varying vec2 coord;
   void main(){gl_FragColor=vec4(.74,.88,1.,flash*coord.x*coord.x*(1.-abs(coord.y*2.-1.)));}`}));
 trail.name='Sporadic meteor';trail.frustumCulled=false;
 return trail;
}

// Outside this shell, opacity belongs to the intersected cloud/terrain geometry.
// Smoothly remove only the airborne diffuse effect while crossing the cloud tops.
export function atmosphereAt(distance,cloudBase){
 return 1-T.MathUtils.smoothstep(distance,cloudBase-.65,cloudBase+.20);
}

export function createMelbourneSky(root,camera,lodgeN){
 const axes=melbourneBasis(lodgeN),orient=orientation(axes),sphere=new T.Group();
 const uniforms={light:{value:0},time:{value:0},dpi:{value:1},haze:{value:0},flight:{value:new T.Vector4()},flash:{value:0}};
 const field=stars(uniforms),band=milkyWay(uniforms),trail=meteor(uniforms);
 sphere.name='Melbourne celestial sphere';sphere.visible=false;
 field.renderOrder=-97;band.renderOrder=-98;trail.renderOrder=-96;
 sphere.add(field,band,trail);root.add(sphere);
 sphere.scale.setScalar(camera.far*.86);
 let last=NaN,guide;
 function update(t,rhythm,weather,getStats=false,sky,showCrux=false,atmosphere=1){
   const second=rhythm?.second,dark=T.MathUtils.smoothstep(rhythm?.dark??0,.34,.97);
   // Implicit airborne snow scatters light but isn't an opaque dome.
   // The cloud-bank atlas composites over the stars along its own silhouette.
   const overcast=atmosphere*(.65*(weather?.cloud??0)+.35*(weather?.snow??0));
   const transmission=(1-.65*overcast)*(1-.47*T.MathUtils.smoothstep(overcast,.62,1));
   const moon=sky?.lunar?.up>0?atmosphere*(1-Math.cos(tau*sky.cycle))*.5*sky.lunar.up:0;
   const light=dark*transmission;
   sphere.visible=Number.isFinite(second)&&light>.012;
   if(guide)guide.visible=false;
   if(!sphere.visible&&!getStats)return;
   if(!Number.isFinite(second))return null;
   sphere.position.copy(camera.position);
   if(Math.floor(second)!==last){last=Math.floor(second);orient(last,sphere.quaternion);}
   uniforms.light.value=light*(1-.20*moon);
   uniforms.haze.value=light*(1-.35*overcast)*(1-.72*moon);
   uniforms.time.value=t%628.31853;
   band.visible=uniforms.haze.value>.012;
   if(showCrux&&sphere.visible){if(!guide){guide=cruxGuide();sphere.add(guide);}guide.visible=true;}
   // Use elapsed animation time for subsecond movement even with a 1 Hz clock.
   const slot=Math.floor(t/113),seed=Math.imul(slot+3271,0x9e3779b1)>>>0;
   const progress=(t-slot*113-14-(seed%79))/.84;
   trail.visible=light>.36&&progress>0&&progress<1;
   if(trail.visible){
     const sign=seed&256?1:-1;
     uniforms.flight.value.set(sign*(-.55+progress*1.06),.96-.20*progress,sign*.28,-.053);
     uniforms.flash.value=Math.sin(progress*Math.PI)*light;
   }
   if(getStats)return {visible:sphere.visible,stars:field.geometry.attributes.position.count,
    light:uniforms.light.value,milkyWay:uniforms.haze.value,meteor:trail.visible,guide:guide?.visible??false,atmosphere,
    crux:horizontal(cross,sphere.quaternion,axes),galacticCentre:horizontal(centre,sphere.quaternion,axes)};
 }
 return {update};
}
