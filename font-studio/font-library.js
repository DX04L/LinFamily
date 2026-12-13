// Shared-library adapter. Pending font bytes are local only until the server confirms publication.
(function(global){
'use strict';
const $=id=>document.getElementById(id),api='/api/font-studio-library/';
let auth,session,sequence=0,previewFace,previewURL,rows=[],cloudRows=[],pendingRows=[],dbPromise,refreshing=false,refreshAgain=false,canManage=false,verifiedUid=null;
function localDB(){
 if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
  const req=indexedDB.open('font-studio-publication-v1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('pending',{keyPath:'id'});
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
 return dbPromise;
}
async function dbOp(mode,fn){const db=await localDB();return new Promise((resolve,reject)=>{const tx=db.transaction('pending',mode),r=fn(tx.objectStore('pending'));tx.oncomplete=()=>resolve(r.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
const pending=()=>dbOp('readonly',s=>s.getAll()),put=r=>dbOp('readwrite',s=>s.put(r)),remove=id=>dbOp('readwrite',s=>s.delete(id));
function status(s){$('library-status').textContent=s;}
function loadScript(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=reject;document.head.append(s);});}
async function getAuth(){
 if(auth)return auth;
 try{if(top!==window&&top.firebase?.apps?.length&&top.firebase.app().options.projectId===lfFirebaseConfig.projectId)auth=top.firebase.auth();}catch{}
 if(!auth){
  if(location.hostname!=='linfamily.pages.dev')throw Error('請由 LF 正式站台開啟共用字型庫。');
  if(!global.firebase)await loadScript('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js');
  if(!global.firebase.auth)await loadScript('https://www.gstatic.com/firebasejs/10.8.0/firebase-auth-compat.js');
  if(!global.firebase.apps.length)global.firebase.initializeApp(lfFirebaseConfig);
  auth=global.firebase.auth();
  await new Promise((resolve,reject)=>{let off;off=auth.onAuthStateChanged(()=>{resolve();queueMicrotask(()=>off?.());},reject);});
 }
 session=auth.currentUser?.uid;
 auth.onAuthStateChanged(user=>{if(user?.uid!==session){session=user?.uid;sequence++;clearPreview();rows=[];cloudRows=[];pendingRows=[];canManage=false;verifiedUid=null;render(false);if(user)void refresh();else status('請登入 LF 使用共用字型庫。');}});
 return auth;
}
async function request(path,opts={}){
 const a=await getAuth(),user=a.currentUser;if(!user)throw Error('請先登入 LF。');
 const token=await user.getIdToken();
 const response=await fetch(api+path,{...opts,cache:'no-store',redirect:'error',headers:{...opts.headers,Authorization:'Bearer '+token}});
 if(a.currentUser?.uid!==user.uid)throw Error('登入狀態已變更。');
 if(!response.ok){const error=await response.json().catch(()=>({}));throw Object.assign(Error(error.error||'共用字型庫暫不可用。'),{status:response.status});}
 return response;
}
function clearPreview(){
 if(previewFace)document.fonts.delete(previewFace);previewFace=null;
 if(previewURL)URL.revokeObjectURL(previewURL);previewURL=null;
 $('library-phrase').style.fontFamily='';$('library-download').hidden=true;$('library-select').value='';
}
function render(superuser){
 rows=[...pendingRows.filter(r=>!cloudRows.some(c=>c.id===r.id)).map(r=>({...r,local:true,name:r.name||'尚未同步字型'})),...cloudRows];
 const select=$('library-select'),selected=select.value,list=$('library-list');select.replaceChildren(new Option('選擇字型',''));list.replaceChildren();
 for(const row of rows){
  select.add(new Option(row.name+(row.hidden?'（隱藏）':'')+(row.local?'（本機待同步）':''),row.id));
  const line=document.createElement('div');line.className='library-row';
  const title=document.createElement('span');title.textContent=row.name+(row.hidden?'（隱藏）':'')+(row.local?'（本機待同步）':'')+' · '+({proof:'試樣',moe:'4,808 字',extended:'13,000 字'}[row.scope]||'');line.append(title);
  const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>void fn().catch(e=>status(e.message));line.append(b);};
  button('試寫',async()=>{select.value=row.id;await preview(row.id);});
  button('下載',async()=>{const b=row.local?row.blob:await (await request('font/'+row.id)).blob();const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=row.name+'.ttf';a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);});
  if(superuser&&!row.local){
   button(row.hidden?'取消隱藏':'隱藏',async()=>{await request('hide/'+row.id+'?value='+(row.hidden?'0':'1'),{method:'PUT'});await refresh();});
   button('刪除',async()=>{if(!confirm('永久刪除「'+row.name+'」？所有會員將無法再下載。'))return;await request('font/'+row.id,{method:'DELETE'});await refresh();});
  }
  list.append(line);
 }
 if(rows.some(r=>r.id===selected))select.value=selected;else clearPreview();
}
async function preview(id){
 const seq=++sequence;clearPreview();if(!id)return;
 const row=rows.find(r=>r.id===id);if(!row)return;
 const bytes=row.local?await row.blob.arrayBuffer():await (await request('font/'+id)).arrayBuffer();
 const face=await new FontFace('Library-'+id,bytes).load();
 if(seq!==sequence)return;
 document.fonts.add(previewFace=face);$('library-phrase').style.fontFamily='"'+face.family+'"';
 $('library-select').value=id;
 previewURL=URL.createObjectURL(new Blob([bytes],{type:'font/ttf'}));const a=$('library-download');a.href=previewURL;a.download=row.name+'.ttf';a.hidden=false;
}
async function refresh(){
 if(refreshing){refreshAgain=true;return;}
 refreshing=true;
 let uid;
 try{
  const a=await getAuth();uid=a.currentUser?.uid;if(!uid)throw Error('請先登入 LF。');
  const still=()=>a.currentUser?.uid===uid;
  const result=await (await request('list')).json();if(!still())return;
  verifiedUid=uid;cloudRows=result.fonts||[];canManage=result.superuser===true;
  pendingRows=await pending().catch(()=>[]);if(!still())return;render(canManage);
  let saved=0;
  for(const r of pendingRows){
   if(!still())return;
   try{await request('font/'+r.id,{method:'PUT',headers:{'Content-Type':'font/ttf','X-FS-Scope':r.scope},body:r.blob});await remove(r.id);saved++;}
   catch(e){if(e.status===410){await remove(r.id);saved++;}}
  }
  if(saved){const next=await (await request('list')).json();if(!still())return;cloudRows=next.fonts||[];canManage=next.superuser===true;}
  pendingRows=await pending().catch(()=>[]);if(!still())return;render(canManage);
  status(pendingRows.length?'有 '+pendingRows.length+' 套本機待同步字型，按重新整理可重試。':cloudRows.length?'共 '+cloudRows.length+' 套共用字型。':'尚無共用字型。');
 }catch(e){
  // Never disclose a local pending list to a logged-out or changed account.
  if(uid&&auth?.currentUser?.uid===uid){cloudRows=[];canManage=false;pendingRows=verifiedUid===uid&&![401,403].includes(e.status)?await pending().catch(()=>[]):[];if([401,403].includes(e.status))verifiedUid=null;if(auth?.currentUser?.uid===uid)render(false);}
  status(e.message+' 已生成字型可先從本機結果下載。');
 }
 finally{refreshing=false;if(refreshAgain){refreshAgain=false;void refresh();}}
}
async function acceptGenerated(bytes,scope){
 try{
  const a=await getAuth();if(!a.currentUser)throw Error('未登入 LF');
  const created=Date.now(),record={id:crypto.randomUUID(),scope,created,name:'Font Studio '+new Date(created).toLocaleString('zh-TW',{hour12:false}),blob:new Blob([bytes],{type:'font/ttf'})};
  await put(record);
  status('字型已暫存於本機，正在同步共用字型庫…');
  await refresh();
 }catch{status('無法保存至共用字型庫，請立即下載 TTF。');}
}
$('library-select').onchange=()=>void preview($('library-select').value).catch(e=>status(e.message));
$('library-refresh').onclick=()=>void refresh();
function resize(){const size=$('library-size').value;$('library-phrase').style.fontSize=size+'px';$('library-size-value').textContent=size+' px';}
$('library-size').oninput=resize;resize();
global.FontStudioLibrary={acceptGenerated,refresh};void refresh();
})(window);
