// Wait for the first 3D frame; reveal the SVG only if the actual 3D load fails.
const visual=document.querySelector('.twin .visual'), twin=document.querySelector('.twin'), img=document.getElementById('avatar');
const signals=document.getElementById('signals'), status=document.getElementById('fig-status'), slot=document.getElementById('fig-drawer-slot');
const fullButton=document.getElementById('fig-fullscreen');
const expandIcon='M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5';
const collapseIcon='M3 8h5V3m13 5h-5V3M3 16h5v5m13-5h-5v5';
let immersive=false,nativeActive=false,transition=false,activeBody=null;
function setImmersive(on){
  on=!!on;if(immersive===on)return;
  immersive=on;
  twin.classList.toggle('fig-immersive',on);
  document.documentElement.classList.toggle('fig-immersive',on);
  fullButton.setAttribute('aria-pressed',String(on));
  fullButton.setAttribute('aria-label',on?'離開全螢幕':'全螢幕');
  fullButton.title=on?'離開全螢幕':'全螢幕';
  fullButton.querySelector('path').setAttribute('d',on?collapseIcon:expandIcon);
  activeBody?.setImmersive?.(on);
}
async function toggleFullscreen(){
  if(transition)return;transition=true;
  try{
    if(immersive){
      if(document.fullscreenElement===twin&&document.exitFullscreen){
        try{await document.exitFullscreen();}catch{}
      }
      setImmersive(false);
    }else{
      setImmersive(true);
      // In LF's embedded or installed web app the native request may be blocked.
      // A fixed, viewport-sized view remains usable without requesting parent access.
      if(twin.requestFullscreen)try{await twin.requestFullscreen();}catch{}
    }
  }finally{transition=false;}
}
fullButton.addEventListener('click',toggleFullscreen);
document.addEventListener('fullscreenchange',()=>{
  if(document.fullscreenElement===twin){nativeActive=true;setImmersive(true);}
  else if(nativeActive){nativeActive=false;setImmersive(false);}
});
document.addEventListener('keydown',e=>{
  if(immersive&&e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();void toggleFullscreen();}
});
const KEY='vx_figure';
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{};}catch{return {};}};
const state={muscle:true,grid:true,organs:false,brain:true,chest:true,digest:true,urinary:true,bones:false,skin:93,...read()};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state));}catch{}};

const chip=(key,label)=>`<button type="button" class="fig-chip" data-layer="${key}" aria-pressed="${!!state[key]}">${label}</button>`;
function controls(body) {
  const drawer=document.createElement('div'); drawer.className='fig-drawer';
  drawer.innerHTML='<button class="fig-handle" type="button" aria-controls="fig-controls" aria-expanded="false" aria-label="模型設定" title="模型設定"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="#08263a"/><circle cx="15" cy="12" r="2" fill="#08263a"/><circle cx="10" cy="18" r="2" fill="#08263a"/></svg></button><div class="fig-bar" id="fig-controls" hidden></div>';
  const handle=drawer.querySelector('.fig-handle'), bar=drawer.querySelector('.fig-bar');
  const setOpen=open=>{handle.setAttribute('aria-expanded',String(open));bar.hidden=!open;};
  handle.addEventListener('click',()=>setOpen(bar.hidden));
  twin.addEventListener('pointerdown',e=>{if(!drawer.contains(e.target))setOpen(false);});
  drawer.addEventListener('keydown',e=>{if(e.key==='Escape'&&!bar.hidden){e.preventDefault();setOpen(false);handle.focus();}});
  bar.innerHTML=`<div class="fig-row fig-views" role="group" aria-label="視角">${[['ref','原角度'],['front','正面'],['side','側面'],['back','背面'],['face','臉部']].map(([v,l])=>`<button type="button" class="fig-chip" data-view="${v}">${l}</button>`).join('')}<button type="button" class="fig-chip" data-spin aria-pressed="false">旋轉</button></div>
    <div class="fig-row fig-layers" role="group" aria-label="圖層">${chip('muscle','肌肉線')}${chip('grid','網格')}${chip('organs','器官')}<label class="fig-skin">皮膚<input type="range" min="0" max="100" value="${state.skin}"></label></div>
    <div class="fig-row fig-organs" role="group" aria-label="器官種類" ${state.organs?'':'hidden'}>${chip('brain','腦')}${chip('chest','心肺')}${chip('digest','消化')}${chip('urinary','泌尿')}${chip('bones','骨架')}<small>器官為示意圖</small></div>`;
  const spin=bar.querySelector('[data-spin]');
  const turn=on=>{spin.setAttribute('aria-pressed',on);body.spin(on);};
  bar.addEventListener('click',e=>{
    const b=e.target.closest('button'); if(!b)return;
    if(!b.dataset.view&&b!==spin&&!b.dataset.layer)return;
    if(b.dataset.view){turn(false);body.view(b.dataset.view);}
    else if(b===spin)turn(spin.getAttribute('aria-pressed')!=='true');
    else {
      const k=b.dataset.layer; state[k]=!state[k]; b.setAttribute('aria-pressed',state[k]); save();
      if(['muscle','grid','organs'].includes(k))body.layer(k,state[k]);else body.organ(k,state[k]);
      bar.querySelector('.fig-organs').hidden=!state.organs;
    }
  });
  bar.querySelector('input').addEventListener('input',e=>{state.skin=+e.target.value;body.skin(state.skin/100);save();});
  slot.append(drawer);
  for(const k of ['muscle','grid','organs'])body.layer(k,state[k]);
  for(const k of ['brain','chest','digest','urinary','bones'])body.organ(k,state[k]);
  body.skin(state.skin/100);
  return drawer;
}

