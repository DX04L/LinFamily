// Parent challenge: server-held secret, per-student PIN, fail closed.
const project='linfamily-31cb6';
const url=(c,id)=>'https://firestore.googleapis.com/v1/projects/'+project+'/databases/(default)/documents/'+c+'/'+encodeURIComponent(id);
const json=(b,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
const enc=new TextEncoder();
const emailOf=s=>String(s||'').trim().toLowerCase();
const validEmail=s=>s.length<=254&&/^[^\s/@]+@[^\s/@]+\.[^\s/@]+$/.test(s);
async function mac(secret,email,pin,salt){
 const k=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return hex(await crypto.subtle.sign('HMAC',k,enc.encode('school-challenge-v1:'+email+':'+salt+':'+pin)));
}
function equal(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;}
export async function onRequestPost({request,env}){
 const token=request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
 if(!token||token.length>8192)return json({ok:false,error:'login'},401);
 if(!env.LEARN_CHALLENGE_SECRET||env.LEARN_CHALLENGE_SECRET.length<32||!env.LEARN_CHALLENGE_LIMITER)return json({ok:false,error:'service_not_configured'},503);
 try{
  const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
  const lookup=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=AIzaSyBPcURIjgwtEVi_nTaZT569e_nwJb4IsUs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token})});
  if(!lookup.ok)return json({ok:false,error:'login'},401);
  const user=(await lookup.json()).users?.[0],email=emailOf(user?.email);
  if(!validEmail(email)||!user.emailVerified||user.disabled)return json({ok:false,error:'login'},403);
  const raw=await request.text();if(raw.length>2048)return json({ok:false,error:'invalid'},400);
  let p;try{p=JSON.parse(raw);}catch{return json({ok:false,error:'invalid'},400);}
  if(!p||!['verify','set'].includes(p.action)||!/^\d{6}$/.test(p.pin||''))return json({ok:false,error:'invalid'},400);
  const student=p.action==='verify'?email:emailOf(p.student);
  if(!validEmail(student))return json({ok:false,error:'invalid'},400);
  const limited=await env.LEARN_CHALLENGE_LIMITER.limit({key:'school-pin:'+email});
  if(!limited.success)return json({ok:false,error:'rate_limited'},429);
  const doc=url('school_challenge_pins',student),read=await fetch(doc,{headers});
  if(!read.ok&&read.status!==404)return json({ok:false,error:'permission_or_service'},read.status===403?403:503);
  const existing=read.ok?(await read.json()).fields||{}:{};
  if(p.action==='verify'){
   if(!read.ok)return json({ok:false,error:'not_set'},404);
   const expected=existing.verifier?.stringValue,salt=existing.salt?.stringValue;
   if(!salt||!expected)return json({ok:false,error:'not_set'},404);
   return equal(await mac(env.LEARN_CHALLENGE_SECRET,student,p.pin,salt),expected)?json({ok:true}):json({ok:false,error:'wrong_pin'},403);
  }
  const guardian=p.guardian===undefined?existing.guardian?.stringValue||'':emailOf(p.guardian);
  if(guardian&&!validEmail(guardian))return json({ok:false,error:'invalid'},400);
  const salt=hex(crypto.getRandomValues(new Uint8Array(16)));
  const verifier=await mac(env.LEARN_CHALLENGE_SECRET,student,p.pin,salt);
  // Firestore enforces admin assignment / assigned guardian-only edits.
  const saved=await fetch(doc,{method:'PATCH',headers,body:JSON.stringify({fields:{guardian:{stringValue:guardian},salt:{stringValue:salt},verifier:{stringValue:verifier}}})});
  if(!saved.ok)return json({ok:false,error:'permission_or_service'},saved.status===403?403:503);
  return json({ok:true});
 }catch{return json({ok:false,error:'unavailable'},503);}
}
