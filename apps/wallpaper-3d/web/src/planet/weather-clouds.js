import * as T from 'three';
import { RADIUS } from './sphere-map.js';
export const CLOUD_BASE=2.45;

// Three little banks of wind-cut paper. The gaps and outlying wisps are as
// important as the lit tops. Baked once; never paint a canvas while running.
function bankAtlas(){
 const sheet=document.createElement('canvas');
 sheet.width=256;sheet.height=3*64;
 const g=sheet.getContext('2d');
 function cut(ink,points){
   g.fillStyle=ink;g.beginPath();
   for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
   g.closePath();g.fill();
 }
 const light='#dfddd4',mid='#a6b8c9',shade='#566d86',base='#2c405a';
 cut(mid,[19,41,24,34,39,31,46,23,64,25,72,17,87,13,111,15,125,7,143,7,154,10,165,21,176,18,193,23,201,32,213,31,224,38,219,43,51,45]);
 cut(light,[39,31,46,23,64,25,72,17,87,13,111,15,125,7,143,7,154,10,163,18,136,11,119,19,86,18,73,27]);
 cut(shade,[19,41,35,34,54,35,65,30,74,31,99,23,123,28,136,18,158,24,179,21,191,26,201,34,213,31,224,38,219,43,167,49,59,46]);
 cut(base,[20,41,53,37,85,38,103,32,127,35,151,30,175,34,191,32,221,40,211,45,173,45,158,50,90,49,70,46,37,46]);
 cut(shade,[6,49,23,45,37,48,24,50]);cut(mid,[212,46,229,42,249,46,228,48]);
 g.translate(0,64);
 cut(mid,[9,40,18,31,32,29,39,20,62,17,72,19,86,8,103,6,118,11,126,24,144,24,155,15,170,18,183,22,187,31,206,29,219,35,221,40,124,47,37,46]);
 cut(light,[28,34,39,20,62,17,72,19,86,8,103,6,118,11,125,23,98,12,87,15,79,25,51,22]);
 cut(shade,[9,40,22,33,42,36,62,30,77,32,89,23,118,23,135,30,156,22,170,19,183,22,188,32,206,29,219,35,221,40,195,46,91,51]);
 cut(base,[15,41,48,39,71,41,90,36,108,33,128,37,163,30,176,34,194,34,221,40,205,46,164,48,141,53,107,53,66,46,34,46]);
 cut(mid,[228,37,236,33,252,37,246,39]);
 cut(shade,[10,52,33,48,54,53,35,54]);
 g.translate(0,64);
 cut(mid,[12,35,23,26,38,25,44,19,61,20,77,12,89,13,109,22,127,28,138,26,145,15,158,9,183,11,199,23,216,24,222,32,236,32,245,39,219,42,105,41,56,44]);
 cut(light,[131,30,145,15,158,9,183,11,197,25,173,18,158,15,152,21]);
 cut(shade,[12,35,35,32,47,26,56,25,73,26,92,21,123,31,142,31,171,24,188,30,201,26,216,26,222,32,236,32,245,39,209,40,148,44,121,40,60,45]);
 cut(base,[20,36,55,33,90,30,126,38,102,44,65,44,34,42]);cut(base,[126,38,164,33,181,34,204,30,221,36,241,39,221,43,172,45,145,43]);
 cut(shade,[70,51,112,47,143,50,94,53]);cut(mid,[7,42,22,39,40,43,27,45]);
 // Shader inks are specified directly in display space, like the snow points.
 return new T.CanvasTexture(sheet);
}

export function createWeatherClouds(root,baseRadius=RADIUS,relief=0){
 // Centres are at 7.8–7.9, above the 5.35 globe + relief + 1.78 tallest
 // fir. Celestial sprites are still on their far sky rays (depth 80).
 const count=96,centres=new Float32Array(count*3),traits=new Float32Array(count*4);
 for(let i=0;i<count;i++){
   const y=1-2*(i+.5)/count,lon=2.39996323*i+.697;
   const radius=baseRadius+relief+CLOUD_BASE+.1*(i%7)/6,ring=radius*Math.sqrt(1-y*y);
   centres.set([ring*Math.sin(lon),radius*y,ring*Math.cos(lon)],i*3);
   traits.set([1.58+1.44*(i*31%17)/16,(i*13%19)/18,i%3,i%2?1:-1],i*4);
 }
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
 geo.instanceCount=count;
 geo.setAttribute('centre',new T.InstancedBufferAttribute(centres,3));
 geo.setAttribute('trait',new T.InstancedBufferAttribute(traits,4));
 const atlas=bankAtlas(),weatherInk=new T.Vector2();
 const material=new T.ShaderMaterial({
   transparent:true,depthTest:true,depthWrite:false,toneMapped:false,
   uniforms:{sheet:{value:atlas},air:{value:weatherInk}},
   vertexShader:`
    attribute vec3 centre;
    attribute vec4 trait;
    uniform vec2 air;
    varying vec2 sampleAt;
    varying float opacity;
    void main(){
      vec3 p=(modelViewMatrix*vec4(centre,1.)).xyz;
      vec3 radial=mat3(modelViewMatrix)*centre;
      // See sheets of snow cloud side-on. When looking straight down through
      // the layer it thins away, so a near cloud never covers YK or the house.
      float facing=-dot(normalize(p),normalize(radial));
      float edge=(1.-smoothstep(.23,.56,facing))*smoothstep(-.75,-.49,facing);
      float density=smoothstep(.08+.34*trait.y,.62+.33*trait.y,air.x);
      opacity=edge*density*(.9-.18*trait.y);
      vec2 up=radial.xy/max(length(radial.xy),.001);
      vec2 side=vec2(up.y,-up.x);
      p.xy+=(side*position.x+up*position.y*.32)*trait.x*(.65+.35*density);
      sampleAt=vec2(.5+trait.w*position.x,(uv.y+trait.z)/3.);
      gl_Position=opacity>.001?projectionMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);
    }`,
   fragmentShader:`
    varying vec2 sampleAt;
    varying float opacity;
    uniform sampler2D sheet;
    uniform vec2 air;
    void main(){
      vec4 ink=texture2D(sheet,sampleAt);
      vec3 tint=mix(vec3(1.-.12*air.x),vec3(.45,.50,.59),air.y);
      gl_FragColor=vec4(ink.rgb*tint,ink.a*opacity);
    }`
 });
 const banks=new T.Mesh(geo,material);
 banks.frustumCulled=false;banks.name='Snow-bearing cloud banks';banks.renderOrder=-20;
 root.add(banks);
 const first=new T.Vector3();
 function update(t,weather,dark=0){
   const amount=weather?.cloud??.72;
   banks.visible=amount>.08;
   if(!banks.visible)return;
   banks.rotation.y=(t*.008)%(2*Math.PI);
   weatherInk.set(amount,dark);
 }
 return {
   update,
   get count(){return banks.visible?count:0;},
   get first(){return first.fromArray(centres).applyQuaternion(banks.quaternion);},
   dispose(){banks.removeFromParent();geo.dispose();material.dispose();atlas.dispose();}
 };
}

