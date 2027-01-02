import {$,esc,action} from './dashboard.js?v=5';
import {medicationPage} from './medications.js?v=2';
import {cleanVisits,visitDate,visitTime,sortedVisits,dueVisits,taipeiDay,visitCalendar} from './visits-model.js?v=1';

export function visitFields(v,attr='data-visit'){
  return `<div class="bpform visit-fields"><label>日期<input type="date" ${attr}="date" value="${esc(v.date||'')}"></label><label>時間<input type="time" ${attr}="time" value="${esc(v.time||'')}"></label><label>看診／回診項目<input ${attr}="item" maxlength="100" value="${esc(v.item||'')}" placeholder="例：心臟內科回診"></label><label>院所（選填）<input ${attr}="clinic" maxlength="60" value="${esc(v.clinic||'')}"></label></div>`;
}
export function visitsPage(ctx){
  const {app,commit,toast}=ctx;
  const meds=medicationPage(ctx);
  let form=null,shown=false,confirmId='';
  const day=()=>taipeiDay();
  function refreshBanner(){
    const banner=$('visit-reminder');if(!banner)return;
    const due=app.mode==='demo'?[]:dueVisits(app.data.visits,day());
    banner.hidden=!due.length;
    banner.innerHTML=due.length?`<button class="secondary wide" data-act="visits">看診／回診提醒 · ${due.filter(v=>v.date===day()).length} 筆今天、${due.filter(v=>v.date!==day()).length} 筆明天 ›</button>`:'';
  }
  function draw(){
    shown=true;
    if(meds.isEditing()&&$('visit-med-slot'))return;
    const all=sortedVisits(cleanVisits(app.data.visits)),active=all.filter(v=>!v.done),done=all.filter(v=>v.done).reverse();
    const row=v=>`<div class="mealrow visit-row"><div><b>${esc(v.item)}</b><small>${esc([v.date||'日期待確認',v.time||'時間待確認',v.clinic].filter(Boolean).join(' · '))}</small>${!v.done&&v.date===day()?'<small class="visit-highlight">今天回診</small>':!v.done&&dueVisits([v],day()).length?'<small class="visit-highlight">明天回診</small>':''}${v.source?'<small>健檢報告帶入</small>':''}</div><div class="visit-actions"><button class="secondary" data-act="visit-edit" data-id="${v.id}">編輯</button><button class="secondary" data-act="visit-toggle" data-id="${v.id}">${v.done?'恢復':'完成'}</button>${!v.done&&v.date&&v.time?`<button class="link" data-act="visit-calendar" data-id="${v.id}">行事曆檔</button>`:''}<button class="link ${confirmId===v.id?'sure':''}" data-act="visit-delete" data-id="${v.id}">${confirmId===v.id?'確認刪除':'刪除'}</button></div></div>`;
    $('page').innerHTML=`<div class="flow clinic visit-page"><h1 class="wstitle" tabindex="-1">看診／回診</h1><section class="chunk"><div class="measure-head"><h3>預約與待安排</h3><button class="primary" data-act="visit-new">＋ 新增</button></div><p>前一天及當天開啟 Vital-X 時會顯示提醒。背景推播服務尚未啟用。</p>${form?`<div class="updform" id="visit-form">${visitFields(form)}<div class="inline">${action('visit-save','儲存','primary')}${action('visit-cancel','取消','secondary')}</div></div>`:''}${active.length?active.map(row).join(''):'<p>目前沒有看診或回診安排。</p>'}</section>${done.length?`<section class="chunk"><h3>已完成</h3>${done.map(row).join('')}</section>`:''}<section class="chunk"><p>行事曆檔可手動匯入其他行事曆（預設 30 分鐘，含前一天及當天提醒設定；匯入後請核對通知）。</p></section><div id="visit-med-slot"></div></div>`;
    meds.attach($('visit-med-slot'));
    document.title='看診／回診 · Vital-X';
  }
  document.addEventListener('input',e=>{const k=e.target.dataset?.visit;if(shown&&form&&['date','time','item','clinic'].includes(k))form[k]=e.target.value;});
  const redraw=()=>{if(shown)draw();refreshBanner();};
  function open(v){form={date:'',time:'',item:'',clinic:'',...v};confirmId='';draw();$('visit-form')?.scrollIntoView({block:'nearest'});}
  async function run(key,id){
    if(key.startsWith('visit-med-'))return meds.run(key.slice(10),id);
    const list=cleanVisits(app.data.visits),v=list.find(x=>x.id===id);
    if(key==='visit-new')return open({date:day()});
    if(key==='visit-edit'&&v)return open(v);
    if(key==='visit-cancel'){form=null;return redraw();}
    if(key==='visit-save'&&form){
      if(!form.item.trim())return toast('請輸入看診／回診項目。');
      if(form.date&&!visitDate(form.date)||form.time&&!visitTime(form.time))return toast('請確認日期及時間。');
      const record={...form,id:form.id||crypto.randomUUID(),done:form.done===true};
      if(!form.id&&list.length>=500)return toast('已達 500 筆上限。');
      await commit(data=>{data.visits=cleanVisits([...cleanVisits(data.visits).filter(x=>x.id!==record.id),record]);});
      form=null;redraw();return toast('已儲存看診／回診。');
    }
    if(!v)return;
    if(key==='visit-toggle'){const done=!v.done;await commit(data=>{data.visits=cleanVisits(data.visits).map(x=>x.id===id?{...x,done}:x);});confirmId='';return redraw();}
    if(key==='visit-delete'){
      if(confirmId!==id){confirmId=id;redraw();return toast('再按一次確認刪除。');}
      await commit(data=>{data.visits=cleanVisits(data.visits).filter(x=>x.id!==id);});confirmId='';return redraw();
    }
    if(key==='visit-calendar'){
      const body=visitCalendar(v);if(!body)return toast('請先確認日期及時間。');
      const url=URL.createObjectURL(new Blob([body],{type:'text/calendar;charset=utf-8'}));
      Object.assign(document.createElement('a'),{href:url,download:'vital-x-visit.ics'}).click();setTimeout(()=>URL.revokeObjectURL(url),60000);
    }
  }
  return {draw,run,refreshBanner,leave(){shown=false;form=null;confirmId='';meds.reset();},reset(){shown=false;form=null;confirmId='';meds.reset();}};
}
