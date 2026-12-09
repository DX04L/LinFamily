/* LF arcade shared viewport, fullscreen and separate local/cloud high-score boards. */
window.LFArcade = (()=>{'use strict';
const $=id=>document.getElementById(id);
function init({id,canvas,resize,onPause,onResume,isPlaying}){
 const stage=$('stage'), ctx=canvas.getContext('2d');
 function fit(){const w=Math.floor(stage.clientWidth),h=Math.floor(stage.clientHeight);if(w<1||h<1)return;resize(w,h,Math.min(3,window.devicePixelRatio||1),ctx)}
 if(window.ResizeObserver){new ResizeObserver(fit).observe(stage)}window.addEventListener('resize',fit);fit();
 const full=$('fullscreen'); if(!document.documentElement.requestFullscreen&&!document.documentElement.webkitRequestFullscreen)full.hidden=true;
 full.addEventListener('click',async()=>{try{if(document.fullscreenElement||document.webkitFullscreenElement){await (document.exitFullscreen||document.webkitExitFullscreen).call(document)}else{await (document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen).call(document.documentElement)}}catch{}});
 function fullLabel(){full.setAttribute('aria-label',document.fullscreenElement||document.webkitFullscreenElement?'離開全螢幕':'全螢幕')}
 document.addEventListener('fullscreenchange',fullLabel);document.addEventListener('webkitfullscreenchange',fullLabel);
 const localKey='lf-arcade-'+id+'-board-v2', pendingKey=localKey+'-pending', nameKey=localKey+'-name', col='lf_arcade_'+id.replaceAll('-','_')+'_board';
 function load(k){try{const a=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(a)?a:[]}catch{return []}}
 function save(k,a){try{localStorage.setItem(k,JSON.stringify(a))}catch{}}
 const clean=s=>String(s||'').trim().replace(/[\u0000-\u001f\u007f/\\]/g,'').slice(0,12);
 function normalize(rows){const by=new Map();for(const row of rows){const name=clean(row.name),score=Math.floor(Number(row.score));if(!name||!Number.isFinite(score)||score<1||score>9999999)continue;const key=name.toLowerCase(),old=by.get(key);if(!old||score>old.score)by.set(key,{name,score})}return [...by.values()].sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name))}
 let local=normalize(load(localKey)).slice(0,10),pending=normalize(load(pendingKey)),remote=[],online=false,cloudPromise=null,refreshing=false,unsub=null,record=0,pausedByBoard=false;
 function render(){const board=$('board-list'),rows=online?remote:local;board.replaceChildren();for(let i=0;i<10;i++){const entry=rows[i],li=document.createElement('li');for(const [tag,value] of [['span',String(i+1).padStart(2,'0')],['span',entry?.name||'—'],['strong',entry?String(entry.score):'—']]){const el=document.createElement(tag);el.textContent=value;li.append(el)}board.append(li)}$('board-status').textContent=online?'跨裝置 TOP 10'+(pending.length?' · 同步中':''):'本機 TOP 10 · 雲端未連線'}
 async function cloud(){if(!cloudPromise)cloudPromise=(async()=>{const sdk='https://www.gstatic.com/firebasejs/11.10.0/';const [a,f,u]=await Promise.all([import(sdk+'firebase-app.js'),import(sdk+'firebase-firestore.js'),import(sdk+'firebase-auth.js')]);const cfg={apiKey:'AIzaSyBPcURIjgwtEVi_nTaZT569e_nwJb4IsUs',authDomain:'linfamily-31cb6.firebaseapp.com',projectId:'linfamily-31cb6',appId:'1:299667187224:web:8df32264698caad761c56d'};const app=a.getApps().find(x=>x.name==='lf-retro-arcade')||a.initializeApp(cfg,'lf-retro-arcade'),auth=u.getAuth(app);await auth.authStateReady();if(!auth.currentUser)await u.signInAnonymously(auth);return {f,db:f.getFirestore(app),uid:auth.currentUser.uid}})().catch(e=>{cloudPromise=null;throw e});return cloudPromise}
 async function sync(){if(refreshing||navigator.onLine===false)return;refreshing=true;try{const {f,db,uid}=await cloud();const q=f.query(f.collection(db,col),f.orderBy('score','desc'),f.limit(10));const snap=await f.getDocsFromServer(q);remote=normalize(snap.docs.map(d=>d.data())).slice(0,10);online=true;render();
 if(!unsub)unsub=f.onSnapshot(q,s=>{if(!s.metadata.fromCache){remote=normalize(s.docs.map(d=>d.data())).slice(0,10);online=true;render()}},()=>{online=false;unsub=null;render()});
 for(const row of [...pending]){const key=row.name.toLowerCase(),ref=f.doc(db,col,uid+'_'+key);await f.runTransaction(db,async tx=>{const old=await tx.get(ref);if(!old.exists()||row.score>old.data().score)tx.set(ref,{name:row.name,key,score:row.score,owner:uid,updatedAt:f.serverTimestamp()})});pending=pending.filter(x=>x.name.toLowerCase()!==key||x.score>row.score);save(pendingKey,pending)}
 }catch{online=false}finally{refreshing=false;render()}}
 function submit(name,score){name=clean(name);if(!name||!Number.isInteger(score)||score<1||score>9999999)return;local=normalize([...local,{name,score}]).slice(0,10);pending=normalize([...pending,{name,score}]).slice(0,30);save(localKey,local);save(pendingKey,pending);try{localStorage.setItem(nameKey,name)}catch{}render();sync()}
 const dialog=$('score-dialog');function finish(score){if(score<1)return;record=score;$('record-score').textContent=String(score);try{$('player-name').value=localStorage.getItem(nameKey)||''}catch{}if(!dialog.open)dialog.showModal();$('player-name').focus()}
 $('score-form').addEventListener('submit',e=>{e.preventDefault();if(e.submitter?.id==='skip-score'){dialog.close();return}const name=clean($('player-name').value);if(!name){$('player-name').focus();return}submit(name,record);dialog.close()});
 function openBoard(){if(document.body.classList.contains('board-open'))return;pausedByBoard=isPlaying();if(pausedByBoard)onPause();document.body.classList.add('board-open');sync()}
 function closeBoard(){document.body.classList.remove('board-open');if(pausedByBoard)onResume();pausedByBoard=false} const wide=matchMedia('(min-width:1001px) and (orientation:landscape)');wide.addEventListener?.('change',e=>{if(e.matches&&document.body.classList.contains('board-open'))closeBoard()});
 $('board-toggle').onclick=openBoard;$('board-close').onclick=closeBoard;window.addEventListener('online',sync);window.addEventListener('offline',()=>{online=false;render()});render();sync();
 return {finish,fit,dialogOpen:()=>dialog.open||document.body.classList.contains('board-open')};
}
return {init};})();