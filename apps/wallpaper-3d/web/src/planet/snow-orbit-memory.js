
const KEY='yolky.snow.applied.orbit.v1';
export const MIN_ZOOM=.76, MAX_ZOOM=1.4;
const CHECKPOINT_MS=240;

/** Applied wallpaper only. Preview/review cameras never read or replace its view. */
export function keepSnowOrbit(q,params,{zoom,storage=()=>globalThis.localStorage,now=()=>performance.now(),
  key=KEY,minZoom=MIN_ZOOM,maxZoom=MAX_ZOOM,legacyScale=null}={}){
 const enabled=params.get('keepOrbit')==='1'&&params.get('native')==='1'&&!params.has('preview')&&!params.has('review');
 let dirty=false,lastWrite=-Infinity,saved=null;
 const session=params.get('session');
 let cycle=0;
 function save(time=now(),passive=false){
  if(!enabled||!dirty)return;
  // One atomic record for both parts of the camera, never one key per axis.
  const value=JSON.stringify(zoom?{q:q.toArray(),zoom:zoom.value,wake:cycle||undefined,session:cycle?session:undefined}:q.toArray());
  if(value===saved){dirty=false;return;}
  lastWrite=time;
  try{
   const store=storage();
   // A late hide/cancel from the old surface must not undo a gesture on the new one.
   const current=passive||cycle?store.getItem(key):null;
   if(cycle&&current!==saved&&current!==null){
    let peer;
    try{peer=JSON.parse(current);}catch{}
    if(peer?.session===session&&Number.isSafeInteger(peer.wake)&&peer.wake>cycle){dirty=false;return;}
   }
   if(!passive||current===saved){store.setItem(key,value);saved=value;}
   dirty=false;
  }catch{}
 }
 return {
  bindHome(endInput,render,lodgeN,scaleForAspect){
   const nativeCycle=Number(params.get('wake'));
   if(!enabled||!Number.isSafeInteger(nativeCycle)||nativeCycle<1)return;
   // Frame the courtyard, not the roof. Aim slightly in front of the
   // lodge so the eaves don't hide the bell, with less offset on wide
   // screens. Retain the original roll. Actors continue their day.
   const normal=lodgeN.clone().set(0,0,1).applyQuaternion(q);
   const home=q.clone().setFromUnitVectors(normal,lodgeN).multiply(q);
   const homeZoom=zoom.value;
   const tilt=q.clone(),right=normal.set(1,0,0);
   function frameHome(){
    const aspect=window.innerWidth/Math.max(1,window.innerHeight);
    const lead=.16*Math.min(1,.5/(aspect||.5));
    q.copy(home).multiply(tilt.setFromAxisAngle(right,lead));
    zoom.value=scaleForAspect?.(aspect)??homeZoom;
   }
   cycle=Math.max(nativeCycle,window.__snowCycle||0);
   frameHome();
   window.__snowHome=next=>{
    if(!Number.isSafeInteger(next)||next<=cycle)return;
    dirty=false;endInput();
    cycle=next;saved=null;lastWrite=-Infinity;
    frameHome();
    // A peer may already have received a fresh gesture while we were
    // detached. Its current-cycle framing wins, never the previous one.
    this.restore();render();
   };
  },
  changed(){
   if(!enabled)return;
   dirty=true;
   const time=now();
   if(time-lastWrite>=CHECKPOINT_MS)save(time);
  },
  save,
  finish(){save(now(),true);},
  observe(onExternalSave){
   if(enabled)window.addEventListener('storage',event=>{if(event.key===key)onExternalSave();});
  },
  restore(){
   if(!enabled||dirty)return false;
   try{
    const store=storage(),actual=store.getItem(key);
    const importing=!cycle&&actual===null&&key!==KEY&&typeof legacyScale==='function';
    const value=importing?store.getItem(KEY):actual;
    if(value===null||value===saved)return false;
    const record=JSON.parse(value),legacy=Array.isArray(record);
    if(cycle&&(record?.wake!==cycle||record?.session!==session))return false;
    const p=legacy?record:record?.q;let scale=legacy?1:record?.zoom;
    if(importing){
      if(!Number.isFinite(scale)||scale<MIN_ZOOM||scale>MAX_ZOOM)return false;
      scale=legacyScale(scale);
    }
    if(!Number.isFinite(scale)||scale<minZoom||scale>maxZoom)return false;
    if(!Array.isArray(p)||p.length!==4||!p.every(Number.isFinite)||Math.abs(Math.hypot(...p)-1)>1e-4)return false;
    q.fromArray(p);if(zoom)zoom.value=scale;saved=actual;
    return true;
   }catch{return false;}
  }
 };
}

