import * as T from 'three';
import {Facets,card,warm} from './winter-mesh.js';

const V=T.Vector3,ease=T.MathUtils.smoothstep,tau=Math.PI*2;
const sparksPerBurst=27,minSparkHeat=.13,burstLife=1.35;
let hearthGeometry,flameGeometry;

function hearth(g){
  g.barrel(0x6b4433,0,.013,0,.341,.018,.341,1,11);
  for(let k=0;k<11;k++){
    const a=tau*k/11;
    g.chip([0x6a574b,0x896e5b,0x9e8668,0x5b4c49][k%4],.16*Math.cos(a),.051,.16*Math.sin(a),.114,.098+.016*Math.sin(k),.117,[.1,-a,.12]);
  }
  for(let i=0;i<4;i++)g.barrel(0x573122,0,.07+.01*i,0,.052,.269,.052,1,6,[Math.PI/2,i*.911,0]);
  return g;
}
function flames(){
  const g=new Facets();
  for(const [x,z,height,lean] of [[.046,.036,.211,-.12],[-.047,.037,.165,.30],[0,-.041,.277,-.18]]){
    g.barrel(0xfe6420,x,height*.5,z,.14,height,.113,.02,5,[0,0,lean]);
    g.barrel(0xffac31,x,height*.35,z+.024,.133,height*.78,.102,.02,5,[0,0,-lean]);
    g.chip(0xffea9c,x,height*.2,z+.044,.12,height*.5,.08);
  }
  return g.geometry();
}

// Schedule and fuel are inputs, not two implementations of a fire.
// The cottage optionally bakes the stone/log ring into its static cabin draw.
export function createCampfire(parent,{name='Campfire',frame=null,size=1,bodySink=null,bodyMaterial=null,heat=1}={}){
  const root=new T.Group();root.name=name;parent.add(root);
  if(frame)frame.decompose(root.position,root.quaternion,root.scale);
  root.scale.multiplyScalar(size);root.updateMatrix();
  if(bodySink)hearth(bodySink.set(root.matrix));
  else{
    hearthGeometry??=hearth(new Facets()).geometry();
    const body=new T.Mesh(hearthGeometry,bodyMaterial??card());body.name=name+' stones and logs';root.add(body);
  }
  flameGeometry??=flames();
  const flame=new T.Mesh(flameGeometry,warm());flame.name=name+' glow';root.add(flame);
  let level=0;
  function update(seconds,input=1){
    level=Number.isFinite(input)?T.MathUtils.clamp(input,0,1):0;
    flame.visible=level>0;
    if(!flame.visible)return;
    const heat=ease(level,0,.48),glow=ease(level,0,.12);
    flame.material.color.setRGB(glow,glow*(.12+.88*heat),glow*(.04+.96*heat));
    flame.position.y=.068+.043*(1-heat);
    const flicker=.997+.109*Math.sin(seconds*7.1)+.087*Math.sin(seconds*12.7);
    const width=.53+.47*level;
    flame.scale.set(width,.12*(1-level)+level*flicker,width);
    flame.rotation.z=.128*level*Math.sin(seconds*5.7);
  }
  function lit(){
    if(level<minSparkHeat)return false;
    for(let o=root;o;o=o.parent)if(!o.visible)return false;
    return true;
  }
  const aim=new V();
  update(0,heat);
  return {root,flame,update,lit,centre:()=>root.localToWorld(aim.set(0,.213,0)).clone(),get level(){return level;}};
}

export function campfireSparks(parent,capacity=2){
  const active=new Map(),matrix=new T.Matrix4(),p=new V(),scale=new V();
  const colors=[0xfff8a7,0xff7a1b,0xffb52c,0xff6323,0xffd954];
  let mesh=null,total=0;
  function strike(fire,clock){
    if(!fire?.lit()||!Number.isFinite(clock))return false;
    if(!mesh){
      mesh=new T.InstancedMesh(new T.OctahedronGeometry(1,0),new T.MeshBasicMaterial({toneMapped:false}),capacity*sparksPerBurst);
      mesh.name='Shared campfire crackle';mesh.visible=false;mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);parent.add(mesh);
    }
    if(!active.has(fire)&&active.size>=capacity)active.delete(active.keys().next().value);
    fire.root.updateWorldMatrix(true,false);
    active.set(fire,{at:clock,count:0,origin:new V().setFromMatrixPosition(fire.root.matrixWorld)});
    return true;
  }
  function update(t){
    if(!mesh||!active.size)return;
    total=0;
    for(const [fire,event] of active){
      const dt=t-event.at;event.count=0;
      if(dt>=burstLife||dt<0||!fire.lit()){active.delete(fire);continue;}
      fire.root.updateWorldMatrix(true,false);
      if(p.setFromMatrixPosition(fire.root.matrixWorld).distanceToSquared(event.origin)>.0625){active.delete(fire);continue;}
      for(let j=0;j<sparksPerBurst;j++){
        const wave=j%3,age=dt-(wave*.164+.009*(j%7));
        const u=age/(.612+.064*(j%6));if(u<0||u>1)continue;
        const a=j*2.39996,r=(.308+.085*(j%5))*u;
        const y=.183+(.428+.093*(j%5))*4*u*(1-u)+u*.077;
        const w=(.021+.006*(j%3))*ease(u,0,.091)*(1-ease(u,.61,.993));
        p.set(Math.cos(a)*r,y,Math.sin(a)*r);
        matrix.makeRotationZ(-.66*Math.cos(a)*(1-2*u)).scale(scale.set(w,w*(2.14-u),w)).setPosition(p).premultiply(fire.root.matrixWorld);
        mesh.setMatrixAt(total,matrix);mesh.setColorAt(total,colorsFor(j));total++;event.count++;
      }
    }
    mesh.count=total;mesh.visible=total>0;
    if(total){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;}
  }
  const palette=colors.map(c=>new T.Color(c)),colorsFor=i=>palette[i%palette.length];
  function clear(){active.clear();total=0;if(mesh){mesh.count=0;mesh.visible=false;}}
  return {strike,update,clear,count:fire=>active.get(fire)?.count??0,age:(fire,t)=>active.has(fire)?t-active.get(fire).at:null,get total(){return total;}};
}
