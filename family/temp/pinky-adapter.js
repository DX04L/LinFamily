// LF-specific fixed glossary and authorized API bridge. Shared engine contains no LF content or auth.
document.addEventListener('DOMContentLoaded',()=>{
const words={"伯利恆":"耶穌出生的小城。","野地":"城外空曠的地方。","牧羊的人":"照顧羊、保護羊的人。","按著更次":"大家輪流在不同的時間看守羊群。","主的使者":"神派來傳達消息的天使。","主的榮光":"神的榮耀像明亮的光一樣顯現。","甚懼怕":"非常害怕。","懼怕":"害怕。","大喜的信息":"讓人非常開心的好消息。","萬民":"全世界所有的人。","大衛的城":"伯利恆是大衛王的故鄉。神應許救主會從大衛的家族出生。","救主":"耶穌來拯救我們脫離罪，帶我們回到神身邊。","主基督":"耶穌是我們的主，也是神應許的救主。","嬰孩":"剛出生不久的小寶寶。","臥在":"躺在。","馬槽":"放飼料給動物吃的槽子。","記號":"幫助牧羊人認出耶穌的線索。","一大隊天兵":"許許多多的天使，像一支天上的大軍。","讚美":"告訴神，祂有多麼美好。","至高之處":"這裡指天上，神掌管一切的地方。","榮耀歸與　神":"把一切的讚美和尊榮都獻給神。","平安":"不只是沒有危險，更是因為神與我們同在而安心。","所喜悅的人":"蒙神喜愛的人。","升天":"回到天上。","所成的事":"已經發生的事情。","所指示":"神所告訴他們的事。","急忙":"很快地趕去。","尋見":"找到了。","馬利亞":"耶穌的媽媽。","約瑟":"在地上和馬利亞一起照顧、養育耶穌的人。","找到道路":"相信並跟隨耶穌，讓祂帶領我們走正確的路。","郊外":"城外空曠的地方。","牧人":"照顧羊、保護羊的人。","主的一位使者":"神派來傳達消息的天使。","非常害怕":"非常害怕。","不要怕":"不用害怕，神與我們同在。","看哪":"請注意看、仔細聽。","榮耀歸與神":"把一切的讚美和尊榮都獻給神。","成就":"事情已經完成了。","找到了道路":"相信並跟隨耶穌，讓祂帶領我們走正確的路。"};
const lookup=word=>Object.hasOwn(words,word)?words[word]:null;
const prefix=location.pathname.startsWith('/lf/')?'/lf':'';
let auth=null,authReady=Promise.resolve();
try{if(window.firebase){if(!firebase.apps.length)firebase.initializeApp({apiKey:'AIzaSyBPcURIjgwtEVi_nTaZT569e_nwJb4IsUs',authDomain:'linfamily-31cb6.firebaseapp.com',projectId:'linfamily-31cb6',appId:'1:299667187224:web:8df32264698caad761c56d'});auth=firebase.auth();authReady=new Promise(resolve=>{const unsub=auth.onAuthStateChanged(()=>{resolve();unsub()},resolve);setTimeout(resolve,3500)})}}catch(e){}
const errors={missing_token:'登入憑證未送達，請重新登入。',invalid_token:'登入已過期，請重新登入。',email_unverified:'請使用已驗證的 Google 帳號。',not_member:'此帳號未列入 LF 家人名單或已停用。',member_lookup_denied:'無法讀取 LF 家人權限。',auth_unavailable:'登入驗證暫時無法連線。',not_configured:'AI 金鑰尚未設定。',rate_limit:'請稍後再試。'};
async function api(payload,{signal,retry=false}={}){
 await authReady;if(signal?.aborted)throw new DOMException('Aborted','AbortError');
 if(!auth?.currentUser){const e=Error('請先登入 LF 帳號。');e.status=401;throw e}
 const id=await auth.currentUser.getIdToken(retry);
 const res=await fetch(prefix+'/api/scripture-explain',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+id},body:JSON.stringify({...payload,readingLanguage:document.documentElement.dataset.readingLang||'zh',idToken:id}),signal});
 const data=await res.json();if(!res.ok||!data.ok){const e=Error(errors[data.error]||'AI 暫時無法回答，請再試一次。');e.status=res.status;throw e}return data;
}
const reading=document.getElementById('readingContent');
const helper=PinkyLAssistant.mount({role:'小老師',selectionRoot:reading,lookup,fixedLabel:'經文小字典 · 可以繼續追問',request:api,
 transcribe:async(blob,{mime,signal})=>{const audio=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=reject;r.readAsDataURL(blob)});return api({mode:'transcribe',audio,mime},{signal})},
 ttsUrl:(text,lang)=>prefix+'/api/tts?q='+encodeURIComponent(text)+'&lang='+encodeURIComponent(lang),
 signIn:async()=>{if(!auth)throw Error('登入元件無法載入');const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});await auth.signInWithPopup(p)},
 createFace:window.CLCAssist?.createFace?(opts)=>CLCAssist.createFace(opts):undefined,
 avatarUrl:'https://clc-dx04.pages.dev/shared/widgets/assist/pinky-l.webp?v=1',
 beforeAudio:()=>document.getElementById('readStop').click(),
 onExternalAudio:fn=>document.getElementById('readPlay').addEventListener('click',fn),
 preferenceKey:'lf-helper-auto'});
document.addEventListener('scripture-language-change',()=>{helper.close();helper.stopAudio()});
// The stage text lives outside the selection root; study tools stay in the study tabs.
let introChecked=false;
function maybeIntro(){if(introChecked||document.documentElement.dataset.readingLang==='show2')return;introChecked=true;PinkyLIntro.show({app:'scripture-christmas',version:'20261206-1',role:'小老師',avatarUrl:'https://clc-dx04.pages.dev/shared/widgets/assist/pinky-l.webp?v=1'});}
document.addEventListener('scripture-language-change',maybeIntro);
maybeIntro();
reading.addEventListener('click',e=>{const t=e.target.closest('.gloss');if(t&&!String(getSelection()).trim())helper.open(t.dataset.word,lookup(t.dataset.word))});
reading.addEventListener('keydown',e=>{const t=e.target.closest('.gloss');if(t&&['Enter',' '].includes(e.key)){e.preventDefault();helper.open(t.dataset.word,lookup(t.dataset.word))}});
});
