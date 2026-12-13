import * as T from 'three';
import {Facets} from './winter-mesh.js';

// Cross-section sculpture shared by three birds. Rows run from feet to crown
// (Y), tail to bill (Z), or wrist to tip (X). The bottom and top of the
// section can move independently, so a neck can taper into the mantle.
function plume(f,axis,count,rows,side=1){
 const p=[],c=[],index=[],tint=new T.Color();
 let prev;
 for(const [a,mid,w,h,shade,x=0] of rows){
  const ring=[],pole=!w&&!h;
  for(let i=0;i<(pole?1:count);i++){
   const t=i*2*Math.PI/count,s=Math.sin(t),v=Math.cos(t);
   ring.push(p.length/3);
   if(axis==='Y')p.push(x+w*s,a,mid+h*v);
   else if(axis==='Z')p.push(x+w*s,mid+h*v,a);
   else p.push(side*a,mid+h*v,x+w*s);
   tint.set(typeof shade==='function'?shade(v,s):shade);
   c.push(tint.r,tint.g,tint.b);
  }
  if(prev)for(let i=0;i<count;i++){
   const j=(i+1)%count;
   const l=prev[i%prev.length],r=prev[j%prev.length],u=ring[i%ring.length],v=ring[j%ring.length];
   if(l!==r)index.push(l,r,u);
   if(u!==v)index.push(u,r,v);
  }
  prev=ring;
 }
 if(axis==='Z'||side<0)index.reverse();
 const g=new T.BufferGeometry().setIndex(index);
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));
 g.computeVertexNormals();f.add(g,0xffffff);
}

// Slightly crowned vanes with overlapping tips, not detached feather balls.
// Both halves share the spine but retain a different plane and value.
function vane(f,a,b,width,rise,color,shade){
 const m=new T.Vector3(...a).lerp(new T.Vector3(...b),.51),w=new T.Vector3(...width);
 let l=m.clone().sub(w),r=m.clone().add(w);
 const ridge=m.clone().add(new T.Vector3(...rise));
 const top=new T.Vector3(...a),end=new T.Vector3(...b);
 if(w.clone().cross(end.clone().sub(top)).dot(new T.Vector3(...rise))<0) [l,r]=[r,l];
 f.face(color,top,ridge,l);f.face(color,l,ridge,end);
 f.face(shade,top,r,ridge);f.face(shade,r,end,ridge);
}

