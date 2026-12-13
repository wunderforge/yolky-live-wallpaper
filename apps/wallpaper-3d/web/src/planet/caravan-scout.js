// The traveller's red-and-white spitz shares the reduced, animated V25
// companion shell. Only its bind-space silhouette and colour are unique.
// The original wolf geometry and walk/rest clips remain untouched.
import * as T from 'three';
import {winterPack} from './winter-pack.js';

const clip=x=>Math.max(0,Math.min(1,x));
const ramp=x=>(x=clip(x),x*x*(3-2*x));

// Bone-local bedding offsets for Copper's little spitz build. The elbows
// already touch the snow; tuck the forearms in, lower the belly between
// them and fold the rear hocks under the hips. Do not sink the whole rig.
const bedY=[0,.119,.100,.11,.11,.11,.11,.12,.002,.054,.12,.002,.038,.11,
  0,0,0,.112,.11,.08,.02,.112,.11,.08,.02];
const bedX=[0,0,0,0,0,0,0,-.034,-.073,-.107,.034,.073,.107,0,
  0,0,0,-.036,-.045,-.053,-.065,.036,.045,.053,.065];

function brindle(source){
  const g=new T.BufferGeometry().setIndex(source.index);
  for(const [name,a] of Object.entries(source.attributes))
    g.setAttribute(name,name==='color'||name==='position'?a.clone():a);
  const {position:p,color:c,jointIds:j}=g.attributes;
  const red=new T.Color(0xb75d2d),tan=new T.Color(0xf2b86d),cream=new T.Color(0xfff3d9);
  const cocoa=new T.Color(0x853f24),tint=new T.Color();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),ax=Math.abs(x),y=p.getY(i),z=p.getZ(i),bone=j.getX(i);
    const l=c.getY(i);
    // Shorter snout, compact loin and wide breeches. Keep the eyes and
    // nose in the skin rather than adding a second layer of geometry.
    const head=ramp((y-1.03)*4)*ramp((z-.18)*4);
    const ear=ramp((y-1.61)*4)*head;
    const cheek=ramp((ax-.19)*6)*head;
    p.setXYZ(i,x*(1.16+.06*head+.035*ear-.15*cheek),
      y-.021*ear,z-.127*ramp((z-.86)/.36)*head);
    if(z>.76&&y>1.08&&l<.06){
      if(y>1.4&&y<1.51&&ax<.14){
        // Warm chestnut eyes, painted glint on the existing cornea.
        const glint=ramp((.014-Math.hypot(x-Math.sign(x)*.099+.008,y-1.471))/.012);
        c.setXYZ(i,.016+.49*glint,.01+.4*glint,.007+.28*glint);
      }
      continue;
    }
    const mask=ramp((l-.18)*4.6);
    const mane=ramp((y-.36)*4)*ramp((1.31-y)*4)*ramp((z+.07)*4);
    const blaze=head*ramp((z-.71)*12)*ramp((.105-ax)*18);
    const tip=bone===16?ramp((z+.82)*5):0;
    const ears=ramp((y-1.52)*5)*ramp((ax-.12)*7);
    tint.copy(cocoa).lerp(red,ramp((l-.036)*9))
      .lerp(tan,ramp((l-.139)*6)).lerp(cocoa,.9*ears)
      .lerp(cream,Math.max(mask,blaze,mane,tip))
      .multiplyScalar(.78+.22*ramp((l-.08)*3));
    c.setXYZ(i,tint.r,tint.g,tint.b);
  }
  return g;
}

export function makeScout(root){
  const scout={tone:0xffffff,size:.69,offset:0,point:new T.Vector3(),n:new T.Vector3(0,1,0),
    rotation:new T.Quaternion(),stride:0,gait:0,down:0,alert:0,lean:0,listen:0,turn:0,jump:0};
  const base=new T.Matrix4(),sweep=new T.Matrix4(),e=new T.Euler(),pivot=new T.Vector3(0,1.04,-.75);
  const offset=new T.Vector3();
  let energy=0,chin=0;
  function wag(rows,start,a,t){
    if(a.down>0){
      for(let j=1;j<25;j++){
        const p=start+j*16;
        rows[p+12]+=bedX[j]*a.down;
        rows[p+13]-=bedY[j]*a.down;
        if(j===2||j===3){
          const settle=1-(j===2?.12:.10)*chin;
          for(let k=1;k<=13;k+=4)rows[p+k]*=settle;
        }
        if(j>=3&&j<=6){
          rows[p+13]-=(j===3?.19:.382)*chin;
          rows[p+14]+=(j===3?.02:.032)*chin;
        }
      }
    }
    // Restore the curled bind brush to the *posed* rump. The wolf version
    // sweeps these same three joints downward. A sleeping wag lies sideways.
    const tilt=a.down*1.13;
    // Blend oscillators, not frequencies: t spans many hours and changing
    // its multiplier during a greeting would snap the tail between frames.
    const yaw=(.19*Math.sin(t*5)+.35*energy*Math.sin(t*9))*(1-.82*a.down);
    sweep.makeRotationFromEuler(e.set(-.13-.16*a.gait,yaw,tilt-.09,'YXZ'));
    sweep.setPosition(offset.copy(pivot).applyMatrix4(sweep).negate().add(pivot));
    base.fromArray(rows,start+16).multiply(sweep);
    for(let i=14;i<=16;i++)base.toArray(rows,start+i*16);
  }
  const pack=winterPack()('Copper | travelling spitz',[scout],{skin:brindle,tail:wag});
  const group=pack.root;root.add(group);
  const dog=group.children[0];
  dog.name='Copper | cream blaze and curled brush';
  dog.setColorAt(0,new T.Color(0xffffff));
  const previous=new T.Vector3(),heading=new T.Quaternion();
  function pose(t,elapsed,bow,rest,excited,hello,initialPace,distance,deep,tapAge){
    // The 16-frame walk advances a planted paw ~.12 world units per
    // cycle at Copper's scale. Measure actual travel (including lane
    // changes), never time since midnight. A seek isn't a giant step.
    if(elapsed<0){
      scout.stride=distance*(2*Math.PI/.12);
      scout.gait=initialPace;
    }else if(elapsed>0){
      const step=previous.distanceTo(group.position);
      const speed=step/elapsed;
      scout.gait=ramp(speed/.16);
      scout.stride+=2*Math.PI*Math.min(step/.12,3.2*elapsed);
      heading.rotateTowards(group.quaternion,6*elapsed);
      group.quaternion.copy(heading);
    }else{
      if(!initialPace)scout.gait=0;
      group.quaternion.copy(heading);
    }
    previous.copy(group.position);heading.copy(group.quaternion);
    const stand=ramp((tapAge-.35)/.55)*(1-ramp((tapAge-1.34)/1.03));
    chin=deep*(1-ramp(tapAge/.35)*(1-ramp((tapAge-8)/1.75)));
    const attention=Math.abs(hello)*(1-chin);
    energy=Math.max(attention,excited);
    scout.down=scout.gait>0?0:rest*(1-stand);
    scout.alert=attention;
    scout.lean=bow*(1-attention)*(1-scout.gait)*(1-chin)+.20*chin;
    scout.listen=energy*.91;
    scout.turn=(.15*Math.sin(t*1.37)+.56*hello)*(1-chin);
    scout.jump=.47*excited*(1-scout.gait)*(1-bow)*Math.max(0,Math.sin(t*7.2));
    pack.write(t);
  }
  return {group,pose,state:()=>({gait:scout.gait,stride:scout.stride,down:scout.down,chin})};
}
