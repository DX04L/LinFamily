// Google sign-in, then the LF server verifies the member before any app code loads.
import {userForAI} from './input.js?v=3';
import {firebaseHere,signIn} from './cloud.js?v=2';
const gate=document.getElementById('gate'),note=gate.querySelector('p'),button=document.getElementById('login');
let member=null;
async function enter() {
  member=null;button.hidden=true;note.textContent='正在確認身分…';
  try {member=await userForAI();}
  catch {
    note.textContent='使用 Google 帳號登入 Vital-X，即可同步健康紀錄。';
    await firebaseHere().catch(()=>{});
    button.hidden=false;return;
  }
  const res=await fetch('../api/health',{headers:{Authorization:'Bearer '+await member.getIdToken()},cache:'no-store',redirect:'error'});
  if(res.status===401||res.status===403) {
    note.textContent='這個帳號不在 LinFamily 會員名單，請站主先加入，或換一個帳號。';
    await firebaseHere().catch(()=>{});
    button.textContent='換一個 Google 帳號';button.hidden=false;return;
  }
  const seat=res.ok?await res.json():null;
  if(seat?.ok!==true||typeof seat.owner!=='boolean')throw Error();
  const {startCloud}=await import('./app.js?v=16');
  note.textContent='正在載入紀錄…';
  await startCloud({uid:member.uid,owner:seat.owner,email:member.email});
  document.getElementById('vx-account-email').textContent=member.email||'Google 帳號';
  document.getElementById('vx-account-role').textContent=seat.owner?'Superuser':'會員';
  gate.remove();
  document.getElementById('private').hidden=false;
  window.dispatchEvent(new Event('resize'));
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
}
const attempt=()=>enter().catch(()=>{note.textContent='暫時無法確認身分，請檢查網路後再試。';button.textContent='再試一次';button.hidden=false;button.dataset.retry='1';});
button.addEventListener('click',async()=>{
  if(button.dataset.retry){delete button.dataset.retry;button.textContent='使用 Google 登入';return attempt();}
  try {await signIn();}
  catch(e) {
    note.textContent=e.code==='auth/popup-blocked'?'瀏覽器擋住了登入視窗，請允許彈出視窗後再按一次。':
      ['auth/popup-closed-by-user','auth/cancelled-popup-request'].includes(e.code)?'登入已取消。':'登入沒有完成，請改用 Safari 或 Chrome 開啟後再試。';
    return;
  }
  // A page already watching another account must start clean.
  if(window.healthAuthWatcher)location.reload();else attempt();
});
attempt();
