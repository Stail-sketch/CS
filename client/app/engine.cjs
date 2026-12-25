'use strict';
const {createHash}=require('node:crypto');
const roles=['TOP','JG','MID','ADC','SUP'],ranks='IRON BRONZE SILVER GOLD PLATINUM EMERALD DIAMOND MASTER GRANDMASTER CHALLENGER'.split(' ');
const swapIds=["carry", "wagon", "balloon", "crane", "rail", "carpet", "raft", "booster", "lift", "dragon", "curtain", "castle", "paper", "paint", "soap", "zip", "bricks", "treasure", "vine", "ice", "bolt", "portal", "smoke", "fire", "stars", "tide", "tiles", "duel", "jelly", "saucer"];
const limits={enabled:true,mode:['both','period','event','always'],every:[1,3,5],start:[1,3,5,10],duration:[3,5,8,10],source:['rank','target','self','legacy'],role:['AUTO',...roles],tier:['AUTO',...ranks],goal:7,transition:['random',...swapIds,'none'],special:true,rare:[0,5,10,20],size:[180,210,240,270]};
limits.mode.push('points');
limits.voiceOn=false;
limits.voiceVolume=30;
limits.pointSeconds=[10,5,8,15,20,30,60];
const defaults=Object.fromEntries(Object.entries(limits).map(([k,x])=>[k,Array.isArray(x)?x[0]:x]));
Object.assign(defaults,{mode:'always',every:1,start:5,duration:5,rare:5,size:240});
function settings(raw={}){
 const conf={...defaults};
 for(const [k,options] of Object.entries(limits)){
  const v=raw?.[k];
  if(k==='voiceVolume'){if(Number.isInteger(v)&&v>=0&&v<=100)conf[k]=v}
  else if(k==='goal'){if(Number.isFinite(v)&&v>=0.1&&v<=20)conf[k]=Math.round(v*10)/10}
  else if(Array.isArray(options)?options.includes(v):typeof v==='boolean')conf[k]=v
 }
 return conf
}
const hash=x=>createHash('sha256').update(x).digest('hex').slice(0,24);
const norm=x=>typeof x==='string'?x.normalize('NFKC').toLowerCase().replace(/\s/g,''):'';
function parseGame(d){
 const a=d?.activePlayer,g=d?.gameData,t=g?.gameTime;
 if(!a||!Array.isArray(d?.allPlayers)||!Number.isFinite(t)||t<0||t>86400)throw Error('loading');
 const ps=d.allPlayers;
 let p;
 for(const k of ['riotId','summonerName','riotIdGameName']){
  let s=norm(a[k]);if(!s)continue;
  let matched=ps.filter(o=>norm(o[k])===s);
  if(matched.length===1){p=matched[0];break}
 }
 if(!p)throw Error('player');
 const cs=p.scores?.creepScore;
 if(!Number.isSafeInteger(cs)||cs<0||cs>99999)throw Error('score');
 const role=({TOP:'TOP',JUNGLE:'JG',MIDDLE:'MID',MID:'MID',BOTTOM:'ADC',BOT:'ADC',UTILITY:'SUP',SUPPORT:'SUP'})[p.position]||'';
 const user=hash(norm(p.riotId||p.summonerName||p.riotIdGameName));
 const id=hash(user+JSON.stringify([g.gameMode,g.mapNumber,p.team,p.rawChampionName||p.championName]));
 const ended=d.events?.Events?.some(e=>e.EventName==='GameEnd')||false;
 return {user,id,t,cs,role,ended,mode:g.gameMode||'',map:g.mapNumber||0}
}
const fixed=v=>Math.round((v+1e-9)*100)/100;
function makeEngine({legacy={},bench={},config={},saved={},random=Math.random,save=()=>{}}={}){
 let cfg=settings(config),current=saved.current||null,history=saved.history||[],live=null,lastSeen=0,status='waiting',rank='',show=null,rev=0;
 let lastSwap=saved.lastSwap||'',remaining=Array.isArray(saved.remaining)?saved.remaining.slice():[];
 if(new Set(remaining).size!==remaining.length||remaining.some(n=>!swapIds.includes(n)))remaining=[];
 const persist=()=>save({current,history,lastSwap,remaining});
 function takeSwap(){
  if(cfg.transition!=='random'){lastSwap=cfg.transition;return lastSwap}
  if(!remaining.length){
   remaining=swapIds.slice();
   for(let j=remaining.length-1;j>0;j--){
    let m=Math.floor(random()*(j+1));[remaining[j],remaining[m]]=[remaining[m],remaining[j]]
   }
  }
  if(remaining.length>1&&remaining.at(-1)===lastSwap)remaining.reverse();
  lastSwap=remaining.pop();return lastSwap
 }
 function archive(){
  if(current&&current.max>=600&&current.map===11&&Object.keys(current.samples).length>=5){
   history.unshift({user:current.user,mode:current.mode,role:current.role,samples:current.samples});history=history.slice(0,100)
  }
  current=null;live=null;show=null;persist()
 }
 function reset(){
  if(current)Object.assign(current,{prev:null,chain:0,loss:0,key:null,card:null,lastShown:null});
  show=null
 }
 function options(change){
  const next=settings({...cfg,...change});
  if(['source','tier','role','goal','start'].some(k=>cfg[k]!==next[k]))reset();
  if(cfg.mode!==next.mode||!next.enabled){show=null;if(current)current.lastShown=null}
  if(cfg.mode==='points'&&next.mode!=='points'&&current?.card?.m<next.start)reset();
  cfg=next;rev++;persist()
 }
 function ref(m,role){
  const tier=cfg.tier==='AUTO'?rank:cfg.tier;
  let reason='';
  if(cfg.source==='rank'||cfg.source==='legacy'){
   const row=(cfg.source==='rank'?bench:legacy)[[tier,role,m].join(':')];
   if(row&&current.map===11){
    return {kind:row[0],tier,role,value:row[1],n:row[2],key:[row[0],role,tier,row[3]].join(':'),desc:(row[0]==='JP'?'JP1 集計時点・'+row[4]+'人':row[0]==='JP22'?'JP 2022・レーンのみ':'EUW 16.13–18')+' / '+tier+' '+role}
   }
   reason=current.map!==11?'対象マップ外':!role?'ロール不明':!tier?'ランク未取得':cfg.source==='rank'?'JP 未集計・件数不足':'有効な資料なし'
  }else if(cfg.source==='self'){
   const past=history.filter(h=>role&&current.map===11&&h.user===current.user&&h.mode===current.mode&&h.role===role&&Number.isFinite(h.samples[m])).slice(0,10);
   if(past.length)return {kind:'self',role,key:'self:'+role,value:past.reduce((s,h)=>s+h.samples[m],0)/past.length/m,n:past.length,desc:'自分の過去'+past.length+'試合 / '+role};
   reason='同ロールの記録なし'
  }
  if(cfg.source!=='target')return {kind:'solo',tier,role,n:0,key:'solo',desc:'本人のCS/MINのみ',reason};
  return {kind:'target',tier,role,value:cfg.goal,n:0,key:'target:'+cfg.goal,desc:'固定目標',reason}
 }
 function variant(c,base){
  let category=base<3?0:base;
  const pool=category===0?[0,1,2,12,13,14,24,25,26]:[category,category+12,category+24];
  c.pools??={};
  let bag=c.pools[category]??=[];
  if(!bag.length){
   bag=pool.slice();
   for(let j=bag.length-1;j>0;j--){
    const n=Math.floor(random()*(j+1));[bag[j],bag[n]]=[bag[n],bag[j]]
   }
   if(bag.at(-1)===c.played?.[category])bag.reverse();
   c.pools[category]=bag
  }
  c.played??={};return c.played[category]=bag.pop()
 }
 function record(m,cs,now){
  const c=current,r=ref(m,c.role),score=fixed(cs/m);
  const solo=r.kind==='solo',avg=solo?null:fixed(r.value),diff=solo?null:fixed(score-avg),k=solo?null:Math.sign(diff);
  const same=c.key===r.key&&c.prev?.m===m-1,prev=same?c.prev.k:null;
  c.chain=k>0?1+(same?c.chain:0):0;c.loss=k<0?1+(same?c.loss:0):0;
  const periodic=m>=cfg.start&&(m-cfg.start)%cfg.every===0;
  let effect=solo?0:k===0?6:k>0?0:cs>=Math.ceil(r.value*m-1e-7)-1?3:random()<.5?4:5;
  let event=false;
  if(!solo&&cfg.special){
   if(cs<Math.ceil(r.value*m-1e-7)&&cs===Math.ceil(r.value*m-1e-7)-1&&k<0){effect=3;event=same&&prev!==-1}
   else if(c.chain===5){effect=10;event=true}
   else if(c.chain===3){effect=9;event=true}
   else if(c.loss===3){effect=5;event=true}
   else if(k>0&&prev===-1){effect=7;event=true}
   else if(k>0&&diff>=1.5){effect=8;event=!same||c.prev.diff<1.5}
   else if(k<0&&diff<=-1){effect=4;event=!same||c.prev.diff> -1}
  }
  if(k>0&&!event&&random()*100<cfg.rare)effect=11;
  const changed=prev!==null&&prev!==k;
  const trigger=cfg.mode==='always'||(cfg.mode==='event'&&(event||changed||!same))||
    (cfg.mode==='period'&&periodic)||(cfg.mode==='both'&&(periodic||event));
  const nofx=cfg.mode==='always'&&!periodic;
  const v=cfg.mode==='always'?c.card:c.lastShown;
  const before=v?{m:v.m,score:v.score,avg:v.avg,diff:v.diff,ref:v.ref}:null;
  if(!solo&&cfg.enabled&&trigger&&!nofx)effect=variant(c,effect);
  c.prev={m,k,diff};c.key=r.key;c.card={m,cs,avg,score,diff,effect,ref:r,chain:c.chain};
  if(cfg.enabled&&trigger){
   c.lastShown=c.card;
   show={...c.card,before,transition:nofx?'none':takeSwap(),nofx,at:now,end:now+cfg.duration*1000}
  }
 }
 // A redemption is independent of the recording clock. Freeze the sampled
 // minute through the entire reveal even if the next minute arrives.
 function redeem(now=Date.now()){
  if(!cfg.enabled||cfg.mode!=='points')return false;
  const end=now+cfg.pointSeconds*1000;
  if(show?.points&&show.end>now){show.end=Math.max(show.end,end);return true}
  const active=live&&now-lastSeen<=2600;
  const card=active&&current?.card;
  if(card){
   const effect=card.avg==null?0:variant(current,card.effect%12);
   show={...card,effect,before:null,transition:takeSwap(),points:true,at:now,end};
   persist()
  }else{
   const caption=!active?'WAITING':live.t<60?'AT 1:00':'TRACKING';
   show={points:true,placeholder:caption,effect:0,score:0,ref:{desc:caption},at:now,end}
  }
  return true
 }
 function sample(d,now=Date.now()){
  if(d.ended){archive();status='waiting';return}
  if(current&&(d.id!==current.id||d.t<current.max-3||now-current.at>4*3600000))archive();
  if(!current)current={id:d.id,user:d.user,map:d.map,mode:d.mode,max:0,at:now,role:'',chain:0,loss:0,prev:null,key:null,card:null,last:0,samples:{}};
  const c=current;
  const role=cfg.role==='AUTO'?d.role||c.role:cfg.role;
  if(role!==c.role&&c.role){reset();c.samples={}}
  c.role=role;live=d;status='live';lastSeen=now;c.max=Math.max(c.max,d.t);c.at=now;
  const m=Math.floor(d.t/60);
  if(m>c.last){
   if(d.t-m*60<=2.0){
    c.samples[m]=d.cs;
    if(cfg.mode==='points'||m>=cfg.start)record(m,d.cs,now)
   }else reset();
   c.last=m;persist()
  }
 }
 function offline(code,now=Date.now()){
  status=code;
  if(current&&now-current.at>=90000)archive();
  if(now-lastSeen>2600){live=null;if(!show?.points||!show.placeholder)show=null}
 }
 function snapshot(now=Date.now()){
  let fresh=!!live&&now-lastSeen<=2600;
  let card=fresh?current.card:null;
  let visible=null;
  if(cfg.enabled&&(fresh||show?.points&&show.placeholder)){
   if(show&&show.end>now)visible=show;
   else if(cfg.mode==='always'&&card)visible={...card,still:true}
  }
  const first=cfg.mode==='points'?1:cfg.start;
  let next=fresh?Math.max(first,current.last+1):first;
  let refData=fresh?(card?.ref||ref(next,current.role)):null;
  return {cfg,rev,rank,status,live:fresh?{t:Math.floor(live.t),cs:live.cs,role:current.role,instant:live.t>=60?fixed(live.cs*60/live.t):null,next,ref:refData}:null,card,visible}
 }
 return {sample,snapshot,options,offline,redeem,hideReward(){if(show?.points)show=null},setRank:v=>{rank=ranks.includes(v)?v:''},get cfg(){return cfg}}
}
module.exports={makeEngine,parseGame,settings,roles,ranks};

