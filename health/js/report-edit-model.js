// Report corrections are isolated from immutable original-file pointers.
import {CATALOG,cleanReport,cleanEvents,reportFiles,referenceFlag} from './reports.js?v=4';
import {addWeight,removeWeights,weightDay,weightRows} from './measurements.js?v=1';
const DASH=['weight','height','waist','ldl','hdl','tg','tc','fast','a1c'];
const values=report=>Object.fromEntries(report.items.filter(x=>DASH.includes(x.key)&&x.value!==null&&x.unit.toLowerCase()===CATALOG[x.key][1].toLowerCase()).map(x=>[x.key,x.value]));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function resultValue(s){
  const v=String(s??'').trim(),n=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v)?Number(v):NaN;
  return {value:Number.isFinite(n)&&Math.abs(n)<1e6?n:null,text:Number.isFinite(n)&&Math.abs(n)<1e6?'':v};
}
export function updateResult(item,field,value){
  if(field==='result')Object.assign(item,resultValue(value));
  else if(['name','group','unit','ref'].includes(field)){item[field]=value;if(field==='name')item.displayName=value;if(field==='group')item.displayGroup=value;}
  if(['result','unit','ref'].includes(field))item.flag=referenceFlag(item.value,item.ref,item.unit)??'';
  return item;
}
function strictDate(v,today){return typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v&&v<=today;}
function detachMirrors(data,old,next){
  const a=values(old),b=next?values(next):{},day=data.days[old.date];
  if(!day)return;
  for(const [k,v] of Object.entries(a)){
    if(next&&next.date===old.date&&b[k]===v)continue;
    if(k==='weight'){
      const ids=new Set(weightRows(day).filter(w=>w.src==='report'&&w.kg===v).map(w=>w.id));
      if(ids.size)removeWeights(day,ids,data.measurements);
    }else if(day.values?.[k]===v)delete day.values[k];
  }
}
function attachMirrors(data,old,next){
  const a=values(old),b=values(next),day=data.days[next.date]??={};
  for(const [k,v] of Object.entries(b)){
    if(old.date===next.date&&a[k]===v)continue;
    if(k==='weight'){if(weightDay(day,data.measurements).value===null)addWeight(day,v,null,'report',data.measurements);}
    else if(day.values?.[k]===undefined)day.values={...day.values,[k]:v};
  }
}
export function applyReportEdits(data,baseline,drafts,removed,today){
  const originals=data.checkups||{},next={...originals},changes=[],deletes=[];
  for(const [id,old] of Object.entries(baseline)){
    const draft=drafts[id];
    if(!removed.has(id)&&same(old,draft))continue;
    if(!same(originals[id],old))throw Error('此報告已在其他裝置更新，請重新整理後再編輯。');
    if(removed.has(id)){delete next[id];deletes.push(old);continue;}
    const date=String(draft.date||'').trim().replaceAll('/','-');
    if(!strictDate(date,today))throw Error('請確認檢查日期，不可為未來或無效日期。');
    if(draft.findings.some(f=>!f.title?.trim()||(f.due&&!strictDate(f.due,'9999-12-31'))))throw Error('請確認追蹤事項名稱及期限。');
    if(draft.items.some(x=>(x.value!==null||x.text)&&!x.name?.trim()))throw Error('請輸入檢查項目名稱。');
    const row=cleanReport({...draft,date,file:old.file,files:old.files},id);
    if(!row)throw Error('報告至少需保留一筆檢查結果或追蹤項目。');
    next[id]=row;changes.push([old,row]);
  }
  const dates=new Set();
  for(const r of Object.values(next)){if(dates.has(r.date))throw Error('同一天已有其他報告，請確認日期。');dates.add(r.date);}
  // Only repair matching values mirrored from the original report; preserve independent readings.
  for(const [old,row] of changes)detachMirrors(data,old,row);
  for(const [old,row] of changes)attachMirrors(data,old,row);
  data.checkups=next;
  return deletes.flatMap(reportFiles);
}
export function applyEventEdits(data,baseline,drafts,removed,today){
  if(!same(data.events||[],baseline))throw Error('狀況更新已在其他裝置變更，請重新整理後再編輯。');
  const kept=drafts.filter(r=>!removed.has(r.id));
  for(const row of kept){
    if(!row.title?.trim())throw Error('請填寫狀況更新內容。');
    if(row.date&&(!/^\d{4}(-\d\d(-\d\d)?)?$/.test(row.date)||!strictDate((row.date+'-01-01').slice(0,10),today)))throw Error('請確認狀況更新日期。');
  }
  const clean=cleanEvents(kept);
  if(clean.length!==kept.length)throw Error('狀況更新格式不正確。');
  data.events=clean;
}
