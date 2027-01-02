import {weightDay} from './measurements.js?v=1';
import {icon} from './icons.js?v=3';
import {esc,action,task,shortDate,bars,tip,energyComparison} from './dashboard.js?v=5';
import {activityPaused,pauseForReading,today,offset,fmt,fields,refs,labs,port,totals,history,caution,percent} from './model.js?v=4';

import {mealSlots,dailyMeals} from './daily-diet.js?v=2';

export function mini(key,glyph,title,id='') {
  return `<button class="icon" data-act="${key}" data-id="${id}" aria-label="${esc(title)}" title="${esc(title)}">${icon(glyph)}</button>`;
}
export const primary=(key,text)=>action(key,text,'primary');
const secondary=(key,text)=>action(key,text,'secondary');
export const line=(k,v)=>`<div class="line"><span>${esc(k)}</span><b>${esc(v)}</b></div>`;
export const notice=text=>`<p class="notice">${esc(text)}</p>`;
const card=(title,body)=>`<section class="chunk"><h3>${title}</h3>${body}</section>`;
export const fieldList=patch=>Object.entries(patch).map(([k,v])=>line(fields[k][0],v+' '+fields[k][1])).join('');
export const mealDetails=m=>`<div class="values">${refs.map(k=>`<div>${fields[k][0]}<b>${m[k]==null?'未知':fmt(m[k])+' '+fields[k][1]}</b></div>`).join('')}</div>`;
const mealsList=meals=>meals.length?meals.map(m=>`<div class="mealrow">${m.thumb?`<img src="${esc(m.thumb)}" width="44" height="44" alt="">`:''}
  <div><b>${esc(m.name)}</b><small>${esc(m.time)} · ${esc(m.source)}</small></div><b>${fmt(m.kcal)} kcal</b>
  ${mini('edit','pencil','查看或修改 '+m.name,m.id)}${mini('delete','trash-2','刪除 '+m.name,m.id)}</div>`).join(''):'<p>這一天還沒記錄餐點。</p>';
const hint=`健康資料僅供自己參考。若對檢驗結果或用藥有疑問，請諮詢醫療人員。`;
const credit=`資料來源為衛生福利部食品藥物管理署<a href="https://data.gov.tw/dataset/8543" target="_blank" rel="noreferrer">《食品營養成分資料集》</a>，依<a href="https://data.gov.tw/license" target="_blank" rel="noreferrer">政府資料開放授權條款第 1 版</a>使用及改作。部分份量與外食營養為本版假設。`;
// Separate sections let the diet workspace reflow without duplicating the ledger logic.
export function ledgerSections(app) {
  const {date,data,mode}=app, day=data.days[date]||{}, t=totals(day), {profile:p}=history(data,date);
  const groups=dailyMeals(day), groupHTML=mealSlots.filter(([id])=>id!=='other'||groups[id].length).map(([id,title])=>{
    const meals=groups[id];
    return `<section class="meal-group"><div class="meal-group-head"><h4>${title}</h4><small>${meals.length?fmt(totals({meals}).kcal)+' kcal':'尚未記錄'}</small></div>${meals.length?mealsList(meals):''}</section>`;
  }).join('');
  const prefix=`<p class="meta">${date} · ${mode==='demo'?'示範資料，重新整理後重設':mode==='local'?'本機加密紀錄':mode==='cloud'?'已同步到資料庫':'暫存紀錄，重新整理後清除'}</p>`;
  const nutrition=card('當日營養總計',line('熱量',day.meals?.length?fmt(t.kcal)+(p.kcal?' / '+fmt(p.kcal):'')+' kcal':'尚未記錄')+
    (day.meals?.length?`<div class="macros">${bars(t,p)}</div>`:'<p>尚未記錄餐點，營養素暫無資料。</p>')+
    (t.unknown?'<p>* 部分添加糖未知，僅加總已知部分。</p>':'')+
    '<details class="nutrition-more"><summary>其他營養素</summary><p>蛋白質、總脂肪、膳食纖維、鈉等目前未估算。</p></details>'+action('values','編輯參考量'));
  const records=card('餐點紀錄',`<div class="meal-groups">${groupHTML}</div><p class="meta">依紀錄時間自動分組</p>`+
    primary('meal',icon('plus')+'記錄飲食'))+`<p class="source">${credit}</p>`;
  return {prefix,energy:energyComparison(day,date===today()?'今日熱量':'當日熱量'),nutrition,records,tip:notice(tip(day,p))};
}

