// consult() sends one message only. coachAI() sends what its caller built from aiContext().
const firebaseCDN='https://www.gstatic.com/firebasejs/10.8.0/';
function script(src) {
  return new Promise((resolve,reject)=>{
    const s=document.createElement('script'); s.src=src;s.onload=resolve;
    s.onerror=()=>reject(new Error('載入服務失敗，請確認網路連線。'));
    document.head.append(s);
  });
}
function hostAuth() {
  try {
    if (window.top!==window && top.firebase?.apps?.length && top.firebase.app().options.projectId===lfFirebaseConfig.projectId)
      return top.firebase.auth();
  } catch {}
}
export function listenHost(lock) {
  const auth=hostAuth();
  let uid=auth?.currentUser?.uid;
  auth?.onAuthStateChanged(user=>{
    if (uid && user?.uid!==uid) lock();
    uid=user?.uid;
  });
}
export async function userForAI() {
  let auth=hostAuth();
  if (!auth) {
    if(!/^(?:linfamily|clc-dx04)\.pages\.dev$/.test(location.hostname))
      throw new Error('此預覽未連接會員 AI。請用本機估算或食物標示，照片未送出。');
    if(!window.firebase) await script(firebaseCDN+'firebase-app-compat.js');
    if(!window.firebase.auth) await script(firebaseCDN+'firebase-auth-compat.js');
    if (!window.firebase.apps.length) window.firebase.initializeApp(lfFirebaseConfig);
    auth=window.firebase.auth();
    if(!auth.currentUser) await new Promise(resolve=>{
      const off=auth.onAuthStateChanged(()=>{off();resolve();},resolve);
    });
  }
  if (!auth.currentUser) throw new Error('請先到 LinFamily 登入，再從 App 櫃開啟。仍可使用本機記錄。');
  const current=auth.currentUser;
  if (!window.healthAuthWatcher) {
    window.healthAuthWatcher=auth.onAuthStateChanged(user=>{
      if(user?.uid!==current.uid)location.reload();
    });
  }
  return current;
}
export async function consult(kind,text,signal) {
  const member=await userForAI();
  const token=await member.getIdToken();
  const res=await fetch('../api/health',{method:'POST',cache:'no-store',redirect:'error',signal,
    headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},
    body:JSON.stringify({kind,consent:true,text})});
  const r=await res.json().catch(()=>({}));
  if (!res.ok||!r.ok) {
    const errors={401:'請回到 LinFamily 重新登入。',403:'此服務僅限已授權的 LinFamily 會員。',413:'照片過大，請換一張照片。',429:'已達本次使用上限，請稍後再試。'};
    throw new Error(errors[res.status]||'AI 服務暫時無法使用。可以改用文字估算或手動輸入標示。');
  }
  return r;
}
// Coach and report import. Sends only what the caller built, never the account's name or email.
export async function coachAI(payload,signal) {
  const member=await userForAI(),token=await member.getIdToken();
  const res=await fetch('../api/health-coach',{method:'POST',cache:'no-store',redirect:'error',signal,
    headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({...payload,consent:true})});
  const r=await res.json().catch(()=>({}));
  if(!res.ok||!r.ok) {
    const errors={401:'登入已過期，請重新登入。',403:'此服務僅限 LinFamily 會員。',413:'內容或檔案太大。',429:'問得有點快，請等一分鐘再試。'};
    throw new Error(errors[res.status]||(r.why==='not_configured'?'尚未設定 AI 金鑰。':r.why==='quota'?'AI 今日額度已用完，請稍後再試。':'AI 暫時無法回覆，請再試一次。'));
  }
  return r;
}
// Keep the whole plate visible.
export async function photo(file) {
  if(!file?.type.startsWith('image/')||file.size>12582912)throw new Error('請選擇 12 MB 以內的餐點照片。');
  const img=new Image(),url=URL.createObjectURL(file);
  try {
    img.src=url;await img.decode();
    const scale=Math.min(1,1024/Math.max(img.naturalWidth,img.naturalHeight));
    const c=document.createElement('canvas');
    c.width=Math.round(img.naturalWidth*scale);c.height=Math.round(img.naturalHeight*scale);
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    const encoded=c.toDataURL('image/jpeg',.81);
    if(!encoded.startsWith('data:image/jpeg;')||encoded.length>1600000) throw Error();
    return encoded;
  }catch{throw new Error('無法讀取這張照片，請試用較小的 JPEG 或 PNG 檔。');}
  finally{URL.revokeObjectURL(url);}
}
// Must run inside the tap itself, or the browser refuses to open the camera.
export function pickPhoto(camera,done,fail) {
  const input=document.createElement('input');
  input.type='file';input.accept='image/*';if(camera)input.setAttribute('capture','environment');
  input.hidden=true;(document.querySelector('dialog[open]')||document.body).append(input);
  input.oncancel=()=>input.remove();
  input.onchange=async()=>{input.remove();try{if(input.files[0])await done(await photo(input.files[0]));}catch(e){fail(e);}};
  input.click();
}
// A small square for recognising the meal later. The full photo is never stored.
export async function thumbnail(src,size=112) {
  const img=new Image();img.src=src;await img.decode();
  const side=Math.min(img.naturalWidth,img.naturalHeight),c=document.createElement('canvas');
  c.width=c.height=size;
  c.getContext('2d').drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,size,size);
  return c.toDataURL('image/jpeg',.6);
}
export function listen(input,finish,fail) {
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Speech) {fail('此瀏覽器不支援語音，請用鍵盤聽寫或文字輸入。');return;}
  const mic=new Speech();mic.lang='zh-TW';mic.interimResults=true;
  mic.onresult=e=>{
    if (!input.isConnected) return;
    input.value=(input.defaultValue+e.results[0][0].transcript).slice(0,500);
    input.dispatchEvent(new Event('input'));
  };
  mic.onerror=()=>fail('無法辨識或未取得權限。請確認草稿，或改用鍵盤聽寫。');
  mic.onend=finish;input.defaultValue=input.value;mic.start();
  return ()=>{mic.onresult=mic.onend=mic.onerror=null;mic.abort();};
}
