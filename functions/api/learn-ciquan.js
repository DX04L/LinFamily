// 快樂小學堂｜圈詞練習出題：登入＋名單驗證後，請 Gemini 為「老師／家長輸入的詞」各出一題填空與兩層提示。
// 不計分、不改星星愛心；AI 失敗時前端略過該詞。金鑰只放 Cloudflare 環境變數 GEMINI_API_KEY。
import { callAI, isAIConfigured } from '../_lib/ai-gateway.js';
import { verifyFirebaseToken } from '../_lib/health-auth.js';
const FB_PROJECT='linfamily-31cb6';
const FB_KEY='AIzaSyBPcURIjgwtEVi_nTaZT569e_nwJb4IsUs';
const SUPER=/*@identity superusers:lf*/['darren710404@gmail.com', 'darren.lin@twclc.org', 'henrylin710404@gmail.com']/*@end*/;
const MODELS=['gemini-2.5-flash','gemini-3.5-flash-lite','gemini-3.5-flash'];
const json=(b,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
const docUrl=(c,e)=>'https://firestore.googleapis.com/v1/projects/'+FB_PROJECT+'/databases/(default)/documents/'+c+'/'+encodeURIComponent(e);
const CJK=/^[㐀-鿿]{1,8}$/;
// 只收合格的題：句子恰有一個 []、詞本身沒有直接出現在解釋與線索裡（出題不能洩漏答案）
export function cleanItems(words,items){
  const out=[];
  for(const w of words){
    const it=(Array.isArray(items)?items:[]).find(x=>x&&x.w===w);if(!it)continue;
    const sent=String(it.sent??'').trim().slice(0,80),mean=String(it.mean??'').trim().slice(0,80),h2=String(it.h2??'').trim().slice(0,80);
    if((sent.match(/\[\]/g)||[]).length!==1||sent.replace('[]','').includes(w)||!mean||!h2)continue;
    const mask=s=>s.split(w).join('○'.repeat(w.length));
    const z=String(it.zy??'').trim().replace(/\s+/g,' ').slice(0,60);
    out.push({w,sent,mean:mask(mean),h2:mask(h2),...(/^[ㄅ-ㄩ˙ˊˇˋˉ ]+$/.test(z)?{zy:z}:{})});
  }
  return out;
}
export async function onRequestPost({request,env}){
  try{
    // Support the direct LF site and the legacy /lf/ proxy without trusting an email supplied by the client.
    if(Number(request.headers.get('Content-Length')||0)>12500)return json({ok:false},413);
    const raw=await request.text();if(raw.length>12500)return json({ok:false},413);
    let p;try{p=JSON.parse(raw);}catch{return json({ok:false},400);}
    if(!p||typeof p!=='object'||Array.isArray(p))return json({ok:false},400);
    const header=request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
    const token=header||(typeof p.idToken==='string'?p.idToken:'');
    if(!token||token.length>8192)return json({ok:false,error:'invalid_token'},401);
    if(JSON.stringify({lesson:p.lesson,words:p.words}).length>4000)return json({ok:false},413);
    // Keep the explicit account lookup (including disabled-account checks) whenever it works.
    const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+FB_KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token})});
    let email,uid,claims;
    if(r.ok){
      const user=(await r.json()).users?.[0];email=user?.email?.toLowerCase();uid=user?.localId;
      if(!email||user.emailVerified!==true||user.disabled===true)return json({ok:false,error:'account_denied'},403);
    }else{
      const err=await r.json().catch(()=>({}));
      const reasons=(err.error?.details||[]).map(d=>d?.reason);
      // A restricted browser key is a server configuration error, not a denied user.
      // Use the same signed Firebase ID-token verifier as LF's existing Health API,
      // then require a live membership document; never fall back for rejected accounts/tokens.
      if(r.status!==403||!reasons.some(v=>v==='API_KEY_HTTP_REFERRER_BLOCKED'||v==='API_KEY_SERVICE_BLOCKED')){
        return json({ok:false,error:r.status>=500?'auth_unavailable':r.status===400||r.status===401?'invalid_token':'auth_lookup_denied'},r.status>=500?503:r.status===400||r.status===401?401:403);
      }
      try{claims=await verifyFirebaseToken(token);}catch{return json({ok:false,error:'auth_unavailable'},503);}
      if(!claims)return json({ok:false,error:'invalid_token'},401);
      email=typeof claims.email==='string'?claims.email.toLowerCase():'';uid=claims.sub;
      if(!email||claims.email_verified!==true)return json({ok:false,error:'account_denied'},403);
      // Superusers retain the existing stricter account lookup requirement on this fallback.
      if(SUPER.includes(email))return json({ok:false,error:'auth_unavailable'},503);
    }
    if(!SUPER.includes(email)){
      let ok=false,denied=false,unavailable=false;
      for(const c of ['school_users','admin_users']){
        const a=await fetch(docUrl(c,email),{headers:{Authorization:'Bearer '+token}});
        if(a.status===401)return json({ok:false,error:'invalid_token'},401);
        if(a.status===403){denied=true;continue;}
        if(a.status===404)continue;
        if(!a.ok){unavailable=true;continue;}
        const fields=(await a.json()).fields;
        if(!fields||fields.active?.booleanValue===false)continue;
        if(claims&&fields.forceLogoutAt&&!(claims.auth_time*1000>=Date.parse(fields.forceLogoutAt.timestampValue)))continue;
        ok=true;break;
      }
      if(!ok)return unavailable?json({ok:false,error:'auth_unavailable'},503):json({ok:false,error:denied?'member_lookup_denied':'not_member'},403);
    }
    if(!isAIConfigured(env))return json({ok:false,error:'not_configured'},503);
    if(env.LEARN_COACH_LIMITER){const hit=await env.LEARN_COACH_LIMITER.limit({key:uid||email});if(!hit.success)return json({ok:false},429);}
    const words=[...new Set((Array.isArray(p.words)?p.words:[]).map(x=>String(x).trim()).filter(x=>CJK.test(x)))].slice(0,30);
    if(!words.length)return json({ok:false},400);
    const sys='你是台灣國小三年級的國語老師，幫小朋友出「圈詞」填空練習。小朋友會把答案寫在紙上，所以題目要讓他能想出那個詞。輸入是詞語清單，請每個詞各出一題，只輸出 JSON：{"items":[{"w":"詞語原樣","sent":"一個適合三年級、生活化的短句，詞語的位置換成 [] （恰好一個 []，句中不可再出現該詞）","mean":"用小朋友聽得懂的話解釋詞義，不可含該詞本身","h2":"第二層線索：例如近義詞、情境、這個詞的某個字的部首或結構，但不可直接說出整個詞","zy":"這個詞每個字的注音符號，字與字之間空一格，輕聲用 ˙ 放在前面，例如 ㄧ ㄕㄥ"}]}。用繁體中文（台灣用語）。不要出現個資或不適合兒童的內容。';
    const ai=await callAI(env,{task:'learn-ciquan',system:sys,user:JSON.stringify({lesson:String(p.lesson||'').slice(0,8),words}),json:true,temperature:.5,maxOutputTokens:3000,timeoutMs:20000,models:MODELS,
      accept:t=>{const items=cleanItems(words,JSON.parse(t).items);return items.length?items:null;}});
    if(ai.ok)return json({ok:true,items:ai.value,missing:words.filter(w=>!ai.value.some(i=>i.w===w))});
    return json({ok:false,error:'unavailable',why:ai.why==='not_configured'?'service':ai.why},502);
  }catch{return json({ok:false},502);}
}
