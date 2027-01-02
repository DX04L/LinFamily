// Versioned device-neutral daily activity snapshot. No identifiers, tokens, AI, or URLs.
const SOURCE = 'health-connect';
const validDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10) === d;
const metric = (v,max,integer=false) => v === null || (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max && (!integer || Number.isInteger(v)));
export function cleanActivity(v) {
  if (!v || v.source !== SOURCE || v.version !== 1 || !metric(v.steps,1000000,true) || !metric(v.activeKcal,1000000) ||
      typeof v.measuredAt !== 'string' || !Number.isFinite(Date.parse(v.measuredAt))) return null;
  return {source:SOURCE,version:1,steps:v.steps,activeKcal:v.activeKcal,measuredAt:new Date(v.measuredAt).toISOString()};
}
export function readActivity(raw, now = Date.now()) {
  if (typeof raw !== 'string' || raw.length > 16000) throw Error('同步檔過大或格式不符。');
  const x=JSON.parse(raw), today=new Date(now+8*3600000).toISOString().slice(0,10);
  if (x?.source!==SOURCE || x.version!==1 || !Array.isArray(x.days) || !x.days.length || x.days.length>7 ||
      typeof x.measuredAt !== 'string' || !Number.isFinite(Date.parse(x.measuredAt)) || Date.parse(x.measuredAt)>now+300000) throw Error('不是有效的 Vital-X Health Connect 同步檔。');
  const seen=new Set();
  return x.days.map(d=>{
    if (!validDate(d?.date) || d.date>today || d.date<'1900-01-01' || seen.has(d.date)) throw Error('同步檔日期無效或重複。');
    seen.add(d.date);
    const value=cleanActivity({...d,source:SOURCE,version:1,measuredAt:x.measuredAt});
    if(!value)throw Error('同步檔的數值或單位無效。');
    return {date:d.date,value};
  });
}
export function mergeActivity(data, entries) {
  let count=0;
  for (const {date,value} of entries) {
    const day=data.days[date] ??= {}, old=cleanActivity(day.activity);
    if (old && Date.parse(old.measuredAt)>=Date.parse(value.measuredAt)) continue;
    day.activity=value;count++;
  }
  return count;
}
const fmt=(v,unit)=>v===null?'—':`${v.toLocaleString('zh-TW',{maximumFractionDigits:1})} ${unit}`;
const metrics=v=>`<div class="vx-hc-metrics"><span>步數<strong>${fmt(v?.steps??null,'步')}</strong></span><span>活動消耗熱量<strong>${fmt(v?.activeKcal??null,'kcal')}</strong></span></div>`;
export function renderActivity(app) {
  const card=document.getElementById('activity');if(!card)return;
  const data=cleanActivity(app.data.days[app.date]?.activity);
  const section=document.createElement('div');section.className='vx-hc';
  section.innerHTML=`<div class="vx-hc-heading"><b>穿戴裝置</b><button type="button" class="link" data-act="hc-open">同步 Health Connect</button></div>${metrics(data)}<small>${data?'Health Connect · '+new Date(data.measuredAt).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false}):'尚無同步紀錄'} · 不含基礎代謝</small>`;
  card.append(section);
}
export function healthConnect(ctx) {
  let pending=null;
  const reset=()=>{pending=null;};
  async function run(key) {
    if(ctx.app.mode!=='cloud')throw Error('請先登入並確認資料庫已同步。');
    if(key==='hc-open') {
      reset();ctx.show('Health Connect 同步','<p>在 Android 的 Vital-X Sync 讀取已授權資料，儲存同步檔。接著選擇該檔案，確認後匯入目前帳號。此操作不會傳送資料給 AI。</p><label>選擇同步檔<input type="file" id="hc-file" accept="application/json,.json"></label>', '<button class="primary" data-act="hc-preview">預覽</button>');return;
    }
    if(key==='hc-preview') {
      const file=document.getElementById('hc-file')?.files?.[0];if(!file||file.size>16000)throw Error('請選擇有效的同步檔。');
      const account=ctx.app.account;const entries=readActivity(await file.text());
      if(ctx.app.mode!=='cloud'||ctx.app.account!==account)throw Error('帳號已變更，請重新同步。');
      pending={account,entries};ctx.show('確認同步紀錄',`<p>匯入 ${entries.length} 天的資料。無資料以「—」表示；同一天只會保留較新的同步結果。</p>${entries.map(({date,value})=>`<div class="vx-hc"><b>${date}</b>${metrics(value)}</div>`).join('')}`, '<button class="primary" data-act="hc-save">確認同步</button>');return;
    }
    if(key==='hc-save'&&pending?.account===ctx.app.account) {
      const {entries}=pending;reset();let count=0;
      await ctx.commit(data=>{count=mergeActivity(data,entries);});ctx.close();ctx.toast(count?`已同步 ${count} 天的活動資料。`:'資料已是最新版本。');
    }
  }
  return {run,reset};
}
