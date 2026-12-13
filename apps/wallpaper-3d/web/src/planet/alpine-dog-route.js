// Distances are measured metres in the chart of the current edge. No direct
// spherical interpolation between landmarks: the river is crossed on the deck.
const names=['bakery','workshop','store','shore-visit','alpine-walk'];
const homeId=k=>k==='shore-visit'?'boathouse':k;
const key='yolky.alpine.outings.1';
export function alpineOutings({map,village,random,fast,slow,curlTime,wakeTime,store,bed}){
 if(!village||!(map.radius>5.35)||!map.routes?.ridge)return null;
 const {loop,branch,ridge,valley}=map.routes;
 const sites=new Map((village.sites??village.targets).map(h=>[h.id,h]));
 const people=village.people??village.households;
 const junction=p=>p===branch?map.nodes.fork.s:map.nodes.market.s;
 const stop=(name,duration,target)=>({name,duration,target});
 const walk=(name,s,pace=fast)=>({name,s,pace});
 const join=(from,to,enter)=>({name:'change-trail',from,to,enter});
 const memory={};
 let last='',plan=null,report=null,nextLook=0,shared=null,lastSave=-Infinity;
 const events=()=>village.cues('Yolky');
 const snow=()=>village.weather?.snow??village.weather?.intensity??0;
 const trailName=p=>Object.keys(map.routes).find(k=>map.routes[k]===p);
 function save(progress=null){
   try{store?.setItem(key,JSON.stringify({memory,last,progress}));}catch{}
 }
 function restore(now){
   plan=shared=report=null;nextLook=0;
   let saved;
   try{saved=JSON.parse(store?.getItem(key)??'null');}catch{}
   if(!saved)return;
   for(const k of names)if(saved.memory?.[k]<=now&&saved.memory[k]>now-3600)memory[k]=saved.memory[k];
   last=saved.last;
   const p=saved.progress;
   if(!p||!Number.isFinite(p.at)||!names.includes(p.kind)||now-p.at>180||now<p.at||!Object.hasOwn(map.routes,p.path))return;
   const path=map.routes[p.path];
   if(!Number.isFinite(p.s)||p.s<0||p.s>path.length)return;
   const seq=start(p.kind,now,true,p.out);
   plan.preview=false;
   const index=seq.findIndex(x=>x.name===p.step);
   // Do not replay a handoff across a restart. Walk the return from here
   // if its event has expired, or if the resume is between junctions.
   const steps=index>=0&&p.path===p.expected&&!p.returning&&
      ['toward-neighbour','approach-fork','approach-market','climb','shore-path'].includes(p.step)
      ?seq.slice(index):back(path,'resumed');
   return {kind:p.kind,path,s:p.s,steps};
 }
 function checkpoint(now,path,s,step){
   if(!plan||plan.preview||!store||now-lastSave<2||step.name==='change-trail')return;
   lastSave=now;
   save({at:now,kind:plan.kind,path:trailName(path),s:path.trim(s),step:step.name,out:plan.out,
     expected:step.name==='climb'?plan.out:step.name==='shore-path'?'branch':'loop',returning:plan.returning});
 }
 function choose(now,{dark,wind,hour}){
   if(dark>.76||snow()>.86||village.weather?.storm)return null;
   const available=events(),choices=[];
   for(const kind of names){
     const h=people.find(p=>p.id===homeId(kind));
     const cue=available.find(c=>c.namedAnchor===h?.id);
     const long=kind==='alpine-walk'||kind==='shore-visit';
     if(long&&(dark>.32||wind>.39||hour>18))continue;
     // Reserve both legs, settling, and time spent yielding in traffic.
     const deadline=kind==='shore-visit'?280:kind==='alpine-walk'?175:65;
     if([7,17].some(meal=>hour<meal&&(meal-hour)*3600<deadline))continue;
     if((h&&!h.open&&!cue)||now-(memory[kind]??-Infinity)<(long?930:265))continue;
     if(kind===last&&!cue)continue;
     const weight=cue?5:kind==='bakery'&&village.facts?.marketStock?1.8:
       kind==='workshop'&&village.facts?.repaired?1.2:kind==='shore-visit'?.34:long?.82:.86;
     choices.push({kind,weight,cue});
   }
   if(!choices.length||random()>(choices.some(x=>x.cue)?.83:.34))return;
   let r=random()*choices.reduce((sum,c)=>sum+c.weight,0);
   return choices.find(c=>(r-=c.weight)<0)?.kind;
 }
 function start(kind,now,preview=false,preferred=null,wind=.24){
   const id=homeId(kind),h=sites.get(id),market=map.nodes.market;
   const cue=events().find(c=>c.namedAnchor===id);
   const sheltered=wind>.30||snow()>.34;
   const out=preferred==='valley'||preferred==='ridge'?map.routes[preferred]:sheltered||random()<.28?valley:ridge;
   const source=cue?.kind??(kind==='alpine-walk'?(sheltered?'lee-trail':'clear-saddle'):
     id==='bakery'&&village.facts?.marketStock?'basket-scent':id==='store'?'wood-stack':
     id==='boathouse'?'waterbirds':id==='workshop'?'wood-shavings':'oven');
   plan={kind,id,source,out:trailName(out),returning:false,preview,started:now,outcome:null};
   if(!preview){memory[kind]=now;last=kind;save();}
   shared=null;nextLook=0;
   const seq=[stop('catch-scent',1.23,loop.read(bed+(id==='store'?.83:-.83)))];
   if(kind==='alpine-walk'){
     const down=sheltered?valley:out===ridge?valley:ridge;
     plan.down=trailName(down);
     const look=map.anchors['valley.source'].n;
     seq.push(walk('approach-market',market.s),join(loop,out,0),walk('climb',out.length),
       stop('field-sniff',1.82,look),stop('field-down',curlTime,look),stop('field-rest',12+random()*19,look),
       stop('field-rise',wakeTime,look),stop('field-listen',1.65,look));
     if(down!==out)seq.push(join(out,down,down.length));
     seq.push(...exit(down));
   }else{
     if(h.path==='branch')seq.push(walk('approach-fork',junction(branch)),join(loop,branch,0));
     const dest=cue&&cue.path===h.path?cue.targetS:h.s;
     // Stop short of a person on the path. Don't queue on the bridge, even
     // when the worker is bending over the very last board.
     const s=id==='workshop'?Math.min(dest,map.bridge-map.span-.79):
       id==='boathouse'||id==='store'?dest-.68:dest+.68;
     seq.push(walk(h.path==='branch'?'shore-path':'toward-neighbour',s),
       stop('threshold-sniff',1.85,cue?.targetN??h.doorN),stop('check-door',.62,h.doorN));
     if(h.path==='branch')seq.push(...exit(branch));
   }
   return seq;
 }
 function encounter(n){
   const {id}=plan,h=sites.get(id),p=people.find(x=>x.id===id);
   const cue=events().find(c=>c.namedAnchor===id);
   if(cue&&map.metres(n,cue.targetN)<2.65&&village.consume(cue.id,'Yolky')){
     plan.outcome=cue.kind;
     const target=cue.targetN;
     const tail=[stop('neighbour-hello',2.82,target)];
     if(id==='bakery'&&map.metres(n,sites.get('stall').doorN)>.96){
       tail.push(walk('escort-basket',sites.get('stall').s-.66,slow),stop('basket-watch',2.3,sites.get('stall').doorN));
     }
     return tail;
   }
   if(p?.index>=0&&map.metres(n,p.actorN)<1.8){
     plan.outcome='watch-at-work';return [stop('basket-watch',2.74,p.actorN.clone())];
   }
   if(id==='bakery'&&p?.open&&village.facts?.marketStock){
     plan.outcome='scent-at-stall';
     return [walk('search-stall',sites.get('stall').s+.36,slow),stop('field-sniff',2.54,sites.get('stall').doorN)];
   }
   if(id==='workshop'&&village.facts?.repaired){
     // New board: inspect the joint from the bank rather than blocking traffic.
     plan.outcome='board-scent';
     return [walk('approach-planks',map.bridge-map.span-.55,slow),stop('field-sniff',3.1,map.nodes.bridge.n)];
   }
   if(id==='boathouse'&&p?.open){
     plan.outcome='watch-water';
     const lake=map.lake;
     return [walk('follow-bank',h.s-2.53,slow),stop('watch-birds',3.43,lake),
       stop('field-down',curlTime,lake),stop('field-rest',9+random()*10,lake),stop('field-rise',wakeTime,lake)];
   }
   if(id==='store'&&p?.action==='supply'&&p.positionS>0&&p.positionS<h.s-2){
     plan.outcome='follow-load';
     return [stop('basket-watch',1.23,p.actorN.clone()),walk('trail-forester',Math.max(.95,p.positionS+.91)),
       stop('field-sniff',1.89,p.actorN.clone())];
   }
   plan.outcome=p?.open?'missed':'shut';
   return [stop('empty-door',1.93,h.doorN),stop('field-listen',1.26,map.nodes.home.n)];
 }
 function exit(p){
   return [walk('descend',0),join(p,loop,junction(p))];
 }
 function back(p,why){
   if(plan){plan.returning=true;plan.outcome??=why;shared=null;}
   return p===loop?[]:exit(p);
 }
 function finish(){
   if(!plan)return;
   report={...plan,outcome:plan.outcome??'summit'};shared=plan=null;
   if(!report.preview)save();
 }
 function nearby(now,n){
   if(!plan||plan.returning)return;
   if(now>=nextLook){
     nextLook=now+.55;
     const cue=events().find(c=>['flush','chips','freshBread'].includes(c.kind)&&map.metres(n,c.targetN)<2.8);
     shared=cue?{...cue,n:cue.targetN}:null;
   }
   return shared;
 }
 return {restore,checkpoint,choose,start,encounter,back,finish,nearby,junction,snow,
   reset(){plan=shared=report=null;nextLook=0;},
   accepts:k=>names.includes(k),get current(){return plan;},state:()=>({...plan,last:report})};
}
