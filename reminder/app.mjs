import {mountTodoInbox,readLfTodos} from './todo-inbox.mjs?v=1';
import {visibleRows,setCommand,cancelCommand,localInput,sourceName} from './model.mjs';
const $=id=>document.getElementById(id);
const inboxAllowed=location.origin==='https://linfamily.pages.dev';
const inbox=mountTodoInbox({section:$('todoInbox'),status:$('todoInboxStatus'),list:$('todoInboxList'),read:active=>readLfTodos(firebase.firestore(),firebase.firestore.FieldPath.documentId(),active)});
let user=null,session=0,rows=[],ready=false,editing=null,draftId=null,busy=false,request=0,controller=null;
const status=t=>$('status').textContent=t;
const deviceKey=u=>'linfamily_reminder_device_'+u.uid;
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const dateFmt=new Intl.DateTimeFormat('zh-TW',{year:'numeric',month:'numeric',day:'numeric',weekday:'short'});
const timeFmt=new Intl.DateTimeFormat('zh-TW',{hour:'2-digit',minute:'2-digit',hour12:false});
const stateNames={pending:'待提醒',accepted:'已受理',partial:'部分受理',no_device:'無裝置',expired:'已逾期',failed:'失敗',leased:'處理中'};
function reset(){session++;request++;controller?.abort();user=null;rows=[];ready=false;busy=false;editing=null;draftId=null;$('add').disabled=true;$('device').disabled=true;$('device').textContent='通知';$('save').disabled=false;$('close').disabled=false;$('list').replaceChildren();$('source').replaceChildren(new Option('全部來源',''));if($('editor').open)$('editor').close()}
async function call(command,account,epoch,signal){
 if(!account||epoch!==session||account!==user)throw Error('登入已變更');
 const token=await account.getIdToken();
 if(epoch!==session||account!==user)throw Error('登入已變更');
 const res=await fetch('../api/reminders',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(command),signal});
 if(epoch!==session||account!==user)throw Error('登入已變更');
 if(!res.ok)throw Object.assign(Error(res.status===503?'Reminder Engine 尚未啟用或服務暫時無法使用。':res.status===409?'資料已變更，請重新整理後再試。':res.status===401||res.status===403?'未取得提醒服務授權。':'提醒服務無法使用。'),{status:res.status});
 const data=await res.json();if(epoch!==session||account!==user)throw Error('登入已變更');return data;
}
function sources(){const select=$('source'),old=select.value;select.replaceChildren(new Option('全部來源',''));for(const s of [...new Set(rows.map(r=>r.source))].sort())select.add(new Option(sourceName(s),s));if([...select.options].some(o=>o.value===old))select.value=old}
function render(){const list=$('list');list.replaceChildren();if(!ready)return;const filtered=visibleRows(rows,{source:$('source').value,type:$('type').value,state:$('state').value});if(!filtered.length){list.append(node('p','目前沒有符合條件的提醒。'));return}let day='',group;for(const r of filtered){const d=dateFmt.format(r.due);if(d!==day){day=d;list.append(node('h2',d,'date'));group=node('div',null,'rows');list.append(group)}const item=node('div',null,'item');item.append(node('span',timeFmt.format(r.due),'time'));const detail=node('div',null,'detail');detail.append(node('strong',r.title),node('span',sourceName(r.source)+' · '+(stateNames[r.state]||r.state),'source'));item.append(detail);const actions=node('div',null,'actions');if(r.state==='pending'){const edit=node('button','編輯');edit.setAttribute('aria-label','編輯 '+r.title);edit.onclick=()=>openEditor(r);const del=node('button','刪除','delete');del.setAttribute('aria-label','取消提醒 '+r.title);del.onclick=()=>remove(r);actions.append(edit,del)}item.append(actions);group.append(item)}}
async function refresh(){if(!user)return;const epoch=session,account=user,serial=++request;controller?.abort();controller=new AbortController();const signal=controller.signal;ready=false;rows=[];$('add').disabled=true;render();status('正在讀取提醒…');try{let all=[],offset=0;for(;;){const page=await call({action:'list',limit:100,offset},account,epoch,signal);if(!Array.isArray(page)||page.some(r=>!r||typeof r.id!=='string'||typeof r.source!=='string'||typeof r.title!=='string'||typeof r.state!=='string'||!Number.isSafeInteger(r.rev)||!Number.isFinite(r.due)))throw Error('提醒資料格式錯誤');all.push(...page);if(page.length<100)break;offset+=page.length;if(offset>=10000)throw Error('提醒數量超出目前可讀取範圍，請聯絡管理員。')}if(epoch!==session||serial!==request)return;rows=[...new Map(all.map(r=>[r.id,r])).values()];ready=true;sources();render();status('依提醒時間排序 · '+rows.filter(r=>r.state==='pending').length+' 筆待提醒');$('add').disabled=busy;void updateDevice()}catch(e){if(epoch!==session||serial!==request||e.name==='AbortError')return;status(e.message||'提醒服務暫時無法使用。')}}

