// Weight page: receive from a Xiaomi scale, trend and daily records.
import {icon} from './icons.js?v=3';
import {$, esc, action} from './dashboard.js?v=3';
import {fmt, history, today} from './model.js?v=3';
import {support} from './bp.js?v=1';
import {connect, receive, store} from './scale.js?v=1';
import {usedDevices} from './device-page.js?v=1';
import {lineChart} from './charts.js?v=1';

export function weight(ctx) {
  const {app, commit, toast} = ctx;
  let open = false, stop = null, status = '', inbox = [], showOld = false;
  const signed = n => n > 0 ? '+' + n : String(n);
  function row(r, i) {
    const notes = [r.dated ? '' : '日期可能不準', r.diff === null ? '' : r.diff === 0 ? '和上次相同' : `和上次差 ${signed(r.diff)} kg`,
      r.saved === null ? '' : r.saved === r.kg ? '當天已記這個數字' : `當天已記 ${r.saved}，存入會取代`].filter(Boolean).join(' · ');
    return `<label class="pickrow"><input type="checkbox" data-weigh="${i}" ${r.pick ? 'checked' : ''}><span>${r.live ? '剛剛量的' : r.stamp.slice(0, 10)} ${r.stamp.slice(11, 16)}<small>${notes}</small></span><b>${r.kg} kg</b></label>`;
  }
  function received() {
    const rows = inbox.map((r, i) => ({r, i})), fresh = rows.filter(x => !x.r.old), old = rows.filter(x => x.r.old);
    if (!rows.length) return '';
    return `<div class="inbox"><b>${fresh.length ? `收到 ${fresh.length} 筆新體重` : '沒有新的體重'}</b><p>體重計分不出是誰量的，請只勾選自己的。同一天只留最晚的一筆。</p>
      ${fresh.slice(0, 60).map(x => row(x.r, x.i)).join('')}${fresh.length > 60 ? `<p>只列出最近 60 筆。</p>` : ''}
      ${old.length ? action('wt-old', showOld ? '收起先前的紀錄' : `顯示先前的紀錄（${old.length} 筆）`) : ''}${showOld ? old.slice(0, 60).map(x => row(x.r, x.i)).join('') : ''}
      ${action('wt-keep', '存入勾選的體重', 'primary wide')}</div>`;
  }
  function draw() {
    open = true;
    const {profile: p} = history(app.data, app.date), why = support()
      .replace('或在下方手動輸入', '或按「手動輸入」');
    const list = Object.keys(app.data.days).sort().filter(d => d <= app.date && app.data.days[d].values?.weight).map(d => ({d, v: app.data.days[d].values.weight}));
    const recent = list.slice(-60);
    $('page').innerHTML = `<div class="flow clinic"><h1 class="wstitle" tabindex="-1">體重</h1><div class="two">
      <section class="chunk"><h3>目前體重</h3><p class="figure"><b>${fmt(p.weight)}</b> kg</p><p>${p.target ? `目標 ${fmt(p.target)} kg` : '還沒有設定目標體重。'}</p>
        <div class="inline">${action('values', '手動輸入', 'secondary')}${action('profile', '健康檔案')}</div></section>
      <section class="chunk"><h3>小米體重計</h3>${usedDevices(app.data, 'scale')}${why ? `<p>${why}</p>` : `<p>先踩一下體重計讓它亮起來，再按下連接，選擇 MI_SCALE。</p>
        ${stop ? action('wt-stop', '結束接收', 'secondary wide') : `<button class="primary wide" data-act="wt-connect">${icon('scale')}連接體重計</button>`}`}
        <p class="state" role="status">${esc(status)}</p>${received()}</section></div>
      ${recent.length > 1 ? `<section class="chunk"><h3>趨勢（最近 ${recent.length} 天有紀錄）</h3>${lineChart([{name: '體重', points: recent.map(x => ({x: Date.parse(x.d), label: x.d.slice(5).replace('-', '/'), v: x.v}))}], {unit: 'kg', title: '體重趨勢', lines: p.target ? [{v: p.target, name: '目標體重'}] : []})}</section>` : ''}
      <section class="chunk"><h3>紀錄</h3>${list.length ? list.slice(-60).reverse().map(x => `<div class="mealrow"><div><b>${x.v} kg</b><small>${x.d}</small></div></div>`).join('') : '<p>還沒有體重紀錄。</p>'}</section></div>`;
    document.title = '體重 · Vital-X';
  }
  const redraw = () => { if (open) draw(); };
  const end = () => { stop?.(); stop = null; };
  document.addEventListener('input', e => { const i = e.target.dataset?.weigh; if (i) inbox[i].pick = e.target.checked; });
  async function run(key) {
    switch (key) {
      case 'wt-connect': {
        status = '請在清單中選擇體重計。'; redraw();
        let gone = false;
        try {
          const close = await connect({
            onState: s => { status = s; redraw(); },
            onLive: r => { const n = inbox.length; inbox = receive(inbox, [r], app.data); if (inbox.length > n) { status = `量到 ${r.kg} kg。`; redraw(); } },
            onHistory: list => { inbox = receive(inbox, list, app.data); redraw(); },
            onEnd: () => { gone = true; stop = null; status = inbox.length ? '體重計已結束連線，可以存入收到的體重。' : '體重計已結束連線。請再踩一下讓它亮起來，然後重試。'; redraw(); }});
          if (!open) close(); else if (!gone) stop = close;
        } catch (e) { status = e.name === 'NotFoundError' ? '沒有選擇裝置。' : e.name === 'NetworkError' ? '連線中斷。請再踩一下體重計讓它亮起來，然後重試。' : e.message; }
        return redraw();
      }
      case 'wt-stop': end(); status = '已結束接收。'; return redraw();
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
  return {draw, run, leave() { open = false; end(); inbox = []; status = ''; showOld = false; }, reset() { end(); inbox = []; status = ''; showOld = false; }};
}
