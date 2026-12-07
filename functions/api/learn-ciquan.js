// 快樂小學堂｜圈詞練習出題：登入＋名單驗證後，請 Gemini 為「老師／家長輸入的詞」各出一題填空與兩層提示。
// 不計分、不改星星愛心；AI 失敗時前端略過該詞。金鑰只放 Cloudflare 環境變數 GEMINI_API_KEY。
const FB_PROJECT='linfamily-31cb6';
const FB_KEY='AIzaSyBPcURIjgwtEVi_nTaZT569e_nwJb4IsUs';
const SUPER=['darren710404@gmail.com','darren.lin@twclc.org'];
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
    out.push({w,sent,mean:mask(mean),h2:mask(h2)});
  }
  return out;
}
export async function onRequestPost({request,env}){
  const token=request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if(!token||token.length>8192)return json({ok:false},401);
  try{
    const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+FB_KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token})});
    if(!r.ok)return json({ok:false},403);
    const user=(await r.json()).users?.[0],email=user?.email?.toLowerCase();
    if(!email||user.emailVerified!==true||user.disabled===true)return json({ok:false},403);
    if(!SUPER.includes(email)){
      let ok=false;
      for(const c of ['school_users','admin_users']){
        const a=await fetch(docUrl(c,email),{headers:{Authorization:'Bearer '+token}});
        if(a.ok&&(await a.json()).fields?.active?.booleanValue!==false){ok=true;break;}
      }
      if(!ok)return json({ok:false},403);
    }
    if(!env.GEMINI_API_KEY)return json({ok:false,error:'not_configured'},503);
    if(env.LEARN_COACH_LIMITER){const hit=await env.LEARN_COACH_LIMITER.limit({key:user.localId||email});if(!hit.success)return json({ok:false},429);}
    const raw=await request.text();if(raw.length>4000)return json({ok:false},413);
    let p;try{p=JSON.parse(raw);}catch{return json({ok:false},400);}
    const words=[...new Set((Array.isArray(p.words)?p.words:[]).map(x=>String(x).trim()).filter(x=>CJK.test(x)))].slice(0,30);
    if(!words.length)return json({ok:false},400);
    const sys='你是台灣國小三年級的國語老師，幫小朋友出「圈詞」填空練習。小朋友會把答案寫在紙上，所以題目要讓他能想出那個詞。輸入是詞語清單，請每個詞各出一題，只輸出 JSON：{"items":[{"w":"詞語原樣","sent":"一個適合三年級、生活化的短句，詞語的位置換成 [] （恰好一個 []，句中不可再出現該詞）","mean":"用小朋友聽得懂的話解釋詞義，不可含該詞本身","h2":"第二層線索：例如近義詞、情境、這個詞的某個字的部首或結構，但不可直接說出整個詞"}]}。用繁體中文（台灣用語）。不要出現個資或不適合兒童的內容。';
    const body=JSON.stringify({systemInstruction:{parts:[{text:sys}]},contents:[{role:'user',parts:[{text:JSON.stringify({lesson:String(p.lesson||'').slice(0,8),words})}]}],generationConfig:{temperature:.5,maxOutputTokens:3000,responseMimeType:'application/json'}});
    let why='unknown';
    for(const model of MODELS){
      try{
        const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),20000);
        let rr;try{rr=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':env.GEMINI_API_KEY},body,signal:ac.signal});}finally{clearTimeout(timer);}
        if(!rr.ok){why=rr.status===429?'quota':[400,401,403].includes(rr.status)?'key':rr.status===404?'model':'service';continue;}
        const j=await rr.json(),txt=(j.candidates?.[0]?.content?.parts||[]).filter(x=>!x.thought).map(x=>x.text||'').join('');
        const items=cleanItems(words,JSON.parse(txt).items);
        if(items.length)return json({ok:true,items,missing:words.filter(w=>!items.some(i=>i.w===w))});
        why='bad_output';
      }catch(e){why=e&&e.name==='AbortError'?'timeout':(why==='unknown'?'bad_output':why);}
    }
    return json({ok:false,error:'unavailable',why},502);
  }catch{return json({ok:false},502);}
}
