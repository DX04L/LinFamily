/* Shared parent challenge UI. Inline, never covers the question; one approval per question. */
(function(){
 'use strict';
 const errors={login:'請重新登入。',service_not_configured:'家長核准服務尚未啟用。',permission_or_service:'沒有設定權限，或服務尚未啟用。',invalid:'請輸入六位數字密碼。',wrong_pin:'密碼不正確，請爸爸媽媽再試一次。',not_set:'尚未設定家長密碼，請家長到管理後台設定。',rate_limited:'嘗試次數過多，請稍後再試。',unavailable:'暫時無法驗證，題目仍保留。'};
 async function request(p){
  try{const user=window.firebase&&firebase.auth().currentUser;if(!user)throw Error('login');
   const token=await user.getIdToken(),res=await fetch('/api/learn-challenge',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(p)});
   const result=await res.json();if(firebase.auth().currentUser?.uid!==user.uid)return {ok:false,message:errors.login};return result.ok?result:{ok:false,message:errors[result.error]||errors.unavailable};
  }catch(e){return {ok:false,message:errors[e.message]||errors.unavailable};}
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