// Reuse the current LF push subscription, but require a separate explicit consent for personal reminders.
async function currentDevice(u){
 const local=JSON.parse(localStorage.getItem('linfamily_push_'+u.uid)||'null');
 if(!/^[a-f0-9]{40}$/.test(local?.id||''))throw Error('請先在 LF 我的帳號開啟通知與推播。');
 const reg=await navigator.serviceWorker?.getRegistration(),sub=await reg?.pushManager?.getSubscription();
 if(!sub)throw Error('請先在 LF 我的帳號開啟通知與推播。');
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(u.uid+sub.endpoint));
 const id=[...new Uint8Array(bytes)].slice(0,20).map(n=>n.toString(16).padStart(2,'0')).join('');
 if(id!==local.id)throw Error('本機推播訂閱已變更，請回 LF 重新啟用通知。');
 return id;
}
async function updateDevice(){
 const u=user,e=session;if(!u||!ready)return;
 try{const id=await currentDevice(u);const r=await call({action:'device_status',deviceId:id},u,e);
  if(e!==session)return;$('device').textContent=r.enabled?'通知已開':'通知';$('device').dataset.enabled=r.enabled?'1':'0';
 }catch{if(e===session){$('device').textContent='通知';$('device').dataset.enabled='0'}}
 if(e===session)$('device').disabled=false;
}
$('device').onclick=async()=>{
 const u=user,e=session;if(!u||!ready)return;$('device').disabled=true;
 try{
  const id=await currentDevice(u);const r=await call({action:'device_status',deviceId:id},u,e);
  if(e!==session)return;
  const enable=!r.enabled;
  if(!confirm(enable?'啟用本機 Reminder 推播？鎖屏只顯示通用提醒文字。':'關閉本機 Reminder 推播？'))return;
  const result=await call({action:enable?'device_enable':'device_disable',deviceId:id},u,e);
  if(result.enabled!==enable)throw Error('未確認通知設定成功');
  try{if(enable)localStorage.setItem(deviceKey(u),id);else localStorage.removeItem(deviceKey(u))}catch{}
  if(e===session)status(enable?'本機提醒推播已登錄，仍須實際測試送達。':'本機提醒推播已關閉。');
 }catch(err){if(e===session)status(err.message||'無法設定提醒推播。')}
 finally{if(e===session)await updateDevice()}
};

function openEditor(row=null){if(!ready||busy)return;editing=row;draftId=row?.id||crypto.randomUUID();$('editHeading').textContent=row?'編輯提醒':'新增提醒';$('title').value=row?.title||'';$('at').value=localInput(row?.due||Date.now()+3600000);$('editSource').textContent='來源：'+sourceName(row?.source||'manual');$('error').textContent='';$('editor').showModal()}
async function mutate(command){const epoch=session,account=user;const data=await call(command,account,epoch);if(data?.id!==command.id||data?.source!==command.source||data?.rev!==command.rev||(command.action==='cancel'?data.state!=='cancelled':data.state!=='pending'||data.due!==Date.parse(command.at)||data.title!==command.title))throw Error('未能確認提醒已儲存。');return data}
function setBusy(value){busy=value;$('add').disabled=value||!ready;$('save').disabled=value;$('close').disabled=value}
$('form').onsubmit=async e=>{e.preventDefault();if(busy||!ready)return;const epoch=session;let command;try{command=setCommand(editing,$('title').value,$('at').value,draftId)}catch(e){$('error').textContent=e.message;return}setBusy(true);try{await mutate(command);if(epoch!==session)return;$('editor').close();await refresh()}catch(e){if(epoch===session)$('error').textContent=e.message}finally{if(epoch===session)setBusy(false)}};
async function remove(row){if(busy||!ready||!confirm('取消這筆提醒？原始待辦事項不會被刪除。'))return;const epoch=session;setBusy(true);try{await mutate(cancelCommand(row));if(epoch===session)await refresh()}catch(e){if(epoch===session)status(e.message)}finally{if(epoch===session)setBusy(false)}}
$('close').onclick=()=>$('editor').close();$('editor').addEventListener('cancel',e=>{if(busy)e.preventDefault()});$('add').onclick=()=>openEditor();$('reload').onclick=()=>{if(!busy)refresh();void inbox.refresh()};for(const id of ['source','type','state'])$(id).onchange=render;
window.addEventListener('focus',()=>{if(user&&!busy&&!$('editor').open)refresh();void inbox.refresh()});
setInterval(()=>{if(user&&!busy&&!$('editor').open&&document.visibilityState==='visible')refresh()},60000);
try{if(!firebase.apps.length)firebase.initializeApp(lfFirebaseConfig);firebase.auth().onAuthStateChanged(account=>{reset();void inbox.setAccount(inboxAllowed?account:null);if(!account?.emailVerified){status('請先登入 Lin Family。');return}user=account;refresh()},()=>{reset();void inbox.setAccount(null);status('無法確認 LF 登入。')})}catch(e){reset();void inbox.setAccount(null);status('無法確認 LF 登入。')}
