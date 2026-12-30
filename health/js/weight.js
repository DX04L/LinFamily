// Weight page: receive from a Xiaomi scale, trend and daily records.
import {icon} from './icons.js?v=3';
import {$, esc, action, pageTop} from './dashboard.js?v=5';
import {fields, fmt, history, today} from './model.js?v=4';
import {support} from './bp.js?v=1';
import {connect, receive, store} from './scale.js?v=2';
import {usedDevices} from './device-page.js?v=3';
import {connectHelp, copyFlag, explainConnect, remember} from './remember.js?v=3';
import {lineChart} from './charts.js?v=3';
import {addWeight, weightDay, weightRows, removeWeights, readingKey, timeNow} from './measurements.js?v=1';
import {measureGear, trendDot, deleteHeader, deleteCheck, openMeasureSettings, saveMeasureSettings} from './measure-ui.js?v=2';

export function weight(ctx) {
  const {app, commit, toast} = ctx;
  const memory = remember('scale');
  let open = false, stop = null, trying = null, status = '', inbox = [], showOld = false, form = {};
  let deleting = false, selected = new Set();
  const signed = n => n > 0 ? '+' + n : String(n);
  function row(r, i) {
    const notes = [r.dated ? '' : '日期可能不準', r.diff === null ? '' : r.diff === 0 ? '和上次相同' : `和上次差 ${signed(r.diff)} kg`,
      r.saved === null ? '' : r.saved === r.kg ? '當天已記這個數字' : `當天代表值 ${r.saved} kg，存入會新增紀錄`].filter(Boolean).join(' · ');
    return `<label class="pickrow"><input type="checkbox" data-weigh="${i}" ${r.pick ? 'checked' : ''}><span>${r.live ? '剛剛量的' : r.stamp.slice(0, 10)} ${r.stamp.slice(11, 16)}<small>${notes}</small></span><b>${r.kg} kg</b></label>`;
  }
  function received() {
    const rows = inbox.map((r, i) => ({r, i})), fresh = rows.filter(x => !x.r.old), old = rows.filter(x => x.r.old);
    if (!rows.length) return '';
    return `<div class="inbox"><b>${fresh.length ? `收到 ${fresh.length} 筆新體重` : '沒有新的體重'}</b><p>體重計分不出是誰量的，請只勾選自己的。所有確認的有效量測都會保留。</p>
      ${fresh.slice(0, 60).map(x => row(x.r, x.i)).join('')}${fresh.length > 60 ? `<p>只列出最近 60 筆。</p>` : ''}
      ${old.length ? action('wt-old', showOld ? '收起先前的紀錄' : `顯示先前的紀錄（${old.length} 筆）`) : ''}${showOld ? old.slice(0, 60).map(x => row(x.r, x.i)).join('') : ''}
      ${action('wt-keep', '存入勾選的體重', 'primary wide')}</div>`;
  }
  // Plain fields, saved directly: a number needs no sentence and no AI.
  const field = (key, label, value, hint, button) => `<div class="bpform"><label>${label}<input inputmode="decimal" maxlength="12" autocomplete="off" data-wt="${key}" value="${esc(form[key] ?? value)}" placeholder="${hint}"></label>${action('wt-save-' + key, button, 'primary')}</div>`;
  function draw() {
    open = true;
    const {profile: p} = history(app.data, app.date), why = support()
      .replace('或在下方手動輸入', '或直接填寫體重');
    const dates = Object.keys(app.data.days).sort().filter(d => d <= app.date);
    const list = dates.map(d => { const {value: v, ids} = weightDay(app.data.days[d], app.data.measurements); return {d, v, ids}; }).filter(x => x.v !== null);
    const recent = list.slice(-60), marked = new Set(recent.flatMap(x => x.ids.map(id => readingKey({date: x.d, id}))));
    const raw = dates.flatMap(date => weightRows(app.data.days[date]).map(r => ({...r, date})))
      .sort((a,b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
    $('page').innerHTML = `${pageTop('體重', measureGear('wt'))}<div class="flow clinic"><div class="two">
      <section class="chunk"><h3>目前體重</h3><p class="figure"><b>${fmt(p.weight)}</b> kg</p><p>${p.target ? `目標 ${fmt(p.target)} kg` : '還沒有設定目標體重。'}</p>
        ${field('weight', `量到的體重（kg）${app.date === today() ? '' : `，記在 ${app.date}`}`, '', '例 70.5', '記錄體重')}
        ${field('target', '目標體重（kg）', p.target ?? '', '例 65', p.target ? '更新目標' : '設定目標')}</section>
      <section class="chunk"><h3>小米體重計</h3>${usedDevices(app.data, 'scale')}${why ? `<p>${why}</p>` : `<p>${memory.known() ? '按下連接，再踩一下體重計讓它亮起來。' : '先踩一下體重計讓它亮起來，再按下連接，選擇 MI_SCALE。'}</p>
        ${stop || trying ? action('wt-stop', stop ? '結束接收' : '取消連接', 'secondary wide') : `<button class="primary wide" data-act="wt-connect">${icon('scale')}連接體重計</button>${connectHelp(memory, 'wt')}`}`}
        <p class="state" role="status">${esc(status)}</p>${received()}</section></div>
      ${recent.length ? `<section class="chunk"><h3>趨勢（最近 ${recent.length} 天有紀錄）</h3>${lineChart([{name: '體重', points: recent.map(x => ({x: Date.parse(x.d), label: x.d.slice(5).replace('-', '/'), v: x.v}))}], {unit: 'kg', title: '體重趨勢', single: true, lines: p.target ? [{v: p.target, name: '目標體重'}] : []})}</section>` : ''}
      <section class="chunk">${deleteHeader('wt', deleting, selected.size, raw.length)}<p class="hint">彩色圓點＝納入每日代表值；平均值會標示參與計算的每一筆。</p>
        ${raw.length ? raw.slice(-60).reverse().map(r => `<div class="mealrow measure-record">${deleting ? deleteCheck('wt', readingKey(r), selected.has(readingKey(r))) : trendDot(marked.has(readingKey(r)))}<div><b>${r.kg} kg</b><small>${r.date} ${r.time?.slice(0,5) || '時間未記錄'} · ${r.src === 'ble' ? '藍牙' : r.src === 'legacy' ? '既有紀錄' : r.src === 'report' ? '健檢' : '手動'}</small></div></div>`).join('') : '<p>還沒有體重紀錄。</p>'}</section></div>`;
    document.title = '體重 · Vital-X';
  }
  const redraw = () => { if (open) draw(); };
  const end = () => { trying?.abort(); trying = null; stop?.(); stop = null; };
  async function receiveNow() {
    if (trying || stop) return;
    const mine = trying = new AbortController(), current = () => trying === mine;
    let gone = false, linked = false;
    const live = () => current() || linked;
    status = memory.known() ? '正在找體重計…' : '請在清單中選擇體重計。'; redraw();
    try {
      const close = await connect({
        find: ask => memory.find(ask, {signal: mine.signal, onWait: () => { status = '請踩一下體重計讓它亮起來，會自動連線。'; redraw(); }}),
        onState: s => { if (live()) { status = s; redraw(); } },
        onLive: r => { if (!live()) return; const n = inbox.length; inbox = receive(inbox, [r], app.data); if (inbox.length > n) { status = `量到 ${r.kg} kg。`; redraw(); } },
        onHistory: list => { if (live()) { inbox = receive(inbox, list, app.data); redraw(); } },
        onEnd: () => { if (!live()) return; gone = true; stop = null; status = inbox.length ? '體重計已結束連線，可以存入收到的體重。' : '體重計已結束連線。請再踩一下讓它亮起來，然後重試。'; redraw(); }});
      memory.keep();
      if (!current()) return close();
      linked = true; if (!gone) stop = () => { linked = false; close(); };
    } catch (e) {
      if (!['AbortError', 'NotFoundError'].includes(e.name)) memory.failed();
      if (current()) status = explainConnect(e, '體重計', '請踩一下體重計讓它亮起來');
    }
    if (current()) { trying = null; redraw(); }
  }
  document.addEventListener('input', e => { const {weigh: i, wt} = e.target.dataset || {}; if (i) inbox[i].pick = e.target.checked; if (wt) form[wt] = e.target.value; if (e.target.dataset?.measureDelete === 'wt') { e.target.checked ? selected.add(e.target.value) : selected.delete(e.target.value); redraw(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.target.dataset?.wt) e.target.closest('.bpform').querySelector('button').click(); });
  async function save(key) {
    const text = ($('page').querySelector(`[data-wt="${key}"]`).value).normalize('NFKC').replace(/kg|公斤|\s/gi, ''), [title, , low, high] = fields[key];
    const value = Number(text);
    if (!/^\d+(\.\d+)?$/.test(text) || value < low || value > high) return toast(`請在${title}填入 ${low} 到 ${high} 之間的數字，單位是公斤。`);
    const time = app.date === today() ? timeNow() : null, id = crypto.randomUUID();
    await commit((data, day) => { if (key === 'weight') addWeight(day, value, time, 'manual', data.measurements, id); else day.values = {...day.values, [key]: value}; });
    delete form[key]; redraw();
    toast(key === 'target' ? `目標體重已設為 ${value} kg。` : `已記錄 ${value} kg。`);
  }
  async function run(key) {
    switch (key) {
      case 'wt-settings': return openMeasureSettings(ctx, 'weight', 'wt');
      case 'wt-settings-save': return saveMeasureSettings(ctx, 'weight');
      case 'wt-delete-start': deleting = true; selected.clear(); return redraw();
      case 'wt-delete-cancel': deleting = false; selected.clear(); return redraw();
      case 'wt-delete-confirm': {
        if (!selected.size) return toast('請先選取要刪除的紀錄。');
        const grouped = new Map();
        for (const key of selected) { const [date, id] = key.split('_'); if (!grouped.has(date)) grouped.set(date, new Set()); grouped.get(date).add(id); }
        await commit(data => { for (const [date, ids] of grouped) if (data.days[date]) removeWeights(data.days[date], ids, data.measurements); });
        deleting = false; selected.clear(); toast('已刪除選取的體重紀錄。'); return redraw();
      }
      case 'wt-save-weight': case 'wt-save-target': return save(key.slice(8));
      case 'wt-other': memory.forget(); // falls through: choose again right away
      case 'wt-connect': receiveNow(); return; // not awaited, so the page stays usable while waiting
      case 'wt-copy': return copyFlag(toast);
      case 'wt-stop': status = stop ? '已結束接收。' : '已取消。'; end(); return redraw();
      case 'wt-old': showOld = !showOld; return redraw();
      case 'wt-keep': {
        const mine = inbox.slice();
        if (!mine.some(r => r.pick)) return toast('請至少勾選一筆。');
        if (mine.some(r => r.pick && r.date > today())) return toast('日期不能是未來。');
        let count = 0;
        await commit(data => { count = store(data, mine); });
        end(); inbox = []; showOld = false; status = `已存入 ${count} 天的體重。`; return redraw();
      }
    }
  }
  return {draw, run, leave() { open = false; deleting = false; selected.clear(); end(); inbox = []; status = ''; showOld = false; form = {}; }, reset() { deleting = false; selected.clear(); end(); inbox = []; status = ''; showOld = false; form = {}; }};
}
