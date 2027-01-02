import {icon} from './icons.js?v=3';
import {glance,level} from './bp.js?v=2';
import {followUps,sorted} from './reports.js?v=3';
import {activityPaused,today,offset,fmt,percent,fields,refs,port,totals,history,number} from './model.js?v=4';

import {dailyEnergy} from './daily-diet.js?v=2';

export function energyComparison(day, label = '當日熱量', totalExpenditure = null, actionKey = '') {
  const {intake, expenditure, balance} = dailyEnergy(day, totalExpenditure);
  const item = (name, value, hint, cls = '') => `<div class="energy-cell ${cls}"><span>${name}</span><b>${fmt(value)}<small>${value === null ? '' : ' kcal'}</small></b><small>${hint}</small></div>`;
  const active = day.activity?.activeKcal;
  const expenseHint = Number.isFinite(active) && active >= 0 ? '活動 '+fmt(active)+' kcal（不含基礎代謝）' : '待裝置串接';
  const content = item('攝取', intake, intake === null ? '尚未記錄' : '餐點估算', 'intake') +
    item('消耗', expenditure, expenditure === null ? expenseHint : '總消耗', 'expenditure') +
    item('收支差額', balance, balance === null ? '尚無完整資料' : '攝取－消耗');
  return `<section class="energy-summary" aria-label="${label}"><h3>${label}</h3><div class="energy-grid">${content}</div>${actionKey ? action(actionKey, '查看熱量明細') : ''}</section>`;
}

