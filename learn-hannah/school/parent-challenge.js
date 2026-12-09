/* Shared parent challenge UI. Inline, never covers the question; one approval per question. */
(function(){
 'use strict';
 // L1 learning-operation PIN: Firestore is the source of truth; browser compares.
 const errors={login:'請重新登入。',permission:'沒有設定或讀取權限，請聯絡管理員。',invalid:'請輸入六位數字密碼。',wrong_pin:'密碼不正確，請爸爸媽媽再試一次。',not_set:'尚未設定家長密碼，請家長到管理後台設定。',unavailable:'暫時無法讀取家長設定，題目仍保留。'};
 const enc=new TextEncoder(),emailOf=s=>String(s||'').trim().toLowerCase();
 const validEmail=s=>s.length<=254&&/^[^\s/@]+@[^\s/@]+\.[^\s/@]+$/.test(s);
 const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
 async function digest(email,pin,salt){
  const key=await crypto.subtle.importKey('raw',enc.encode(pin),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:100000,salt:enc.encode('school-challenge-v2:'+email+':'+salt)},key,256));
 }
 const fail=error=>({ok:false,error,message:errors[error]||errors.unavailable});
 async function request(p){
  try{
   const user=window.firebase&&firebase.auth().currentUser,auth=window.SchoolAuth;
   if(!user||!auth) return fail('login');
   const who=await auth.ready,email=emailOf(user.email);
   if(!who||who.email!==email||firebase.auth().currentUser?.uid!==user.uid)return fail('login');
   if(!p||!['set','verify'].includes(p.action)||!/^\d{6}$/.test(p.pin||''))return fail('invalid');
   const student=p.action==='verify'?email:emailOf(p.student);
   if(!validEmail(student))return fail('invalid');
   if(p.action==='set'&&!(who.isAdmin||who.role==='guardian'))return fail('permission');
   const ref=auth.db.collection('school_challenge_pins').doc(student);
   const snap=await ref.get({source:'server'}),record=snap.exists?snap.data():null;
   if(firebase.auth().currentUser?.uid!==user.uid)return fail('login');
   if(p.action==='verify'){
    if(!record||!(/^[a-f0-9]{32}$/.test(record.salt||'')&&/^[a-f0-9]{64}$/.test(record.verifier||'')))return fail('not_set');
    const hash=await digest(student,p.pin,record.salt);
    if(firebase.auth().currentUser?.uid!==user.uid)return fail('login');
    return hash===record.verifier?{ok:true}:fail('wrong_pin');
   }
   const guardian=who.isAdmin&&p.guardian!==undefined?emailOf(p.guardian):record?.guardian||'';
   if(guardian&&!validEmail(guardian))return fail('invalid');
   if(!who.isAdmin&&guardian!==email)return fail('permission');
   const salt=hex(crypto.getRandomValues(new Uint8Array(16))),verifier=await digest(student,p.pin,salt);
   if(firebase.auth().currentUser?.uid!==user.uid)return fail('login');
   await ref.set({guardian,salt,verifier});
   return firebase.auth().currentUser?.uid===user.uid?{ok:true}:fail('login');
  }catch(e){return fail(e.code==='permission-denied'?'permission':'unavailable');}
 }
 function open(anchor,onApprove,options){
  options=options||{};if(!anchor||!anchor.isConnected||anchor.querySelector('.parent-challenge'))return;
  const panel=document.createElement('section');panel.className='parent-challenge';panel.style.cssText='border:1px solid var(--line,#aab);border-radius:12px;margin:12px 0;padding:12px;display:grid;gap:8px;background:var(--card,transparent)';
  panel.innerHTML='<strong>請把平板拿給爸爸媽媽</strong><p style="margin:0">請家長先看上方題目與答案，確認題目或判分有問題，再輸入家長密碼。本題不計分、不扣分。</p><form style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><label style="display:grid;gap:4px">家長密碼<input type="password" inputmode="numeric" autocomplete="off" maxlength="6" pattern="[0-9]{6}" required style="font:inherit;width:9em;padding:9px;border:1px solid var(--line,#aaa);border-radius:8px;color:inherit;background:var(--card,transparent)"></label><button type="submit" class="btn">核准跳過</button><button type="button" class="btn ghost">取消</button></form><p role="status" aria-live="polite" style="margin:0"></p>';
  if(options.answer!==undefined){const p=document.createElement('p');p.style.margin='0';p.textContent='孩子的作答：'+String(options.answer);panel.insertBefore(p,panel.querySelector('form'));}
  if(Array.isArray(options.ink)&&options.ink.length){const row=document.createElement('div');row.style.cssText='display:flex;flex-wrap:wrap;gap:8px';for(const src of options.ink){if(!src.startsWith('data:image/png;base64,'))continue;const img=document.createElement('img');img.src=src;img.alt='孩子送出的手寫答案';img.style.cssText='max-width:160px;max-height:160px;object-fit:contain;border:1px solid var(--line,#aaa);background:white';row.appendChild(img);}panel.insertBefore(row,panel.querySelector('form'));}
  anchor.appendChild(panel);const form=panel.querySelector('form'),input=form.querySelector('input'),submit=form.querySelector('[type=submit]'),cancel=form.querySelector('[type=button]'),msg=panel.querySelector('[role=status]');
  let closed=false,busy=false;const unlock=()=>{if(options.onClose)options.onClose();};const close=()=>{closed=true;panel.remove();unlock();};cancel.onclick=close;
  if(options.onOpen)options.onOpen();
  form.onsubmit=async e=>{e.preventDefault();if(busy||closed)return;busy=true;submit.disabled=true;const pin=input.value;input.value='';msg.textContent='驗證中…';const r=await request({action:'verify',pin});if(closed||!panel.isConnected)return;busy=false;submit.disabled=false;if(!r.ok){msg.textContent=r.message;return;}close();onApprove();};
  // No autofocus: don't open a keyboard that could obscure the question.
  panel.scrollIntoView({block:'nearest',behavior:'smooth'});
 }
 window.SchoolChallenge={open,request};
})();