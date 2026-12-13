import {QUALITY} from './core/config.js';
import {state} from './core/state.js';
import {openApprovedPlanet} from './planet/approved-main.js';
const p=new URLSearchParams(location.search);
const name=p.get('quality'),quality=Object.hasOwn(QUALITY,name)?name:'snowHD';
state.quality=quality;
openApprovedPlanet({quality,proof:p.get('proof')==='1',alpine:p.get('world')==='alpine'}).catch(error=>{
  window.__snowBootFailure?.(error);console.error('[Snow] startup',error);
});
