
const KEY='yolky.snow.applied.orbit.v1';
export const MIN_ZOOM=.76, MAX_ZOOM=1.4;
const CHECKPOINT_MS=240;

/** Applied wallpaper only. Preview/review cameras never read or replace its view. */
export function keepSnowOrbit(q,params,{zoom,storage=()=>globalThis.localStorage,now=()=>performance.now(),
  key=KEY,minZoom=MIN_ZOOM,maxZoom=MAX_ZOOM,legacyScale=null}={}){
 const enabled=params.get('keepOrbit')==='1'&&params.get('native')==='1'&&!params.has('preview')&&!params.has('review');
 let dirty=false,lastWrite=-Infinity,saved=null;
 function save(time=now(),passive=false){
  if(!enabled||!dirty)return;
  // One atomic record for both parts of the camera, never one key per axis.
  const value=JSON.stringify(zoom?{q:q.toArray(),zoom:zoom.value}:q.toArray());
  if(value===saved){dirty=false;return;}
  lastWrite=time;
  try{
   const store=storage();
   // A late hide/cancel from the old surface must not undo a gesture on the new one.
   if(!passive||store.getItem(key)===saved){store.setItem(key,value);saved=value;}
   dirty=false;
  }catch{}
 }
 return {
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
    const importing=actual===null&&key!==KEY&&typeof legacyScale==='function';
    const value=importing?store.getItem(KEY):actual;
    if(value===null||value===saved)return false;
    const record=JSON.parse(value),legacy=Array.isArray(record);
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

