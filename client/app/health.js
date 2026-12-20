'use strict';
(()=>{
 const build=document.documentElement.dataset.build;
 let reported=false;
 async function report(){
  if(!build||reported)return;
  reported=true;
  try{await fetch('/ui-fault',{method:'POST',headers:{'X-CS-View':'dock','Content-Type':'application/json','X-CS-Build':build},body:'{}'})}catch{}
  setInterval(async()=>{
   try{
    const r=await fetch('/state',{headers:{'X-CS-View':'dock','X-Check':'1'}});
    if(r.ok&&(await r.json()).build!==build)location.reload()
   }catch{}
  },1500)
 }
 window.addEventListener('error',e=>{if(e.error||e.target?.tagName==='SCRIPT')report()},true)
})();
