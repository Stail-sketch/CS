'use strict';
const fs=require('node:fs'),path=require('node:path'),https=require('node:https'),http=require('node:http');
const {makeEngine,parseGame,settings}=require('./engine.cjs'),{localClient}=require('./client.cjs');
const dir=path.join(process.env.LOCALAPPDATA,'CSMinionJP');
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
function createService({port=18747,get=getGame,rank=getRank,store=persist,load=read,pid=0,interval=1000}={}){
 const host='127.0.0.1:'+port,origin='http://'+host;
 let saveFailed=false,rankAt=0,pending=false,stopped=false,timer,watch,overlaySeen=0;
 const bench={};let jpInfo={},refreshAt=0,dockSeen=0;
 const updates=require('./updates.cjs').createUpdates(dir);
 const engine=makeEngine({config:load('settings.json'),saved:load('session.json'),bench,save:data=>{
  try{store('session.json',data);saveFailed=false}catch{saveFailed=true}
 }});
 async function loop(){
  if(stopped)return;
  if(Date.now()>refreshAt){
   for(const k in bench)delete bench[k];
   jpInfo=require('./jp.cjs').refresh(__dirname,bench,Date.now(),updates.tiers);refreshAt=Date.now()+60000
  }
  if(engine.cfg.source==='rank'&&engine.cfg.tier==='AUTO'&&!pending&&Date.now()>rankAt){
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
 const files={'/dock':'panel.html','/overlay':'scene.html','/art.js':'art.js','/view.js':'view.js','/controls.js':'controls.js','/style.css':'style.css'};
 const server=http.createServer(async (req,res)=>{
  let route=req.url.split('?')[0];
  function send(status,content,type='application/json'){
   res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self' file:; base-uri 'none'"});res.end(content)
  }
  if(req.headers.host!==host||req.headers.origin&&req.headers.origin!==origin)return send(403,'{}');
  try{
   if(req.method==='GET'&&Object.hasOwn(files,route)){
    let mime=route.endsWith('.js')?'text/javascript':route.endsWith('.css')?'text/css':'text/html';
    return send(200,fs.readFileSync(path.join(__dirname,files[route])),mime)
   }
   if(req.method==='GET'&&route==='/state'&&req.headers['x-cs-view']){
    const dock=req.headers['x-cs-view']==='dock';
    if(!dock)overlaySeen=Date.now();else if(!req.headers['x-check'])dockSeen=Date.now();
    const s=engine.snapshot();
    return send(200,JSON.stringify(dock?{...s,jpInfo,updateStatus:updates.status,dockActive:Date.now()-dockSeen<4000,overlay:Date.now()-overlaySeen<4000,saveFailed}:{visible:s.visible,enabled:s.cfg.enabled,size:s.cfg.size,cfg:{enabled:s.cfg.enabled,mode:s.cfg.mode,start:s.cfg.start},status:s.status,live:s.live?{t:s.live.t}:null}))
   }
   if(req.method==='POST'&&route==='/settings'&&req.headers.origin===origin&&req.headers['content-type']==='application/json'&&req.headers['x-cs-view']==='dock'){
    let body='';for await(const chunk of req){body+=chunk;if(body.length>4096)return send(413,'{}')}
    const d=JSON.parse(body);if(!d||Array.isArray(d)||typeof d!=='object')return send(400,'{}');
    const next=settings({...engine.cfg,...d});
    store('settings.json',next);engine.options(next);rankAt=0;
    return send(200,JSON.stringify(engine.cfg))
   }
   send(404,'{}')
  }catch{if(!res.headersSent)send(500,'{}')}
 });
 function stop(){stopped=true;updates.stop();clearTimeout(timer);clearInterval(watch);server.close();server.closeAllConnections()}
 server.on('listening',()=>{
  if(pid)watch=setInterval(()=>{try{process.kill(pid,0)}catch(e){if(e.code==='ESRCH'){stop();process.exit(0)}}},1500);
  loop();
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
 const pid=Number(process.argv[2]);
 if(!Number.isSafeInteger(pid)||pid<=0)process.exit(2);
 const svc=createService({pid});svc.server.on('error',()=>process.exit(3));svc.start()
}
module.exports={createService,getGame,getRank};

