/*! Original DX Brain Dump UI; LF native owner-authorized gateway. */
(function(){
'use strict';
if(location.origin!=='https://linfamily.pages.dev'||!['/','/index.html'].includes(location.pathname))return;
const MIC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4"/></svg>';
let auth,anchor,approved=null,registered=false,epoch=0,loading;
let requested=new URLSearchParams(window.lfStartSearch||location.search).get('dump')==='1';
const role=()=>window.lfRoleState==='superuser'&&auth?.currentUser?.emailVerified===true;
const current=(u,e)=>role()&&auth.currentUser?.uid===u.uid&&epoch===e;
async function call(u,e,payload){
 const idToken=await u.getIdToken();
 if(!current(u,e))throw Error('登入已變更');
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),payload.audio?55000:12000);
 try{
 const r=await fetch('/api/brain-dump-text',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',redirect:'error',signal:c.signal,body:JSON.stringify({idToken,...payload})});
 const d=await r.json().catch(()=>({}));if(current(u,e)&&d.error==='transcription_unavailable')throw Error('錄音轉錄失敗，原稿與錄音已保留');
 if(!r.ok||d.ok!==true||!current(u,e)){
  // Show only the public error code and gateway stage (no token or body) so a failure can be traced.
  const code=/^[a-z_]{1,40}$/.test(d.error||'')?d.error:'http_'+r.status,stage=(r.headers.get('X-Brain-Dump-Stage')||'').replace(/[^a-z0-9-]/g,'').slice(0,60);
  throw Error('未確認授權或存檔，草稿保留（'+(payload.probe?'probe':'save')+'：'+(current(u,e)?code:'session_changed')+(stage?'／'+stage:'')+'）');
 }
 return d;
 }finally{clearTimeout(timer);}
}
function libs(){
 if(loading)return loading;
 for(const path of ['/brain-dump/original-music-player.v1.css','/brain-dump/original-brain-dump.v1.css']){
 if(path.includes('music-player')&&document.querySelector('link[href*="music-player.v1.css"]'))continue;
 const l=document.createElement('link');l.rel='stylesheet';l.href=path+'?v=1';document.head.appendChild(l);}
 return loading=new Promise((ok,no)=>{const s=document.createElement('script');s.src='/brain-dump/original-brain-dump.v1.js?v=2';s.onload=ok;s.onerror=()=>{loading=null;no(Error('Brain Dump UI load failed'));};document.head.appendChild(s);});
}
async function open(){
 const u=auth?.currentUser,e=epoch;if(!u||!current(u,e))return;
 try{await libs();if(!current(u,e))return;
 window.CLCDump.open({anchor,onOpenChange:v=>anchor.hide(v),saveText:async(text,tag,recording)=>{
 const probe=await call(u,e,{probe:true});if(probe.mode!=='text-v1')throw Error('目前尚未開放文字寫入，草稿保留');
 if(recording&&probe.voice!==true)throw Error('語音寫入服務尚未就緒，錄音已保留');
 const extra=recording?{audio:recording.audio,mime:recording.mime}:{};
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(recording?[text,tag,extra]:[text,tag])));
 const key='pinky-l:lf-native:owner-identity-001:capture:'+Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
 const id=localStorage.getItem(key)||crypto.randomUUID();localStorage.setItem(key,id);
 const d=await call(u,e,{captureId:id,text,tag,...extra});if(d.captureId!==id)throw Error('未確認存檔，草稿保留');
 localStorage.removeItem(key);
 }});
 }catch(e){console.warn('[Brain Dump]',e.message);}
}
function clear(){epoch++;approved=null;if(registered)anchor?.remove('dump');registered=false;window.CLCDump?.reset();}
async function sync(){
 if(!auth&&window.firebase?.apps?.length){auth=window.firebase.auth();auth.onAuthStateChanged(()=>{clear();sync();});}
 if(!role()){if(registered||approved)clear();return;}
 if(!window.CLCAssist||!document.querySelector('.cab-main'))return;
 anchor=window.CLCAssist.get({key:'clc_assist'});const u=auth.currentUser,e=epoch;
 if(!current(u,e))return;
 if(!registered){anchor.add({id:'dump',order:2,label:'Brain Dump',icon:MIC,onSelect:open});registered=true;}
 if(requested){requested=false;const url=new URL(location.href);url.searchParams.delete('dump');history.replaceState(history.state,'',url.href);open();}
}
window.addEventListener('lf-role-settled',sync);
let n=0;(function wait(){sync();if(!registered&&++n<60)setTimeout(wait,500);})();
})();
