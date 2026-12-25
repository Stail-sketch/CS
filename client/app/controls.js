'use strict';
const id=x=>document.getElementById(x),cv=document.querySelector('canvas'),text=(k,v)=>{const el=id(k);if(el.textContent!==String(v))el.textContent=v};
const keys=['enabled','mode','start','every','duration','size','source','tier','role','goal','special','rare','transition'];
const numeric=['start','every','duration','size','goal','rare'];
keys.push('pointSeconds','voiceOn','voiceVolume');numeric.push('pointSeconds','voiceVolume');
opts('pointSeconds',[5,8,10,15,20,30,60],'秒');
const pad=n=>String(n).padStart(2,'0'),clock=n=>pad(Math.floor(n/60))+':'+pad(n%60);
const set=(key,value)=>{let el=id(key);if(el.type==='checkbox')el.checked=value;else el.value=key==='size'&&value===270?240:value};
function opts(k,values,suffix){for(let x of values)id(k).add(new Option(x==='AUTO'?'自動':x+suffix,x))}
opts('start',[1,3,5,10],'分');opts('every',[1,3,5],'分');opts('duration',[3,5,8,10],'秒');for(const [key,pct] of [[240,100],[210,90],[180,80]])id('size').add(new Option(pct+'%',key));opts('rare',[0,5,10,20],'%');
opts('tier','AUTO IRON BRONZE SILVER GOLD PLATINUM EMERALD DIAMOND MASTER GRANDMASTER CHALLENGER'.split(' '),'');opts('role',['AUTO','TOP','JG','MID','ADC','SUP'],'');
for(const [key,name] of Minion.swaps)id('transition').add(new Option(name,key),id('transition').options.length-1);
let loaded=false,saveQueue=Promise.resolve(),saving=0,state=null,saveError=false;
const tabs=[...document.querySelectorAll('[role=tab]')];
function activate(tab,focus=false){
 for(const el of tabs){
  el.setAttribute('aria-selected',el===tab);
  el.tabIndex=el===tab?0:-1;
  id(el.getAttribute('aria-controls')).hidden=el!==tab;
 }
 if(focus)tab.focus({preventScroll:true});
 id('help').open=false;
}
tabs.forEach((tab,i)=>{
 tab.onclick=()=>activate(tab);
 tab.onkeydown=e=>{
  const n={ArrowLeft:(i+2)%3,ArrowRight:(i+1)%3,Home:0,End:2}[e.key];
  if(n!=null){e.preventDefault();activate(tabs[n],true)}
 }
});
activate(tabs[0]);
id('jump').onclick=()=>activate(tabs[1],true);
for(const btn of document.querySelectorAll('[data-step]')){
 const sel=btn.parentElement.querySelector('select');
 btn.onclick=()=>{
  const n=sel.options.length;
  sel.selectedIndex=(sel.selectedIndex+Number(btn.dataset.step)+n)%n;
  sel.dispatchEvent(new Event('change'))
 }
}
const modeHelp={
 points:'交換時のみ表示。連続交換で時間を延長します。',
 always:'看板は毎分更新。試合外は WAITING を表示します。',
 period:'初回から指定した間隔で看板を表示します。',
 both:'定期表示に加え、逆転や連続達成などでも表示します。',
 event:'初回と、判定が変わったときに表示します。'
};
function form(){
 const src=id('source').value,mode=id('mode').value;
 id('jpbox').hidden=src!=='rank';id('tierline').hidden=!['rank','legacy'].includes(src);
 id('roleline').hidden=src==='target';id('goalLine').hidden=src!=='target';
 id('every').closest('.step').hidden=mode==='event';
 const points=mode==='points';
 id('start').closest('.pair').hidden=points;
 id('durationLine').hidden=mode==='always'||points;
 id('pointTime').hidden=id('twPanel').hidden=id('voicePanel').hidden=!points;
 id('voiceOptions').hidden=!id('voiceOn').checked;
 updateVolume();
 for(const el of document.querySelectorAll('.step button')){
  const s=el.parentElement.querySelector('select');
  el.disabled=+el.dataset.step<0?s.selectedIndex===0:s.selectedIndex===s.options.length-1;
 }
 text('modeHelp',mode==='both'&&!id('special').checked?'特殊演出がオフのため、定期表示のみです。':modeHelp[mode]);
 text('hint',{
  target:'試合開始からのCS/分と目標値を毎分比較します。',
  self:'このPCで記録した同じロール・モードの直近10試合までを使います。',
  rank:'同じランク・ロール・経過分で比較。10試合・5人に満たない分は自分のCS/分だけを表示します。',
  legacy:'JP22 は旧日本のレーンCS、EUW は欧州の参考値です。'
 }[src]||'');
}
function updateVolume(){text('voiceLevel',id('voiceVolume').value+'%')}
id('voiceVolume').oninput=updateVolume;
const phrase=id('voiceLine');
let activeLine='',working=false,dirty=false;
function voiceButtons(){
 const line=phrase.value.trim();
 dirty=line!==activeLine;
 id('voiceSave').disabled=working||!line||!dirty;
 id('voiceReset').disabled=working||(!dirty&&activeLine===state?.originalLine);
 phrase.disabled=working
}
phrase.oninput=()=>{
 voiceButtons();
 text('voiceMessage',dirty?'未保存 · 60文字、12秒まで':'')
};
async function changeLine(line){
 if(working||!line)return;
 working=true;voiceButtons();text('voiceMessage','音声を作成中…');
 try{
  const r=await fetch('/voice',{method:'POST',headers:{'X-CS-View':'dock','Content-Type':'application/json'},
   body:JSON.stringify({line}),signal:AbortSignal.timeout(50000)});
  if(!r.ok)throw Error(r.status);
  activeLine=phrase.value=(await r.json()).line;
  text('voiceMessage','✓ 保存しました。次の交換から流れます')
 }catch(err){
  text('voiceMessage',({'409':'音声を作成中です。少し待ってください。','413':'12秒以内になるよう短くしてください。','507':'PCに保存できませんでした。'})[err.message]||
   '保存できませんでした。VOICEVOXを起動して再度お試しください。')
 }finally{working=false;voiceButtons()}
}
id('voiceSave').onclick=()=>changeLine(phrase.value.trim());
id('voiceReset').onclick=()=>changeLine(state?.originalLine);
function save(k){
 const el=id(k);
 if(k==='goal')el.value=Math.max(.1,Math.min(20,Math.round((parseFloat(el.value)||7)*10)/10)).toFixed(1);
 const val=el.type==='checkbox'?el.checked:numeric.includes(k)?Number(el.value):el.value;
 form();saveError=false;text('saved','保存中');saving++;
 saveQueue=saveQueue.then(async()=>{
  try{
   let r=await fetch('/settings',{method:'POST',headers:{'X-CS-View':'dock','Content-Type':'application/json'},body:JSON.stringify({[k]:val}),signal:AbortSignal.timeout(3000)});
   if(!r.ok)throw Error();
   if(!saveError&&saving===1)text('saved','✓ 保存済み')
  }catch{saveError=true;text('saved','保存失敗');loaded=false}
  finally{saving--}
 })
}
for(const key of keys)id(key).onchange=()=>save(key);
for(const [key,v] of [['minus',-1],['plus',1]])id(key).onclick=()=>{id('goal').value=Number(id('goal').value)+v*.1;save('goal')};
let lastDraw='';
function render(){
 const now=Date.now(),d=state;
 const c=d?.visible||Minion.standby(d);
 const show=c&&(c.still||now<c.end);
 const t=show&&!c.still?Math.floor(Math.max(0,Math.min(5,(now-c.at)/1000))*24)/24:5;
 const token=show?JSON.stringify([c,t,d.cfg.size]):'empty';
 if(lastDraw===token)return;
 lastDraw=token;cv.hidden=!show;id('empty').hidden=!!show;
 if(show){
  cv.style.transform=(c.still||t>=5?'translateY(9%) ':'')+'scale('+({180:.8,210:.9}[d.cfg.size]||1)+')';
  Minion.draw(cv,c.effect,t,c)
 }
}
const names={waiting:'LoL 試合待ち',live:'LoL 試合中',loading:'読込中',player:'本人確認待ち',score:'CS 確認待ち',timeout:'応答待ち',retry:'再接続中'};
const phases={idle:'起動時に更新を確認します',checking:'更新を確認中…',current:'最新版です',applying:'更新を適用中…',pending:'演出終了後に更新します',updated:'更新しました',rollback:'前のバージョンに戻しました',offline:'通信できません。現在の版を使います',disabled:'自動更新オフ',rejected:'更新ファイルを検証できません',incomplete:'更新ファイルの公開待ち',unpublished:'リリースの公開待ち'};
let feedback=0,manualUntil=0;
function showVersion(d){
 text('build','v'+(d.build||document.documentElement.dataset.build||''));
 if(Date.now()<feedback)return;
 const {phase,checked}=d.appStatus||{};
 const when=checked?new Date(checked).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'})+'　':'';
 const msg=when+(phases[phase]||'');
 text('updateInfo',msg);text('appStatus',msg);
 id('appStatus').hidden=!['checking','applying','pending','rollback','rejected'].includes(phase)&&Date.now()>manualUntil
}
id('version').onclick=async()=>{
 manualUntil=Date.now()+5000;id('appStatus').hidden=false;
 if(Date.now()-(state?.appStatus?.checked||0)<60000){feedback=Date.now()+2400;text('appStatus','更新の確認は1分ごとにできます');return}
 try{
  const r=await fetch('/check-version',{method:'POST',headers:{'X-CS-View':'dock','Content-Type':'application/json'},body:'{}'});
  if(!r.ok)throw Error()
 }catch{feedback=Date.now()+2400;text('appStatus','接続を確認してください')}
};
function comparison(d){
 const cfg=d.cfg,a=d.live,ref=a?.ref;
 const tier=cfg.tier==='AUTO'?d.rank:cfg.tier,role=cfg.role==='AUTO'?a?.role:cfg.role;
 const jp=d.jpInfo||{},n=Object.keys(jp).length,info=jp[tier];
 const target=cfg.source==='target',self=cfg.source==='self';
 const label=target?'目標 '+cfg.goal.toFixed(1):self?'自分の平均'+(role?' · '+role:''):
  (cfg.source==='legacy'?'旧資料':'JP平均')+' · '+([tier,role].filter(Boolean).join(' ')||'自動');
 text('summary',label);
 text('context',ref?.reason?ref.reason+' · 自分のCS/分のみ':
  ref?label+(ref.n?'（'+ref.n+'試合）':''):!self&&!target&&(!tier||!role)?
   [tier||'ランク自動',role||'ロール自動'].join(' · '):label);
 text('jpstatus',n+' / 10 ランク');
 text('coverage',info?tier+'　'+info.date+' 集計\n平均がある最終分\n'+['TOP','JG','MID','ADC','SUP'].map(r=>r+' '+(info.last?.[r]?info.last[r]+'分':'—')).join('　'):tier?tier+' は未集計です。':'ランクが決まると対象の集計期間が表示されます。');
 text('updateStatus','平均データ　'+(d.updateStatus||'確認待ち'));
}
let twitchBusy=false,twList='',twMessage=0;
const twPhases={
 off:'Twitch でチャネポの読み取りを許可してください。',
 config:'アプリの登録が必要です。',error:'認証を開始できません。もう一度お試しください。',
 loading:'Twitch を開いています…',linking:'ブラウザで連携を許可してください。',
 validating:'アカウントを確認中…',linked:'対象の報酬を選んでください。',
 connecting:'交換通知に接続中…',ready:'接続済み',
 retry:'Twitch に再接続中…',expired:'認証時間が切れました。もう一度連携してください。',
 denied:'認証をキャンセルしました。',auth:'Twitch との再連携が必要です。',
 permissions:'このアカウントでチャネポを使えるか確認してください。',
 storage:'認証情報を保存・復元できません。連携を解除して再接続してください。'
};
function twitchForm(t){
 if(!t)return;
 const linked=t.linked,auth=t.authorizing,chosen=t.rewards.find(x=>x.id===t.chosen);
 let msg=twPhases[t.phase]||'確認中…';
 if(t.phase==='linked'){
  if(!t.rewards.length)msg='Twitch でカスタム報酬を作成し、再読込してください。';
  else if(chosen)msg=id('enabled').checked?'接続を準備中…':'配信表示はオフです。'
 }
 if(chosen?.paused)msg='この報酬は現在停止中です。';
 text('twAccount',t.login?'@'+t.login:'');
 text('twInfo',msg);
 id('twInfo').className=chosen?.paused||['storage','auth','permissions','retry','error','expired'].includes(t.phase)?'warn':t.phase==='ready'?'ok':'';
 id('twConnect').hidden=linked||auth||['loading','validating','storage'].includes(t.phase);
 id('twCode').hidden=!auth||!id('twNumber').textContent;
 if(!auth&&!twitchBusy)text('twNumber','');
 id('twChoice').hidden=!linked||!t.rewards.length;
 id('twManage').hidden=!linked&&!auth&&t.phase!=='storage';
 id('twRefresh').hidden=!linked;
 text('twDisconnect',auth?'キャンセル':'連携解除');
 if(id('twManage').hidden)id('twConfirm').hidden=true;
 const signature=JSON.stringify(t.rewards);
 if(signature!==twList){
  twList=signature;id('twReward').replaceChildren(new Option('報酬を選択',''));
  for(const r of t.rewards)id('twReward').add(new Option((r.paused?'停止中　':'')+r.title+'　'+r.cost+' pt',r.id))
 }
 if(!twitchBusy&&id('twReward').value!==t.chosen)id('twReward').value=t.chosen;
 if(Date.now()>twMessage)text('twError','')
}
async function twitchAction(cmd,reward){
 if(twitchBusy)return;
 twitchBusy=true;
 const items=id('twPanel').querySelectorAll('button,select');
 for(const el of items)el.disabled=true;
 text('twError','');
 try{
  await saveQueue;
  const r=await fetch('/twitch/'+cmd,{method:'POST',headers:{'X-CS-View':'dock','Content-Type':'application/json'},body:JSON.stringify({reward}),signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw Error(r.status);
  const result=await r.json();
  if(result.code){text('twNumber',result.code);id('twCode').hidden=false}
  if(cmd==='disconnect')text('twNumber','');
 }catch(e){
  twMessage=Date.now()+5000;
  text('twError',e.message==='409'?'処理中です。少し待ってから再度お試しください。':'操作に失敗しました。接続を確認してください。')
 }finally{
  id('twConfirm').hidden=true;twitchBusy=false;
  for(const el of items)el.disabled=false
 }
}
id('twConnect').onclick=()=>twitchAction('connect');
id('twReward').onchange=e=>twitchAction('choose',e.target.value);
id('twRefresh').onclick=()=>twitchAction('refresh');
id('twDisconnect').onclick=()=>{if(state?.twitch?.authorizing)twitchAction('disconnect');else id('twConfirm').hidden=false};
id('twYes').onclick=()=>twitchAction('disconnect');
id('twNo').onclick=()=>id('twConfirm').hidden=true;
function monitor(d){
 const a=d.live,c=d.card,cfg=d.cfg;
 text('status',names[d.status]||'接続中');id('lamp').classList.toggle('on',!!a);
 text('screen',d.overlay?'ソース接続済み':'ソース未接続');
 id('screen').classList.toggle('ok',d.overlay);
 id('screen').title=d.overlay?'OBSのブラウザソースから応答があります':'看板のあるシーンとブラウザソースの表示を確認してください';
 text('stamp',!cfg.enabled?'表示オフ':d.visible?d.visible.m+'分時点':cfg.mode==='always'?'待機中':'非表示');
 text('empty',!cfg.enabled?'配信表示はオフです':!a?'試合開始を待っています':'次の表示まで待機中');
 text('timer',!cfg.enabled?'表示オフ':!a?(cfg.mode==='always'?'毎分更新':'初回 '+cfg.start+'分'):(a.t<cfg.start*60?'初回まで ':'次の記録 ')+clock(Math.max(0,a.next*60-a.t)));
 twitchForm(d.twitch);
 if(cfg.mode==='points'&&cfg.enabled){
  const waiting=d.twitch?.phase==='ready',paused=d.twitch?.rewards?.find(r=>r.id===d.twitch.chosen)?.paused;
  text('empty',paused?'報酬が停止中です':waiting?'チャネポ交換待ち':d.twitch?.phase==='linked'?'対象の報酬を選んでください':'Twitch 連携を確認してください');
  text('stamp',d.visible?.placeholder||(!d.visible?'非表示':d.visible.m+'分時点'));
  text('timer',d.visible?'残り '+Math.max(0,Math.ceil((d.visible.end-Date.now())/1000))+'秒':paused?'報酬停止中':waiting?'交換待ち':d.twitch?.phase==='linked'?'報酬未選択':'未接続')
 }
 id('live').hidden=!a;
 if(a){
  id('last').classList.toggle('duplicate',!!d.visible&&c?.avg!=null);
  text('elapsed',clock(a.t));text('total',a.cs);text('rate',a.instant?.toFixed(2)??'—');
  const kind={target:'目標',self:'自分平均',JP:'JP平均'}[c?.ref?.kind]||'平均';
  text('last',c?c.m+'分時点　'+c.score.toFixed(2)+(c.avg==null?'　比較データなし':'　'+kind+' '+c.avg.toFixed(2)):'初回の記録は '+clock(a.next*60))
 }
}
function load(d){
 if(!saving&&d.build&&d.build!==document.documentElement.dataset.build){location.reload();return}
 showVersion(d);
 if(!saving&&(!loaded||state?.rev!==d.rev)){
  for(const k of keys)if(k!=='goal'||!loaded||document.activeElement!==id('goal'))set(k,d.cfg[k]);
  loaded=true;form();id('settings').disabled=false;
  if(!saveError)text('saved','✓ 保存済み')
 }
 state=d;
 if(!working&&d.voiceLine&&activeLine!==d.voiceLine){
  activeLine=d.voiceLine;
  if(!dirty)phrase.value=activeLine;
  voiceButtons()
 }
 if(d.saveFailed)text('saved','記録保存エラー');
 else if(!saving&&!saveError)text('saved','✓ 保存済み');
 id('saved').classList.toggle('error',!!(d.saveFailed||saveError));
 comparison(d);monitor(d);render()
}
async function poll(){
 try{
  const response=await fetch('/state',{headers:{'X-CS-View':'dock'},signal:AbortSignal.timeout(1600)});
  if(!response.ok)throw Error();load(await response.json());parent.postMessage('cs-running','*')
 }catch{text('status','再接続中');loaded=false;id('settings').disabled=true;state=null;id('live').hidden=true;text('screen','接続確認中');text('empty','再接続中');text('stamp','');text('timer','');id('lamp').classList.remove('on');id('screen').classList.remove('ok')}
 setTimeout(poll,250)
}
setInterval(()=>{if(state?.visible&&!state.visible.still)render()},40);poll()
