// Loaded only by the Second Brain launcher, uses the existing LF Firebase project.
(function(){
 'use strict';
 const f=document.getElementById('f'),base=new URL('api/second-brain',location.href).pathname,status=document.createElement('p');
 status.setAttribute('role','status');status.style.cssText='margin:16px;font-size:15px;color:inherit';status.textContent='正在確認 LinFamily 登入…';f.before(status);
 let auth=null,generation=0,lastToken='',loaded=false,busy=false;
 function fail(text){loaded=false;lastToken='';f.src='about:blank';f.hidden=true;status.hidden=false;status.textContent=text}
 function script(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=reject;document.head.append(s)})}
 async function session(body){const r=await fetch(base+'/session',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(!r.ok)throw Error('portal session '+r.status);return r.json()}
 async function sync(user){
  const g=++generation;
  if(!user){fail('請先返回 LinFamily，使用原本的 Google 帳號登入。');try{await session({logout:true})}catch(_){}return}
  try{
   const t=await user.getIdToken();if(g!==generation)return;
   if(t!==lastToken||!loaded){await session({token:t});if(g!==generation){if(!auth.currentUser)await session({logout:true}).catch(()=>{});return}lastToken=t}
   if(!loaded){loaded=true;status.hidden=true;f.hidden=false;f.src=base+(window.__secondBrainPath||'/')}
  }catch(_){if(g===generation)fail('Second Brain 尚無法取得授權。請確認新版 Worker 已部署、Access 已切換，以及 Google 帳號有權限；可返回首頁後重試。')}
 }
 async function start(){try{if(!window.firebase){await script('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js');await script('https://www.gstatic.com/firebasejs/10.8.0/firebase-auth-compat.js')}await script('js/firebase-config.js?v=1');if(!firebase.apps.length)firebase.initializeApp(lfFirebaseConfig);auth=firebase.auth();await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);if(auth.authStateReady)await auth.authStateReady();auth.onIdTokenChanged(sync);setInterval(()=>{if(!busy&&auth.currentUser){busy=true;sync(auth.currentUser).finally(()=>busy=false)}},300000)}catch(_){fail('無法取得 LinFamily Google 登入，請返回首頁。')}}
 start();
})();