export const $ = id=>document.getElementById(id);
export const esc = value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const action = (key,label,cls='link')=>`<button class="${cls}" data-act="${key}">${label}</button>`;
export const shortDate = d=>new Date(d).toLocaleDateString('zh-TW',{timeZone:'Asia/Taipei',month:'long',day:'numeric',weekday:'short'});
const color = {fat:'pink',sugar:'orange',carbs:'blue'};
const track=(value, max)=>`<span class="track"><span style="width:${percent(value,max)}"></span></span>`;
const amount=(value, max)=>max? (value>max?`超出 ${fmt(value-max)}`:`剩餘 ${fmt(max-value)}`):`已記 ${fmt(value)}`;
const heading=(glyph,label,action,extra='')=>`<button class="boxhead" data-act="${action}"><h2>${icon(glyph)}${label}</h2>${extra}${icon('chevron-right')}</button>`;
export function task(item,i,wide=false) {
  const glyph = item.id==='walk'?'footprints':item.id==='push'?'dumbbell':'person-standing';
  const [count,note]=item.detail.split(' · ');
  return `<button class="task ${item.done?'done':''}" data-act="toggle" data-id="${i}" aria-pressed="${item.done}">
    <span class="exercise ${glyph}">${icon(glyph)}</span><span class="tasktext">${esc(item.name)}${wide&&note?`<small>${esc(note)}</small>`:''}</span>
    <span>${esc(count)}</span><span class="check">${icon('check')}</span></button>`;
}
export function bars(t,p) {
  return refs.slice(1).map(k=>{
    const partial=k==='sugar'&&t.unknown;
    const a=partial&&t[k]===0?'未知':`<b>${partial?'≥ ':''}${fmt(t[k])}</b>${p[k]?' / '+p[k]:''} g`;
    return `<div class="macro ${color[k]}"><div><span>${fields[k][0]}${partial?' *':''}</span><span>${a}</span></div>${track(t[k],p[k])}</div>`;
  }).join('');
}
function signal(cls,action,glyph,label,caption) {
  return `<div class="signal ${cls}"><span class="leader"></span>
    <button class="node" data-act="${action}" aria-label="${label}" title="${label}"><span></span></button>
    <button data-act="${action}" class="callout"><span class="glyph">${icon(glyph)}</span>
    <span><b>${label}</b><small>${caption}</small></span>${icon('chevron-right')}</button></div>`;
}
export const pageTop=(title, tools='')=>`<div class="pageTop"><button data-act="overview">${icon('chevron-left')}總覽</button><h1 tabindex="-1">${title}</h1>${tools}</div>`;
export function render({data,date,mode}) {
  const {profile:p,progress}=history(data,date), day=data.days[date]||{},t=totals(day);
  const isToday=date===today(),paused=activityPaused(data,date);
  $('mode').textContent=mode==='demo'?'示範模式':mode==='local'?'本機加密':mode==='cloud'?'已同步':'暫存模式';
  // Synced is the normal state. Anything else stays visible beside the name.
  $('modeNote').textContent=$('mode').textContent;
  const dark=document.documentElement.classList.contains('dark');
  $('theme').innerHTML=icon(dark?'sun':'moon')+(dark?'淺色模式':'深色模式');
  $('date').innerHTML=`<strong>${isToday?'今天':date===offset(today(),-1)?'昨天':'回顧'}</strong><span>${shortDate(date)}</span>${icon('calendar-days')}`;
  $('next').disabled=isToday;
  $('signals').innerHTML=signal('pink','heart','heart-pulse','心血管',`飽和脂肪${p.fat? (t.fat>p.fat?"超":"餘") : "約"} ${fmt(p.fat?Math.abs(p.fat-t.fat):t.fat)} g`)+
    signal('orange','energy','zap','能量代謝',amount(t.kcal,p.kcal)+' kcal')+
    signal('blue','plan','biceps-flexed','肌力活動',paused?'活動已暫停':t.count?`已完成 ${t.done} / ${t.count} 項`:'建立運動課表');
  $('weight').innerHTML=`<span class="wval"><span>目前體重</span><b>${fmt(p.weight)} <small>kg</small></b></span>
    <span class="wprogress"><span>${p.target&&p.weight?'目標進度 '+percent(progress,1):'設定體重目標'}</span>${track(progress,1)}</span>
    <span class="wval"><span>目標體重</span><b>${fmt(p.target)} <small>kg</small></b></span>${icon('chevron-right')}`;
  pressure(data,date);vitals(data,date,p);
  $('budget').innerHTML=heading('utensils','飲食存摺','ledger',`<span class="note">${p.kcal?'參考量 '+fmt(p.kcal)+' kcal':'設定參考量'}</span>`)+
    energyComparison(data.days[today()] || {}, '今日熱量', null, isToday ? 'energy' : '') +
    `${isToday?'':'<div class="energy-history"><b>所選日期 · '+date+'</b>'+action('energy',fmt(t.kcal)+' kcal · 查看明細')+'</div>'}
      <div class="macros budget-macros">${day.meals?.length?bars(t,p):'<small>所選日期尚未記錄餐點</small>'}${t.unknown?'<small>* 部分添加糖未知</small>':''}</div>`;
  $('portfolio').innerHTML=heading('sprout','組合飲食','port',`<span class="note">已記錄 <b>${t.tags.size} / 4</b> 項</span>`)+
    `<div class="ingredients">${Object.entries(port).map(([key,[label]])=>`<button data-act="port" class="${t.tags.has(key)?'hit':''}" aria-label="${label}，${t.tags.has(key)?'已記錄':'未記錄'}">
    <span><img src="art/${key}.svg?v=2" alt=""><i>${icon('check')}</i></span>${label}</button>`).join('')}</div>`;

  $('activity').innerHTML=heading('dumbbell',isToday?'今日運動':'當日運動','plan',`<span class="note">${paused?'已暫停':t.count?`已完成 <b>${t.done} / ${t.count}</b> 項`:''}</span>`)+
    (paused?action('plan','休息一下，確認安全再運動。','empty'):t.count?day.plan.slice(0,2).map((item,i)=>task(item,i)).join('')+
      (t.count>2?action('plan','另有 '+(t.count-2)+' 項 '+icon('chevron-right')):''):action(isToday?'coach':'plan',isToday?icon('plus')+' 和教練建立課表':'這天沒有安排運動','empty'));
}
// Blood pressure and pulse come from the same cuff reading, so they share one card and one page.
function pressure(data,date) {
  const {last,pulse,week,weekPulse}=glance(data.days,date),names={ok:'在目標內',high:'偏高',severe:'非常高'};
  const when=r=>(r.date===today()?'今天':r.date.slice(5).replace('-','/'))+' '+r.time;
  const cell=(act,label,value,unit,state,note)=>`<button class="reading" data-act="${act}"><span>${label}${state?`<em class="badge ${state}">${names[state]}</em>`:''}</span><b>${value??'—'}<small>${value==null?'':unit}</small></b><small>${note}</small></button>`;
  $('pulsebp').innerHTML=heading('heart-pulse','血壓與心跳','bp',`<span class="note">${last?when(last)+' 量':'量血壓或手動輸入'}</span>`)+
    `<div class="readings">${cell('bp','血壓',last&&last.sys+'/'+last.dia,'mmHg',last&&level(last),!last?'還沒有紀錄':week.count?`7 日平均 ${week.sys}/${week.dia}`:'近 7 日沒有量')}${
    cell('pulse','心跳',pulse?.pulse,'次/分','',!pulse?'隨血壓一起記錄':pulse!==last?when(pulse)+' 量':weekPulse?`7 日平均 ${weekPulse}`:'近 7 日沒有量')}</div>`+
    // The note written on the reading shown above; the pulse may come from an older reading with its own note.
    [last,pulse!==last&&pulse].filter(r=>r?.note||r?.important).map((r,i,all)=>`<button class="bp-card-note${r.important?' important':''}" data-act="bp">${icon('pencil')}<span>${all.length>1?`<small>${when(r)}</small>`:''}${r.important?'<em class="badge important">重要</em> ':''}${esc(r.note||'')}</span></button>`).join('');
}
// Fixed summary strip: the latest checkup numbers plus open follow-ups from checkups.
function vitals(data,date,p) {
  const last=sorted(data.checkups).at(-1),open=followUps(data.checkups).filter(f=>f.status!=='done');
  const flagged=(key,value)=>{const x=last?.items.find(i=>i.key===key);return x?.flag&&x.value===value?['high',x.flag==='L'?'偏低':'偏高']:null;};
  const bmi=p.weight&&p.height?number(p.weight/(p.height/100)**2):null;
  const tile=(act,label,value,unit,state)=>`<button class="tile" data-act="${act}"><span>${label}</span><b>${value??'—'}<small>${value==null?'':unit}</small></b>${state?`<em class="badge ${state[0]}">${state[1]}</em>`:''}</button>`;
  $('vitals').innerHTML=tile('checkup','LDL',p.ldl,'mg/dL',flagged('ldl',p.ldl))+tile('checkup','HbA1c',p.a1c,'%',flagged('a1c',p.a1c))+
    tile('profile','BMI',bmi,'',bmi?(bmi>=24?['high',bmi>=27?'肥胖':'過重']:bmi<18.5?['high','過輕']:['ok','正常']):null)+
    (open.length?`<button class="followbar" data-act="checkup">${icon('calendar-clock')}<span><b>${open.length} 項健康追蹤未完成</b><small>${esc(open[0].title)}</small></span>${icon('chevron-right')}</button>`:'');
}
export function tip(day,p) {
  const t=totals(day);
  if (p.sugar&&t.sugar>p.sugar) return '添加糖已超過參考量。下一餐飲料可以選水或無糖茶，照常吃正餐。';
  if (p.fat&&t.fat>p.fat) return '飽和脂肪已超過參考量。下一餐可以選清蒸豆腐、飯和一份蔬菜，依飽足感調整。';
  if(p.kcal&&t.kcal>p.kcal) return '熱量已超過參考量。照常用餐，留意飽足感，不必跳餐或加練。';
  if (t.carbs>p.carbs||day?.meals?.some(m=>m.carbs>=90)) return '餐點的碳水估量較多，不能由此推算血糖。下次可搭配蔬菜和蛋白質。';
  return t.tags.has('soy')?'下餐想換個口味，可以選烤地瓜、雞肉和燙青菜。':'外食可以搭一份豆腐、毛豆或無糖豆漿，增加植物蛋白。';
}
