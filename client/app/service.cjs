'use strict';
const fs=require('node:fs'),path=require('node:path'),https=require('node:https'),http=require('node:http');
const {makeEngine,parseGame,settings}=require('./engine.cjs'),{localClient}=require('./client.cjs');
const base=process.send?process.cwd():__dirname;
const creator=fs.existsSync(path.join(base,'creator.cjs'))?require(path.join(base,'creator.cjs')):null;
const dir=path.join(process.env.LOCALAPPDATA,creator?'CSMinion':'CSMinionJP');
const build=process.send?process.argv[4]:require('./release.json').version;
let appStatus={phase:'idle',checked:0};

function read(p){try{return JSON.parse(fs.readFileSync(path.join(dir,p),'utf8'))}catch{return {}}}
function persist(file,data){
 fs.mkdirSync(dir,{recursive:true});let dst=path.join(dir,file),tmp=dst+'.'+process.pid+'.tmp';
 fs.writeFileSync(tmp,JSON.stringify(data));fs.renameSync(tmp,dst)
}
function getGame(){
 return new Promise((resolve,reject)=>{
  // Only the game process on loopback. No authentication is ever sent here.
  const req=https.get({hostname:'127.0.0.1',port:2999,path:'/liveclientdata/allgamedata',rejectUnauthorized:false,agent:false},res=>{
   if(res.statusCode!==200){res.resume();return reject(Error('loading'))}
   let s='';res.setEncoding('utf8');res.on('data',b=>{s+=b;if(s.length>3*1024*1024)req.destroy(Error('format'))});
   res.on('error',reject);res.on('end',()=>{try{resolve(parseGame(JSON.parse(s)))}catch(e){reject(e)}})
  });
  req.on('error',reject);const timer=setTimeout(()=>req.destroy(Error('timeout')),1350);req.on('close',()=>clearTimeout(timer))
 })
}
async function getRank(){
 const raw=await localClient()('/lol-ranked/v1/current-ranked-stats'),key='RANKED_SOLO_5x5';
 return (raw.queues?.find(q=>q.queueType===key)||raw.queueMap?.[key])?.tier||''
}
function createService({port=creator?18746:18747,get=getGame,rank=getRank,store=persist,load=read,pid=0,interval=1000,twitchOptions={}}={}){
 const host='127.0.0.1:'+port,origin='http://'+host;
 let saveFailed=false,rankAt=0,pending=false,stopped=false,timer,watch,overlaySeen=0;
 const bench={};let jpInfo={},refreshAt=0,dockSeen=0;
 const updates=require('./updates.cjs').createUpdates(dir);
 const engine=makeEngine({legacy:creator?.legacy,config:load('settings.json'),saved:load('session.json'),bench,save:data=>{
  try{store('session.json',data);saveFailed=false}catch{saveFailed=true}
 }});
 const twitch=createTwitch({...twitchOptions,engine});
 async function loop(){
  if(stopped)return;
  if(Date.now()>refreshAt){
   for(const k in bench)delete bench[k];
   jpInfo=require('./jp.cjs').refresh(creator?dir:base,bench,Date.now(),updates.tiers);refreshAt=Date.now()+(creator?10000:60000)
  }
  if(['rank','legacy'].includes(engine.cfg.source)&&engine.cfg.tier==='AUTO'&&!pending&&Date.now()>rankAt){
   pending=true;rank().then(v=>{engine.setRank(v);rankAt=Date.now()+(v?60000:15000)},()=>{engine.setRank('');rankAt=Date.now()+15000}).finally(()=>pending=false)
  }
  let ms=interval;
  try{
   const d=await get();engine.sample(d);
   let left=60-d.t%60;if(left<1.5)ms=Math.min(ms,Math.max(150,left*1000+25));
  }catch(e){
   let code=e.code==='ECONNREFUSED'?'waiting':(['player','score','loading','timeout'].includes(e.message)?e.message:'retry');
   engine.offline(code);
   if(code==='waiting')ms=interval*2
  }
  if(!stopped)timer=setTimeout(loop,ms)
 }
 const files={'/health.js':'health.js','/dock':'panel.html','/overlay':'scene.html','/art.js':'art.js','/view.js':'view.js','/controls.js':'controls.js','/style.css':'style.css'};
 const server=http.createServer(async (req,res)=>{
  let route=req.url.split('?')[0];
  function send(status,content,type='application/json'){
   res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self' file:; base-uri 'none'"});res.end(content)
  }
  if(req.headers.host!==host||req.headers.origin&&req.headers.origin!==origin)return send(403,'{}');
  try{
   if(req.method==='GET'&&Object.hasOwn(files,route)){
    let mime=route.endsWith('.js')?'text/javascript':route.endsWith('.css')?'text/css':'text/html';
    let body=fs.readFileSync(path.join(route==='/health.js'?base:__dirname,files[route]),'utf8');
    if(creator&&route==='/dock')body=creator.panel(body);
    if(creator&&route==='/controls.js')body+=creator.controls;
    if(mime==='text/html')body=body.replace('<html ', '<html data-build="'+build+'" ');
    return send(200,body,mime)
   }
   if(req.method==='GET'&&route==='/state'&&req.headers['x-cs-view']){
    const dock=req.headers['x-cs-view']==='dock';
    if(!dock)overlaySeen=Date.now();else if(!req.headers['x-check'])dockSeen=Date.now();
    const s=engine.snapshot();
    return send(200,JSON.stringify(dock?{...s,build,appStatus,twitch:twitch.snapshot(),jpInfo,updateStatus:updates.status,dockActive:Date.now()-dockSeen<4000,overlay:Date.now()-overlaySeen<4000,saveFailed}:{build,visible:s.visible,enabled:s.cfg.enabled,size:s.cfg.size,cfg:{enabled:s.cfg.enabled,mode:s.cfg.mode,start:s.cfg.start},status:s.status,live:s.live?{t:s.live.t}:null}))
   }
   if(req.method==='POST'&&req.headers.origin===origin&&req.headers['content-type']==='application/json'&&req.headers['x-cs-view']==='dock'){
    if(route.startsWith('/twitch/')){
     let body='';for await(const part of req){body+=part;if(body.length>1024)return send(413,'{}')}
     try{return send(200,JSON.stringify(await twitch.command(route.slice(8),JSON.parse(body||'{}'))))}
     catch(err){return send(err.message==='busy'?409:400,'{}')}
    }
    if(route==='/publisher'&&creator)return creator.launch(send);
    if(route==='/check-version'&&process.send){process.send({type:'check'});return send(202,'{}')}
    if(route==='/ui-fault'&&process.send&&req.headers['x-cs-build']===build){process.send({type:'uiFault',version:build});return send(202,'{}')}
   }
   if(req.method==='POST'&&route==='/settings'&&req.headers.origin===origin&&req.headers['content-type']==='application/json'&&req.headers['x-cs-view']==='dock'){
    let body='';for await(const chunk of req){body+=chunk;if(body.length>4096)return send(413,'{}')}
    const d=JSON.parse(body);if(!d||Array.isArray(d)||typeof d!=='object')return send(400,'{}');
    const next=settings({...engine.cfg,...d});
    store('settings.json',next);engine.options(next);rankAt=0;void twitch.tick();
    return send(200,JSON.stringify(engine.cfg))
   }
   send(404,'{}')
  }catch{if(!res.headersSent)send(500,'{}')}
 });
 function stop(){stopped=true;updates.stop();twitch.stop();clearTimeout(timer);clearInterval(watch);server.close();server.closeAllConnections()}
 server.on('listening',()=>{
  if(pid)watch=setInterval(()=>{try{process.kill(pid,0)}catch(e){if(e.code==='ESRCH'){stop();process.exit(0)}}},1500);
  void twitch.start();loop();
  if(pid){
   const poll=async()=>{
    if(await updates.check(jpInfo))refreshAt=0;
    if(!stopped)setTimeout(poll,60000).unref()
   };
   poll()
  }
 });
 return {server,engine,stop,start:()=>server.listen(port,'127.0.0.1')}
}
if(require.main===module){
 const pid=Number(process.argv[2]),sid=process.argv[3];
 if(!Number.isSafeInteger(pid)||pid<=0)process.exit(2);
 if(!process.send)require('./supervisor.cjs').start(__dirname,pid,sid);
 else{
  const svc=createService({pid});
  process.on('disconnect',()=>{svc.stop();process.exit(0)});
  process.on('message',m=>{if(m?.type==='status')appStatus=m.status});
  svc.server.on('error',e=>process.exit(e.code==='EADDRINUSE'?4:3));
  svc.server.on('listening',()=>{
   const beat=()=>{
    const s=svc.engine.snapshot(),sec=(s.live?.t||0)%60;
    const safe=!s.visible?.points&&(!s.live||(sec>=5&&sec<=54&&(!s.visible||s.visible.still)));
    process.send({type:'ready',safe})
   };
   beat();setInterval(beat,750)
  });
  svc.start()
 }
}
module.exports={createService,getGame,getRank,createTwitch,twitchVault};