// A shallow, slanted eye in the feathers with a pinned reflection.
function eye(f,s,x,y,z,angle,r,ring){
 const c=Math.cos(angle),d=Math.sin(angle);
 function lens(color,size,depth,dx=0,dy=0){
  f.add(new T.CircleGeometry(size,10),color,x*s+s*d*depth+c*dx,y+dy,z+c*depth-s*d*dx,1,1,1,[0,angle*s,0]);
 }
 lens(ring,r,0);lens(0x1f1924,.74*r,.001);lens(0xfff7dc,.135*r,.002,-r*.22,r*.32);
}
const slate=0x43556c,night=0x283548,cream=0xffefcd,flame=0xe75624;
export function robin(){
 const root=new T.Group(),f=new Facets();
 const breast=v=>v>.4?flame:v>.1?0xc39071:slate;
 // A single skin from the ivory belly through the red throat to its cap.
 plume(f,'Y',12,[
  [.105,-.034,0,0,cream],[.134,-.065,.145,.207,cream],
  [.211,-.056,.214,.297,v=>v>.1?cream:slate],
  [.302,-.03,.24,.335,v=>v>.4?0xf98435:v>.1?cream:slate],
  [.405,-.013,.226,.321,breast],[.491,.034,.192,.249,breast],
  [.563,.09,.176,.179,v=>v>.38?0xf47532:night],
  [.633,.087,.15,.147,night],[.694,.072,.089,.089,slate],[.707,.069,0,0,slate]
 ]);
 plume(f,'Z',6,[[.237,.545,.043,.037,night],[.29,.54,.038,.024,0xab6632],[.393,.531,0,0,0x3a2422]]);
 for(const s of [-1,1]){
  eye(f,s,.135,.565,.208,.87,.032,0x613125);
  f.bar(0x68412d,new T.Vector3(.079*s,.158,-.045),new T.Vector3(.095*s,.016,.012),.015);
  for(const k of [-1,1])vane(f,[.095*s,.02,.008],[.099*s+k*.033,.002,.103],[.012,0,0],[0,.008,0],0x543124,0x764d38);
  plume(f,'Z',5,[[-.684,.489,0,0,night,s*.065],[-.629,.473,.072,.013,night,s*.062],
   [-.36,.36,.077,.03,slate,s*.055],[-.212,.336,0,0,slate,s*.038]]);
 }
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 f.mesh(root,'Red-breasted winter robin',mat);
 const wings=new Facets();
 plume(wings,'Z',7,[[-.512,.339,0,0,night,.173],[-.344,.365,.047,.069,night,.211],
  [-.147,.356,.067,.116,slate,.217],[.022,.391,.065,.111,0x73899e,.196],[.136,.411,0,0,slate,.151]]);
 for(let i=0;i<4;i++){
  const y=.266+.051*i,x=.26-.008*Math.abs(i-1.5);
  vane(wings,[x,y+.026,-.063],[.19,y+.068-.032*i,-.346-.064*i],[0,.033,0],[.033,0,0],night,slate);
  vane(wings,[.206,y+.061,.065],[.262,y+.018,-.199],[0,.034,.009],[.054,0,0],i===2?0xb4c6d1:0x738799,i===2?0x8ba6b9:0x546981);
 }

 const a=wings.mesh(root,'Folded primaries',mat),b=a.clone();
 a.geometry.translate(-.144,-.40,-.074);
 b.geometry=a.geometry.clone().scale(-1,1,1);
 // Flip winding once, keeping lighting and instance transforms right-handed.
 b.geometry.index.array.reverse();
 root.add(b);a.position.set(.144,.40,.074);b.position.set(-.144,.40,.074);
 a.rotation.order=b.rotation.order='ZXY';
 return {root,pose(angle,open=0){
  a.rotation.y=-open*1.27;b.rotation.y=-a.rotation.y;
  a.rotation.z=angle;b.rotation.z=-angle;
 }};
}

