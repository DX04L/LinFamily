// Firebase-only shared catalog. No public download URL, no account-specific catalog.
const LIMIT=16*1024*1024, COL='font_studio_fonts', CFG='font_studio_config';
const SUPER=new Set(/*@identity superusers:lf*/['darren710404@gmail.com', 'darren.lin@twclc.org', 'henrylin710404@gmail.com']/*@end*/);
export function createLibrary({auth,db,storage,f,s}){
 const col=f.collection(db,COL),doc=id=>f.doc(db,COL,id),object=id=>s.ref(storage,'font-studio/fonts/'+id+'/font.ttf');
 const error=(message,status)=>Object.assign(Error(message),{status});
 const current=()=>{const u=auth.currentUser;if(!u?.emailVerified||!u.email)throw error('請先登入 LF。',401);return u};
 const check=uid=>{if(current().uid!==uid)throw error('登入狀態已變更。',401)};
 async function member(){
  const u=current(),uid=u.uid,email=u.email.toLowerCase(),superuser=SUPER.has(email);
  if(!superuser){
   const snap=await f.getDocFromServer(f.doc(db,'admin_users',email));check(uid);
   const d=snap.data();if(!snap.exists()||d.active===false||!['admin','viewer','user'].includes(d.role))throw error('僅 LF 授權會員可使用。',403);
   if(d.forceLogoutAt){const token=await u.getIdTokenResult();check(uid);if(Date.parse(token.authTime)<d.forceLogoutAt.toMillis())throw error('請重新登入。',401)}
  }
  return {uid,superuser};
 }
 async function enabled(){const cfg=await f.getDocFromServer(f.doc(db,CFG,'library'));return cfg.exists()&&cfg.data().enabled===true}
 async function list(){
  const m=await member();let live=false;
  try{live=await enabled()}catch(e){if(e.code!=='permission-denied')throw e}
  check(m.uid);
  if(!live)return {superuser:m.superuser,fonts:[],enabled:false};
  const q=m.superuser?col:f.query(col,f.where('state','==','ready'),f.where('hidden','==',false));
  const snap=await f.getDocsFromServer(q);check(m.uid);
  const fonts=snap.docs.map(x=>({id:x.id,...x.data()})).filter(x=>x.state==='ready'||m.superuser&&x.state==='deleted'&&x.cleanupPending===true).sort((a,b)=>b.created-a.created);
  return {superuser:m.superuser,fonts,enabled:true};
 }
 async function publish(r){
  const m=await member();if(!await enabled())throw error('共用字型庫尚未啟用。',503);
  check(m.uid);
  if(r.publisher&&r.publisher!==m.uid)throw error('請使用原提交帳號完成同步。',403);
  if(!r.blob||r.blob.size<28||r.blob.size>LIMIT||!['proof','moe','extended'].includes(r.scope))throw error('字型檔大小或範圍不合格。',400);
  const d=doc(r.id),o=object(r.id);
  // Reserve metadata before upload; transactions prevent overwriting another job.
  const state=await f.runTransaction(db,async tx=>{
   check(m.uid);const snap=await tx.get(d);
   if(snap.exists()){
    const x=snap.data();if(x.state==='deleted')return 'deleted';
    if(x.publisher!==m.uid||x.size!==r.blob.size||x.scope!==r.scope||x.hash!==r.hash)throw error('字型識別碼衝突。',409);
    return x.state;
   }
   tx.set(d,{name:r.name,scope:r.scope,created:r.created,size:r.blob.size,hash:r.hash,publisher:m.uid,state:'pending',hidden:false,cleanupPending:false});
   return 'pending';
  });
  if(state==='deleted')throw error('字型已刪除。',410);
  if(state==='ready')return;
  check(m.uid);
  // An interrupted upload may already exist. Check the object metadata before retry.
  let meta;
  try{meta=await s.getMetadata(o)}catch(e){if(e.code!=='storage/object-not-found'&&e.code!=='storage/unauthorized')throw e}
  if(!meta){
   check(m.uid);
   await s.uploadBytes(o,r.blob,{contentType:'font/ttf',customMetadata:{sha256:r.hash}});
  }else if(meta.size!==r.blob.size||meta.customMetadata?.sha256!==r.hash)throw error('已存在的字型不符合本機檔案。',409);
  check(m.uid);
  await f.runTransaction(db,async tx=>{
   check(m.uid);const snap=await tx.get(d),x=snap.data();
   if(!snap.exists()||x.state==='deleted')throw error('字型已刪除。',410);
   if(x.publisher!==m.uid||x.hash!==r.hash)throw error('字型識別碼衝突。',409);
   if(x.state==='pending')tx.update(d,{state:'ready'});
  });
 }
 async function download(id){
  const m=await member();const blob=await s.getBlob(object(id),LIMIT);check(m.uid);return blob;
 }
 async function hide(id,hidden){
  const m=await member();if(!m.superuser)throw error('僅 Superuser 可管理。',403);
  check(m.uid);await f.updateDoc(doc(id),{hidden});
 }
 async function erase(id){
  const m=await member();if(!m.superuser)throw error('僅 Superuser 可管理。',403);
  check(m.uid);const d=doc(id);
  // Revoke visibility first. A failed object delete stays as a retryable tombstone.
  await f.runTransaction(db,async tx=>{check(m.uid);const snap=await tx.get(d);if(snap.exists())tx.update(d,{state:'deleted',hidden:true,cleanupPending:true});else throw error('字型不存在。',404)});
  check(m.uid);
  try{await s.deleteObject(object(id))}catch(e){if(e.code!=='storage/object-not-found')throw e}
  check(m.uid);await f.updateDoc(d,{cleanupPending:false});
 }
 return {auth,member,list,publish,download,hide,erase};
}
let connection;
export function connectFirebase(config){
 if(!connection)connection=(async()=>{
  const base='https://www.gstatic.com/firebasejs/10.8.0/';
  const [a,b,f,s]=await Promise.all(['firebase-app.js','firebase-auth.js','firebase-firestore.js','firebase-storage.js'].map(p=>import(base+p)));
  const app=a.getApps().length?a.getApp():a.initializeApp(config);
  const auth=b.getAuth(app);await auth.authStateReady();
  // Same LF default app + LOCAL persistence, no new sign-in or separate project.
  return createLibrary({auth,db:f.getFirestore(app),storage:s.getStorage(app),f,s});
 })().catch(e=>{connection=null;throw e});
 return connection;
}
