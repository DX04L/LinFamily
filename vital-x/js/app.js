import {icon} from './icons.js?v=3';
import {$,render,esc} from './dashboard.js?v=6';
import {pages} from './pages.js?v=8';
import {visitsPage} from './visits.js?v=3';
import {cleanMedications,saveMedications} from './medications-model.js?v=2';
import {activityPaused,pauseForReading,today,demo,blank,offset,caution} from './model.js?v=4';
import {createVault} from './vault.js?v=3';
import {details,mini} from './details.js?v=5';
import {conversation} from './chat.js?v=5';
import {plate} from './plate.js?v=3';
import {listenHost,userForAI} from './input.js?v=3';
import {valid,complete} from './schema.js?v=10';
import {healthConnect,renderActivity} from './health-connect.js?v=1';
import {Conflict,createCloud,defaultDb,explain,firebaseHere,recordOf} from './cloud.js?v=4';
import {workspace} from './workspace.js?v=3';
import {clinic} from './clinic.js?v=12';
import {weight} from './weight.js?v=5';
import {devicePage} from './device-page.js?v=5';
import {ownerDevices} from './devices.js?v=1';
import {stamp} from './sync-model.js?v=2';
import {nexusSync} from './nexus-sync.js?v=2';

const app={data:complete(demo(today())),date:today(),mode:'demo'};
const sheet=$('sheet'),vault=createVault();
const cloud=createCloud(defaultDb);
const ctx={app,show,vault,close,commit,toast,cloud,explain};
ctx.healthConnect=healthConnect(ctx);
ctx.visits=visitsPage(ctx);ctx.workspace=workspace(ctx);ctx.clinic=clinic(ctx);ctx.weight=weight(ctx);ctx.devices=devicePage(ctx);
const nexus=nexusSync({app,save:change=>commit(change,true),token:async()=>(await userForAI()).getIdToken()});
const chat=ctx.chat=conversation(ctx),meal=plate(ctx);
let timer,lockTimer,busy=false,revision=0,dayStamp=today();
let theme;
try{theme=localStorage.getItem('linfamily_theme');}catch{}
const dark=theme?theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches;
document.documentElement.classList.toggle('dark',dark);
document.querySelectorAll('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon));
const router=pages(ctx);
function refresh(){render(app);renderActivity(app);router.draw();ctx.visits.refreshBanner();}
refresh();

function toast(message) {
  clearTimeout(timer);
  const box=$('toast');
  (sheet.open?sheet:document.body).append(box);
  box.textContent=message;
  timer=setTimeout(()=>box.textContent='',5200);
}
function close(){
  ctx.healthConnect.reset();
  if(sheet.open)sheet.close();
  chat.clean();meal.clean();document.body.append($('toast'));sheet.replaceChildren();sheet.classList.remove('chat');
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
  revision++;nexus.stop();vault.lock();close();app.mode='demo';app.data=complete(demo(today()));app.date=today();
  ctx.visits.reset();ctx.workspace.reset();ctx.clinic.reset();ctx.weight.reset();ctx.devices.reset();refresh();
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
// One write at a time. A cloud conflict reloads the newest data and applies the same change again.
let queue=Promise.resolve(),loadedAt=0;
// fromNexus: the change brings records from Nexus and returns false when it no longer fits.
function commit(change,fromNexus=false) {
  const date=app.date,job=queue.then(()=>apply(change,date,fromNexus));
  queue=job.catch(()=>{});
  return job;
}
async function apply(change,date,fromNexus) {
  const rev=revision;
  for(let attempt=0;;attempt++) {
    const data=structuredClone(app.data);
    const fits=change(data,data.days[date]??={});
    if(fromNexus&&!fits)return false;
    const edited=!fromNexus&&app.mode==='cloud'&&app.owner&&stamp(app.data,data,new Date().toISOString());
    try {
      if(app.mode==='local') await vault.save(data);
      if(app.mode==='cloud') await cloud.save(app.data,data);
    } catch(error) {
      if(revision!==rev)throw Error('畫面已重設。');
      if(error instanceof Conflict&&attempt<2){app.data=await fetchCloud();continue;}
      throw app.mode==='cloud'?Error(explain(error)):error;
    }
    if(revision!==rev)throw Error('畫面已重設。');
    app.data=data;refresh();if(edited)nexus.soon();return true;
  }
}
async function fetchCloud() {
  const {data}=await cloud.load();
  if(!valid(data))throw Error('資料庫內容格式不正確，為避免覆寫，已停止載入。');
  loadedAt=Date.now();
  const full=complete(data);
  if(app.owner)full.devices??=ownerDevices();
  return full;
}
export async function startCloud(who) {
  if(who){cloud.use(recordOf(who.uid,who.owner));app.account=who.email||'';app.owner=who.owner;}
  const rev=revision;
  try {
    const data=await fetchCloud();
    if(rev!==revision)return;
    app.mode='cloud';app.data=data;ctx.workspace.reset();refresh();nexus.run();
  } catch(error) {
    toast(explain(error)+(app.mode==='demo'?' 目前顯示示範資料。':''));
  }
}
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState!=='visible'||app.mode!=='cloud'||sheet.open||busy||Date.now()-loadedAt<300000)return;
  const rev=revision;
  queue=queue.then(async()=>{const data=await fetchCloud();if(rev===revision&&app.mode==='cloud'){app.data=data;refresh();nexus.run();}}).catch(()=>{});
});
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
  app.mode='local';app.data=complete(saved);activity();jump(today());
  toast(key==='create'?'已建立本機加密帳本。可點體重區設定目標。':'已解鎖個人紀錄。');
}
async function run(el){
  const key=el.dataset.act, id=el.dataset.id;
  if(ctx.clinic.hasEdits()&&!key.startsWith('cl-re-')&&key!=='cl-file'&&!await ctx.clinic.confirmEdits())return;
  if(router.isPage(key))return router.go(key);
  if(key.startsWith('vault-'))return unlock(key.slice(6));
  if(key.startsWith('ws-'))return ctx.workspace.run(key,id,el);
  if(key.startsWith('visit-'))return ctx.visits.run(key,id);
  if(key.startsWith('cl-'))return ctx.clinic.run(key,id,el);
  if(key.startsWith('wt-'))return ctx.weight.run(key);
  if(key.startsWith('pl-'))return meal.run(key);
  if(key.startsWith('dv-'))return ctx.devices.run(key,id,el);
  if(key.startsWith('hc-'))return ctx.healthConnect.run(key);
  switch(key){
    case 'pulse':router.go('bp');$('pulseTrend')?.scrollIntoView();return;
    case 'home':router.go('home');return jump(today());
    case 'date-today':return jump(today());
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
    case 'cloud': reset();return startCloud();
    case 'nexus-allow': return nexus.run(true);
    case 'copyCloud': {
      // Fill gaps only: anything already in the database wins.
      const mine=app.data,rev=revision,base=await fetchCloud();
      if(rev!==revision)return;
      let added=0;
      const next=structuredClone(base);
      for(const [d,day] of Object.entries(mine.days))if(!next.days[d]){next.days[d]=day;added++;}
      for(const [k,c] of Object.entries(mine.checkups||{}))if(!next.checkups[k]){next.checkups[k]=c;added++;}
      const medIds=new Set(cleanMedications(next.medications).map(r=>r.id));
      next.medications=saveMedications(next.medications,cleanMedications(mine.medications).filter(r=>!medIds.has(r.id)));
      if(!Object.keys(next.coach).length)next.coach=mine.coach;
      await cloud.save(base,next);
      vault.lock();app.mode='cloud';app.data=next;close();refresh();nexus.soon();
      return toast(`已把 ${added} 天的紀錄存到資料庫，原本的加密紀錄保留不動。`);
    }
    case 'signout': {const fb=await firebaseHere();await fb.auth().signOut();location.reload();return;}
    case 'temp':app.mode='temp';app.data=complete(blank());jump(today());return toast('這次紀錄僅暫存。可從設定加密保存。');
    case 'toggle':{
      const day=app.data.days[app.date];
      if(!day?.plan?.[id]||activityPaused(app.data,app.date))return;
      const wasDone=day.plan[id].done;
      await commit((data,d)=>{d.plan[id].done=!wasDone;});
      if(sheet.open)router.go('plan');
      return toast(wasDone?'已取消打卡':'完成一項運動，辛苦了！');
    }
    case 'eraseValues':
      await commit((data,day)=>{ delete day.values; delete day.weights; });return router.go('profile');
    case 'remove':
      await commit((data,day)=>day.meals=day.meals.filter(m=>m.id!==id));
      router.go('ledger');return toast('已刪除這筆紀錄。');
    case 'revise':return chat.begin('meal',id);
    case 'meal':meal.open();return chat.begin('meal'); // typing waits underneath if the camera is cancelled
    case 'values':case 'ask':case 'coach':
      if(key==='coach'&&pauseForReading(app.data.days[app.date]?.values))return toast(caution(app.data.days[app.date].values));
      return chat.begin(key);
    default:
      if(sheet.classList.contains('chat')&&!['plan','profile','ledger','bp','checkup','calendar','options','settings'].includes(key))return chat.run(key,el);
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
    toast(explain(error)||'這次操作無法完成，請稍後重試。');
  } finally {busy=false;}
});
