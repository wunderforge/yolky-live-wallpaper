import * as T from 'three';
// Rounded jaw cup, inner lip and seated tongue, all in the shell’s bind space.
// One draw and one shared material. No changes to the dog, texture or rig.
export function makePaperTongue(doll) {
 const head=doll.getObjectByName('Head'),shell=doll.getObjectByProperty('isSkinnedMesh',true);
 const i=shell?.skeleton?.bones.indexOf(head)??-1;
 if(!head||i<0)return null;
 const mouth=new T.Group();mouth.name='Paper mouth insert';
 new T.Matrix4().copy(shell.skeleton.boneInverses[i]).multiply(shell.bindMatrix)
   .decompose(mouth.position,mouth.quaternion,mouth.scale);
 head.add(mouth);
 const p=[],c=[],idx=[],origin=1.135,N=28;
 function surface(rows,pink=false,lip=false){
  for(let j=0;j<rows.length;j++){
   const [y,z,width,rise,depth,col,dip=0]=rows[j];
   for(let k=0;k<=N;k++){
    const x=2*k/N-1,t=x*x,colour=new T.Color(col);
    if(pink)colour.multiplyScalar((1-.19*t)*(k===N/2&&j<=3?.78:1));
    const v=p.length/3;
    // Hollow only the internal backing under the tongue. At the outer
    // mouth, teeth and lower rim the inset is zero.
    const inset=(lip?([0,0,.005,.045,.051][j]||0):pink?0:([0,.058,.009][j]||0))*(1-T.MathUtils.smoothstep(Math.abs(x),.32,.59));
    // Recess only the projecting chin and lower lip. The lateral cheek
    // blend ends before the smile corners; the tongue stays in bind space.
    const setback=(pink?0:(lip?[0,0,0,0,0,.027,.027,.028,.029,.030]:[0,0,0,.029,.033,.034,.020,0])[j])*(1-T.MathUtils.smoothstep(Math.abs(x),.39,.87));
    const end=lip?t*t*t*t:0; p.push(width*x*(1-.105*end),y+rise*t-dip*4*t*(1-t)-.011*end-origin,z-depth*(pink?t:t*(.52+.48*t))+.012*end-inset-setback);c.push(colour.r,colour.g,colour.b);
    if(k&&j)idx.push(v-N-2,v-N-1,v,v-N-2,v,v-1);
   }
  }
 }
 // A U-shaped lower lip cradled by the cream fur. Outer ends
 // tuck into the existing muzzle so the original whisker line survives.
 surface([
  [1.089,.856,.151,.052,.140,'#b79672'],
  [1.061,.918,.143,.068,.175,'#dcbf96'],
  [1.040,.875,.138,.078,.145,'#e2c7a4'],
  [1.025,.928,.133,.086,.175,'#e8ceb2'],
  [1.006,.910,.125,.092,.178,'#dfc9aa'],
  [ .997,.875,.120,.083,.172,'#d8bc9f'],
  [1.003,.821,.129,.062,.147,'#dbbe98'],
  [1.021,.650,.158,.027,.077,'#ddb993']
 ]);
 surface([
  [1.138,.935,.155,.002,.247,'#211a1c',.032],
  [1.127,.945,.154,.010,.236,'#221918',.032],
  [1.103,.938,.153,.031,.230,'#362328',.025],
  [1.071,.933,.152,.062,.228,'#3c2627',.011],
  [1.044,.941,.151,.088,.227,'#351f23',.002],
  [1.034,.939,.150,.097,.231,'#2c1b20'],
  [1.028,.943,.150,.103,.232,'#22191c'],
  [1.022,.938,.149,.109,.225,'#211b1d'],
  [1.020,.923,.149,.111,.219,'#211e1e'],
  [1.024,.900,.148,.107,.215,'#34282a']
 ],false,true);
 surface([
  [1.086,.878,.050,.000,.021,'#65363b'],
  [1.069,.887,.052,.001,.023,'#965059'],
  [1.058,.894,.054,.003,.023,'#ca7171'],
  [1.051,.901,.055,.005,.021,'#e18e84'],
  [1.047,.905,.052,.007,.018,'#e49084'],
  [1.044,.906,.050,.008,.015,'#d97c73'],
  [1.041,.904,.042,.007,.011,'#c56c6b'],
  [1.038,.901,.027,.004,.006,'#ad5960'],
  [1.035,.892,.008,.000,.000,'#804649']
 ],true);
 // Low warm-ivory glints cradled in the lower lip, not exposed fangs.
 for(const side of [-1,1]){
  const x0=.063*side;
  for(let j=0;j<4;j++){
   const [y,z,r,col]=[[1.039,.914,.006,'#897269'],[1.044,.922,.009,'#bd9e84'],[1.055,.927,.006,'#f5ddba'],[1.061,.926,.001,'#fff0ce']][j];
   for(let k=0;k<=8;k++){
    const a=k*Math.PI/4,v=p.length/3,colour=new T.Color(col);
    p.push(x0+Math.cos(a)*r,y+.010-origin,z-.034+Math.sin(a)*r);
    c.push(colour.r,colour.g,colour.b);
    if(k&&j)idx.push(v-10,v-9,v,v-10,v,v-1);
   }
  }
 }
 // Small rounded incisor crowns follow the inward arc behind the dark lip.
 for(const sign of [-1,1])for(let h=0;h<3;h++){
  const x0=sign*(.0085+.0165*h),t=(x0/.15)**2;
  const z0=.910-.130*t, y0=1.034+.099*t;
  for(let j=0;j<4;j++){
   const [dy,r,col]=[[-.005,.005,'#a18372'],[.002,.007,'#ccbaa1'],[.007,.006,'#efe4d2'],[.009,.0003,'#fff1dd']][j];
   for(let k=0;k<=8;k++){
    const a=k*Math.PI/4,v=p.length/3,colour=new T.Color(col);
    p.push(x0+r*Math.cos(a),y0+dy-origin,z0+r*.72*Math.sin(a));
    c.push(colour.r,colour.g,colour.b);
    if(k&&j)idx.push(v-10,v-9,v,v-10,v,v-1);
   }
  }
 }

 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));
 g.setIndex(idx);g.computeVertexNormals();
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide});
 const cup=new T.Mesh(g,mat);cup.name='Cupped jaw and tongue';mouth.add(cup);
 cup.position.y=origin;mouth.visible=false;
 return {set(progress,t){
   const w=T.MathUtils.smoothstep(progress,.035,.94);
   mouth.visible=w>0;
   cup.scale.y=.15+w*(.85+.018*Math.sin(t*8));
   cup.position.z=-.084*(1-w);
 }};
}


