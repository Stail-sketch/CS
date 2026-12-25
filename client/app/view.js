'use strict';
const cv=document.querySelector('canvas');
let latest=null,seen=0,last='',scale=0;
function display(){
 const now=Date.now(),s=latest?.visible;
 if(!latest?.enabled||!s||now-seen>2400||!s.still&&now>=s.end){
  if(last){cv.getContext('2d').clearRect(0,0,cv.width,cv.height);last=''}
  return
 }
 const alpha=s.points?Math.min(1,Math.max(0,(now-s.at)/160),Math.max(0,(s.end-now)/380)):1;
 if(cv.style.opacity!==String(alpha))cv.style.opacity=alpha;
 let f=s.still?120:Math.min(120,Math.max(0,Math.floor((now-s.at)*.024)));
 const w=Math.round(Math.min(innerWidth,innerHeight*228/148)*({180:.8,210:.9}[latest.size]||1));
 if(scale!==w){scale=w;cv.style.width=w+'px';cv.style.height=Math.round(w*148/228)+'px'}
 const key=[s.at,s.m,s.effect,s.score,f,s.avg,s.ref.desc].join('/');
 if(last!==key){Minion.draw(cv,s.effect,f/24,s);last=key}
}
let ctx,gain,speech,sourceVisible=true;
function stopSpeech(){
 if(speech){speech.stop();speech.disconnect();speech=null}
}
addEventListener('obsSourceVisibleChanged',event=>{
 sourceVisible=event.detail.visible;
 if(!sourceVisible)stopSpeech()
});
function voice(d){
 if(!d.volume||!sourceVisible){stopSpeech();return}
 if(!ctx){
  ctx=new AudioContext();gain=ctx.createGain();gain.connect(ctx.destination)
 }
 gain.gain.value=d.volume/100;
 if(ctx.state==='suspended')ctx.resume().catch(()=>{});
 if(!d.sound||!d.visible?.points||ctx.state!=='running')return;
 // The helper supplies 24 kHz mono PCM16, with a 44-byte WAV header.
 const bytes=atob(d.sound),buffer=ctx.createBuffer(1,(bytes.length-44)/2,24000);
 const samples=buffer.getChannelData(0);
 for(let i=0,j=44;i<samples.length;i++,j+=2){
  samples[i]=((bytes.charCodeAt(j)|bytes.charCodeAt(j+1)<<8)<<16>>16)/32768
 }
 stopSpeech();
 const node=ctx.createBufferSource();speech=node;node.buffer=buffer;node.connect(gain);
 node.onended=()=>{node.disconnect();if(speech===node)speech=null};
 node.start()
}
let details=null,checked=0;
async function poll(){
 try{
  const res=await fetch('/state',{headers:{'X-CS-View':'screen','X-CS-Client':'3.1','X-CS-Audio':sourceVisible&&ctx?.state==='running'?'1':'0'},signal:AbortSignal.timeout(1300)});
  if(res.ok){
   const d=await res.json();
   if(d.build&&document.documentElement.dataset.build!==d.build){location.reload();return}
   if(!d.visible&&d.enabled){
    // Compatibility for a scene refreshed while the previous helper is still running.
    if(!d.cfg&&Date.now()-checked>700){
     const r=await fetch('/state',{headers:{'X-CS-View':'dock','X-Check':'1'},signal:AbortSignal.timeout(1100)});
     if(r.ok){details=await r.json();checked=Date.now()}
    }
    d.visible=Minion.standby(d.cfg?d:details)
   }else checked=0;
   latest=d;seen=Date.now();parent.postMessage('cs-running','*');display();voice(d)
  }
 }catch{}
 setTimeout(poll,110)
}
setInterval(display,32);poll()
