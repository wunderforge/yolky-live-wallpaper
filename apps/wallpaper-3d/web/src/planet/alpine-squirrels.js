import {Group,Vector3 as V,Matrix4,Quaternion,Sphere} from 'three';
import {Facets} from './winter-mesh.js';
import {roadside} from './alpine-town-life.js';

const Y=new V(0,1,0),X=new V(1,0,0),PI=Math.PI;
const sat=t=>Math.max(0,Math.min(1,t)),ease=t=>sat(t)**2*(3-2*sat(t));
const ember=0xc35525,chestnut=0x82371d,bib=0xffdfaa,eye=0x241d26;

function larch(parent,material){
  const f=new Facets();
  f.barrel(0x70442d,0,.45,0,.141,.99,.141,.68,8);
  for(let i=0;i<6;i++){
    const a=2.4*i,y=.56+.085*i;
    const q=new V(Math.cos(a)*.26,y+.13,Math.sin(a)*.26);
    f.bar(0x6b4433,new V(0,y,0),q,.031);
    f.chip(0x48736a,q.x,q.y+.045,q.z,.29,.17,.27);
    f.chip(0xe7ecec,q.x,q.y+.1,q.z,.245,.092,.22);
  }
  f.barrel(0x285447,0,1.075,0,.69,.72,.65,.05,8);
  f.barrel(0x487365,.02,1.245,0,.50,.59,.47,.02,7);
  f.barrel(0xe6eff3,.02,1.363,0,.361,.39,.332,.02,7);
  f.mesh(parent,'Squirrel larch',material);
}

function redSquirrel(parent,mat){
  const body=new Facets(),tail=new Facets(),model=new Group();
  parent.add(model);
  // +Y points up the bark, +Z away. Four paws touch the trunk even
  // head first; the outer brush is a separate articulated silhouette.
  body.ball(ember,0,0,.029,.106,.157,.096);
  body.ball(bib,0,.019,.002,.071,.117,.047);
  for(const s of [-1,1]){
    body.chip(chestnut,s*.036,-.045,.019,.061,.071,.067);
    body.chip(chestnut,s*.042,-.041,-.009,.031,.058,.038);
    body.chip(ember,s*.034,.045,-.003,.025,.061,.038);
    body.chip(eye,s*.03,.06,-.019,.017,.022,.025);
    body.chip(ember,s*.029,.125,.022,.026,.052,.026,[.08,0,-.2*s]);
    body.chip(eye,s*.038,.094,-.013,.016,.018,.015);
  }
  body.ball(0xe07434,0,.085,.009,.094,.084,.087);
  body.ball(bib,.024,.091,-.022,.061,.042,.042);
  body.chip(eye,.043,.097,-.036,.021,.018,.012);
  tail.ball(chestnut,0,-.021,.038,.065,.056,.106,[.32,0,0]);
  tail.ball(ember,0,.026,.092,.084,.154,.081,[.34,0,0]);
  tail.ball(0xdb7330,0,.10,.102,.075,.108,.076,[-.31,0,0]);
  tail.chip(0xffc977,0,.142,.084,.046,.045,.047);
  body.mesh(model,'Russet squirrel',mat);
  const brush=tail.mesh(model,'Curled brush',mat);
  brush.position.set(0,-.044,.049);
  return {model,brush};
}

