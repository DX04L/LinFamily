// Show or hide the overview cards. The choice is a per-device display preference; no health data is stored.
const KEY='vx_cards_off';
const CARDS=[['pulsebp','血壓與心跳','#pulsebp'],['twin','身體分身','.twin'],['vitals','重點數值','#vitals'],['budget','飲食存摺','#budget'],['portfolio','組合飲食','#portfolio'],['activity','今日運動','#activity']];
let off; try{off=new Set(JSON.parse(localStorage.getItem(KEY))||[]);}catch{off=new Set();}
const dashboard=document.querySelector('.dashboard');
const bar=document.createElement('div');
bar.className='cardbar'; bar.setAttribute('role','group'); bar.setAttribute('aria-label','顯示的卡片');
bar.innerHTML=CARDS.map(([id,label])=>`<button type="button" data-card="${id}">${label}</button>`).join('');
dashboard.before(bar);
function apply() {
  for(const [id,,selector] of CARDS){
    document.querySelector(selector).classList.toggle('vx-off',off.has(id));
    bar.querySelector(`[data-card="${id}"]`).setAttribute('aria-pressed',!off.has(id));
  }
  dashboard.classList.toggle('no-twin',off.has('twin'));
  dashboard.classList.toggle('solo',['pulsebp','budget','portfolio','activity'].every(id=>off.has(id)));
}
bar.addEventListener('click',e=>{
  const id=e.target.closest('button')?.dataset.card; if(!id)return;
  off.has(id)?off.delete(id):off.add(id);
  try{localStorage.setItem(KEY,JSON.stringify([...off]));}catch{}
  apply();
});
apply();
