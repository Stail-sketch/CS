'use strict';
const fs=require('node:fs'),path=require('node:path'),{roles,ranks}=require('./engine.cjs');
const endpoint='https://raw.githubusercontent.com/Stail-sketch/CS/main/data/jp.json';
const limit=2*1024*1024, hour=3600000;
function requireValid(ok){if(!ok)throw Error('Invalid JP statistics')}
function cleanTier(d,tier,now=Date.now(),exporting=false){
 requireValid(d?.region==='JP1'&&d.tier===tier&&d.days===30&&Number.isSafeInteger(d.until)&&d.until>=1609459200&&d.until*1000<=now&&d.rows);
 const rows={};
 for(const [key,r] of Object.entries(d.rows)){
  const [role,m]=key.split(':');
  requireValid(roles.includes(role)&&Number.isSafeInteger(+m)&&+m>=1&&+m<=1440&&key===role+':'+Number(m));
  const {n,total,games,players}=r;
  requireValid([n,total,games,players].every(Number.isSafeInteger)&&n>=1&&n<=1000000&&players>=1&&players<=n&&games>=1&&games<=n&&total>=0&&total<=n*2000);
  if(exporting&&(games<10||players<5))continue;
  requireValid(games>=10&&players>=5);
  rows[key]={n,total,games,players}
 }
 requireValid(Object.keys(rows).length>0);
 return {region:'JP1',tier,until:d.until,days:30,rows}
}
function validate(data,now=Date.now()){
 requireValid(data?.format===1&&data.tiers&&Object.keys(data.tiers).length===ranks.length);
 return {format:1,tiers:Object.fromEntries(ranks.map(t=>[t,cleanTier(data.tiers[t],t,now)]))}
}
async function download(){
 const r=await fetch(endpoint,{redirect:'error',signal:AbortSignal.timeout(12000),headers:{'User-Agent':'CSMinion-JP','Cache-Control':'no-cache'}});
 if(r.status!==200||Number(r.headers.get('content-length'))>limit){await r.body?.cancel();throw Error('JP unavailable')}
 let len=0;const parts=[];
 for await(const chunk of r.body){
  len+=chunk.length;requireValid(len<=limit);parts.push(chunk)
 }
 return JSON.parse(Buffer.concat(parts).toString('utf8'))
}
function createUpdates(dir,source=download){
 const file=path.join(dir,'jp-cache.json');
 let cache=null,busy=false,next=0,stopped=false,status='確認待ち';
 try{if(fs.statSync(file).size<=limit)cache=validate(JSON.parse(fs.readFileSync(file,'utf8')))}catch{}
 async function check(info){
  if(busy||stopped||Date.now()<next)return false;
  busy=true;status='確認中…';
  try{
   const data=validate(await source());
   if(stopped)return false;
   const prev=t=>Math.max(info[t]?.until||0,cache?.tiers[t]?.until||0);
   next=Date.now()+6*hour;
   if(!ranks.some(t=>data.tiers[t].until>prev(t))){status='更新なし・保存済みデータを使用';return false}
   // Preserve any newer tier saved locally, even after an upstream rollback.
   if(cache)for(const t of ranks)if(cache.tiers[t].until>=data.tiers[t].until)data.tiers[t]=cache.tiers[t];
   const tmp=file+'.'+process.pid+'.tmp';
   fs.mkdirSync(dir,{recursive:true});
   fs.writeFileSync(tmp,JSON.stringify(data));fs.renameSync(tmp,file);
   cache=data;status='更新済み';return true
  }catch{
   next=Date.now()+hour;status='取得できません・保存済みデータを使用';return false
  }finally{busy=false}
 }
 return {check,get tiers(){return cache?.tiers||{}},get status(){return status},stop(){stopped=true}}
}
module.exports={cleanTier,validate,createUpdates,download,endpoint};