export function woodland(group,atlas,landscape,material){
  const members=[],R=atlas.radius;
  const frame=new Matrix4(),x=new V(),z=new V(),temp=new V(),turn=new Quaternion();
  for(const [s,lane,phase] of [[22.4,2.3,5],[40,-1,23],[56,1,43],[81,1.3,16]]){
    const n=roadside(atlas,'loop',s,lane);
    if(landscape.obstacleClearance(n)<.48||atlas.waterClearance(n)<.58)continue;
    const root=new Group();group.add(root);root.name='Woodland cache '+s;
    root.position.copy(n).multiplyScalar(R+atlas.height(n));
    z.copy(atlas.loop.read(s)).addScaledVector(n,-atlas.loop.read(s).dot(n)).normalize();
    x.crossVectors(n,z);
    root.quaternion.setFromRotationMatrix(frame.makeBasis(x,n,z));
    larch(root,material);
    const {model,brush}=redSquirrel(root,material);
    const bound=new Sphere(root.position.clone().addScaledVector(n,.72),.99);
    members.push({n,s,phase,root,model,brush,bound,state:'forage',alarm:-Infinity,foot:.13,casts:0});
  }
  let time=0;
  function tap(n){
    for(const a of members)if(a.root.visible&&a.n.distanceTo(n)*R<.33){
      if(time-a.alarm>5){a.alarm=time;a.from=a.foot;}
      return true;
    }
    return false;
  }
  function update(dt,t,camera,frustum,dogN,people,dark,storm,sun){
    time+=dt;
    for(const a of members){
      const {root,model,brush,n,phase,bound}=a;
      if(camera){
        const limit=R-.42,eye=camera.position;
        const horizon=Math.sqrt(Math.max(0,eye.lengthSq()-limit*limit))+Math.sqrt(Math.max(0,bound.center.lengthSq()-limit*limit))+bound.radius;
        root.visible=eye.distanceToSquared(bound.center)<horizon*horizon&&frustum.intersectsSphere(bound);
      }else root.visible=true;
      if(!root.visible)continue;
      const close=!camera||camera.position.distanceToSquared(bound.center)<23**2;
      model.visible=close;
      if(!close)continue;
      const shade=sun?.isVector3?n.dot(sun)<-.08:typeof dark==='function'?dark(n)>.6:dark>.6;
      const bin=Math.floor(time*24);
      if(a.bin===bin&&dt>0)continue;
      a.bin=bin;a.casts++;
      const near=dogN?.distanceToSquared(n)<(1.46/R)**2||
        people?.some(p=>p.index!==-1&&p.actorN?.distanceToSquared(n)<(1.5/R)**2);
      if(near&&!a.sensed&&time-a.alarm>5){a.alarm=time;a.from=a.foot;}
      a.sensed=near;
      const cycle=38+phase*.58,u=((t+phase)%cycle+cycle)%cycle;
      const panic=time-a.alarm;
      let foot=.123,roll=0;
      if(panic<5){
        foot=a.from+(.55-a.from)*ease(panic/.84);a.state=panic<.84?'escape':'peek';
      }else if(shade||storm>.68||near){
        foot=.53;a.state='shelter';
      }else if(u<2.2){
        foot=.123+.425*ease(u/2.2);a.state='climb';
      }else if(u<13){
        foot=.548;roll=PI*ease((u-12.3)/.7);a.state='peek';
      }else if(u<16){
        foot=.548-.40*ease((u-13)/3);roll=PI;a.state='descend';
      }else{
        roll=PI*(1-ease((u-16)/.77));a.state='forage';
      }
      const moving=a.state==='climb'||a.state==='descend'||a.state==='escape';
      const rate=dt>0&&a.recent&&time-a.recent<.25?dt*.87:1;
      a.recent=time;a.foot+=Math.max(-rate,Math.min(rate,foot-a.foot));
      const side=.85*Math.sin(phase+t*.73)+.42*Math.sin(phase+u*.45);
      model.position.set(.105*Math.sin(side),a.foot+(moving?.009*Math.sin(t*20):0),.105*Math.cos(side));
      model.quaternion.setFromAxisAngle(Y,side).multiply(turn.setFromAxisAngle(temp.set(0,0,1),roll));
      model.quaternion.multiply(turn.setFromAxisAngle(X,a.state==='forage'?.31+.19*Math.sin(5*t):.1));
      brush.rotation.z=(moving?.4:.17)*Math.sin(t*(moving?11:3)+phase);
      brush.rotation.x=.19*Math.sin(t*3.7+phase);
    }
  }
  return {members,tap,update};
}
