import {melbourneSun,darkness} from './sky-clock.js';
import {melbourneCivil} from './sky-preview.js';
const mix=(n)=>{
  let x=Math.imul(n^(n>>>16),0x7feb352d);
  x=Math.imul(x^(x>>>15),0x846ca68b);
  return ((x^(x>>>16))>>>0)/4294967296;
};
let civilMinute=NaN,civilMS=0;
function localEpoch(second){
  const minute=Math.floor(second/60);
  if(minute!==civilMinute){
    civilMinute=minute;const c=melbourneCivil(minute*60000);
    civilMS=Date.UTC(c.year,c.month-1,c.day,c.hour,c.minute,0);
  }
  return civilMS/1000+second-minute*60;
}
function ease(x){
  const v=Math.min(1,Math.max(0,x));
  return v*v*(3-2*v);
}
function drift(t,seed){
  const i=Math.floor(t);
  return mix(i+seed)*(1-ease(t-i))+mix(i+1+seed)*ease(t-i);
}

// Real local clock for light and habits; independent smooth weather fields
// in UTC don't pop on midnight, a DST change, or a new wallpaper engine.
// Reuse one output per world. No storage, background timer, or shared RNG.
export function worldRhythm(seconds,out={}){
  const second=Number.isFinite(seconds)?Math.floor(seconds):0;
  if(out.second===second)return out;
  const local=localEpoch(second);
  const day=Math.floor(local/86400),hour=(local-day*86400)/3600;
  const light=1-darkness(melbourneSun(second).up);
  const twilight=4*light*(1-light);
  const breeze=drift(second/1650,2103);
  const shelter=drift(second/7200,4019);
  out.second=second;
  out.day=day;
  out.hour=hour;
  out.dark=1-light;
  out.twilight=twilight;
  out.wind=.16+.17*breeze+.09*drift(second/190,706);
  // Deer browse at the edge more often during both golden hours. Hares
  // linger into dusk, while the foxes explore after the robins settle.
  out.deer=.26+.13*light+.42*twilight+.16*shelter;
  out.fox=.05+.57*(1-light)+.12*twilight+.13*(1-shelter);
  out.hare=.14+.22*light+.36*twilight+.15*shelter;
  out.bird=light*(.65+.22*(1-breeze)+.11*twilight);
  return out;
}

// One optional opportunity per civil slot, staggered by species. Only
// crossings on visible frames can start an action. Sleeping through hours
// never fast-forwards a hop, queues past events or resets an active pose.
export function wildlifePulse(period,seed){
  let last=null;
  return (second,chance)=>{
    const before=last;
    if(second===before)return -1;
    last=second;
    if(before===null||second<=before||second-before>3)return -1;
    const slot=Math.floor(second/period),id=slot*3+seed;
    const cue=slot*period+Math.floor(period*(.24+.52*mix(id)));
    return before<cue&&second>=cue&&mix(id+1)<chance?mix(id+2):-1;
  };
}
