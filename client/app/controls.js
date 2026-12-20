'use strict';
const id=x=>document.getElementById(x),cv=document.querySelector('canvas'),text=(k,v)=>id(k).textContent=v;
const keys=['enabled','mode','start','every','duration','size','source','tier','role','goal','special','rare','transition'];
const numeric=['start','every','duration','size','goal','rare'];
const pad=n=>String(n).padStart(2,'0'),clock=n=>pad(Math.floor(n/60))+':'+pad(n%60);
const set=(key,value)=>{let el=id(key);if(el.type==='checkbox')el.checked=value;else el.value=key==='size'&&value===270?240:value};
function opts(k,values,suffix){for(let x of values)id(k).add(new Option(x==='AUTO'?'自動':x+suffix,x))}
opts('start',[1,3,5,10],'分');opts('every',[1,3,5],'分');opts('duration',[3,5,8,10],'秒');for(const [key,pct] of [[240,100],[210,90],[180,80]])id('size').add(new Option(pct+'%',key));opts('rare',[0,5,10,20],'%');
opts('tier','AUTO IRON BRONZE SILVER GOLD PLATINUM EMERALD DIAMOND MASTER GRANDMASTER CHALLENGER'.split(' '),'');opts('role',['AUTO','TOP','JG','MID','ADC','SUP'],'');
Minion.names.forEach((v,i)=>id('clip').add(new Option(pad(i+1)+'　'+v,i)));
for(const [key,name] of Minion.swaps)id('transition').add(new Option(name,key),id('transition').options.length-1);
let testSwap='carry',queue=[];
function trial(){
 if(id('transition').value!=='random')return id('transition').value;
 if(!queue.length){
  queue=Minion.swaps.map(s=>s[0]);
  for(let j=queue.length-1;j>0;j--){const x=Math.floor(Math.random()*(j+1));[queue[j],queue[x]]=[queue[x],queue[j]]}
  if(queue.at(-1)===testSwap)queue.reverse()
 }
 return queue.pop()
}
let loaded=false,saveQueue=Promise.resolve(),saving=0,preview=0,chosen=0,last='',state=null;
function form(){
 let src=id('source').value;
 id('jpbox').hidden=src!=='rank';id('tierline').hidden=!['rank','legacy'].includes(src);id('roleline').hidden=src==='target';
 id('goalTitle').parentElement.hidden=src!=='target';
 id('every').disabled=['event'].includes(id('mode').value);
 text('hint',src==='target'?'試合開始からの分間CSと比較します。':src==='self'?'過去の同時刻を比較。記録がない分は自分のCS/MINだけ表示。':src==='rank'?'毎分、同じ経過分の平均と比較。10試合・5人に満たない分は自分のCS/MINだけ表示。':'JP22 は旧日本のレーンCS、EUW は欧州の参考値。資料がない分は自分のCS/MINだけ表示。')
}
function save(k){
 const el=id(k);
 if(k==='goal')el.value=Math.max(.1,Math.min(20,Math.round((parseFloat(el.value)||7)*10)/10)).toFixed(1);
 const val=el.type==='checkbox'?el.checked:numeric.includes(k)?Number(el.value):el.value;
 form();text('saved','保存中');saving++;
 saveQueue=saveQueue.then(async()=>{
  try{
   let r=await fetch('/settings',{method:'POST',headers:{'X-CS-View':'dock','Content-Type':'application/json'},body:JSON.stringify({[k]:val}),signal:AbortSignal.timeout(3000)});
   if(!r.ok)throw Error();
   text('saved','✓ 保存済み')
  }catch{text('saved','保存失敗・再設定');loaded=false}
  finally{saving--}
 })
}
for(const key of keys)id(key).onchange=()=>save(key);
for(const [key,v] of [['minus',-1],['plus',1]])id(key).onclick=()=>{id('goal').value=Number(id('goal').value)+v*.1;save('goal')};
function test(){testSwap=trial();chosen=+id('clip').value;preview=Date.now();last=''}
id('transition').onchange=()=>{save('transition');test()};id('test').onclick=test;id('clip').onchange=test;
function render(){
 const now=Date.now(),testAge=(now-preview)/1000,testing=testAge<5,c=testing?Minion.demo(chosen,testSwap):state?.visible||state?.card||Minion.standby(state);
 const idx=c?.effect??+id('clip').value;
 let t=testing?testAge:c?.at?(now-c.at)/1000:5;
 t=Math.floor(Math.max(0,Math.min(5,t))*24)/24;
 const token=JSON.stringify([idx,c,t]);
 if(token!==last){
  if(c?.transition){let entry=Minion.swaps.find(a=>a[0]===c.transition);text('lastSwap',(testing?'テスト　':'直前の切替　')+(entry?.[1]||'なし'))}
  else if(!c)text('lastSwap','');
  last=token;Minion.draw(cv,idx,t,c);text('stamp',testing?'テスト中':c?.placeholder?'待機中':c?'判定結果':'見本')}
}
const names={waiting:'LoL 試合待ち',live:'試合中',loading:'読込中',player:'本人確認待ち',score:'CS 確認待ち',timeout:'応答待ち',retry:'再接続中'};
const phases={idle:'起動時に更新を確認します',checking:'更新を確認中…',current:'最新版です',applying:'更新を適用中…',pending:'演出終了後に更新します',updated:'更新しました',rollback:'前のバージョンに戻しました',offline:'通信できません。現在の版を使います',disabled:'自動更新オフ',rejected:'更新ファイルを検証できません',incomplete:'更新ファイルの公開待ち',unpublished:'リリースの公開待ち'};
let feedback=0;
function showVersion(d){
 text('version','CS v'+(d.build||document.documentElement.dataset.build||''));
 if(Date.now()<feedback)return;
 const {phase,checked}=d.appStatus||{};
 const when=checked?new Date(checked).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'})+'　':'';
 text('appStatus',when+(phases[phase]||''))
}
id('version').onclick=async()=>{
 if(Date.now()-(state?.appStatus?.checked||0)<60000){feedback=Date.now()+2400;text('appStatus','更新の確認は1分ごとにできます');return}
 try{
  const r=await fetch('/check-version',{method:'POST',headers:{'X-CS-View':'dock','Content-Type':'application/json'},body:'{}'});
  if(!r.ok)throw Error()
 }catch{feedback=Date.now()+2400;text('appStatus','接続を確認してください')}
};
function load(d){
 if(!saving&&d.build&&d.build!==document.documentElement.dataset.build){location.reload();return}
 showVersion(d);
 state=d;
 if(!loaded&&!saving){
  for(let k of keys)set(k,d.cfg[k]);loaded=true;form();text('saved','✓ 保存済み')
 }
 if(d.saveFailed)text('saved','記録保存エラー');
 text('updateStatus','平均データ　'+(d.updateStatus||'確認待ち'));
 const tier=d.cfg.tier==='AUTO'?d.rank:d.cfg.tier,info=d.jpInfo[tier],n=Object.keys(d.jpInfo).length;
 text('jpstatus',!n?'JP 未集計　0 / 10 ランク':('集計済み '+n+' / 10 ランク　'+(info?tier+' '+info.date+'　平均がある最終分　 '+['TOP','JG','MID','ADC','SUP'].map(r=>r+' '+(info.last?.[r]?info.last[r]+'分':'—')).join('　'):tier?tier+' 未集計':'')));
 text('status',names[d.status]||'接続中');id('lamp').classList.toggle('on',!!d.live);
 let a=d.live,r=a?.ref,c=d.card;
 text('elapsed',a?clock(a.t):'--:--');text('total',a?.cs??'—');text('rate',a?.instant?.toFixed(2)??'—');
 text('last',a?(c?c.m+'分　'+c.score.toFixed(2)+(c.avg==null?'':' / '+c.avg.toFixed(2))+'　':'')+'次の記録 '+a.next+'分':(d.cfg.enabled?(d.cfg.mode==='always'?'WAITING　初回 '+d.cfg.start+'分':'試合外は非表示'):'配信表示オフ'));
 text('context',[d.cfg.tier==='AUTO'&&['rank','legacy'].includes(d.cfg.source)?d.rank:'',a?.role||'',r?.reason||'',r?.desc||'',r?.n?'（'+r.n+'試合）':''].filter(Boolean).join(' '));
 text('screen',d.overlay?'配信ソース接続中':'配信ソース待ち');id('screen').classList.toggle('ok',d.overlay)
}
async function poll(){
 try{
  const response=await fetch('/state',{headers:{'X-CS-View':'dock'},signal:AbortSignal.timeout(1600)});
  if(!response.ok)throw Error();load(await response.json());parent.postMessage('cs-running','*')
 }catch{text('status','再接続中');loaded=false}
 setTimeout(poll,250)
}
setInterval(render,40);poll()