export function details(ctx,key,id) {
  const {app,show,vault}=ctx;
  const {date,data,mode}=app,day=data.days[date]||{}, meals=day.meals||[], plan=day.plan||[];
  const t=totals(day), {profile:p,when,start}=history(data,date),current=date===today();
  const selected=meals.find(m=>m.id===id);
  const prefix=`<p class="meta">${date} · ${mode==='demo'?'示範資料，重新整理後重設':mode==='local'?'本機加密紀錄':mode==='cloud'?'已同步到資料庫':'暫存紀錄，重新整理後清除'}</p>`;
  const group=(keys)=>keys.map(k=>line(fields[k][0]+(when[k]?' · '+when[k].slice(5).replace('-','/'):''),
    p[k]==null?'尚未設定':p[k]+' '+fields[k][1])).join('');
  const pause=activityPaused(data,date);
  switch(key) {
    case 'ledger': {
      const l=ledgerSections(app);
      return show('飲食存摺',l.prefix+l.energy+l.nutrition+l.records+l.tip);
    }
    case 'edit':
    case 'delete':
      if (!selected) return;
      return show(key==='edit'?'餐點明細':'刪除這筆餐點？',prefix+card(esc(selected.name),(selected.thumb?`<img class="mealthumb" src="${esc(selected.thumb)}" width="112" height="112" alt="餐點縮圖">`:'')+mealDetails(selected)+
        `<p>${esc(selected.items?.join('、')||'')}</p><small>${esc(selected.source)} · ${esc(selected.time)}</small>`)+
        notice(key==='delete'?'刪除後會重新加總本日營養與組合飲食項目。':'修改會取代這筆紀錄，可用完整餐點名稱與份量重新估算。'),
        secondary('ledger','返回存摺')+`<button class="${key==='edit'?'primary':'danger'}" data-act="${key==='edit'?'revise':'remove'}" data-id="${id}">${key==='edit'?'修改餐點':'確認刪除'}</button>`);
    case 'heart':
      return show('心血管與飲食',prefix+card('飽和脂肪',line('目前估計',fmt(t.fat)+' g')+line('每日參考量',p.fat?p.fat+' g':'尚未設定')+
        line('組合飲食',t.tags.size+' / 4 項'))+notice(tip(day,p))+
        '<p>這裡顯示餐點估計值，不代表血脂或心臟狀況。抽血紀錄可在健康檔案查看。</p>',secondary('port','組合飲食')+primary('ledger','飲食存摺'));
    case 'energy':
      return show('能量代謝',prefix+card('飲食累計',line('熱量',fmt(t.kcal)+' kcal')+
        line('總碳水',fmt(t.carbs)+' g')+line('添加糖',t.unknown?(t.sugar?'至少 '+fmt(t.sugar)+' g':'未知'):fmt(t.sugar)+' g'))+
        notice(tip(day,p))+'<p>飯、麵的澱粉計入總碳水。甜飲的添加糖也是總碳水的一部分，兩者不相加。餐點資料無法換算成血糖讀值。</p>',
        secondary('profile','健康檔案')+primary('ledger','飲食存摺'));
    case 'port':
      return show('組合飲食',prefix+notice('依餐點辨識食物種類。勾選代表有記錄，份量與營養目標仍需另行確認。')+
        Object.entries(port).map(([k,[title,desc]])=>`<div class="portrow"><img src="art/${k}.svg?v=2" width="52" alt=""><div><b>${title}</b><p>${desc}</p></div><small>${t.tags.has(k)?'已記錄':'未記錄'}</small></div>`).join(''),primary('meal','新增飲食紀錄'));
    case 'plan': {
      const walk=current&&!pause&&!plan.some(m=>m.id==='walk')&&meals.some(m=>m.carbs>=90)&&!data.coach.paused;
      return show('運動課表',prefix+(pause?notice(caution(day.values||{})||'活動已暫停。請先確認安全，並依醫療人員建議決定何時恢復。'):
        card(t.count?'完成 '+t.done+' / '+t.count+' 項':'沒有活動安排',plan.map((m,i)=>task(m,i,true)).join('')||
          '<p>說說喜歡的動作和能用的時間，教練會逐題了解你的需求。</p>'))+
        (walk?notice('想在飯後稍微活動嗎？若身體舒適且適合活動，可和教練討論輕鬆散步。'):'')+
        '<p>依自己的狀況選擇活動，同一肌群安排休息日。若有不適請停止。運動不會抵銷餐點或改變飲食額度。</p>',
        pauseForReading(day.values)?primary('profile','查看今日數值'):current?primary('coach',icon('message-circle')+(plan.length?'和教練調整課表':'開始教練對話')):primary('home','回到今天'));
    }
    case 'profile':
      return show('健康檔案',prefix+notice(caution(day.values||{})||'顯示截至所選日期的最近一筆紀錄。各欄都可選填，只記體重也可以。')+
        card('身體與目標',group(['weight','target','height','waist','age','sex'])+(start?line('起始體重',start+' kg'):''))+
        card('每日飲食參考量',group(refs))+
        card('血脂與血糖',group(labs))+(day.values?action('removeValues','移除此日的測量與設定'):'')+`<p>${hint}</p>`,
        primary('values',icon('pencil')+'用一句話更新'));
    case 'removeValues':
      return show('移除此日的數值？',prefix+card('將移除以下項目',fieldList(day.values))+notice('只刪除這天輸入的數值（含當日所有體重紀錄）。先前各日的設定與測量紀錄會保留。'),secondary('profile','取消')+action('eraseValues','確認移除','danger'));
    case 'week': {
      const dates=Array.from({length:7},(_,i)=>offset(date,i-6));
      const rows=dates.map(d=>({d,day:data.days[d],...totals(data.days[d])}));
      const count=rows.filter(x=>x.day?.meals?.length).length,total=rows.reduce((s,r)=>s+r.kcal,0);
      const highest=Math.max(...rows.map(x=>x.kcal),1);
      const weights=rows.map(x=>weightDay(x.day,data.measurements).value).filter(v=>v!==null);
      return show('每週回顧',`<p class="meta">${dates[0]} 至 ${date} · 點日期回看當天</p>`+
        card('每日已記錄熱量（kcal）',`<div class="weekchart">${rows.map(x=>`<button data-act="jump" data-id="${x.d}"><b>${x.day?.meals?.length?x.kcal:'—'}</b><span><i style="height:${percent(x.kcal,highest)}"></i></span>${x.d.slice(5).replace('-','/')}</button>`).join('')}</div>`)+
        card('近七天',line('有飲食紀錄',count+' 天')+line('紀錄日平均熱量',count?fmt(total/count)+' kcal':'—')+line('完成運動項目',rows.reduce((s,r)=>s+r.done,0)+' 項')+
        line('體重紀錄',weights.length?weights[0]+(weights.length>1?' → '+weights.at(-1):'')+' kg':'尚無紀錄'))+
        '<p>未記錄日不計入平均，未記完整的日子可能低估攝取量。體重取本週最早與最近的測量。</p>',primary('home','回到今天'));
    }
    case 'calendar':
      return show('選擇日期',`<label>台灣時間<input id="daySelect" type="date" max="${today()}" min="1900-01-01" value="${date}"></label>`,secondary('date-today','今天')+primary('pick','前往'));
    case 'info':
      return show('關於Vital-X',card('如何看身體分身','<p>點胸口看飽和脂肪、腹部看能量與糖、腿部看運動。顏色區分類別。人形比例固定，不推估體脂、器官健康或實際體型。器官圖層是示意圖，不代表您的身體狀況。</p>')+
        card('如何理解數字','<p>目標進度依起始、目前和目標體重計算，最多顯示 100%。飲食採份量估算，參考量可自行設定。未設定就只顯示已記錄數量。</p>')+
        card('資料與隱私',`<p>${credit}</p><p>餐點與數值先在本機解讀。其餘提問、文字和餐照，在登入並同意一次後，會連同相關健康紀錄經 LinFamily 傳給 Google Gemini。餐點照片分析完就丟棄，紀錄只留文字和一張小縮圖。語音辨識可能由瀏覽器服務商處理。</p>`)+notice(hint),primary('close','知道了'));
    case 'settings':
    case 'options': {
      let stored=false;
      try{stored=vault.exists();}catch{}
      const nav=(k,g,l)=>action(k,icon(g)+l+icon('chevron-right'),'navrow');
      return show('設定與紀錄模式',notice(mode==='demo'?'正在使用示範資料。可自由試記，重新整理即重設。請切換模式再輸入個人資料。':mode==='local'?'本機加密已解鎖。共用裝置離開前請鎖定。':mode==='cloud'?`目前帳號：${app.account||'已登入'}。紀錄只跟著這個帳號，存在 LinFamily 的 Firebase 資料庫，可跨裝置，其他會員看不到。`:'暫存只留在此頁，重新整理或關閉即清除。')+
        (mode==='cloud'?nav('temp','user-round','改用空白暫存，不儲存')+(stored?nav('unlock','lock-keyhole-open','開啟這台裝置的舊加密紀錄'):''):nav('cloud','shield-check','使用資料庫紀錄（跨裝置）')+(mode==='local'||mode==='temp'?nav('copyCloud','circle-arrow-up','把這份紀錄存到資料庫'):''))+
        (mode==='cloud'?'':mode==='local'?nav('lock','lock-keyhole','鎖定並回到示範模式')+nav('erase','trash-2','刪除加密紀錄'):
          (!stored?nav('create','shield-check',mode==='demo'?'建立個人加密紀錄':'加密保存這份暫存紀錄'):mode==='demo'?nav('unlock','lock-keyhole-open','解鎖個人紀錄'):'')+
          (mode==='demo'?nav('temp','user-round','從空白開始，僅暫存'):nav('clear','trash-2','清除暫存並回到示範模式')))+
        nav('info','info','分身說明與資料來源')+
        (mode==='demo'?nav('reset','rotate-ccw','重設示範資料'):'')+
        '<p>本版供成人記錄生活習慣。登出在右上角選單，會連同 LinFamily 一起登出。本機加密紀錄是另一份，只留在這個瀏覽器。</p>');
    }
    case 'create':
    case 'unlock':
    case 'erase': {
      const create=key==='create',erase=key==='erase';
      const label=create?'建立加密紀錄':erase?'刪除加密紀錄':'解鎖個人紀錄';
      return show(label,notice(erase?'將永久刪除這台裝置的整份加密帳本，無法復原。請輸入密碼再次確認。':create?'請設定至少 10 個字元的獨立密碼。忘記密碼或清除網站資料都無法復原。示範資料不會帶入，請勿在公用裝置使用。':'請輸入這份本機帳本的密碼。')+
        `<label>本機帳本密碼<input id="password" type="password" maxlength="128" autocomplete="off"></label>`+
        (create?'<label>再輸入一次<input id="again" type="password" maxlength="128" autocomplete="off"></label>':'')+
        '<p>加密只保護靜止資料。解鎖時，同一網站的程式可能接觸內容。請勿用於需要醫療級保密的紀錄。</p>',
        secondary('settings','返回')+action('vault-'+key,erase?'永久刪除':label,erase?'danger':'primary'));
    }
    case 'clear':
      return show('清除暫存？',notice('這頁的所有暫存紀錄都將消失。'),secondary('settings','取消')+action('reset','確認清除','danger'));
  }
}
