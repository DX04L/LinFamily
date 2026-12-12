import {icon} from './icons.js?v=2';
import {$,render,esc} from './dashboard.js?v=2';
import {pages} from './pages.js?v=2';
import {activityPaused,pauseForReading,today,demo,blank,offset,caution,fields} from './model.js?v=2';
import {createVault} from './vault.js?v=2';
import {details,mini} from './details.js?v=2';
import {conversation} from './chat.js?v=2';
import {listenHost} from './input.js?v=2';

const app={data:demo(today()),date:today(),mode:'demo'};
const sheet=$('sheet'),vault=createVault();
const ctx={app,show,vault,close,commit,toast};
const chat=conversation(ctx);
let timer,lockTimer,busy=false,revision=0,dayStamp=today();
let theme;
try{theme=localStorage.getItem('linfamily_theme');}catch{}
const dark=theme?theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches;
document.documentElement.classList.toggle('dark',dark);
document.querySelectorAll('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon));
const router=pages(ctx);
function refresh(){render(app);router.draw();}
refresh();

function toast(message) {
  clearTimeout(timer);
  const box=$('toast');
  (sheet.open?sheet:document.body).append(box);
  box.textContent=message;
  timer=setTimeout(()=>box.textContent='',5200);
}
function close(){
  if(sheet.open)sheet.close();
  chat.clean();document.body.append($('toast'));sheet.replaceChildren();sheet.classList.remove('chat');
  document.documentElement.classList.remove('open');
}
function show(title,body,buttons='',conversation=false){
  if(!conversation)chat.clean();
  $('toast').textContent='';document.body.append($('toast'));
  sheet.innerHTML=`<div class="panelhead"><h2 id="title">${esc(title)}</h2>${mini('close','x','關閉')}</div>
    <div class="flow" id="flow">${body}</div>${buttons?`<div class="foot">${buttons}</div>`:''}`;
  sheet.classList.toggle('chat',conversation);
  if (!sheet.open)sheet.showModal();
  document.documentElement.classList.add('open');
  $('flow').scrollTop=0;
}
function reset(){
  revision++;vault.lock();close();app.mode='demo';app.data=demo(today());app.date=today();refresh();
}
function protect(){
  if(app.mode!=='demo'||vault.unlocked()||busy)reset();
}
function activity(){
  clearTimeout(lockTimer);
  if(app.mode!=='demo')lockTimer=setTimeout(()=>{
    if(app.mode==='local'){reset();toast('閒置 10 分鐘，加密帳本已鎖定。');}
  },600000);
}
listenHost(protect);
window.addEventListener('pagehide',()=>{reset();$('toast').textContent='';});
window.addEventListener('storage',e=>{
  if(e.key==='linfamily_health_v1'&&app.mode==='local'){reset();toast('帳本已在其他分頁變更，請重新解鎖。');}
  if(e.key?.startsWith('firebase:authUser:'))protect();
});
for(const event of ['pointerdown','keydown','input']) document.addEventListener(event,activity,{passive:true});
setInterval(()=>{
  if(dayStamp===today()||sheet.open||busy)return;
  if(app.date===dayStamp)app.date=today();
  dayStamp=today();refresh();
},30000);
function jump(d) {
  if(!d||d<'1900-01-01'||d>today()||!/^\d{4}-\d\d-\d\d$/.test(d))return toast('請選擇今天或過去的日期。');
  close(); app.date=d;refresh();window.scrollTo(0,0);
}
async function commit(change) {
  const rev=revision;
  const data=structuredClone(app.data);
  const day=data.days[app.date]??={};
  change(data,day);
  if(app.mode==='local') await vault.save(data);
  if(revision!==rev)throw Error('畫面已重設。');
  app.data=data;refresh();
}
// Treat everything read back from the browser as untrusted, even after unlocking.
function valid(data) {
  const record=obj=>obj&&typeof obj==='object'&&!Array.isArray(obj);
  const text=x=>typeof x==='string'&&x.length<=600;
  const safe=x=>text(x)&&/^[a-zA-Z0-9-]{1,80}$/.test(x);
  return record(data)&&record(data.coach)&&record(data.days)&&Object.entries(data.days).every(([date,d])=>
    /^\d{4}-\d\d-\d\d$/.test(date)&&record(d)&&
    Object.entries(d.values||{}).every(([k,v])=>Object.hasOwn(fields,k)&&(k==='sex'?text(v):Number.isFinite(v)))&&
    (!d.plan||Array.isArray(d.plan)&&d.plan.every(p=>safe(p.id)&&text(p.name)&&text(p.detail)&&typeof p.done==='boolean'))&&
    (!d.meals||Array.isArray(d.meals)&&d.meals.every(m=>safe(m.id)&&text(m.name)&&text(m.source)&&text(m.time)&&
      (!m.items||Array.isArray(m.items)&&m.items.every(text))&&Array.isArray(m.tags)&&m.tags.every(text)&&
      [m.kcal,m.fat,m.carbs,m.sugar??0,m.sugarKnown??0].every(Number.isFinite))));
}
async function unlock(key){
  const password=$('password').value, rev=revision;
  const data=app.mode==='temp'?app.data:blank();
  if(key==='erase'){
    await vault.erase(password);reset();toast('已刪除本機加密紀錄。');return;
  }
  if(key==='create'){
    if(password!==$('again').value)return toast('兩次密碼不同，請重新輸入。');
    await vault.create(password,data);
  }
  const saved=key==='create'?data:await vault.unlock(password);
  if(!valid(saved)||rev!==revision){vault.lock();throw Error('無法讀取資料格式，已保持鎖定。');}
  app.mode='local';app.data=saved;activity();jump(today());
  toast(key==='create'?'已建立本機加密帳本。可點體重區設定目標。':'已解鎖個人紀錄。');
}
async function run(el){
  const key=el.dataset.act, id=el.dataset.id;
  if(router.isPage(key))return router.go(key);
  if(key.startsWith('vault-'))return unlock(key.slice(6));
  switch(key){
    case 'home':router.go('home');return jump(today());
    case 'prev':return jump(offset(app.date,-1));
    case 'next':return jump(offset(app.date,1));
    case 'pick':return jump($('daySelect').value);
    case 'jump':router.go('home');return jump(id);
    case 'theme':{
      const dark=document.documentElement.classList.toggle('dark');
      try{localStorage.setItem('linfamily_theme',dark?'dark':'light');}catch{}
      refresh();return;
    }
    case 'close': return close();
    case 'lock':case 'reset': reset();return;
    case 'temp':app.mode='temp';app.data=blank();jump(today());return toast('這次紀錄僅暫存。可從設定加密保存。');
    case 'toggle':{
      const day=app.data.days[app.date];
      if(!day?.plan?.[id]||activityPaused(app.data,app.date))return;
      const wasDone=day.plan[id].done;
      await commit((data,d)=>{d.plan[id].done=!wasDone;});
      if(sheet.open)router.go('plan');
      return toast(wasDone?'已取消打卡':'完成一項運動，辛苦了！');
    }
    case 'eraseValues':
      await commit((data,day)=>delete day.values);return router.go('profile');
    case 'remove':
      await commit((data,day)=>day.meals=day.meals.filter(m=>m.id!==id));
      router.go('ledger');return toast('已刪除這筆紀錄。');
    case 'revise':return chat.begin('meal',id);
    case 'values':case 'meal':case 'ask':case 'coach':
      if(key==='coach'&&pauseForReading(app.data.days[app.date]?.values))return toast(caution(app.data.days[app.date].values));
      return chat.begin(key);
    default:
      if(sheet.classList.contains('chat')&&!['plan','profile','ledger','calendar','options','settings'].includes(key))return chat.run(key,el);
      return details(ctx,key,id);
  }
}
sheet.addEventListener('cancel',e=>{e.preventDefault();close();});
sheet.addEventListener('click',e=>{
  if(e.target!==sheet)return;
  const r=sheet.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
});
sheet.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.target.matches('input:not([type="file"])'))sheet.querySelector('.foot button:last-child')?.click();
});
document.addEventListener('click',async e=>{
  const button=e.target.closest('[data-act]');
  if(!button||button.disabled||busy&&button.dataset.act!=='close')return;
  if(button.dataset.act==='close'){close();return;}
  busy=true;
  try{await run(button);}
  catch(error){
    if(app.mode==='local'&&!vault.unlocked()) reset();
    toast(error.message||'這次操作無法完成，請稍後重試。');
  } finally {busy=false;}
});
