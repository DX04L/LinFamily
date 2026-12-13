// Dedicated private font library. The LF Firebase token is verified on every request.
const SUPER=new Set(['darren710404@gmail.com','darren.lin@twclc.org']);
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store'}});
const fail=(message,status=400)=>json({error:message},status);
// Adapted from the existing Brain Dump verifier; no runtime dependency on Brain Dump.
const projects={lf:'linfamily-31cb6',dx:'clc-dx04'};
let keyCache=null;
const authError=code=>Object.assign(new Error(code),{qdAuth:code});
const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),v=>v.charCodeAt(0));
async function signingKey(kid){
 for(let attempt=0;attempt<2;attempt++){
  if(!keyCache||keyCache.exp<=Date.now()||attempt){
   const r=await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
   if(!r.ok)throw Error('Signing keys unavailable');
   const data=await r.json();
   const age=Number(r.headers.get('Cache-Control')?.match(/max-age=(\d+)/)?.[1]||300);
   keyCache={keys:data.keys||[],exp:Date.now()+Math.min(age,3600)*1000};
  }
  const k=keyCache.keys.find(k=>k.kid===kid&&k.kty==='RSA');
  if(k)return crypto.subtle.importKey('jwk',k,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 }
 throw authError('UNKNOWN_SIGNING_KEY');
}
async function identify(req,env){
 const token=req.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
 const site='lf';
 if(!token||!Object.hasOwn(projects,site))return null;
 const project=projects[site], parts=token.split('.');
 if(parts.length!==3||token.length>16000||parts.some(s=>!/^[A-Za-z0-9_-]+$/.test(s)))throw authError('BAD_TOKEN');
 const [h,p,sig]=parts;
 let head,claims;
 try{head=JSON.parse(new TextDecoder().decode(decode(h)));claims=JSON.parse(new TextDecoder().decode(decode(p)));}catch(_){throw authError('BAD_TOKEN');}
 const now=Date.now()/1000;
 if(head.alg!=='RS256'||typeof head.kid!=='string'||claims.aud!==project||claims.iss!=='https://securetoken.google.com/'+project||typeof claims.sub!=='string'||!claims.sub||claims.sub.length>128||!Number.isFinite(claims.exp)||claims.exp<=now||!Number.isFinite(claims.iat)||claims.iat>now||!Number.isFinite(claims.auth_time)||claims.auth_time>now)throw authError('WRONG_TOKEN');
 const key=await signingKey(head.kid);
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(sig),new TextEncoder().encode(h+'.'+p)))throw authError('BAD_SIGNATURE');
 const email=typeof claims.email==='string'?claims.email.toLowerCase():'';
 if(!email||claims.email_verified!==true)throw authError('EMAIL_NOT_VERIFIED');
 // Existing fixed superuser policy. Like Brain Dump, signed ID tokens expire naturally;
 // this verifier does not query Firebase's immediate disabled/revoked-token status.
 if(SUPER.has(email))return {uid:claims.sub,superuser:true};
 if(site==='dx')throw authError('DX_ROLE_DENIED');
 const r=await fetch('https://firestore.googleapis.com/v1/projects/linfamily-31cb6/databases/(default)/documents/admin_users/'+encodeURIComponent(email),{headers:{Authorization:'Bearer '+token}});
 if(!r.ok)throw authError('LF_ROLE_LOOKUP_'+r.status);
 const f=(await r.json()).fields||{}, role=f.role?.stringValue;
 if(f.active?.booleanValue===false||!['admin','user','viewer'].includes(role))throw authError('LF_ROLE_DENIED');
 if(f.forceLogoutAt?.timestampValue&&claims.auth_time*1000<Date.parse(f.forceLogoutAt.timestampValue))throw authError('SESSION_REVOKED');
 return {uid:claims.sub,superuser:false};
}

