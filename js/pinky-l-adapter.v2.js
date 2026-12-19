/* LinFamily adapter. No background uploads; only selected text/explicit questions or recordings. */
(function(){
const script=document.currentScript, app=script.dataset.app, role=script.dataset.role||'小幫手', root=script.dataset.root, page=script.dataset.page||app;
const avatar='https://clc-dx04.pages.dev/shared/widgets/assist/pinky-l.webp?v=1', prefix=location.pathname.startsWith('/lf/')?'/lf':'';
const errors={missing_token:'請先登入 LF 帳號。',invalid_token:'登入已過期，請重新登入。',email_unverified:'請使用已驗證的 Google 帳號。',not_member:'此帳號未列入 LF 家人名單或已停用。',member_lookup_denied:'無法讀取 LF 家人權限。',auth_unavailable:'登入驗證暫時無法連線。',not_configured:'AI 金鑰尚未設定。',rate_limit:'請稍後再試。'};
let authPromise;
function authAdapter(){return authPromise||=(async()=>{
 if(window.firebase?.auth){if(!firebase.apps.length)firebase.initializeApp(lfFirebaseConfig);const a=firebase.auth();await new Promise(resolve=>{const un=a.onAuthStateChanged(()=>{resolve();un()},resolve);setTimeout(resolve,3500)});return {user:()=>a.currentUser,login:()=>{const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});return a.signInWithPopup(p)}}}
 const base='https://www.gstatic.com/firebasejs/11.10.0/';const [a,b]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js')]);const fb=a.getApps().find(x=>x.name==='[DEFAULT]')||a.initializeApp(lfFirebaseConfig);const auth=b.getAuth(fb);await auth.authStateReady();return {user:()=>auth.currentUser,login:()=>{const p=new b.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});return b.signInWithPopup(auth,p)}};
 })().catch(e=>{authPromise=null;throw e})}