export function tawnyPlumage(f,joint){
 const edge=0x492e2c,bark=0x794932,ochre=0xb76b38,down=0xffe7b6;
 const chest=v=>v>.2?down:v>-.1?ochre:bark;
 plume(f,'Y',12,[
  [.016,-.04,0,0,bark],[.044,-.027,.085,.099,ochre],[.109,-.013,.131,.14,chest],
  [.201,0,.147,.153,chest],[.282,.005,.132,.133,chest],[.355,.015,0,0,ochre]
 ]);
 for(const s of [-1,1]){
  for(let i=0;i<2;i++){
   const x=s*(.036+.035*i);
   plume(f,'Z',5,[[-.02,.028,0,0,bark,x],[.046,.024,.022,.021,0xc47831,x],[.106,.005,0,0,edge,x]]);
  }
  plume(f,'Z',6,[[-.264,.072,0,0,edge,s*.067],[-.2,.099,.059,.017,edge,s*.044],
   [-.097,.139,.076,.043,bark,s*.04],[0,.151,0,0,bark]]);
  // Set the markings into the crest, following its curve.
  for(const [y,z,tip,root] of [[.129,.128,.11,.124],[.181,.145,.131,.139],[.224,.147,.143,.135]]){
   vane(f,[s*.052,y+.021,root],[s*.031,y-.021,tip],[.012,.003,0],[0,0,z-(tip+root)/2],ochre,bark);
  }
 }
 joint(0,.343,.03);
 plume(f,'Y',14,[[-.144,.013,0,0,ochre],[-.101,.015,.127,.102,ochre],[-.043,.003,.183,.143,bark],
  [.033,0,.193,.148,bark],[.091,-.009,.169,.129,0x985932],[.134,-.015,.11,.086,0xaa653b],[.147,-.016,0,0,bark]]);
 for(const s of [-1,1]){
  // Concave facial ruff: dark rim, honey cheeks and small inlaid irises.
  plume(f,'Z',12,[[.049,.006,0,0,bark,s*.074],[.079,.003,.103,.112,ochre,s*.073],
   [.113,-.001,.088,.098,0xfbd8a8,s*.07],[.143,.004,.07,.078,down,s*.068],[.151,.005,0,0,0xc68a55,s*.068]]);
  eye(f,s,.071,.006,.151,.048,.039,0xc87d30);
  plume(f,'Y',6,[[.052,-.014,.05,.043,edge,s*.125],[.117,.004,.045,.034,bark,s*.144],[.185,-.018,0,0,edge,s*.187]]);

  vane(f,[s*.012,.037,.143],[s*.113,.079,.114],[0,.009,0],[0,0,.017],down,0xefd6ac);
 }
 plume(f,'Y',6,[[-.073,.168,0,0,edge],[-.039,.156,.022,.021,0xc57127],[-.018,.14,.02,.018,0xe8a042],[.002,.121,0,0,ochre]]);
 for(const s of [-1,1]){
  joint(s*.116,.283,-.034);
  plume(f,'X',8,[[0,-.01,0,0,bark],[.091,.019,.063,.081,ochre,-.004],
   [.205,.015,.058,.081,bark,-.006],[.304,.007,.036,.074,bark,-.019],[.394,-.007,0,0,edge,-.028]],s);
  for(let i=0;i<5;i++){
   const y=-.078+i*.034;
   vane(f,[s*.159,y+.019,0],[s*(.357+.024*i),y-.015,.021],[0,.036,.007],[0,0,.041],edge,bark);
   vane(f,[s*.09,y+.03,.042],[s*(.282+.017*i),y-.014,.065],[0,.036,0],[0,0,.023],i%2?ochre:bark,0xad693e);
   vane(f,[s*.156,y+.018,.065],[s*.211,y+.003,.077],[0,.009,0],[0,0,.006],0xf3ce8f,0xd09058);
  }
 }
}

// One indexed packet shared by five birds. Body, bowed neck and cheek
// lead into a black bill. Flex weights run along the span, not the torso.
export function gooseProfile(){
 const f=new Facets(),pale=0xf2e4ca,soot=0x2e3848,cool=0x8896a5;
 plume(f,'Z',7,[[-.109,.007,0,0,soot],[-.081,.005,.022,.007,soot],[-.047,.003,.029,.022,cool],
  [.007,0,.034,.029,v=>v>0?cool:pale],[.037,.002,.024,.023,pale],
  [.055,.006,.011,.011,soot],[.098,.016,.01,.011,soot],[.112,.018,.016,.015,pale],
  [.126,.019,.014,.013,soot],[.13,.017,.011,.006,soot],[.15,.015,0,0,soot]]);
 for(const s of [-1,1])f.add(new T.CircleGeometry(.0034,6),0x141622,.015*s,.021,.119,1,1,1,[0,s*1.39,0]);
 const body=f.p.length/3;
 for(const s of [-1,1]){
  plume(f,'X',5,[[.011,.007,0,0,cool],[.036,.007,.046,.011,0xb3bfc4,-.003],[.105,.015,.048,.008,cool,-.003],
   [.158,.008,.032,.006,0x66798c,-.019],[.204,-.008,0,0,soot,-.038]],s);
  for(let i=0;i<4;i++){
   const z=-.05+i*.018;
   vane(f,[s*.115,.012,z],[s*(.193+.014*i),-.015,z-.032],[0,0,.017],[0,.003,0],soot,0x445466);
  }
 }
 return {f,body};
}
