/*! Temporary LF authorization diagnostic. Nothing here records, saves, or reads account data. */
(function () {
  'use strict';
  var site='https://linfamily.pages.dev';
  if (location.origin!==site || location.pathname!=='/' || new URL(location.href).searchParams.get('dump-auth')!=='1') return;
  var panel=document.createElement('section'), title=document.createElement('strong');
  var status=document.createElement('p'), check=document.createElement('button'), close=document.createElement('button');
  panel.setAttribute('aria-label','個人 Brain Dump 權限檢查');
  panel.style.cssText='position:fixed;inset:1rem 1rem auto auto;z-index:12000;max-width:min(30rem,calc(100vw - 2rem));padding:1rem;border:1px solid #667085;border-radius:.5rem;background:Canvas;color:CanvasText';
  title.textContent='個人 Brain Dump 權限檢查';
  status.textContent='這裡只檢查你目前登入的帳號。不會錄音、送出文字或儲存任何資料。';
  status.setAttribute('role','status');
  check.type='button';check.textContent='檢查現在的登入帳號';
  close.type='button';close.textContent='關閉';
  panel.append(title,status,check,close);
  document.body.appendChild(panel);
  close.onclick=function(){panel.remove();};
  check.onclick=async function(){
    if(check.disabled)return;
    var auth,user;
    try{auth=window.firebase?.auth();user=auth?.currentUser;}catch(_){}
    if(!user){status.textContent='請先用原本的 LinFamily 帳號登入，再按一次檢查。';return;}
    var uid=user.uid;
    check.disabled=true;
    status.textContent='正在檢查個人 Brain Dump 權限…';
    try{
      var token=await user.getIdToken();
      if(!token||auth.currentUser?.uid!==uid){status.textContent='登入帳號已變更，請重新檢查。';return;}
      if(!panel.isConnected)return;
      var response=await fetch('/api/brain-dump-auth',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',referrer:site+'/?dump-auth=1',referrerPolicy:'same-origin',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token,probe:true})});
      var body=await response.json().catch(function(){return null;});
      if(auth.currentUser?.uid!==uid){status.textContent='登入帳號已變更，請重新檢查。';return;}
      if(response.ok&&body?.ok===true&&body.mode==='authorization-only'){
        status.textContent='目前的登入帳號已通過個人 Brain Dump 權限檢查。這次沒有錄音或寫入。';
      }else if(body?.error==='authorization_denied'){
        status.textContent='目前帳號的個人 Brain Dump 權限未獲確認。沒有寫入。';
      }else if(body?.error==='window_closed'){
        status.textContent='目前不在開放的權限檢查時段。沒有寫入。';
      }else{
        status.textContent='暫時無法確認權限。沒有寫入，請稍後再試。';
      }
    }catch(_){
      status.textContent='暫時無法確認權限。沒有寫入，請稍後再試。';
    }finally{check.disabled=false;}
  };
})();
