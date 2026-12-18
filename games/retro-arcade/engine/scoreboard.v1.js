/* Arcade Engine v1.0.0 — shared viewport, fullscreen, local/optional remote scores. */
window.ArcadeEngine = (()=>{'use strict';
const $=id=>document.getElementById(id);
 const clean=s=>String(s||'').trim().replace(/[\u0000-\u001f\u007f/\\]/g,'').slice(0,12);
 function normalize(rows){const by=new Map();for(const row of Array.isArray(rows)?rows:[]){if(!row||typeof row!=='object')continue;const name=clean(row.name),score=Math.floor(Number(row.score));if(!name||!Number.isFinite(score)||score<1||score>9999999)continue;const key=name.toLowerCase(),old=by.get(key);if(!old||score>old.score)by.set(key,{name,score})}return [...by.values()].sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name))}

function init({id,canvas,resize,onPause,onResume,isPlaying,storagePrefix='arcade-',cloudAdapter=null}){
 if(!/^[a-z0-9-]+$/.test(id))throw new Error('Invalid game id');
 const stage=$('stage'), ctx=canvas.getContext('2d');
 function fit(){const w=Math.floor(stage.clientWidth),h=Math.floor(stage.clientHeight);if(w<1||h<1)return;resize(w,h,Math.min(3,window.devicePixelRatio||1),ctx)}
 if(window.ResizeObserver){new ResizeObserver(fit).observe(stage)}window.addEventListener('resize',fit);fit();
 const full=$('fullscreen'); if(!document.documentElement.requestFullscreen&&!document.documentElement.webkitRequestFullscreen)full.hidden=true;
 full.addEventListener('click',async()=>{try{if(document.fullscreenElement||document.webkitFullscreenElement){await (document.exitFullscreen||document.webkitExitFullscreen).call(document)}else{await (document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen).call(document.documentElement)}}catch{}});
 function fullLabel(){full.setAttribute('aria-label',document.fullscreenElement||document.webkitFullscreenElement?'離開全螢幕':'全螢幕')}
 document.addEventListener('fullscreenchange',fullLabel);document.addEventListener('webkitfullscreenchange',fullLabel);
 let localKey=storagePrefix+id+'-board-v2', pendingKey=localKey+'-pending', nameKey=localKey+'-name', generation=0;
 function load(k){try{const a=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(a)?a:[]}catch{return []}}
 function save(k,a){try{localStorage.setItem(k,JSON.stringify(a))}catch{}}
 let local=normalize(load(localKey)).slice(0,10),pending=normalize(load(pendingKey)),remote=[],online=false,refreshing=false,unsub=null,record=0,pausedByBoard=false;
 function render(){const board=$('board-list'),rows=online?remote:local;board.replaceChildren();for(let i=0;i<10;i++){const entry=rows[i],li=document.createElement('li');for(const [tag,value] of [['span',String(i+1).padStart(2,'0')],['span',entry?.name||'—'],['strong',entry?String(entry.score):'—']]){const el=document.createElement(tag);el.textContent=value;li.append(el)}board.append(li)}$('board-status').textContent=online?'跨裝置 TOP 10'+(pending.length?' · 同步中':''):(cloudAdapter?'本機 TOP 10 · 雲端未連線':'本機 TOP 10')}
 async function sync(){if(!cloudAdapter||refreshing||navigator.onLine===false)return;refreshing=true;const gen=generation,boardId=id,pendingAt=pendingKey;try{
 const rows=await cloudAdapter.read(boardId,10);if(gen!==generation)return;remote=normalize(rows).slice(0,10);online=true;render();
 if(!unsub&&cloudAdapter.subscribe)unsub=cloudAdapter.subscribe(boardId,10,rows=>{if(gen!==generation)return;remote=normalize(rows).slice(0,10);online=true;render()},()=>{if(gen!==generation)return;online=false;unsub=null;render()});
 for(const row of [...pending]){const key=row.name.toLowerCase();await cloudAdapter.writeBest(boardId,row);if(gen!==generation){save(pendingAt,normalize(load(pendingAt)).filter(x=>x.name.toLowerCase()!==key||x.score>row.score));return}pending=pending.filter(x=>x.name.toLowerCase()!==key||x.score>row.score);save(pendingKey,pending)}
 }catch{if(gen===generation)online=false}finally{if(gen===generation){refreshing=false;render()}}}
 function submit(name,score){name=clean(name);if(!name||!Number.isInteger(score)||score<1||score>9999999)return;local=normalize([...local,{name,score}]).slice(0,10);if(cloudAdapter)pending=normalize([...pending,{name,score}]).slice(0,30);save(localKey,local);save(pendingKey,pending);try{localStorage.setItem(nameKey,name)}catch{}render();sync()}
 function setId(next){if(next===id||!/^[a-z0-9-]+$/.test(next))return;generation++;unsub?.();unsub=null;id=next;localKey=storagePrefix+id+'-board-v2';pendingKey=localKey+'-pending';nameKey=localKey+'-name';local=normalize(load(localKey)).slice(0,10);pending=normalize(load(pendingKey));remote=[];online=false;refreshing=false;render();sync()}
 const dialog=$('score-dialog');function finish(score){if(score<1)return;record=score;$('record-score').textContent=String(score);try{$('player-name').value=localStorage.getItem(nameKey)||''}catch{}if(!dialog.open)dialog.showModal();$('player-name').focus()}
 $('score-form').addEventListener('submit',e=>{e.preventDefault();if(e.submitter?.id==='skip-score'){dialog.close();return}const name=clean($('player-name').value);if(!name){$('player-name').focus();return}submit(name,record);dialog.close()});
 function openBoard(){if(document.body.classList.contains('board-open'))return;pausedByBoard=isPlaying();if(pausedByBoard)onPause();document.body.classList.add('board-open');sync()}
 function closeBoard(){document.body.classList.remove('board-open');if(pausedByBoard)onResume();pausedByBoard=false}
 $('board-toggle').onclick=openBoard;$('board-close').onclick=closeBoard;window.addEventListener('online',sync);window.addEventListener('offline',()=>{online=false;render()});render();sync();
 return {finish,fit,setId,dialogOpen:()=>dialog.open||document.body.classList.contains('board-open')};
}
return {init,normalizeScores:normalize,cleanName:clean};})();