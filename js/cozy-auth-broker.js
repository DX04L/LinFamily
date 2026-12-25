(() => {
  'use strict';
  const LF='https://linfamily.pages.dev',COZY='https://cozy-reader.darren710404.workers.dev',ENTRY='cozy-lf-entry';
  const params=new URLSearchParams(location.search), challenge=params.get('challenge'), state=params.get('state');
  const fromLF=params.get('entry')==='lf';
  const button=document.getElementById('google'), status=document.getElementById('status');
  const valid=s=>/^[A-Za-z0-9_-]{43}$/.test(s||'');
  const random=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  if(location.origin!==LF||!valid(challenge)||!valid(state)){status.textContent='登入請求無效，請返回閱讀器。';return}
  const appName=fromLF?'[DEFAULT]':'cozy-independent';
  const app=firebase.apps.find(a=>a.name===appName)||firebase.initializeApp(lfFirebaseConfig,appName);
  const auth=app.auth();
  let busy=false;
  async function grant(user) {
    if(busy||!user)return;
    busy=true;button.disabled=true;
    try {
      const entry=fromLF?(localStorage.getItem(ENTRY)||random()):null;
      const token=await user.getIdToken();
      if(auth.currentUser?.uid!==user.uid)throw Error('changed');
      const r=await fetch('/api/cozy/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'issue',token,challenge,entry}),cache:'no-store'});
      const data=await r.json();
      if(!r.ok||typeof data.code!=='string')throw Error(data.error||'unavailable');
      if(auth.currentUser?.uid!==user.uid)throw Error('changed');
      if(fromLF)localStorage.setItem(ENTRY,entry);
      if(!fromLF)await auth.signOut();
      // The code requires the original reader's secret PKCE verifier and
      // can only be redeemed once. No Firebase ID token or session in URL.
      location.replace(COZY+'/auth/cozy-return#'+new URLSearchParams({code:data.code,state}));
    } catch(e) {status.textContent=e.message==='not_configured'?'登入服務尚未啟用。':e.message==='not_authorized'?'這個帳號目前無法使用 Cozy Reader，請聯絡管理者。':'無法取得閱讀器授權，請確認帳號或稍後再試。';busy=false;button.disabled=false;}
  }
  (async()=>{
    try{
      await auth.setPersistence(fromLF?firebase.auth.Auth.Persistence.LOCAL:firebase.auth.Auth.Persistence.SESSION);
      const stop=auth.onAuthStateChanged(user=>{
        stop();
        if(fromLF&&user)void grant(user);
        else{status.textContent=fromLF?'請先登入 LF。':'使用 Google 帳號登入。';button.disabled=false;}
      });
      button.addEventListener('click',async()=>{
        button.disabled=true;
        try{const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});const r=await auth.signInWithPopup(p);await grant(r.user)}
        catch{status.textContent='Google 登入未完成，請重試。';button.disabled=false}
      });
    }catch{status.textContent='無法載入登入服務。'}
  })();
})();