async function api(payload,{signal,retry=false}={}){const a=await authAdapter();if(signal?.aborted)throw new DOMException('Aborted','AbortError');const u=a.user();if(!u){const e=Error('請先登入 LF 帳號。');e.status=401;throw e}const id=await u.getIdToken(retry);const res=await fetch(prefix+'/api/pinky-assistant',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+id},body:JSON.stringify({...payload,app,idToken:id}),signal});const j=await res.json();if(!res.ok||!j.ok){const e=Error(errors[j.error]||'AI 暫時無法回答，請再試一次。');e.status=res.status;throw e}return j}
// 朗讀語速：Google 的語音原速偏慢，預設 1.2 倍（音高不變）。localStorage 'pinky_tts_rate' 可改（0.8～2）。
if(!HTMLMediaElement.prototype.__pinkyRate){const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.__pinkyRate=1;HTMLMediaElement.prototype.play=function(){try{if(/\/api\/tts\?/.test(this.src||'')){let r=1.2;try{const v=+localStorage.getItem('pinky_tts_rate');if(v>=.8&&v<=2)r=v}catch{}this.preservesPitch=true;this.playbackRate=r}}catch{}return play.apply(this,arguments)}}
document.addEventListener('DOMContentLoaded',()=>{
 // 對話框顏色由 Pinky-L 自己決定（淺色／深色兩套），不吃各頁 --bg/--ink/--paper：各頁同名變數意思不同，深色時常變成黑字疊黑底、白底配白字
 if(!document.getElementById('pinkyTheme')){const st=document.createElement('style');st.id='pinkyTheme';st.textContent='#explainDlg[open]{position:fixed;inset:0;margin:auto}#explainDlg,#selectionTool{--pinky-paper:#fff;--pinky-ink:#20252a;--pinky-bg:#eef0f2;--pinky-line:#d5d8dc;--pinky-muted:#626a72;--pinky-accent:#4e8b7e;color-scheme:light}html.pinky-dark #explainDlg,html.pinky-dark #selectionTool{--pinky-paper:#1c1d21;--pinky-ink:#f1f1ef;--pinky-bg:#2a2c32;--pinky-line:#3a3d44;--pinky-muted:#a8b0b5;--pinky-accent:#8fbfb0;color-scheme:dark}'+(app==='math'||app==='chinese'?'':'#explainDlg{--pinky-font:"CLC Arial",Arial,"Microsoft JhengHei","PingFang TC",sans-serif}');document.head.append(st)}
 const lum=c=>{const m=String(c).match(/[\d.]+/g);if(!m||m.length<3||(m.length>3&&+m[3]<.5))return null;return(.2126*m[0]+.7152*m[1]+.0722*m[2])/255};
 // 看畫面中間實際的底色（往上找第一個不透明的背景），判斷這頁現在是淺色還是深色
 const syncTheme=()=>{let el=document.elementFromPoint(innerWidth/2,innerHeight/2),v=null;while(el&&v==null){if(el.id!=='explainDlg'&&!el.closest?.('#explainDlg'))v=lum(getComputedStyle(el).backgroundColor);el=el.parentElement}if(v==null)v=lum(getComputedStyle(document.documentElement).backgroundColor);if(v==null)v=1;document.documentElement.classList.toggle('pinky-dark',v<.45)};
 syncTheme();new MutationObserver(()=>setTimeout(syncTheme,60)).observe(document.documentElement,{attributes:true,attributeFilter:['class','data-theme','style']});matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',()=>setTimeout(syncTheme,60));
 if(!window.PinkyLAssistant||!window.PinkyLIntro)return;
 const helper=PinkyLAssistant.mount({role,selectionRoot:root?document.querySelector(root):null,request:api,transcribe:async(blob,{mime,signal})=>{const audio=await new Promise((ok,fail)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=fail;r.readAsDataURL(blob)});return api({mode:'transcribe',audio,mime},{signal})},ttsUrl:(text,lang)=>prefix+'/api/tts?q='+encodeURIComponent(text)+'&lang='+encodeURIComponent(lang),signIn:async()=>{await(await authAdapter()).login()},avatarUrl:avatar,createFace:window.CLCAssist?.createFace?(opts)=>CLCAssist.createFace(opts):undefined,beforeAudio:()=>{window.speechSynthesis?.cancel()},preferenceKey:'pinky-l-auto:'+app});
 {const o=helper.open.bind(helper);helper.open=(...x)=>{syncTheme();return o(...x)}}
 window.LFPinkyHelper=helper;
 const welcome=()=>helper.open('Pinky-L '+role,'你好！我是 Pinky-L。'+(app==='math'?'我可以陪你理解數學觀念，提供思考線索。':app==='desktop'?'你可以用文字或語音問我問題。我目前不會代替你操作 App。':'你可以選取文字請我解釋、翻譯，或在這裡繼續提問。'));
 const open=()=>{const t=String(getSelection()||'').trim().slice(0,320);if(t){getSelection()?.removeAllRanges();helper.open(t)}else welcome()};
 // 不在頁面上放按鈕：只用選取文字／右鍵啟用，桌面的小秘書由 PINKY-L 頭像選單進入
 if(script.dataset.desktop==='1'&&window.CLCAssist){const ab=CLCAssist.get({key:'clc_assist'});ab.add({id:'pinky-ai',order:3,label:'Pinky-L '+role,icon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 4h16v12H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg>',onSelect:welcome})}
 if(script.dataset.bridge==='1'){
  const allowed=new Set(['https://cozy-reader.darren710404.workers.dev','https://aiebook.darren710404.workers.dev','https://ai-ebook-reader-pilot.darren710404.workers.dev']);
  if(parent!==self){window.addEventListener('message',e=>{if(e.source!==parent||!allowed.has(e.origin)||e.data?.type!=='pinky-l-selection'||typeof e.data.text!=='string')return;const text=e.data.text.trim().slice(0,320);if(text)helper.open(text);else welcome()});const ref=(()=>{try{return new URL(document.referrer).origin}catch{return ''}})();if(allowed.has(ref))parent.postMessage({type:'pinky-l-ready'},ref)}
  else welcome();
 }else PinkyLIntro.show({app:page,version:'20261206-1',role,avatarUrl:avatar,description:script.dataset.description||undefined});
});
})();