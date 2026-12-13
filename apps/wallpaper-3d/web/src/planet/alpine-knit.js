import * as T from 'three';
import {Facets} from './winter-mesh.js';

// Alpine miniatures. Knit, leather and skin have distinct changes of section;
// colour and relief are baked into the existing eight rigid pieces, including
// all five hats. No texture samples or frame-time updates.
class Knit extends Facets {
  geometry(){
    const mesh=super.geometry();
    mesh.computeVertexNormals();
    return mesh;
  }
}
const outfits={
  owner:     [0xb34838,0x84302a,0x287580,0xf5af3d,0x754538,0xf2b785],
  baker:     [0xf6dbab,0xb47748,0xffefce,0xbc4433,0x693533,0xeeb48a],
  woodworker:[0x285675,0x20394a,0xcb6c26,0xeba948,0x9b5432,0xe09a70],
  forester:  [0x42674c,0x243731,0x7e4333,0xc18041,0xb3a08e,0xe3aa80],
  warden:    [0xcc7629,0x724637,0x1c6966,0x93bfad,0x452e30,0xbd7654]
};
const V=T.Vector3, tau=2*Math.PI, ivory=0xffebc4, leather=0x533735;
const mix=(a,b,w)=>new T.Color(a).lerp(new T.Color(b),w);
const shade=(a,w)=>new T.Color(a).multiplyScalar(w);

// Horizontal pattern pieces, bottom up: height, half-width, depth, dye,
// forward offset, lateral offset. Indexed round the profile (not one draw
// per strip). Use open edges where a second piece overlaps a cut.
function cut(g,n,rows,tailor,ends=3){
  const start=g.p.length/3;
  for(const [k,[y,w,d,dye,z=0,x=0]] of rows.entries()){
    for(let i=0;i<n;i++){
      const a=i*tau/n;
      const p=new V(x+w*Math.sin(a),y,z+d*Math.cos(a)),c=new T.Color(dye);
      if(tailor)tailor(p,c,a,k,i);
      g.p.push(p.x,p.y,p.z);g.c.push(c.r,c.g,c.b);g.n.push(0,0,0);
      if(k){
        const l=start+(k-1)*n+i,r=l+(i+1===n?1-n:1);
        g.i.push(l,r,l+n,l+n,r,r+n);
      }
    }
  }
  const top=start+(rows.length-1)*n;
  for(let i=1;i<n-1;i++){
    if(ends&1)g.i.push(start,start+i+1,start+i);
    if(ends&2)g.i.push(top,top+i,top+i+1);
  }
}

