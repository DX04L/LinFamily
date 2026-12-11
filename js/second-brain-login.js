// Second Brain launcher: reuse the entry's real Firebase auth; no cross-site credential storage.
(function(){
 'use strict';
 const f=document.getElementById('f'),base='/api/second-brain',status=document.createElement('p');
 if(!f)return;
 status.setAttribute('role','status');status.style.cssText='margin:16px;font-size:15px;color:inherit';
 status.textContent='正在確認 LinFamily 登入…';f.before(status);f.hidden=true;
 let auth,generation=0,loaded=false,lastToken='',queue=Promise.resolve(),stopped=false;
 const path=['/','/management','/architecture'].includes(window.__secondBrainPath)?window.__secondBrainPath:'/';
 const messages={AUTH_EMAIL:'Google 帳號未列入 Second Brain 核准名單',AUTH_CONFIG:'Second Brain 的核准名單尚未設定',AUTH_KEYS:'Worker 無法取得 Firebase 公開驗證金鑰',AUTH_TOKEN_INVALID:'登入憑證未通過驗證',AUTH_TOKEN_MISSING:'Worker 未收到登入憑證',TOKEN_TOO_LARGE:'登入憑證超過安全 Cookie 大小限制',PORTAL_ACCESS_REDIRECT:'Worker 仍被舊 Access 攔截',PORTAL_UNAVAILABLE:'Second Brain Worker 暫時無法連線',PORTAL_SESSION_INVALID:'Worker 登入端點未回傳預期結果',RELAY_UNAVAILABLE:'LinFamily 登入轉送服務未正常回應'};
 function hide(message){loaded=false;lastToken='';f.src='about:blank';f.hidden=true;status.hidden=false;status.textContent=message}

 async function session(body){
  let r;try{r=await fetch(base+'/session',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})}catch(_){throw Error('RELAY_UNAVAILABLE')}
  let v;try{v=await r.json()}catch(_){throw Error('RELAY_UNAVAILABLE')}
  if(!r.ok||v?.ok!==true)throw Error(messages[v?.diagnostic]?v.diagnostic:'RELAY_UNAVAILABLE');
 }
 function schedule(user){
  const g=++generation;
  if(!user){hide('請先返回 LinFamily，使用原本的 Google 帳號登入。')}
  queue=queue.catch(()=>{}).then(async()=>{
   if(g!==generation||stopped)return;
   if(!user){await session({logout:true}).catch(()=>{});return}
   try{
    const t=await user.getIdToken();if(g!==generation||stopped)return;
    if(t!==lastToken||!loaded){await session({token:t});if(g!==generation||stopped){await session({logout:true}).catch(()=>{});return}lastToken=t}
    if(!loaded){loaded=true;status.hidden=true;f.hidden=false;f.src=base+path}
   }catch(e){if(g===generation&&!stopped){hide('Second Brain 無法取得授權：'+(messages[e.message]||'無法取得 Firebase 登入憑證')+'（'+(messages[e.message]?e.message:'LF_AUTH')+'）。請返回首頁重試。');await session({logout:true}).catch(()=>{})}}
  });
 }
 function homeWindow(){
  try{
   let p=window.parent;
   while(p!==window&&p.location.origin===location.origin){
    if(['/','/index','/index.html'].includes(p.location.pathname))return p;
    if(p.parent===p)break;
    p=p.parent;
   }
  }catch(_){}return null;
 }
 let unsubscribe,owner;
 async function start(){
  try{
   owner=homeWindow();
   if(!owner){hide('Second Brain 必須由 LinFamily 首頁站內開啟（LF_SHELL_MISSING）。');return}
   // Cold PWA recovery can load the shell before DOMContentLoaded on the homepage.
   const end=Date.now()+12000;
   while(!stopped&&Date.now()<end){auth=owner.lfSecondBrainAuth?.();if(auth)break;await new Promise(resolve=>setTimeout(resolve,100))}
   if(stopped)return;
   if(!auth||auth.app?.options?.projectId!=='linfamily-31cb6'){hide('LinFamily 登入尚未初始化（LF_AUTH_INIT）。請返回首頁重試。');return}
   unsubscribe=auth.onIdTokenChanged(schedule,()=>hide('無法讀取 LinFamily 登入狀態（LF_AUTH_STATE）。'));
   owner.addEventListener('clc-entry-logout',onLogout);
   setInterval(()=>{if(!stopped&&auth.currentUser)schedule(auth.currentUser)},300000);
   document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!stopped)schedule(auth.currentUser)});
  }catch(_){hide('無法取得 LinFamily Google 登入（LF_AUTH_INIT）。請返回首頁。')}
 }
 function onLogout(){schedule(null)}

 window.addEventListener('clc-entry-logout',()=>schedule(null));
 window.addEventListener('pagehide',e=>{if(!e.persisted){stopped=true;generation++;unsubscribe?.();owner?.removeEventListener('clc-entry-logout',onLogout)}});
 start();
})();