// Bundled here so existing signed-updater installations can install the integration.
// Secrets never cross the local HTTP boundary. DPAPI is bound to the Windows user.
function twitchVault(folder){
 const {execFile}=require('node:child_process');
 const file=path.join(folder,'twitch.dpapi');
 function transform(mode,input){
  const action=mode==='save'?'Protect':'Unprotect';
  const code="$ErrorActionPreference='Stop';Add-Type -AssemblyName System.Security;"+
   "$b=[Convert]::FromBase64String([Console]::In.ReadToEnd());"+
   "[Console]::Write([Convert]::ToBase64String([Security.Cryptography.ProtectedData]::"+action+"($b,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)))";
  return new Promise((resolve,reject)=>{
   const proc=execFile(path.join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe'),
    ['-NoProfile','-NonInteractive','-NoLogo','-Command',code],
    {encoding:'utf8',timeout:15000,windowsHide:true},(err,out)=>{
     if(err||!out.trim())reject(Error('storage'));
     else resolve(Buffer.from(out.trim(),'base64'))
    });
   proc.stdin.on('error',()=>{});proc.stdin.end(input.toString('base64'))
  })
 }
 return {
  async read(){
   if(!fs.existsSync(file))return null;
   return JSON.parse((await transform('read',fs.readFileSync(file))).toString('utf8'))
  },
  async save(value,valid){
   const data=await transform('save',Buffer.from(JSON.stringify(value)));
   if(!valid())return;
   fs.mkdirSync(folder,{recursive:true});
   const temp=file+'.'+process.pid+'.tmp';
   fs.writeFileSync(temp,data);fs.renameSync(temp,file)
  },
  clear(){if(fs.existsSync(file))fs.unlinkSync(file)}
 }
}

