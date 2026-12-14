// Shared-library adapter. Pending font bytes are local only until the server confirms publication.
(function(global){
'use strict';
const $=id=>document.getElementById(id);
let backend, connecting;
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
async function getBackend(){
 if(backend)return backend;
 if(!connecting)connecting=(async()=>{
   const {connectFirebase}=await import('./firebase-library.mjs?v=1');
   const service=await connectFirebase(lfFirebaseConfig);
   auth=service.auth;session=auth.currentUser?.uid;
   // Modular SDK uses the same persisted LF auth session; also lock immediately if parent logs out.
   auth.onAuthStateChanged(user=>{if(user?.uid!==session){session=user?.uid;lock();if(user)void refresh();}});
   try{if(top!==window&&top.firebase?.apps?.length&&top.firebase.app().options.projectId===lfFirebaseConfig.projectId)top.firebase.auth().onAuthStateChanged(user=>{if(user?.uid!==session)lock();});}catch{}
   backend=service;return service;
 })().catch(e=>{connecting=null;throw e});
 return connecting;
}
function lock(){sequence++;try{global.dispatchEvent(new Event('font-studio-auth-lock'))}catch{};clearPreview();rows=[];cloudRows=[];pendingRows=[];canManage=false;verifiedUid=null;render(false);status('請登入 LF 使用共用字型庫。');}
async function authorize(){const service=await getBackend(),m=await service.member();verifiedUid=m.uid;return m;}
function clearPreview(){
 if(previewFace)document.fonts.delete(previewFace);previewFace=null;
 if(previewURL)URL.revokeObjectURL(previewURL);previewURL=null;
 $('library-phrase').style.fontFamily='';$('library-download').hidden=true;$('library-select').value='';
}
function render(superuser){
 rows=[...pendingRows.filter(r=>!cloudRows.some(c=>c.id===r.id)).map(r=>({...r,local:true,name:r.name||'尚未同步字型'})),...cloudRows];
 const select=$('library-select'),selected=select.value,list=$('library-list');select.replaceChildren(new Option('選擇字型',''));list.replaceChildren();
 for(const row of rows){
  if(row.state!=='deleted')select.add(new Option(row.name+(row.state==='deleted'?'（已刪除，待清理）':row.hidden?'（隱藏）':'')+(row.local?'（本機待同步）':''),row.id));
  const line=document.createElement('div');line.className='library-row';
  const title=document.createElement('span');title.textContent=row.name+(row.state==='deleted'?'（已刪除，待清理）':row.hidden?'（隱藏）':'')+(row.local?'（本機待同步）':'')+' · '+({proof:'試樣',moe:'4,808 字',extended:'13,000 字'}[row.scope]||'');line.append(title);
  const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>void fn().catch(e=>status(e.message));line.append(b);};
  if(row.state!=='deleted'){
  button('試寫',async()=>{select.value=row.id;await preview(row.id);});
  button('下載',async()=>{const b=row.local?row.blob:await (await getBackend()).download(row.id);const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=row.name+'.ttf';a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);});}
  if(superuser&&!row.local){
   if(row.state!=='deleted')button(row.hidden?'取消隱藏':'隱藏',async()=>{await (await getBackend()).hide(row.id,!row.hidden);await refresh();});
   button(row.state==='deleted'?'重試清理':'刪除',async()=>{if(!confirm('永久刪除「'+row.name+'」？所有會員將無法再下載。'))return;await (await getBackend()).erase(row.id);await refresh();});
  }
  list.append(line);
 }
 if(rows.some(r=>r.id===selected))select.value=selected;else clearPreview();
}
async function preview(id){
 const seq=++sequence;clearPreview();if(!id)return;
 const row=rows.find(r=>r.id===id);if(!row)return;
 const bytes=row.local?await row.blob.arrayBuffer():await (await (await getBackend()).download(id)).arrayBuffer();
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
  const service=await getBackend(),m=await service.member();uid=m.uid;verifiedUid=uid;
  const still=()=>auth.currentUser?.uid===uid&&verifiedUid===uid;
  const result=await service.list();if(!still())return;
  cloudRows=result.fonts;canManage=result.superuser;
  pendingRows=(await pending().catch(()=>[])).filter(r=>r.publisher===uid);if(!still())return;render(canManage);
  if(!result.enabled){status('共用字型庫尚未啟用；完成的字型先保存在此裝置，可試寫與下載。');return;}
  let saved=0;
  for(const r of pendingRows){
   if(!still())return;
   try{await service.publish(r);await remove(r.id);saved++;}
   catch(e){if(e.status===410){await remove(r.id);saved++;}}
  }
  if(saved){const next=await service.list();if(!still())return;cloudRows=next.fonts;canManage=next.superuser;}
  pendingRows=(await pending().catch(()=>[])).filter(r=>r.publisher===uid);if(!still())return;render(canManage);
  status(pendingRows.length?'有 '+pendingRows.length+' 套本機待同步字型，按重新整理可重試。':cloudRows.length?'共 '+cloudRows.length+' 套共用字型。':'尚無共用字型。');
 }catch(e){
  if(uid&&auth?.currentUser?.uid===uid&&verifiedUid===uid&&![401,403].includes(e.status)&&e.code!=='permission-denied'){
    cloudRows=[];canManage=false;pendingRows=(await pending().catch(()=>[])).filter(r=>r.publisher===uid);if(auth.currentUser?.uid===uid&&verifiedUid===uid)render(false);
  }else if(!auth?.currentUser||[401,403].includes(e.status)||e.code==='permission-denied')lock();
  // Network or SDK failure must not cancel a running generation.
  status((e.message||'字型庫暫不可用')+' 已生成字型可從結果區下載。');
 }
 finally{refreshing=false;if(refreshAgain){refreshAgain=false;void refresh();}}
}
async function acceptGenerated(bytes,scope,publisher,fontName){
 try{
  if(!publisher)throw Error('缺少已驗證的提交者');
  const created=Date.now(),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  const record={id:crypto.randomUUID(),scope,created,publisher,hash,name:fontName||('Font Studio '+new Date(created).toLocaleString('zh-TW',{hour12:false})),blob:new Blob([bytes],{type:'font/ttf'})};
  await put(record);
  status('字型已暫存於本機，正在同步共用字型庫…');
  await refresh();
 }catch{status('無法保存至共用字型庫，請立即下載 TTF。');}
}
$('library-select').onchange=()=>void preview($('library-select').value).catch(e=>status(e.message));
$('library-refresh').onclick=()=>void refresh();
function resize(){const size=$('library-size').value;$('library-phrase').style.fontSize=size+'px';$('library-size-value').textContent=size+' px';}
$('library-size').oninput=resize;resize();
async function analysisToken(){const member=await authorize(), user=auth.currentUser;if(user?.uid!==member.uid)throw Error('請重新登入。');const token=await user.getIdToken();if(auth.currentUser?.uid!==member.uid)throw Error('請重新登入。');return token;}
global.FontStudioLibrary={acceptGenerated,refresh,authorize,analysisToken};void refresh();
})(window);