// Small raised stitched motifs and the flush face inlays.
function panel(g,color,points){
  const v=points.map(p=>new V(...p));
  if(v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).z<0)v.reverse();
  g.face(color,...v);
}
function lapel(g,s,x,y,z,w,h,c,skew=0){
  panel(g,c,[[s*(x-w),y-h-skew,z+w*.38],[s*(x+w),y-h+skew,z-w*.38],
    [s*(x+w),y+h+skew,z-w*.38],[s*(x-w),y+h-skew,z+w*.38]]);
}
function sleeves(g,f,s,coat,trim){
  cut(g,6,[
    [-.238,.038,.042,trim],[-.201,.055,.059,coat],[-.158,.063,.069,coat,-.005],
    [-.097,.060,.066,shade(coat,.79)],[-.036,.071,.074,coat],
    [.022,.066,.065,coat,0,-.008*s],[.057,.037,.039,coat,0,-.016*s]
  ],(p,c,a,k)=>{if(k===2)p.y+=.012*Math.sin(a);},3);
  cut(f,6,[
    [-.147,.057,.056,trim],[-.117,.061,.064,trim],[-.104,.057,.061,coat],
    [-.068,.064,.068,coat,-.006],[.014,.057,.060,shade(coat,.9)],[.036,.033,.038,trim]
  ],null,3);
  cut(f,6,[
    [-.25,.024,.03,0x975230,.016],[-.229,.047,.05,0xb76732,.012],
    [-.19,.055,.056,0xc77836,.005],[-.136,.05,.051,0x81432b]
  ],null,1);
  cut(f,5,[[-.20,.017,.021,0xb06130,.04,-s*.04],[-.171,.028,.032,0xe89a54,.043,-s*.03],
    [-.151,.015,.017,0xb56f3d,.023,-s*.028]],null,1);
}
function gaiter(g){
  cut(g,6,[[-.269,.063,.062,0x334555],[-.237,.069,.068,0x587785],[-.209,.059,.061,0x233745],
    [-.164,.068,.073,0x304655,.011],[-.105,.065,.066,0x273744],[.026,.069,.071,0x192c38]],
    (p,c,a,k)=>{if(k===3)p.y+=.024*Math.cos(a);},2);
  cut(g,7,[[-.39,.067,.102,0x352627,.034],[-.368,.069,.104,0x86543b,.034],
    [-.329,.069,.097,leather,.032],[-.307,.065,.077,0x65443a,.013],[-.258,.069,.071,leather]],
    (p,c,a,k)=>{if(k===2)p.y-=.011*Math.cos(a);},3);
}
function jacket(g,coat,trim,scarf,role){
  cut(g,10,[[-.032,.164,.112,trim],[-.012,.182,.128,trim],[.02,.182,.13,coat],
    [.101,.174,.127,coat],[.154,.168,.115,shade(coat,.82)],[.226,.185,.129,coat],
    [.272,.17,.112,coat],[.311,.104,.093,trim]],(p,c,a,k)=>{
      p.y+=.009*Math.sin(a*2+.9*k);
      if(k>1&&k<6)c.multiplyScalar(1+.07*Math.cos(4*a+.5*k));
    });
  if(role!=='baker'){
    panel(g,trim,[[-.017,-.01,.132],[.012,-.01,.132],[.013,.26,.132],[-.016,.26,.132]]);
    for(const y of [.048,.127,.204]){
      // Short horn toggles, not spherical buttons.
      panel(g,0xeead63,[[-.035,y,.135],[-.024,y+.009,.136],[.03,y+.005,.136],
        [.036,y-.004,.136],[-.029,y-.007,.136]]);
    }
    for(const s of [-1,1]){
      lapel(g,s,.097,.071,.109,.035,.009,trim,.02);
      lapel(g,s,.097,.084,.11,.034,.003,mix(coat,ivory,.22),.02);
    }
  }
  if(role==='baker'){
    // Curved linen apron; the hem falls slightly below the coat.
    for(const s of [-1,1]){
      panel(g,0xffefdb,[[0,-.045,.144],[s*.12,-.038,.107],[s*.103,.126,.11],[0,.13,.141]]);
      panel(g,0xfff5e0,[[0,.126,.139],[s*.088,.116,.118],[s*.068,.228,.128],[0,.228,.138]]);
      panel(g,scarf,[[0,.11,.146],[s*.108,.106,.113],[s*.108,.122,.113],[0,.126,.146]]);
    }
  }else if(role==='forester'||role==='woodworker'){
    for(const s of [-1,1]){
      panel(g,leather,[[s*.099,.139,.111],[s*.119,.136,.10],[s*.132,.266,.098],[s*.103,.272,.111]]);
      lapel(g,s,.108,.157,.114,.013,.009,0xe5a34c);
    }
  }else if(role==='warden'){
    lapel(g,1,.082,.195,.119,.022,.024,0x2e525a);
    lapel(g,1,.082,.195,.121,.006,.018,ivory);
    lapel(g,1,.082,.195,.122,.016,.006,ivory);
  }
  cut(g,6,[[.106,.038,.016,scarf,.14,-.106],[.128,.038,.016,ivory,.14,-.104],
    [.144,.037,.016,scarf,.141,-.1],[.22,.04,.018,scarf,.144,-.077],
    [.296,.038,.019,shade(scarf,.81),.119,-.056]],null,1);
  for(let i=-1;i<=1;i++)panel(g,scarf,[[-.116+i*.019,.115,.148],[-.098+i*.019,.114,.148],[-.111+i*.019,.086+i*.006,.154]]);
  cut(g,10,[[.253,.144,.124,shade(scarf,.7)],[.272,.167,.145,scarf],
    [.297,.171,.146,ivory],[.313,.167,.144,scarf],[.341,.143,.122,shade(scarf,.88)]],
    (p,c,a,k)=>{p.y+=.019*Math.sin(a+.35*k)-.013*Math.cos(a);},2);
}
function hat(g,role,dye,scarf){
  if(role==='baker'){
    cut(g,16,[[.147,.16,.155,0xe0c59e],[.204,.17,.172,dye],
      [.246,.202,.188,dye],[.325,.195,.181,dye,-.018,-.016],[.372,.131,.14,dye,-.018,-.027],
      [.391,.065,.058,dye,-.018,-.029]],(p,c,a,k,i)=>{
        if(k>=2&&k<5&&i%2){p.x*=.86;p.z*=.89;p.y-=.015;c.multiplyScalar(.86);}
      });
    return;
  }
  const peak=role==='woodworker',felt=role==='forester',flaps=role==='warden';
  const brim=shade(dye,.65);
  if(felt||peak){
    cut(g,12,[[.156,.161,.156,brim],[.166,.197,.202,brim],[.177,.197,.202,dye],
      [.19,.158,.147,brim],[.208,.158,.149,brim],[.222,.16,.153,dye],
      [.284,.141,.126,dye,-.022],[.308,.10,.092,dye,-.033]],(p,c,a,k)=>{
        if(k===1||k===2){
          if(peak){p.x*=.88;p.z+=.047;p.y-=.01*Math.cos(a);}
          else p.y+=.016*Math.sin(a)*Math.sin(a);
        }
        if(felt&&k===7)p.y-=.02*Math.cos(a)**2;
      });
    return;
  }
  if(flaps)for(const s of [-1,1]){
    cut(g,6,[[.038,.023,.055,leather,0,.146*s],[.073,.04,.079,0xc08e62,0,.152*s],
      [.162,.036,.084,dye,0,.143*s]],null,1);
  }
  cut(g,12,[[.149,.159,.158,brim],[.158,.179,.177,dye],[.186,.178,.176,dye],
    [.199,.171,.17,brim],[.248,.15,.146,dye,-.006,-.012],
    [.285,.114,.105,dye,-.02,-.027],[.304,.056,.052,brim,-.033,-.043]],
    (p,c,a,k,i)=>{
      p.y+=.009*Math.sin(a-.75)-.009*(1-Math.cos(a));
      if(i%2)c.multiplyScalar(.85);
    });
  for(let i=0;i<12;i++){
    const a=tau*i/12;
    const loop=(b,y)=>new V(.18*Math.sin(b),y+.009*Math.sin(b-.75)-.009*(1-Math.cos(b)),.177*Math.cos(b));
    g.face(ivory,loop(a-.19,.18),loop(a,.163),loop(a+.19,.18),loop(a,.174));
  }
  if(!flaps)cut(g,6,[[.261,.032,.036,0xe78836,-.035,-.045],[.299,.064,.066,scarf,-.044,-.059],
    [.342,.058,.056,scarf,-.053,-.072],[.369,.028,.03,ivory,-.059,-.076]],
    (p,c,a,k,i)=>{if(i%2){p.y-=.01;c.multiplyScalar(.88);}});
}
function portrait(g,role,dye,scarf,hair,skin){
  const beard=role!=='baker'&&role!=='warden';
  const blush=mix(skin,0xc74636,.32);
  cut(g,12,[[.001,.069,.089,hair,.021],[.029,.116,.118,beard?hair:skin,.017],
    [.074,.144,.137,skin,.018],[.108,.145,.136,skin,.015],
    [.147,.141,.132,skin,.014],[.201,.127,.121,skin,.011]],
    (p,c,a,k)=>{
      if(Math.cos(a)<.25){c.set(hair);p.z-=.034;}
      else if(k===2&&Math.abs(p.x)>.057)c.copy(blush);
    });
  for(const s of [-1,1]){
    cut(g,5,[[.067,.014,.017,blush,.012,s*.138],[.1,.026,.029,skin,.005,s*.138],
      [.133,.013,.019,skin,.004,s*.14]]);
    // Flattened into the plane of the cheeks. Never a projecting eyeball.
    const eye=(x,y)=>[s*x,y,.157-.264*x-.12*(y-.107)];
    panel(g,0x352930,[eye(.047,.105),eye(.051,.12),eye(.064,.119),
      eye(.067,.108),eye(.062,.098),eye(.051,.098)]);
    panel(g,ivory,[[s*.05,.117,.144],[s*.057,.117,.144],[s*.054,.111,.144]]);
    panel(g,hair,[eye(.031,.132),eye(.047,.142),eye(.073,.139),eye(.086,.13),eye(.049,.134)]);
    if(beard){
      panel(g,mix(hair,ivory,.07),[[s*.002,.075,.172],[s*.038,.079,.156],
        [s*.083,.051,.137],[s*.044,.054,.156],[s*.018,.06,.169]]);
    }
  }
  if(beard){
    cut(g,10,[[-.013,.059,.057,hair,.08],[.015,.102,.106,hair,.05],
      [.049,.13,.127,hair,.034],[.073,.146,.124,hair,.016]],
      (p,c,a,k,i)=>{
        if(k===3)p.y+=.052*(1-Math.cos(a));
        if(i%2){p.y-=.009;c.multiplyScalar(.78);}
      },1);
  }
  const lip=beard?.163:.149;
  for(const s of [-1,1]){
    const ink=beard?0x412428:0x813136;
    panel(g,ink,[[0,.047,lip],[s*.018,.049,lip-.002],[s*.02,.043,lip-.002],[0,.04,lip]]);
    panel(g,ink,[[s*.018,.049,lip-.002],[s*.04,.058,lip-.007],[s*.02,.043,lip-.002]]);
  }
  cut(g,6,[[.072,.02,.018,blush,.148],[.087,.029,.026,blush,.151],[.106,.015,.011,skin,.141]]);
  hat(g,role,dye,scarf);
}

export function makeKnitPieces(role='owner'){
  const [coat,trim,dye,scarf,hair,skin]=outfits[role];
  const trunk=new Knit(),face=new Knit();
  jacket(trunk,coat,trim,scarf,role);portrait(face,role,dye,scarf,hair,skin);
  const limbs=[-1,1].map(sign=>{
    const leg=new Knit(),upper=new Knit(),lower=new Knit();
    gaiter(leg);sleeves(upper,lower,sign,coat,trim);
    return {leg,upper,lower,sign};
  });
  return {trunk,face,limbs};
}