// Keep the three data callouts pointing at the same spot on the body while it turns or resizes.
function follow(body) {
  const targets={pink:'heart',orange:'stomach',blue:'thigh'};
  const place=()=>{
    if(immersive)return;
    const W=visual.clientWidth;
    for(const el of signals.children){
      const side=Object.keys(targets).find(c=>el.classList.contains(c)); if(!side)continue;
      const p=body.anchor(targets[side]), box=el.querySelector('.callout').offsetWidth+14, gap=W*(W<=500?.03:.05);
      el.style.top=p.y+'px';
      el.style.width=Math.max(box,side==='orange'?W-gap-p.x:p.x-gap)+'px';
    }
  };
  body.onframe(place);
  const observer=new MutationObserver(place);observer.observe(signals,{childList:true});
  return ()=>observer.disconnect();
}

function fallback(error) {
  twin.classList.remove('fig-pending','is3d');
  twin.classList.add('fig-fallback');
  for(const el of signals.children)el.removeAttribute('style');
  img.src=img.dataset.src;img.hidden=false;slot.hidden=true;activeBody=null;
  status.textContent='3D 暫無法載入 · 2D 備援';
  status.hidden=false;
  if(error)console.warn('3D body unavailable',error);
}
async function start() {
  let body, drawer, stopFollow, failed=false;
  const fail=error=>{if(failed)return;failed=true;stopFollow?.();drawer?.remove();body?.dispose();fallback(error);};
  try {
    const {createBody}=await import('../vendor/body3d.v1.js?v=5');
    body=await createBody(visual,{data:'art/body3d.v1.bin?v=1',meta:'art/body3d.v1.json?v=1',fit:1.05});
    activeBody=body; if(immersive)body.setImmersive(true);
    body.onlost=fail;
    drawer=controls(body); drawer.hidden=true;
    stopFollow=follow(body);
    let first=true;
    body.onframe(()=>{
      if(!first)return;first=false;
      twin.classList.add('is3d');twin.classList.remove('fig-pending');
      status.hidden=true;drawer.hidden=false;
    });
  } catch(error) {fail(error);}
}
// Load only once the card is actually on screen (after sign-in, and not while it is switched off).
const seen=new IntersectionObserver(entries=>{
  if(!entries.some(e=>e.isIntersecting))return;
  seen.disconnect(); start();
});
seen.observe(visual);
