/*! Pinky-L canonical, LinFamily-native Brain Dump text card. */
(function () {
 'use strict';
 const SITE='https://linfamily.pages.dev', PAGE='/brain-dump/', API='/api/brain-dump-text';
 if(location.origin!==SITE||location.pathname!==PAGE)return;
 const embedded=new URLSearchParams(location.search).get('embedded')==='1';
 if(embedded){document.documentElement.classList.add('bd-embedded');const theme=new URLSearchParams(location.search).get('theme');if(['dark','light'].includes(theme))document.documentElement.style.colorScheme=theme;}
 const output=document.querySelector('[data-status]'), button=document.querySelector('[data-open]');
 const panel=document.querySelector('[data-panel]'), text=document.querySelector('[data-draft]'), tag=document.querySelector('[data-tag]');
 const save=document.querySelector('[data-save]'), close=document.querySelector('[data-close]'), size=document.querySelector('[data-size]');
 const DRAFT='pinky-l:lf-native:owner-identity-001:draft';
 const CAPTURE='pinky-l:lf-native:owner-identity-001:capture:';
 const descriptions={
  authorization_denied:'此登入帳號未獲個人 Brain Dump 授權。',
  origin_denied:'這個入口無法確認為 LinFamily 正式入口。',
  auth_unavailable:'暫時無法驗證登入；沒有送出文字。',
  service_unavailable:'個人 Brain Dump 暫時無法連線。',
  write_disabled:'目前只開放權限檢查，未開放寫入。草稿已保留。',
  storage_unavailable:'暫時無法連到收件匣，尚未存檔。',
  receipt_unconfirmed:'沒有收到回執，無法確認是否存檔；草稿已保留，可用同一編號重試。',
  capture_conflict:'這個編號已用於另一筆內容；未覆寫，請保留草稿。',
  request_invalid:'文字或分類格式不符；草稿已保留。',
  request_too_large:'文字超過限制；草稿已保留。'
 };
 let auth,active=null,turn=0,busy=false,deadline;
 const ui=msg=>{output.textContent=msg;};
 const same=(user,seen)=>turn===seen&&auth?.currentUser?.uid===user?.uid;
 const sync=()=>{save.disabled=busy||!active||!text.value.trim();};
 function stamp(){
  if(!active)return;
  try{localStorage.setItem(DRAFT,JSON.stringify({text:text.value,tag:tag.value}));}
  catch{ui('瀏覽器無法保留草稿。請先複製原文，不要送出。');}
  sync();
 }
 async function within(work,ms,reason,cancel){
  let timer;
  try{return await Promise.race([Promise.resolve().then(work),new Promise((_,reject)=>{timer=setTimeout(()=>{reject(new Error(reason));cancel?.();},ms);})]);}
  finally{clearTimeout(timer);}
 }
 async function fetchMode(payload,kind){
  const controller=new AbortController();
  let response;
  try{
   response=await within(async()=>{
    const reply=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',redirect:'error',
      referrerPolicy:'same-origin',signal:controller.signal,body:JSON.stringify(payload)});
    return {ok:reply.ok,body:await reply.json()};
   },12000,kind==='probe'?'service_unavailable':'receipt_unconfirmed',()=>controller.abort());
  }catch{throw new Error(kind==='probe'?'service_unavailable':'receipt_unconfirmed');}
  if(!response.ok||response.body?.ok!==true)throw new Error(response.body?.error||'service_unavailable');
  return response.body;
 }
 async function sessionToken(user,seen){
  let token;
  try{token=await within(()=>user.getIdToken(),4000,'auth_unavailable');}catch{throw new Error('auth_unavailable');}
  if(!token||!same(user,seen))throw new Error('auth_unavailable');
  return token;
 }
 async function allow(user){
  const seen=++turn;
  active=null;panel.hidden=true;button.hidden=false;button.disabled=!user;text.value='';tag.value='';busy=false;sync();
  if(!user){ui('請先在 LinFamily 首頁登入，再回到 Brain Dump。');return;}
  button.disabled=true;
  ui('正在確認 LinFamily 登入與 Brain Dump 權限…');
  try{
   const idToken=await sessionToken(user,seen);
   const reply=await fetchMode({idToken,probe:true},'probe');
   if(!same(user,seen))return;
   if(reply.mode==='probe-only'){ui('已通過權限檢查；目前尚未開放文字寫入。');button.disabled=true;return;}
   if(reply.mode!=='text-v1')throw new Error('service_unavailable');
   active=user;
   try{
    const saved=JSON.parse(localStorage.getItem(DRAFT)||'null');
    if(saved){text.value=typeof saved.text==='string'?saved.text:'';tag.value=['devotion','idea'].includes(saved.tag)?saved.tag:'';}
   }catch{}
   button.disabled=false;button.hidden=embedded;panel.hidden=false;ui('文字收件已就緒。語音及自動整理尚未開放。');sync();
  }catch(err){
   if(same(user,seen)){ui(descriptions[err.message]||descriptions.service_unavailable);button.disabled=false;}
  }
 }
 async function receiptId(raw,selection){
  localStorage.setItem(DRAFT,JSON.stringify({text:raw,tag:selection}));
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([raw,selection])));
  const key=CAPTURE+Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
  const existing=localStorage.getItem(key);
  const id=/^[0-9a-f-]{36}$/.test(existing||'')?existing:crypto.randomUUID();
  localStorage.setItem(key,id);
  return {id,key};
 }
 button.addEventListener('click',()=>{if(active){panel.hidden=false;text.focus();}else if(auth?.currentUser)allow(auth.currentUser);});
 close.addEventListener('click',()=>{panel.hidden=true;button.focus();});
 size.addEventListener('click',()=>{const open=panel.classList.toggle('bd-expanded');size.setAttribute('aria-expanded',String(open));});
 text.addEventListener('input',stamp);tag.addEventListener('change',stamp);
 panel.addEventListener('keydown',event=>{if(event.key==='Escape'){panel.hidden=true;button.focus();}});
 save.addEventListener('click',async()=>{
  if(!active||busy||!text.value.trim())return;
  const raw=text.value, selection=tag.value, user=active, seen=turn;
  busy=true;sync();ui('正在確認 LinFamily 登入…');
  try{
   let receipt;
   try{receipt=await receiptId(raw,selection);}catch{throw new Error('draft_unavailable');}
   const idToken=await sessionToken(user,seen);
   ui('正在送出文字並核對回執…');
   const reply=await fetchMode({idToken,captureId:receipt.id,text:raw,tag:selection},'text');
   if(!same(user,seen))return;
   if(reply.captureId!==receipt.id)throw new Error('receipt_unconfirmed');
   try{if(localStorage.getItem(receipt.key)===receipt.id)localStorage.removeItem(receipt.key);}catch{}
   if(text.value===raw&&tag.value===selection){text.value='';tag.value='';try{localStorage.removeItem(DRAFT);}catch{}}
   ui('已確認存入個人收件匣。');
  }catch(err){
   if(same(user,seen))ui(err.message==='draft_unavailable'?'無法保留收件編號；尚未送出。請先保留原文。':descriptions[err.message]||descriptions.receipt_unconfirmed);
  }finally{if(same(user,seen)){busy=false;sync();}}
 });
 button.disabled=true;deadline=Date.now()+8000;
 let expired=false;
 const waitForSession=setTimeout(()=>{expired=true;ui('無法及時取得 LinFamily 登入狀態；未送出任何資料。');},8000);
 (function awaitAuth(){
  if(expired||Date.now()>=deadline)return;
  if(!window.firebase?.apps?.length){setTimeout(awaitAuth,200);return;}
  auth=window.firebase.auth();
  auth.onAuthStateChanged(user=>{if(expired)return;clearTimeout(waitForSession);allow(user);});
 })();
})();