const MAX=16*1024*1024, DEFAULT_QUOTA=1_000_000_000;
const idOK=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
const scopes={proof:135,moe:4808,extended:13000};
function publicRow(r){const {id,name,scope,created,size,hidden}=r;return {id,name,scope,created,size,hidden};}
function fontHeader(bytes){
 if(bytes.length<28)return false;
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(v.getUint32(0)!==0x00010000)return false;
 const n=v.getUint16(4);if(n<5||n>128||12+n*16>bytes.length)return false;
 const tables=new Set();
 for(let i=0;i<n;i++){const pos=12+i*16,tag=String.fromCharCode(...bytes.subarray(pos,pos+4)),off=v.getUint32(pos+8),len=v.getUint32(pos+12);if(tables.has(tag)||off>bytes.length||len>bytes.length-off)return false;tables.add(tag);}
 return ['cmap','head','maxp','glyf','loca','name','hmtx'].every(x=>tables.has(x));
}
async function readFont(req){
 if(Number(req.headers.get('Content-Length'))>MAX||!req.body)return null;
 const reader=req.body.getReader(),chunks=[];let n=0;
 for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>MAX){await reader.cancel();return null;}chunks.push(value);}
 const bytes=new Uint8Array(n);let off=0;for(const c of chunks){bytes.set(c,off);off+=c.length;}
 return fontHeader(bytes)?bytes:null;
}
export function createHandler(identifyUser=identify){
 return {async fetch(req,env){
  try{
   const user=await identifyUser(req,env);if(!user)return fail('登入必要',401);
   if(!env.FONT_LIBRARY)return fail('字型庫尚未配置',503);
   const h=new Headers(req.headers);h.delete('Authorization');h.delete('X-FS-Super');h.set('X-FS-Super',String(user.superuser===true));
   return env.FONT_LIBRARY.get(env.FONT_LIBRARY.idFromName('shared')).fetch(new Request(req,{headers:h}));
  }catch(e){return fail(e.qdAuth?'登入或權限不足':'字型庫暫不可用',e.qdAuth?401:503);}
 }};
}
export default createHandler();
export class FontLibrary{
 constructor(ctx,env){this.ctx=ctx;this.env=env;this.tail=Promise.resolve();}
 fetch(req){const next=this.tail.then(()=>this.handle(req));this.tail=next.catch(()=>{});return next.catch(()=>fail('字型庫暫不可用',503));}
 async handle(req){
  const [op,id,extra]=new URL(req.url).pathname.split('/').filter(Boolean);
  const store=this.ctx.storage,bucket=this.env.FONTS,superuser=req.headers.get('X-FS-Super')==='true';
  if(!bucket)return fail('字型庫尚未配置',503);
  if(op==='list'&&req.method==='GET'&&!id){const rows=[...(await store.list({prefix:'font:'})).values()];return json({superuser,fonts:rows.filter(r=>r.state==='ready'&&(superuser||!r.hidden)).sort((a,b)=>b.created-a.created).map(publicRow)});}
  if(!idOK(id)||extra)return fail('無效字型識別碼',400);
  const key='font:'+id,object='fonts/'+id+'.ttf',row=await store.get(key);
  if(op==='font'&&req.method==='PUT'){
   const scope=req.headers.get('X-FS-Scope');if(!Object.hasOwn(scopes,scope))return fail('無效字庫範圍',400);
   const bytes=await readFont(req);if(!bytes)return fail('字型格式或大小不合格',400);
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
   if(row&&(row.hash!==hash||row.scope!==scope))return fail('字型識別碼衝突',409);
   if(row?.state==='ready')return json({font:publicRow(row)});
   if(row?.state==='deleted')return fail('此字型已由管理者刪除',410);
   const used=[...(await store.list({prefix:'font:'})).values()].filter(r=>r.state!=='deleted').reduce((s,r)=>s+r.size,0);
   const quota=Number(this.env.FONT_LIBRARY_QUOTA_BYTES)||DEFAULT_QUOTA;
   if(!row&&used+bytes.length>quota)return fail('共用字型庫容量不足',409);
   const created=row?.created||Date.now(),meta=row||{id,name:'Font Studio '+new Date(created).toISOString().slice(0,16).replace('T',' '),scope,created,size:bytes.length,hash,hidden:false,state:'pending'};
   await store.put(key,meta); // reservation survives a failed object write, retry uses same ID
   await bucket.put(object,bytes,{httpMetadata:{contentType:'font/ttf'}});
   meta.state='ready';await store.put(key,meta);
   return json({font:publicRow(meta)},201);
  }
  if(!row||row.state!=='ready')return fail('字型不存在',404);
  if(op==='font'&&req.method==='GET'){
   if(row.hidden&&!superuser)return fail('字型不存在',404);
   const o=await bucket.get(object);if(!o)return fail('字型檔不存在',404);
   return new Response(o.body,{headers:{'Content-Type':'font/ttf','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(row.name+'.ttf')}});
  }
  if(!superuser)return fail('僅 Superuser 可管理字型',403);
  if(op==='hide'&&req.method==='PUT'){
   const hidden=new URL(req.url).searchParams.get('value');if(!['0','1'].includes(hidden))return fail('無效隱藏設定',400);
   row.hidden=hidden==='1';await store.put(key,row);return json({font:publicRow(row)});
  }
  if(op==='font'&&req.method==='DELETE'){
   await bucket.delete(object);await store.put(key,{...row,state:'deleted',hidden:true,size:0});return json({ok:true});
  }
  return fail('不支援的操作',405);
 }
}
export {fontHeader};
