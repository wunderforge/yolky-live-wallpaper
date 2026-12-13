
// One compact memory, not a queue of things missed while the screen was off.
const KEY='yolky.snow.habits.v1';
const limits={ramble:125,friend:480,visitors:480,fox:520,trot:270,scent:240,birds:250,deer:420,pounce:900,'snow-edge':900,'window-watch':150,read:720};
const pack=['trot','scent','deer','birds','pounce','snow-edge'];
const valid=k=>Object.hasOwn(limits,k);
const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x));
export function createLifeHabits({store,seconds,random=Math.random}={}){
 let rows=[];
 try{
  const saved=JSON.parse(store?.getItem(KEY)??'null');
  if(Array.isArray(saved))rows=saved.filter(row=>Array.isArray(row)&&valid(row[0])&&Number.isFinite(row[1])&&row[1]<=seconds+2&&row[1]>=seconds-86400).slice(0,7);
 }catch{}
 function recent(kind,now){
  return rows.some(([k,t])=>(k===kind||(kind==='snow-edge'||kind==='pounce')&&(k==='snow-edge'||k==='pounce'))&&now-t<limits[kind]);
 }
 function mark(kind,now){
  if(!valid(kind)||!Number.isFinite(now))return;
  rows=[[kind,now],...rows.filter(([k,t])=>k!==kind&&now-t<86400)].slice(0,7);
  try{store?.setItem(KEY,JSON.stringify(rows));}catch{}
 }
 function choose(now,{dark=0,wind=.2,bird=.75,deer=.6,fox=.25,friend=.0,hasFriend=false,nearDeer=false,nearFox=false,pounceReady=false}={}){
  // The strongest opportunities are physically present; if nothing compels him,
  // watch the world near home instead of inflating the activity count.
  if(hasFriend&&friend>.35&&!recent('friend',now))return 'friend';
  if(nearDeer&&deer>.28&&!recent('visitors',now))return 'visitors';
  if(nearFox&&fox>.44&&!recent('fox',now)&&random()<.42)return 'fox';
  const pounce=pounceReady&&dark<.43&&wind<.59;
  const weights=[.8*(1-dark),.9,(.48+.12*Number(nearDeer))*deer,.8*bird,pounce?.32:0,pounce?.26:0];
  const twilight=clamp(1-Math.abs(dark-.52)*1.8);
  const watch=(.64+.63*twilight+.66*dark)*(recent('window-watch',now)?.45:1);
  let sum=watch;for(let i=0;i<pack.length;i++)if(!recent(pack[i],now))sum+=weights[i];
  let draw=random()*sum-watch;if(draw<0)return 'window-watch';
  for(let i=0;i<pack.length;i++)if(!recent(pack[i],now)){draw-=weights[i];if(draw<0)return pack[i];}
  return 'window-watch';
 }
 function reading(now,{dark,flame,wind,calendarWindow}){
  return dark>.43&&flame>.47&&wind<.72&&calendarWindow&&!recent('read',now);
 }
 return {mark,recent,choose,reading,snapshot:()=>rows.map(r=>r.slice())};
}

