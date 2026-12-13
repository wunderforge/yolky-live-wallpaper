// Fixed preview instants, never written to the live wallpaper clock.
const zone='Australia/Melbourne';
const civil=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric',hourCycle:'h23'});
function parts(ms){
  const out={};
  for(const x of civil.formatToParts(ms))if(x.type!=='literal')out[x.type]=Number(x.value);
  return out;
}
function civilUTC({year,month,day,hour=0,minute=0,second=0}){
  return Date.UTC(year,month-1,day,hour,minute,second);
}
export function melbourneCivil(ms){return parts(ms);}
function atMelbourne(date){
  const target=civilUTC(date);
  let epoch=target;
  // Offset can change with season. Iteration uses the target date, not today.
  for(let i=0;i<3;i++)epoch+=target-civilUTC(parts(epoch));
  return epoch;
}
export function skyMoment(kind,ms=Date.now()){
  if(!['sky-now','sky-noon','sky-tonight','sky-other-season','sky-winter-core'].includes(kind))return null;
  const date=parts(ms);
  if(kind==='sky-winter-core'){date.month=7;date.day=13;}
  if(kind==='sky-other-season'){
    date.month+=6;
    if(date.month>12){date.year++;date.month-=12;}
    date.day=Math.min(date.day,new Date(Date.UTC(date.year,date.month,0)).getUTCDate());
  }
  const live=kind==='sky-now';
  const epoch=live?ms:atMelbourne({...date,hour:kind==='sky-noon'?12:22,minute:kind==='sky-noon'?0:30,second:0});
  return {second:Math.floor(epoch/1000),live,kind};
}
export function skyMomentLabel(second,lang='en'){
  return new Intl.DateTimeFormat(lang,{timeZone:zone,dateStyle:'medium',timeStyle:'short',hourCycle:'h23'}).format(second*1000);
}
