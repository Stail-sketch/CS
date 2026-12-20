'use strict';
const fs=require('node:fs'),path=require('node:path'),{fork}=require('node:child_process');
const updates=require('./application.cjs');
function start(root,pid,sid,lookup=updates.latest){
 const cfg=JSON.parse(fs.readFileSync(path.join(root,'release.json'),'utf8'));
 if(!updates.valid(cfg.version)||!Number.isSafeInteger(pid)||pid<1||!/^\d+-\d+$/.test(sid)||cfg.repository!=='Stail-sketch/CS')throw Error('config');
 const privateEdition=fs.existsSync(path.join(root,'creator.cjs'));
 const store=path.join(process.env.LOCALAPPDATA,privateEdition?'CSMinion':'CSMinionJP','app-updates');
 fs.mkdirSync(store,{recursive:true});
 const active=path.join(store,'installed.json');
 const resolve=v=>v===cfg.version?root:updates.verifyLocal(store,v,cfg);
 let installed={version:cfg.version,previous:cfg.version,blocked:null};
 try{
  const saved=JSON.parse(fs.readFileSync(active,'utf8'));
  if(updates.newer(saved.version,cfg.version)){
   resolve(saved.version);installed.version=saved.version;
   if(updates.newer(saved.previous,cfg.version)&&updates.newer(saved.version,saved.previous))installed.previous=saved.previous
  }
  if(updates.valid(saved.blocked))installed.blocked=saved.blocked
 }catch{}
 let version=installed.version,worker=null,trial=false,stopped=false,checking=false,pending=null;
 let requested=null,ready=false,last=0,began=0,failures=0,checked=0,phase=cfg.enabled?'idle':'disabled';
 function hostAlive(){try{process.kill(pid,0);return true}catch(e){return e.code==='EPERM'}}
 function status(){
  if(worker?.connected)worker.send({type:'status',status:{phase,checked}},()=>{})
 }
 function persist(data){updates.atomic(active,JSON.stringify(data));installed=data}
 function stop(){stopped=true;clearInterval(timer);worker?.kill()}
 function switchTo(v){
  requested=v;ready=false;pending=null;
  if(worker)worker.kill();else launch()
 }
 function rollback(){
  if(stopped||requested)return;
  if(!hostAlive()){stop();return}
  let target=trial?installed.version:installed.previous;
  if(target===version)target=cfg.version;
  try{resolve(target)}catch{target=cfg.version}
  const fallback={version:target,previous:cfg.version,blocked:version};
  try{persist(fallback)}catch{installed=fallback}
  phase='rollback';trial=false;switchTo(target)
 }
 function launch(){
  if(stopped)return;
  version=requested||version;requested=null;
  let folder;
  try{folder=resolve(version)}catch{return rollback()}
  began=Date.now();ready=false;
  const proc=fork(path.join(folder,'service.cjs'),[String(pid),sid,version],{
   cwd:root,windowsHide:true,stdio:['ignore','ignore','ignore','ipc'],execArgv:[]
  });
  worker=proc;
  proc.on('message',msg=>{
   if(stopped||worker!==proc||requested)return;
   if(msg.type==='check'){void check();return}
   if(msg.type==='uiFault'&&msg.version===version&&version!==cfg.version){rollback();return}
   if(msg.type!=='ready')return;
   last=Date.now();
   if(!ready){ready=true;status()}
   if(pending&&msg.safe){
    trial=true;phase='applying';status();switchTo(pending)
   }
  });
  proc.on('error',()=>{if(worker===proc)proc.kill()});
  proc.on('close',code=>{
   if(proc!==worker||stopped)return;
   worker=null;ready=false;
   if(!hostAlive()){stop();return}
   if(requested){launch();return}
   if(code===4){stop();process.exitCode=4;return}
   if(trial||version!==cfg.version){rollback();return}
   if(++failures<=3)setTimeout(launch,1500);else {stop();process.exitCode=2}
  })
 }
 async function check(){
  if(stopped||checking||trial||pending||requested||!ready||!cfg.enabled||Date.now()-checked<60000)return;
  checking=true;checked=Date.now();phase='checking';status();
  try{
   const before=version,release=await lookup(cfg,version,installed.blocked);
   if(stopped||before!==version||!ready)return;
   if(!release){phase='current';return}
   if(!updates.newer(release.version,version))throw Error('version');
   updates.stage(store,release.body,cfg,release.version);
   pending=release.version;phase='pending'
  }catch(e){
   phase=({missing:'unpublished',network:'offline',missingAsset:'incomplete',blocked:'rollback'})[e.message]||
     (['TimeoutError','TypeError'].includes(e.name)?'offline':'rejected')
  }finally{checking=false;status()}
 }
 function tick(){
  if(!hostAlive()){stop();return}
  if(requested||!worker)return;
  const now=Date.now();
  if((!ready&&now-began>12000)||(ready&&now-last>16000)){
   if(trial||version!==cfg.version)rollback();else worker.kill();
   return
  }
  if(!ready)return;
  if(now-began>22000){
   failures=0;
   if(trial){
    try{persist({version,previous:installed.version,blocked:null})}catch{return rollback()}
    trial=false;phase='updated';status()
   }
  }
  if(now-began>7000&&now-checked>=1800000)void check()
 }
 const timer=setInterval(tick,1000);launch();
 return {stop,check}
}
module.exports={start};
