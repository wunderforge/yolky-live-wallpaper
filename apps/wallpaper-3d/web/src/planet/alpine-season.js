import {melbourneCivil} from './sky-preview.js';

// The climate is a fictional alpine basin; the calendar follows Melbourne.
// Return a cyclic, smoothly interpolated field, never four switchable paint
// buckets. Aspect, altitude, weather and local shade still own snow placement.
const lib=[
  {name:'summer',green:.92,autumn:0,meadowWarmth:1,groundFrost:.02},
  {name:'autumn',green:.44,autumn:.92,meadowWarmth:.58,groundFrost:.12},
  {name:'winter',green:.14,autumn:.14,meadowWarmth:.06,groundFrost:.60},
  {name:'spring',green:1,autumn:0,meadowWarmth:.52,groundFrost:.22},
];
const DAY=86400000;
export function alpineSeason(seconds,out={}){
  if(!Number.isFinite(seconds))seconds=0;
  const c=melbourneCivil(seconds*1000);
  const y=c.year;
  const date=Date.UTC(y,c.month-1,c.day);
  if(out.day===date)return out;
  const firstYear=date>=Date.UTC(y,11,21)?y:y-1,first=Date.UTC(firstYear,11,21);
  const t=(date-first)/(Date.UTC(firstYear+1,11,21)-first)*4;
  const u=(t%4+4)%4,i=Math.floor(u),f=u-i,s=f*f*(3-2*f);
  for(const attr of ['green','autumn','meadowWarmth','groundFrost'])
    out[attr]=lib[i][attr]+(lib[(i+1)%4][attr]-lib[i][attr])*s;
  out.name=lib[Math.round(u)%4].name;out.day=date;
  return out;
}
