// Only load the dashboard after the LF server has verified the owner.
import {userForAI} from './input.js?v=1';
const gate=document.getElementById('gate');
try {
  const owner=await userForAI();
  const res=await fetch('../api/health',{headers:{Authorization:'Bearer '+await owner.getIdToken()},cache:'no-store',redirect:'error'});
  if(!res.ok||(await res.json()).ok!==true)throw Error();
  await import('./app.js?v=1');
  gate.remove();
  document.getElementById('private').hidden=false;
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
} catch {
  gate.querySelector('p').textContent='目前僅開放站主試用。請登入 LinFamily 後再從首頁開啟。';
}
