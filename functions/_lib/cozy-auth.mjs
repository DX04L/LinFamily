// Cozy-only auth broker. Firebase credentials never leave LF's trusted backend.
import identityModule from '../../shared/auth/identity.v1.js';

export const LF = 'https://linfamily.pages.dev';
export const COZY = 'https://cozy-reader.darren710404.workers.dev';
const PROJECT = 'linfamily-31cb6';
const DB = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/';
const KEYS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const SUPER = /*@identity superusers:lf*/['darren710404@gmail.com', 'darren.lin@twclc.org', 'henrylin710404@gmail.com']/*@end*/;
const text = new TextEncoder();
const decoder = new TextDecoder();
const b64 = a => btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const nonce = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const hash = async s => b64(new Uint8Array(await crypto.subtle.digest('SHA-256', text.encode(s))));
const keyPattern = /^[A-Za-z0-9_-]{43}$/;
const now = () => Math.floor(Date.now() / 1000);
const error = (status, code) => Object.assign(new Error(code), { status, code });
const fail = (status, code) => { throw error(status, code); };
const JSON_HEADERS = {'Content-Type':'application/json','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};

async function encryptionKey(env) {
  if (!env || env.COZY_AUTH_ENABLED !== 'true' || !keyPattern.test(env.COZY_AUTH_KEY || '')) fail(503,'not_configured');
  const key = unb64(env.COZY_AUTH_KEY);
  if (key.length !== 32) fail(503,'not_configured');
  return crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt','decrypt']);
}

async function seal(key, type, payload) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:text.encode('cozy-auth-v1:'+type)},key,text.encode(JSON.stringify(payload)));
  return b64(iv)+'.'+b64(new Uint8Array(data));
}
async function unseal(key, type, value) {
  try {
    if (typeof value !== 'string' || value.length > 16000 || !/^[\w-]+\.[\w-]+$/.test(value)) throw Error();
    const [iv, data] = value.split('.').map(unb64);
    if(iv.length!==12) throw Error();
    const result = await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:text.encode('cozy-auth-v1:'+type)},key,data);
    const x = JSON.parse(decoder.decode(result));
    if(x.aud !== COZY || !Number.isInteger(x.exp) || x.exp <= now()) throw Error();
    return x;
  } catch { fail(401, 'invalid_or_expired'); }
}

export function createFirebaseVerifier(fetcher=fetch) {
  let keys, expires = 0;
  return async token => {
    if(typeof token !== 'string' || token.length>8192 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) fail(401,'invalid_token');
    const parts = token.split('.');
    let h, c;
    try { h=JSON.parse(decoder.decode(unb64(parts[0])));c=JSON.parse(decoder.decode(unb64(parts[1]))); } catch { fail(401,'invalid_token'); }
    const t=now();
    if(h?.alg!=='RS256'||typeof h.kid!=='string'||c?.iss!=='https://securetoken.google.com/'+PROJECT||c.aud!==PROJECT||
      typeof c.sub!=='string'||!c.sub||c.sub.length>128||!Number.isInteger(c.exp)||c.exp<=t||
      !Number.isInteger(c.iat)||c.iat>t+60||!Number.isInteger(c.auth_time)||c.auth_time>t+60||
      c.email_verified!==true||typeof c.email!=='string'||c.firebase?.sign_in_provider!=='google.com') fail(401,'invalid_token');
    if(!keys || expires<=Date.now() || !keys.some(k=>k.kid===h.kid)){
      const res=await fetcher(KEYS,{redirect:'error'});
      if(!res.ok) fail(503,'keys_unavailable');
      keys=(await res.json()).keys;
      if(!Array.isArray(keys)) fail(503,'keys_unavailable');
      expires=Date.now()+Math.min(3600,Number(res.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1]||300))*1000;
    }
    const jwk=keys.find(k=>k.kid===h.kid&&k.kty==='RSA');
    if(!jwk) fail(401,'invalid_token');
    const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,unb64(parts[2]),text.encode(parts[0]+'.'+parts[1]))) fail(401,'invalid_token');
    return {uid:c.sub,email:c.email.toLowerCase(),name:typeof c.name==='string'?[...c.name].slice(0,50).join(''):'',exp:c.exp};
  };
}

