/* Arcade optional SuperGame world sizing; independent from game physics and cloud. */
(function(root){'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const odd=n=>Math.max(13,Math.floor((n-1)/2)*2+1);
function mazeSize(w,h){const tile=clamp(Math.min(w/21,h/23),10,24);return {cols:odd(Math.min(81,w/tile)),rows:odd(Math.min(61,h/tile))}}
function maze(w,h){const {cols,rows}=mazeSize(w,h),tunnel=Math.floor(rows/2),map=Array.from({length:rows},(_,y)=>Array.from({length:cols},(_,x)=>+(y===0||y===rows-1||((x===0||x===cols-1)&&y!==tunnel))));
for(let y=2;y<rows-2;y+=4)for(let x=2;x<cols-2;x+=4)for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++)if(y+dy!==tunnel&&y+dy<rows-2&&x+dx<cols-2)map[y+dy][x+dx]=1;
const corners=[[1,1],[cols-2,1],[cols-2,rows-2],[1,rows-2]],player=[Math.floor(cols/2),rows-2],ghosts=[[1,tunnel],[cols-2,tunnel],...corners.slice(0,2)];
if(cols*rows>850)ghosts.push(...corners.slice(2));if(cols*rows>1500)ghosts.push([Math.floor(cols/2),tunnel]);
for(const [x,y] of [player,...ghosts,...corners])map[y][x]=0;
return {cols,rows,map,tunnel,corners,player,ghosts}}
function platformSize(w,h){const scale=clamp(Math.min(w/350,h/360),.65,1);const width=Math.max(300,w/scale),height=Math.max(320,h/scale);const floors=clamp(Math.round((height-75)/98)+1,4,12);const ys=Array.from({length:floors},(_,i)=>height-42-i*(height-112)/(floors-1));return {width,height,scale,ys}}
function runnerSize(w,h){const scale=clamp(Math.min(w/420,h/500),.65,1);return {scale,width:w/scale,height:h/scale}}
function active(search){return new URLSearchParams(search).get('mode')==='super'}
function bind(button,{canSwitch=()=>true,enabled=active(location.search)}={}){button.textContent=enabled?'SuperGame':'Classic';button.setAttribute('aria-pressed',String(enabled));button.title='切換 Classic / SuperGame（新一局生效）';button.addEventListener('click',()=>{if(!canSwitch())return;const url=new URL(location.href);if(enabled)url.searchParams.delete('mode');else url.searchParams.set('mode','super');location.assign(url.href)});return {update(){button.disabled=!canSwitch()},enabled}}
function localBoard(id,storage){const key='lf-arcade-'+id+'-super-local-v1';function rows(){try{const x=JSON.parse(storage.getItem(key)||'[]');return Array.isArray(x)?x:[]}catch{return []}}function save(name,score){name=String(name||'').trim().replace(/[\u0000-\u001f\u007f/\\]/g,'').slice(0,12);score=Math.floor(Number(score));if(!name||!Number.isFinite(score)||score<=0)return rows();const all=rows(),existing=all.find(x=>x.name.toLowerCase()===name.toLowerCase());if(existing){if(score>existing.score){existing.score=score;existing.name=name}}else all.push({name,score});all.sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));const top=all.slice(0,10);try{storage.setItem(key,JSON.stringify(top))}catch{}return top}return {rows,save}}
const api={mazeSize,maze,platformSize,runnerSize,active,bind,localBoard};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeSuper=api;
})(typeof window!=='undefined'?window:globalThis);
