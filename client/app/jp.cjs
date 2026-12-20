'use strict';
const path=require('path'),fs=require('fs'),{ranks,roles}=require('./engine.cjs');
function refresh(dir,bench,now=Date.now(),tiers={}){
 const info={};
 for(const tier of ranks){
  let d;
  try{d=JSON.parse(fs.readFileSync(path.join(dir,'JP',tier+'.json'),'utf8'))}catch{}
  if(!d||d.region!=='JP1'||d.tier!==tier||d.days!==30||!Number.isSafeInteger(d.until)||d.until*1000>now)d=null;
  if(tiers[tier]&&(!d||tiers[tier].until>d.until))d=tiers[tier];
  if(!d)continue;
  const counts={},last={};info[tier]={date:new Date(d.until*1000).toLocaleDateString('ja-JP'),until:d.until,counts,last};
  for(const [k,r] of Object.entries(d.rows||{})){
   const [role,minute]=k.split(':'),m=Number(minute);
   if(!roles.includes(role)||!Number.isSafeInteger(m)||m<1||k!==role+':'+m)continue;
   if(!r||![r.n,r.total,r.games,r.players].every(Number.isSafeInteger)||r.total<0||r.games>r.n||r.players>r.n||r.games<1||r.players<1)continue;
   if(m===10)counts[role]=[r.games,r.players];
   if(r.games>=10&&r.players>=5){
    bench[tier+':'+k]=['JP',r.total/r.n/m,r.games,d.until,r.players];
    last[role]=Math.max(last[role]||0,m)
   }
  }
 }
 return info
}
module.exports={refresh}