function openTwitch(code){
 if(!/^[A-Z0-9-]{4,20}$/i.test(code))return;
 const url='https://www.twitch.tv/activate?public=true&device-code='+code;
 require('node:child_process').execFile(path.join(process.env.SystemRoot,'System32','rundll32.exe'),
  ['url.dll,FileProtocolHandler',url],{windowsHide:true,timeout:20000},()=>{})
}

function createTwitch({engine,folder=dir,clientId='4fuayfdj87wufqt83iq8kvquqbp5xa',
 vault=twitchVault(folder),request=fetch,Socket=WebSocket,open=openTwitch,now=Date.now}){
 const scope='channel:read:redemptions',topic='channel.channel_points_custom_reward_redemption.add';
 const auth='https://id.twitch.tv/oauth2/',helix='https://api.twitch.tv/helix/';
 const endpoint='wss://eventsub.wss.twitch.tv/ws';
 let epoch=0,session=null,phase='off',login='',rewards=[],chosen='',account='',link=null;
 let checkAt=0,listAt=0,pending=false,stopped=false,retryAt=0,attempt=0,storing=false;
 let primary=null,moving=null,subscription='',lastRedemption=0;
 const recent=new Map();
 const valid=v=>v===epoch&&!stopped;
 const configured=()=>/^[a-z0-9]{12,64}$/i.test(clientId);
 const wanted=()=>session&&account&&chosen&&engine.cfg.enabled&&engine.cfg.mode==='points';
 const fail=(kind,status)=>Object.assign(Error(kind),{status});
 async function call(url,options={}){
  const r=await request(url,{redirect:'error',signal:AbortSignal.timeout(12000),...options});
  const body=await r.json().catch(()=>({}));
  if(!r.ok){
   const msg=String(body.message||body.error||'').toLowerCase();
   throw fail(['authorization_pending','slow_down','access_denied','expired_token'].includes(msg)?msg:'http',r.status)
  }
  return body
 }
 function post(method,body){
  return call(auth+method,{method:'POST',body:new URLSearchParams({client_id:clientId,...body})})
 }
 function api(route,body){
  const headers={'Client-Id':clientId,Authorization:'Bearer '+session.access};
  if(!body)return call(helix+route,{headers});
  return call(helix+route,{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(body)})
 }
 function close(s){if(s){clearTimeout(s.watch);try{s.ws.close()}catch{}}}
 function drop(){
  const a=primary,b=moving;primary=moving=null;subscription='';close(a);close(b)
 }
 function reset(){
  epoch++;drop();link=null;session=null;chosen=account=login='';rewards=[];
  lastRedemption=retryAt=checkAt=listAt=attempt=0;recent.clear();engine.hideReward()
 }
 function retry(){
  drop();phase='retry';retryAt=now()+Math.min(60000,2000*2**Math.min(attempt++,5))
 }
 function invalid(){
  reset();phase='auth';try{vault.clear()}catch{phase='storage'}
 }
 async function save(v){
  storing=true;
  try{await vault.save(session,()=>valid(v))}
  catch{throw fail('storage')}
  finally{storing=false}
 }
 function receive(payload){
  const e=payload?.event,s=payload?.subscription;
  if(!wanted()||s?.type!==topic||s.id!==subscription||e?.broadcaster_user_id!==account||
    e.reward?.id!==chosen||!e.id||e.status==='canceled'||recent.has(e.id))return;
  recent.set(e.id,now());
  if(recent.size>1000)recent.delete(recent.keys().next().value);
  if(engine.redeem(now()))lastRedemption=now()
 }
 function connect(url=endpoint,transfer=false){
  const v=epoch;
  const slot={ws:new Socket(url),period:14000,ready:false};
  if(transfer)moving=slot;
  else {primary=slot;phase='connecting'}
  const active=()=>valid(v)&&(primary===slot||moving===slot);
  function lost(){
   if(!active())return;
   if(slot===primary&&moving){primary=null;close(slot);return}
   retry()
  }
  function arm(){clearTimeout(slot.watch);slot.watch=setTimeout(lost,slot.period);slot.watch.unref?.()}
  arm();
  slot.ws.addEventListener('close',lost);
  slot.ws.addEventListener('error',lost);
  slot.ws.addEventListener('message',async message=>{
   if(!active())return;
   try{
    const {metadata,payload}=JSON.parse(message.data);
    const kind=metadata.message_type,s=payload.session;
    arm();
    if(kind==='session_welcome'&&!slot.ready){
     slot.ready=true;
     slot.period=(Math.max(10,Number(s.keepalive_timeout_seconds)||10)+3)*1000;arm();
     if(transfer){
      const old=primary;primary=slot;moving=null;close(old)
     }else{
      const result=await api('eventsub/subscriptions',{
       type:topic,version:'1',condition:{broadcaster_user_id:account,reward_id:chosen},
       transport:{method:'websocket',session_id:s.id}
      });
      if(!active())return;
      subscription=result.data?.[0]?.id;
      if(!subscription)throw fail('subscription')
     }
     phase='ready';attempt=0;retryAt=0
    }else if(kind==='session_reconnect'&&slot===primary&&!moving){
     const u=new URL(s.reconnect_url);
     if(u.protocol!=='wss:'||!u.hostname.endsWith('.twitch.tv')||u.username||u.password||u.port)throw fail('host');
     connect(s.reconnect_url,true)
    }else if(kind==='notification')receive(payload);
    else if(kind==='revocation'){
     if(payload.subscription?.status==='authorization_revoked')invalid();
     else {listAt=0;retry()}
    }
   }catch(err){
    if(!active())return;
    if(err.status===401)checkAt=0;
    lost()
   }
  })
 }
 function sync(){
  if(!wanted()){
   drop();
   if(account&&!['permissions','storage','retry','validating','loading'].includes(phase))phase='linked'
  }else if(!primary&&!moving&&now()>=retryAt)connect()
 }

 async function validate(v){
  let info;
  const inspect=()=>call(auth+'validate',{headers:{Authorization:'OAuth '+session.access}});
  try{info=await inspect()}catch(err){if(err.status!==401)throw err}
  if(!valid(v))return;
  if(!info||info.expires_in<180){
   let result;
   try{result=await post('token',{grant_type:'refresh_token',refresh_token:session.refresh})}
   catch(err){if(valid(v)&&[400,401,403].includes(err.status)){invalid();return}throw err}
   if(!valid(v))return;
   if(!result.access_token||!result.refresh_token){invalid();return}
   session={...session,access:result.access_token,refresh:result.refresh_token};
   await save(v);if(!valid(v))return;
   info=await inspect()
  }
  if(!valid(v))return;
  if(info.client_id!==clientId||!info.scopes?.includes(scope)||!info.user_id||
      session.user&&info.user_id!==session.user){invalid();return}
  account=info.user_id;login=info.login;chosen=session.reward||'';
  if(!session.user){session.user=account;await save(v);if(!valid(v))return}
  checkAt=now()+Math.max(30,Math.min(3540,(info.expires_in||3600)-120))*1000
 }
 async function loadRewards(v){
  let data;
  try{({data}=await api('channel_points/custom_rewards?broadcaster_id='+encodeURIComponent(account)))}
  catch(err){
   if(err.status===403&&valid(v)){
    phase='permissions';drop();rewards=[];chosen='';listAt=now()+300000;return
   }
   throw err
  }
  if(!valid(v))return;
  if(!Array.isArray(data))throw fail('list');
  rewards=data.map(r=>({id:r.id,title:r.title,cost:r.cost,paused:r.is_paused||!r.is_enabled}));
  if(chosen&&!rewards.some(r=>r.id===chosen)){
   chosen='';session.reward='';drop();engine.hideReward();await save(v);if(!valid(v))return
  }
  listAt=now()+300000;
  phase=subscription?'ready':'linked'
 }
 async function pollLink(v){
  if(now()>=link.expires){link=null;phase='expired';return}
  if(now()<link.next)return;
  link.next=now()+link.interval;
  let result;
  try{
   result=await post('token',{scopes:scope,device_code:link.device,grant_type:'urn:ietf:params:oauth:grant-type:device_code'})
  }catch(err){
   if(!valid(v))return;
   if(err.message==='slow_down'){link.interval+=5000;link.next=now()+link.interval;return}
   if(err.message==='authorization_pending')return;
   if(err.status===429||!err.status||err.status>=500){link.next=now()+15000;return}
   link=null;phase=err.message==='access_denied'?'denied':'expired';return
  }
  if(!valid(v))return;
  link=null;
  if(!result.access_token||!result.refresh_token){phase='auth';return}
  session={access:result.access_token,refresh:result.refresh_token,reward:''};
  phase='validating'
 }
 async function tick(){
  if(pending||stopped||retryAt>now())return;
  const v=epoch;pending=true;
  try{
   if(link)await pollLink(v);
   if(!session||!valid(v))return;
   if(now()>=checkAt)await validate(v);
   if(!valid(v)||!account)return;
   if(now()>=listAt)await loadRewards(v);
   if(valid(v))sync()
  }catch(err){
   if(!valid(v))return;
   if(err.message==='storage'){drop();phase='storage';retryAt=Infinity;return}
   if(err.status===401)checkAt=0;
   retry()
  }finally{pending=false}
 }
 async function start(){
  if(!configured()){phase='config';return}
  const v=epoch;pending=true;
  try{
   const data=await vault.read();
   if(!valid(v))return;
   if(data?.access&&data?.refresh){session=data;phase='validating'}
  }catch{if(valid(v))phase='storage'}
  finally{pending=false}
  await tick()
 }
 async function command(cmd,body={}){
  if(stopped||!configured())throw fail('config');
  if(cmd==='disconnect'){
   const old=session;
   reset();phase='off';
   try{vault.clear()}catch{phase='storage';throw fail('storage')}
   if(old?.access)void post('revoke',{token:old.access}).catch(()=>{});
   return {}
  }
  if(pending||storing)throw fail('busy');
  if(cmd==='refresh'&&session){
   retryAt=listAt=0;await tick();return {}
  }
  if(cmd==='choose'&&account&&session){
   const reward=body.reward;
   if(reward!==''&&!rewards.some(r=>r.id===reward))throw fail('reward');
   const v=epoch,prior=session.reward;
   pending=true;
   try{
    session.reward=reward;
    await save(v);
    if(!valid(v))return {};
    drop();engine.hideReward();chosen=reward;retryAt=0;phase='linked';sync();return {}
   }catch(err){if(valid(v))session.reward=prior;throw err}
   finally{pending=false}
  }
  if(cmd!=='connect'||session||link)throw fail('action');
  reset();phase='loading';pending=true;
  const v=epoch;
  try{
   const d=await post('device',{scopes:scope});
   if(!valid(v))return {};
   if(!d.device_code||!/^[a-z0-9-]{4,20}$/i.test(d.user_code)||!d.interval||!d.expires_in)throw fail('auth');
   const interval=Math.max(d.interval,5)*1000;
   link={device:d.device_code,next:now()+interval,interval,expires:now()+d.expires_in*1000};
   phase='linking';
   open(d.user_code);
   return {code:d.user_code}
  }catch(err){if(valid(v)){phase='error';link=null}throw err}
  finally{pending=false}
 }
 function snapshot(){
  return {phase,login,chosen,rewards,lastRedemption,linked:!!session,authorizing:!!link}
 }
 const timer=setInterval(tick,1000);timer.unref();
 function stop(){stopped=true;clearInterval(timer);reset()}
 return {start,stop,snapshot,command,tick}
}

