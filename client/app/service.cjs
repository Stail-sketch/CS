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
function createService({port=creator?18746:18747,get=getGame,rank=getRank,store=persist,load=read,pid=0,interval=1000}={}){
 const host='127.0.0.1:'+port,origin='http://'+host;
 let saveFailed=false,rankAt=0,pending=false,stopped=false,timer,watch,overlaySeen=0;
 const bench={};let jpInfo={},refreshAt=0,dockSeen=0;
 const updates=require('./updates.cjs').createUpdates(dir);
 const engine=makeEngine({legacy:creator?.legacy,config:load('settings.json'),saved:load('session.json'),bench,save:data=>{
  try{store('session.json',data);saveFailed=false}catch{saveFailed=true}
 }});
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
    return send(200,JSON.stringify(dock?{...s,build,appStatus,jpInfo,updateStatus:updates.status,dockActive:Date.now()-dockSeen<4000,overlay:Date.now()-overlaySeen<4000,saveFailed}:{build,visible:s.visible,enabled:s.cfg.enabled,size:s.cfg.size,cfg:{enabled:s.cfg.enabled,mode:s.cfg.mode,start:s.cfg.start},status:s.status,live:s.live?{t:s.live.t}:null}))
   }
   if(req.method==='POST'&&req.headers.origin===origin&&req.headers['content-type']==='application/json'&&req.headers['x-cs-view']==='dock'){
    if(route==='/publisher'&&creator)return creator.launch(send);
    if(route==='/check-version'&&process.send){process.send({type:'check'});return send(202,'{}')}
    if(route==='/ui-fault'&&process.send&&req.headers['x-cs-build']===build){process.send({type:'uiFault',version:build});return send(202,'{}')}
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
    const safe=!s.live||(sec>=5&&sec<=54&&(!s.visible||s.visible.still));
    process.send({type:'ready',safe})
   };
   beat();setInterval(beat,750)
  });
  svc.start()
 }
}
module.exports={createService,getGame,getRank};