export function createFirestore(fetcher=fetch) {
  async function request(token,path,method='GET',body,query=''){
    const res=await fetcher(DB+path+query,{method,redirect:'error',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
    return res;
  }
  return {
    // Firestore rules decide who may sign in (open switch, blocked accounts).
    async recordLogin(token,u){
      const r=await request(token,'cozy_reader_users/'+encodeURIComponent(u.uid),'PATCH',{fields:{
        email:{stringValue:u.email},name:{stringValue:u.name},lastLoginAt:{timestampValue:new Date().toISOString()}
      }},'?updateMask.fieldPaths=email&updateMask.fieldPaths=name&updateMask.fieldPaths=lastLoginAt');
      if(!r.ok) fail(r.status===403?403:503,r.status===403?'not_authorized':'access_unavailable');
    },
    async entryCurrent(token, uid, entry, issuedAt){
      if(!entry) return;
      const r=await request(token,'cozy_reader_revocations/'+encodeURIComponent(uid)+'/entries/'+entry);
      if(r.status===404) return;
      if(!r.ok) fail(r.status===403?401:503,'entry_unavailable');
      if(Date.parse((await r.json()).fields?.revokedAt?.timestampValue)>=issuedAt) fail(401,'entry_revoked');
    },
    async revokeEntry(token,uid,entry){
      const r=await request(token,'cozy_reader_revocations/'+encodeURIComponent(uid)+'/entries/'+entry,'PATCH',{
        fields:{revokedAt:{timestampValue:new Date().toISOString()}}
      });
      if(!r.ok) fail(r.status===403?403:503,'entry_unavailable');
    },
    async consume(token, id, uid, expiresAt){
      const r=await request(token,'cozy_reader_sessions/'+id,'PATCH',{fields:{
        uid:{stringValue:uid},expiresAt:{timestampValue:new Date(expiresAt*1000).toISOString()},revoked:{booleanValue:false}
      }},'?currentDocument.exists=false');
      if(r.status===409||r.status===412||r.status===400) fail(401,'grant_used_or_denied');
      if(!r.ok) fail(r.status===403?403:503,'session_store_unavailable');
    },
    async current(token,id,uid){
      const r=await request(token,'cozy_reader_sessions/'+id);
      if(!r.ok) fail(r.status===403||r.status===404?401:503,'session_unavailable');
      const x=(await r.json()).fields;
      if(x?.uid?.stringValue!==uid||x.revoked?.booleanValue!==false||!(Date.parse(x.expiresAt?.timestampValue)>Date.now())) fail(401,'session_revoked');
    },
    async revoke(token,id){
      const r=await request(token,'cozy_reader_sessions/'+id,'PATCH',{fields:{revoked:{booleanValue:true}}},'?updateMask.fieldPaths=revoked&currentDocument.exists=true');
      if(!r.ok) fail(r.status===403?403:503,'session_store_unavailable');
    }
  };
}

export function createCozyAuth({verify=createFirebaseVerifier(),store=createFirestore()}={}){
  async function authorize(token){
    const user=await verify(token);
    // Owner logins share one canonical person; everyone else is their own.
    const person=identityModule.create({[user.uid]:{email:user.email}},{},SUPER).key(user.uid);
    return {...user,person};
  }
  const response = (data,status,origin) => Response.json(data,{status,headers:{...JSON_HEADERS,...(origin===COZY?{'Access-Control-Allow-Origin':COZY,'Vary':'Origin'}:{})}});
  return async (request,env) => {
    const origin=request.headers.get('origin');
    if(origin!==LF&&origin!==COZY) return response({error:'origin_denied'},403);
    if(request.method==='OPTIONS'&&origin===COZY) return new Response(null,{status:204,headers:{...JSON_HEADERS,'Access-Control-Allow-Origin':COZY,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'300','Vary':'Origin'}});
    if(request.method!=='POST'||!request.headers.get('content-type')?.startsWith('application/json')) return response({error:'method'},405,origin);
    try{
      const key=await encryptionKey(env);
      if(Number(request.headers.get('content-length'))>24000) fail(413,'too_large');
      if(!request.body) fail(400,'invalid_body');
      const reader=request.body.getReader(), buf=new Uint8Array(24000);
      let length=0;
      try{for(;;){const {done,value}=await reader.read();if(done)break;if(length+value.length>buf.length){await reader.cancel();fail(413,'too_large')}buf.set(value,length);length+=value.length;}}finally{reader.releaseLock()}
      const raw=decoder.decode(buf.subarray(0,length));
      let body;try{body=JSON.parse(raw)}catch{fail(400,'invalid_body')}
      if(!body||typeof body!=='object') fail(400,'invalid_body');
      if(body.op==='issue'&&origin===LF){
        if(!keyPattern.test(body.challenge||'')) fail(400,'invalid_challenge');
        const u=await authorize(body.token);
        if(body.entry!==null && !keyPattern.test(body.entry||'')) fail(400,'invalid_entry');
        await store.recordLogin(body.token,u);
        const id=nonce(), issuedAt=Date.now();
        const code=await seal(key,'grant',{id,challenge:body.challenge,token:body.token,entry:body.entry,issuedAt,aud:COZY,exp:Math.min(now()+90,u.exp)});
        return response({code},200,origin);
      }
      if(body.op==='revoke-entry'&&origin===LF){
        if(!keyPattern.test(body.entry||'')) fail(400,'invalid_entry');
        const u=await authorize(body.token);
        await store.revokeEntry(body.token,u.uid,body.entry);
        return response({ok:true},200,origin);
      }
      if(body.op==='redeem'&&origin===COZY){
        if(!keyPattern.test(body.verifier||'')) fail(400,'invalid_verifier');
        const g=await unseal(key,'grant',body.code);
        if(g.challenge!==await hash(body.verifier)) fail(401,'invalid_verifier');
        const u=await authorize(g.token);
        await store.entryCurrent(g.token,u.uid,g.entry,g.issuedAt);
        const exp=Math.min(u.exp,now()+1740);
        await store.consume(g.token,g.id,u.uid,exp);
        const session=await seal(key,'session',{id:g.id,token:g.token,entry:g.entry,issuedAt:g.issuedAt,aud:COZY,exp,uid:u.uid});
        return response({session,person:u.person,expiresAt:exp},200,origin);
      }
      if((body.op==='session'||body.op==='logout')&&origin===COZY){
        const s=await unseal(key,'session',body.session);
        const u=await authorize(s.token);
        if(u.uid!==s.uid) fail(401,'session_invalid');
        await store.current(s.token,s.id,u.uid);
        await store.entryCurrent(s.token,u.uid,s.entry,s.issuedAt);
        if(body.op==='logout'){await store.revoke(s.token,s.id);return response({ok:true},200,origin)}
        return response({person:u.person,expiresAt:s.exp},200,origin);
      }
      fail(403,'operation_denied');
    }catch(e){return response({error:e.code||'auth_unavailable'},e.status||503,origin)}
  };
}
