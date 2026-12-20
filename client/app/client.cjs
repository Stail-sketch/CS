'use strict';const fs=require('node:fs'),path=require('node:path'),https=require('node:https');function fault(c){throw Error(c)}
function request(hostname,route,options){
 return new Promise((ok,bad)=>{
  const req=https.get({hostname,path:route,method:'GET',agent:false,...options},res=>{
   if(res.statusCode!==200){
    res.resume();const err=new Error('HTTP'+res.statusCode);
    err.delay=Number(res.headers['retry-after'])||0;bad(err);return
   }
   let body='';res.setEncoding('utf8');res.on('data',d=>{body+=d;if(body.length>12000000)req.destroy(new Error('limit'))});
   res.on('error',bad);res.on('end',()=>{try{ok(JSON.parse(body))}catch{bad(new Error('format'))}})
  });req.on('error',bad);
  const timer=setTimeout(()=>req.destroy(new Error('timeout')),8000);req.on('close',()=>clearTimeout(timer))
 })
}
// Read only install locations known to Riot. Never put file contents, paths,
// credentials or raw API errors in the OBS snapshot.
function clientDirs(env=process.env,read=fs.readFileSync){
 const dirs=new Map();
 function add(raw){
  if(typeof raw!=='string')return;
  const p=raw.trim().replace(/[\\/]+$/,'');
  if(!/^[a-z]:[\\/]/i.test(p)||/[\0\r\n]/.test(p))return;
  const folder=path.win32.normalize(p);
  dirs.set(folder.toLowerCase(),folder)
 }
 add(env.LANE_LOL_DIR);
 const base=path.join(env.ProgramData||'C:/ProgramData','Riot Games');
 const live='league_of_legends.live';
 try{
  const text=read(path.join(base,'Metadata',live,live+'.product_settings.yaml'),'utf8').replace(/^\uFEFF/,'');
  const raw=text.match(/^[ \t]*product_install_full_path:[ \t]*("[^"\r\n]*"|'[^'\r\n]*'|[^#\r\n]+)/m)?.[1]?.trim();
  if(raw?.startsWith('"')){try{add(JSON.parse(raw))}catch{add(raw.slice(1,-1))}}
  else add(raw?.replace(/^'|'$/g,''))
 }catch{}
 try{
  const meta=JSON.parse(read(path.join(base,'RiotClientInstalls.json'),'utf8').replace(/^\uFEFF/,''));
  for(const folder of Object.keys(meta.associated_client||{})){
   if(/[\\/]League of Legends[\\/]*$/i.test(folder))add(folder)
  }
 }catch{}
 add('C:/Riot Games/League of Legends');
 return [...dirs.values()]
}
function findClient(dirs=clientDirs(),read=fs.readFileSync,exists=fs.existsSync){
 let installed=false,problem,stale;
 for(const folder of dirs){
  if(exists(path.join(folder,'LeagueClient.exe')))installed=true;
  let lock;
  try{lock=read(path.join(folder,'lockfile'),'utf8').replace(/^\uFEFF/,'').trim().split(':')}
  catch(e){if(!['ENOENT','ENOTDIR'].includes(e.code))problem='access';continue}
  const [app,pid,port,token,protocol]=lock;
  if(lock.length!==5||app!=='LeagueClient'||protocol!=='https'||!/^\d+$/.test(pid)||
     !/^\d+$/.test(port)||+port<1||+port>65535||!token){problem='lock';continue}
  // A moved installation may leave a well-formed but dead lockfile behind.
  const candidate={port:+port,token};
  try{process.kill(+pid,0)}catch(e){
   if(e.code==='ESRCH'){stale=candidate;continue}
  }
  return candidate
 }
 if(stale)return stale;
 fault(problem||(installed?'waiting':'location'))
}
function localClient(){
 const {port,token}=findClient();
 const ca=fs.readFileSync(path.join(__dirname,'riot-ca.pem'));
 return route=>request('127.0.0.1',route,{port,auth:'riot:'+token,ca,rejectUnauthorized:true,checkServerIdentity:(_,cert)=>cert.subject?.CN==='rclient'?undefined:new Error('identity')})
}
module.exports={localClient};
