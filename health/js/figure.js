// Upgrades the twin card from the flat illustration to the 3D body. Additive: if anything fails, the SVG stays.
const visual=document.querySelector('.twin .visual'), twin=document.querySelector('.twin'), img=document.getElementById('avatar');
const signals=document.getElementById('signals');
const KEY='vx_figure';
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{};}catch{return {};}};
const state={muscle:true,grid:true,organs:false,brain:true,chest:true,digest:true,urinary:true,bones:false,skin:93,...read()};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state));}catch{}};

const chip=(key,label)=>`<button type="button" class="fig-chip" data-layer="${key}" aria-pressed="${!!state[key]}">${label}</button>`;
function controls(body) {
  const bar=document.createElement('div'); bar.className='fig-bar';
  bar.innerHTML=`<div class="fig-row" role="group" aria-label="視角">${[['ref','原角度'],['front','正面'],['side','側面'],['back','背面'],['face','臉部']].map(([v,l])=>`<button type="button" class="fig-chip" data-view="${v}">${l}</button>`).join('')}<button type="button" class="fig-chip" data-spin aria-pressed="false">旋轉</button></div>
    <div class="fig-row" role="group" aria-label="圖層">${chip('muscle','肌肉線')}${chip('grid','網格')}${chip('organs','器官')}<label class="fig-skin">皮膚<input type="range" min="0" max="100" value="${state.skin}"></label></div>
    <div class="fig-row fig-organs" role="group" aria-label="器官種類" ${state.organs?'':'hidden'}>${chip('brain','腦')}${chip('chest','心肺')}${chip('digest','消化')}${chip('urinary','泌尿')}${chip('bones','骨架')}<small>器官為示意圖</small></div>`;
  const spin=bar.querySelector('[data-spin]');
  const turn=on=>{spin.setAttribute('aria-pressed',on);body.spin(on);};
  bar.addEventListener('click',e=>{
    const b=e.target.closest('button'); if(!b)return;
    if(b.dataset.view){turn(false);body.view(b.dataset.view);}
    else if(b===spin)turn(spin.getAttribute('aria-pressed')!=='true');
    else {
      const k=b.dataset.layer; state[k]=!state[k]; b.setAttribute('aria-pressed',state[k]); save();
      if(['muscle','grid','organs'].includes(k))body.layer(k,state[k]);else body.organ(k,state[k]);
      bar.querySelector('.fig-organs').hidden=!state.organs;
    }
  });
  bar.querySelector('input').addEventListener('input',e=>{state.skin=+e.target.value;body.skin(state.skin/100);save();});
  visual.after(bar);
  for(const k of ['muscle','grid','organs'])body.layer(k,state[k]);
  for(const k of ['brain','chest','digest','urinary','bones'])body.organ(k,state[k]);
  body.skin(state.skin/100);
  return bar;
}

// Keep the three data callouts pointing at the same spot on the body while it turns or resizes.
function follow(body) {
  const targets={pink:'heart',orange:'stomach',blue:'thigh'};
  const place=()=>{
    const W=visual.clientWidth;
    for(const el of signals.children){
      const side=Object.keys(targets).find(c=>el.classList.contains(c)); if(!side)continue;
      const p=body.anchor(targets[side]), box=el.querySelector('.callout').offsetWidth+14, gap=W*(W<=500?.03:.05);
      el.style.top=p.y+'px';
      el.style.width=Math.max(box,side==='orange'?W-gap-p.x:p.x-gap)+'px';
    }
  };
  body.onframe(place);
  new MutationObserver(place).observe(signals,{childList:true});
}

async function start() {
  const {createBody}=await import('../vendor/body3d.v1.js?v=2');
  const body=await createBody(visual,{data:'art/body3d.v1.bin?v=1',meta:'art/body3d.v1.json?v=1'});
  const bar=controls(body); follow(body); twin.classList.add('is3d'); img.hidden=true;
  body.onlost=()=>{body.dispose();bar.remove();twin.classList.remove('is3d');img.hidden=false;for(const el of signals.children)el.removeAttribute('style');};
}
// Load only once the card is actually on screen (after sign-in, and not while it is switched off).
const seen=new IntersectionObserver(entries=>{
  if(!entries.some(e=>e.isIntersecting))return;
  seen.disconnect(); start().catch(error=>console.warn('3D body unavailable',error));
});
seen.observe(visual);
