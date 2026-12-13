import * as T from 'three';

const ZERO={x:0,z:0};
export function createPocketInput({canvas,globe,controls,traveller,yolky,enabled}) {
  const ray=new T.Raycaster(), sphere=new T.Sphere(), uv=new T.Vector2();
  const ground=new T.Vector3(), vector=new T.Vector3(), hitPoint=new T.Vector3();
  const dir={x:0,z:0};
  let pointer=null, mode='roam', counter=0, idle=0, yawGoal=0, yaw=0, pitchGoal=0, pitch=0;
  let tapKind='none', dragCount=0, started=false, settleT=0, paused=false;

  function setMode(next) {mode=next;idle=0;settleT=0;}
  function arriveWorld(x,z) {
    if(!Number.isFinite(x)||!Number.isFinite(z))return;
    yolky.resetAim();
    controls.setWorldTarget(x,z);
  }
  function dogHit(clientX,clientY){
    if(!globe.dogVisible)return false;
    const r=canvas.getBoundingClientRect();
    const x=r.left+(globe.screen.x+1)*r.width/2, y=r.top+(1-globe.screen.y)*r.height/2;
    return Math.hypot(clientX-x,clientY-y)<Math.max(12,globe.projectedDogRadius*1.35);
  }
  function tap(clientX,clientY) {
    const rect=canvas.getBoundingClientRect();
    const nx=(clientX-rect.left)/rect.width*2-1, ny=1-(clientY-rect.top)/rect.height*2;
    if(dogHit(clientX,clientY)){
      counter++;tapKind='yolky';
      controls.clearTarget();yolky.resetAim();
      if(mode!=='greet'){setMode('greet');started=yolky.greeting;if(!started)yolky.cueGreeting();}
      return;
    }
    uv.set(nx,ny);ray.setFromCamera(uv,globe.camera);
    sphere.center.copy(globe.center);sphere.radius=globe.radius;
    if(!ray.ray.intersectSphere(sphere,hitPoint))return; // sky does nothing
    vector.copy(hitPoint).sub(sphere.center).normalize();
    const angle=Math.acos(T.MathUtils.clamp(vector.y,-1,1));
    const h=Math.hypot(vector.x,vector.z);
    if(angle>2.75)return;
    const p=traveller.position;
    ground.set(sphere.center.x+vector.x*angle*globe.radius/Math.max(h,1e-5),0,
      sphere.center.z+vector.z*angle*globe.radius/Math.max(h,1e-5));
    // A fringe tap should ask for a local walk, not send Yolky away for a minute.
    vector.set(ground.x-p.x,0,ground.z-p.z).clampLength(0,3.2).add(p);
    const radial=ground.set(vector.x-sphere.center.x,0,vector.z-sphere.center.z).clampLength(0,globe.radius*2.5);
    vector.set(sphere.center.x+radial.x,0,sphere.center.z+radial.z);
    counter++;tapKind='ground';paused=false;
    setMode('directed');
    arriveWorld(vector.x,vector.z);
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!enabled()||pointer||e.button!==0)return;
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,lastY:e.clientY,drag:false};
    try{canvas.setPointerCapture(e.pointerId);}catch{}
  });
  window.addEventListener('pointermove',e=>{
    if(!pointer){if(enabled()&&e.pointerType==='mouse')canvas.style.cursor=dogHit(e.clientX,e.clientY)?'pointer':'grab';return;}
    if(pointer.id!==e.pointerId)return;
    if(!enabled()){pointer=null;return;}
    if(!pointer.drag&&Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>8){
      pointer.drag=true;dragCount++;pointer.last=pointer.x;pointer.lastY=pointer.y;canvas.style.cursor='grabbing';
    }
    if(pointer.drag){
      yawGoal-=(e.clientX-pointer.last)*.006;
      pitchGoal+=(e.clientY-pointer.lastY)*.006;
      pointer.last=e.clientX;pointer.lastY=e.clientY;
    }
  });
  window.addEventListener('pointerup',e=>{
    if(!pointer||pointer.id!==e.pointerId)return;
    const gesture=pointer;pointer=null;
    canvas.style.cursor=dogHit(e.clientX,e.clientY)?'pointer':'grab';
    if(!gesture.drag&&enabled())tap(e.clientX,e.clientY);
  });
  window.addEventListener('pointercancel',e=>{if(pointer?.id===e.pointerId){pointer=null;canvas.style.cursor='grab';}});
  window.addEventListener('blur',()=>{pointer=null;canvas.style.cursor='grab';});
  window.addEventListener('keydown',e=>{
    if(!enabled()||e.repeat||e.code!=='Space'||e.altKey||e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    paused=!paused;controls.clearTarget();yolky.resetAim();
    setMode(paused?'pause':'roam');
  });

  function choreograph(dt) {
    const ease=1-Math.exp(-11*dt),dy=(yawGoal-yaw)*ease,dp=(pitchGoal-pitch)*ease;
    yaw+=dy;pitch+=dp;
    globe.spin(dy,dp);
    if(!enabled())return yolky.input(dt);
    if(yolky.greeting&&mode!=='greet')return ZERO;
    const wantsKeys=controls.keysActive&&mode!=='greet';
    if(wantsKeys){
      if(mode!=='manual'){controls.clearTarget();yolky.resetAim();setMode('manual');}
      paused=false;
    } else if(mode==='manual')setMode('roam');
    if(mode==='pause')return ZERO;
    if(mode==='directed'||mode==='manual'){
      const drive=controls.getInput(dt,globe.camera);
      dir.x=drive.x*.225;dir.z=drive.z*.225;
      if(mode==='manual'||controls.target)return dir;
      setMode('linger');
    }
    if(mode==='greet'){
      if(started){
        if(!yolky.greeting)setMode(paused?'pause':'linger');
      }else{
        const f=globe.faceViewer(traveller.position);
        const error=traveller.turnToward(f.x,f.y,dt);
        settleT+=dt;
        if((error<.15&&traveller.speed<.16)||settleT>.31)started=yolky.beginGreeting();
      }
      return ZERO;
    }
    if(mode==='linger'){
      idle+=dt;
      if(idle<3.2)return ZERO;
      setMode('roam');
    }
    return yolky.input(dt);
  }
  return {
    choreograph,
    get status(){return {mode, tapKind, counter, dragCount, yaw, pitch, paused, target:controls.target&&{...controls.target}};},
  };
}
