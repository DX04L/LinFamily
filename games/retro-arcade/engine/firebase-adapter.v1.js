/* Arcade Firebase adapter v1.0.0 — host owns configuration and collection naming. */
window.ArcadeFirebase=(()=>{
'use strict';
function create({config,appName='arcade',collectionName,sdk='https://www.gstatic.com/firebasejs/11.10.0/',loadSdk}){
 if(!config||typeof collectionName!=='function')throw Error('Arcade Firebase config and collectionName required');
 let promise=null;
 async function cloud(){if(!promise)promise=(async()=>{const [a,f,u]=await (loadSdk?loadSdk():Promise.all([import(sdk+'firebase-app.js'),import(sdk+'firebase-firestore.js'),import(sdk+'firebase-auth.js')]));const app=a.getApps().find(x=>x.name===appName)||a.initializeApp(config,appName),auth=u.getAuth(app);await auth.authStateReady();if(!auth.currentUser)await u.signInAnonymously(auth);return {f,db:f.getFirestore(app),uid:auth.currentUser.uid}})().catch(e=>{promise=null;throw e});return promise}
 function query(f,db,id,limit){return f.query(f.collection(db,collectionName(id)),f.orderBy('score','desc'),f.limit(limit))}
 const rows=s=>s.docs.map(d=>d.data());
 return {
  async read(id,limit){const {f,db}=await cloud();return rows(await f.getDocsFromServer(query(f,db,id,limit)))},
  subscribe(id,limit,onRows,onError){let active=true,off;cloud().then(({f,db})=>{if(active)off=f.onSnapshot(query(f,db,id,limit),s=>{if(active&&!s.metadata.fromCache)onRows(rows(s))},e=>{if(active)onError(e)})}).catch(e=>{if(active)onError(e)});return ()=>{active=false;off?.()}},
  async writeBest(id,row){const {f,db,uid}=await cloud(),key=row.name.toLowerCase(),ref=f.doc(db,collectionName(id),uid+'_'+key);await f.runTransaction(db,async tx=>{const old=await tx.get(ref);if(!old.exists()||row.score>old.data().score)tx.set(ref,{name:row.name,key,score:row.score,owner:uid,updatedAt:f.serverTimestamp()})})}
 };
}
return {create};
})();