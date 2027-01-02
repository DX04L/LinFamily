import {setMeasurementValues, timeNow, weightDay} from './measurements.js?v=1';
// Diet and exercise tabs: goals, an AI-editable board and an in-page assistant. No dialogs.
import {icon} from './icons.js?v=3';
import {$, esc, action} from './dashboard.js?v=5';
import {details, fieldList, mealDetails, mini, ledgerSections} from './details.js?v=5';
import {activityPaused, fields, history, today, totals} from './model.js?v=4';
import {GOALS, METRICS, applyOps, toggleGoal} from './board.js?v=1';
import {lineChart} from './charts.js?v=5';
import {KINDS, followUps, sorted, timeline} from './reports.js?v=1';
import {level, readings, week722} from './bp.js?v=2';
import {coachAI, listen, pickPhoto} from './input.js?v=3';

export const TAB = {ledger: 'diet', plan: 'move'};
const COPY = {
  diet: {title: '飲食規劃', name: '飲食助理', ask: '例如：把早餐改成超商買得到的', hello: '勾選上面的目標就能開始。你也可以直接告訴我想怎麼吃，我會調整健康指標與每日習慣中的計畫。',
    hints: ['依我的健檢重點安排三餐', '幫我排外食三餐', '清單太多了，留最重要的三項']},
  move: {title: '運動規劃', name: '運動教練', ask: '例如：膝蓋不好，換成不傷膝的', hello: '勾選上面的目標就能開始。告訴我能運動的時間和器材，我會改左邊的計畫。',
    hints: ['我一週只有三天能運動', '排今天 20 分鐘的課表', '改成在家不用器材']}
};
export const CONSENT = '啟用後，你的訊息、餐點照片、目標、飲食和運動計畫，以及健康檔案（身高、體重、年齡、性別、血脂、血糖等）、血壓、飲食、健檢異常項目和狀況更新的標題，會經 LinFamily 傳給 Google Gemini 產生回覆。不會傳送姓名、帳號或院所。';
const EMPTY = tab => ({goals: [], board: [], chat: [], undo: [], tab});

export function series(data, metric, date) {
  const out = [];
  for (const d of Object.keys(data.days).sort()) {
    if (d > date) break;
    const day = data.days[d];
    if (metric === 'sys' || metric === 'dia') {
      if (day.bp?.length) out.push([d, Math.round(day.bp.reduce((s, r) => s + r[metric], 0) / day.bp.length)]);
    } else if (['kcal', 'fat', 'sugar', 'carbs'].includes(metric)) { if (day.meals?.length) out.push([d, totals(day)[metric]]); }
    else if (metric === 'weight') { const {value} = weightDay(day, data.measurements); if (value !== null) out.push([d, value]); }
    else if (Number.isFinite(day.values?.[metric])) out.push([d, day.values[metric]]);
  }
  return out.slice(-30).map(([d, v]) => ({x: Date.parse(d), label: d.slice(2).replaceAll('-', '/'), v}));
}

// The only personal data sent to the model. No name, email, clinic or birth date.
export function aiContext(data, date, tab) {
  const {profile, when} = history(data, date), day = data.days[date] || {}, bp = week722(data.days, date), last = sorted(data.checkups).at(-1);
  return {
    date, goals: (data.goals?.[tab] || []).map(g => GOALS[tab][g][1]), board: data.boards?.[tab] || [],
    profile: Object.fromEntries(Object.entries(profile).map(([k, v]) => [fields[k][0], `${v} ${fields[k][1]}（${when[k]}）`])),
    bloodPressure7days: bp.all.count ? {average: `${bp.all.sys}/${bp.all.dia} mmHg`, readings: bp.all.count} : null,
    checkup: last ? {date: last.date, abnormal: last.items.filter(x => x.flag).map(x => `${x.name} ${x.value ?? x.text} ${x.unit}`).slice(0, 30),
      openFollowUps: followUps(data.checkups).filter(f => f.status !== 'done').map(f => f.title).slice(0, 12)} : null,
    // Titles only. Notes stay in the app because they may name a doctor or hospital.
    updatesAfterCheckup: timeline(data.events).slice(0, 15).map(e => ({date: e.date || '日期未填', kind: KINDS[e.kind], title: e.title,
      about: data.checkups?.[e.report]?.findings.find(f => f.id === e.finding)?.title || ''})),
    today: {meals: (day.meals || []).map(m => m.name), totals: (({kcal, fat, sugar, carbs}) => ({kcal, fat, sugar, carbs}))(totals(day)), exercise: (day.plan || []).map(p => ({name: p.name, detail: p.detail, done: p.done}))},
    exercisePaused: activityPaused(data, date)
  };
}

export function workspace(ctx) {
  const {app, commit, toast} = ctx;
  const ui = {diet: {draft: '', image: '', busy: false, pending: null}, move: {draft: '', image: '', busy: false, pending: null}};
  let current = 'diet', photos = null, stopVoice = null, abort = null;
  const state = tab => ({...EMPTY(tab), goals: app.data.goals?.[tab] || [], board: app.data.boards?.[tab] || [], chat: app.data.chats?.[tab] || [], undo: app.data.undo?.[tab] || []});
  const put = (data, part, tab, value) => { data[part] = {...data[part], [tab]: value}; };
  const remember = (data, tab, extra = {}) => put(data, 'undo', tab, [...(data.undo?.[tab] || []), {board: data.boards?.[tab] || [], goals: data.goals?.[tab] || [], ...extra}].slice(-5));

  function goals(tab, chosen) {
    const row = kind => `<div class="goalrow"><span class="kind">${kind}醫</span><div>${Object.entries(GOALS[tab]).filter(([, g]) => g[0] === kind).map(([id, g]) =>
      `<button class="chip" data-act="ws-goal" data-id="${id}" aria-pressed="${chosen.includes(id)}">${icon('check')}${g[1]}</button>`).join('')}</div></div>`;
    return `<section class="chunk goals"><h3>我的目標</h3>${row('西')}${row('中')}</section>`;
  }
  function blockBody(b) {
    const done = app.data.days[app.date]?.checks || {};
    if (b.type === 'checklist') return b.items.map(x => { const key = b.id + '_' + x.id;
      return `<button class="tick ${done[key] ? 'done' : ''}" data-act="ws-tick" data-id="${key}" aria-pressed="${!!done[key]}"><span class="check">${icon('check')}</span><span>${esc(x.text)}${x.detail ? `<small>${esc(x.detail)}</small>` : ''}</span></button>`; }).join('');
    if (b.type === 'week') { const now = (new Date(app.date).getUTCDay() + 6) % 7;
      return `<ol class="weekplan">${b.items.map((x, i) => `<li class="${i === now ? 'now' : ''}"><b>${x.day}</b><span>${esc(x.text)}</span></li>`).join('')}</ol>`; }
    if (b.type === 'meals') return b.items.map(x => `<div class="mealidea"><b>${x.slot}</b><span>${esc(x.text)}${x.why ? `<small>${esc(x.why)}</small>` : ''}</span></div>`).join('');
    if (b.type === 'note') return `<p class="notetext">${esc(b.text)}</p>`;
    if (b.type === 'tongue') return tongue();
    const points = series(app.data, b.metric, app.date), unit = METRICS[b.metric][1], last = points.at(-1);
    if (!last) return `<p>還沒有${METRICS[b.metric][0]}紀錄。</p>${action(['sys', 'dia'].includes(b.metric) ? 'bp' : 'profile', '去記錄')}`;
    return `<p class="figure"><b>${last.v}</b> ${unit}<small>${last.label}${b.target ? ` · 目標 ${b.target}` : ''}</small></p>` +
      lineChart([{name: METRICS[b.metric][0], points}], {unit, title: METRICS[b.metric][0] + '趨勢', lines: b.target ? [{v: b.target, name: '目標 ' + b.target}] : []});
  }
  function tongue() {
    const tip = '<p>早晨刷牙前、自然光下、不吃有色食物時拍，前後才好比較。照片只能看出外觀變化，不能當診斷。</p>';
    if (app.mode !== 'cloud') return tip + '<p>登入資料庫後才能保存舌照。</p>';
    if (!photos) loadPhotos();
    return tip + `<div class="photos">${(photos || []).map(p => `<figure><img src="${esc(p.image)}" alt="${esc(p.date)} 舌照"><figcaption>${esc(p.date)}</figcaption>
      <div><button class="link" data-act="ws-look" data-id="${esc(p.id)}">問 AI</button>${mini('ws-photo-remove', 'trash-2', '刪除 ' + p.date + ' 舌照', p.id)}</div></figure>`).join('')}</div>` +
      `<button class="secondary wide" data-act="ws-tongue">${icon('camera')}上傳舌照</button>`;
  }
  async function loadPhotos() {
    photos = [];
    try { photos = await ctx.cloud.photos(); if (photos.length) draw(); } catch (e) { photos = null; toast(ctx.explain(e)); }
  }
  function board(tab, s) {
    return `<div class="boardhead"><h2>${COPY[tab].title.slice(0, 2)}計畫</h2>${s.undo.length ? `<button class="link" data-act="ws-undo">${icon('rotate-ccw')}復原上次修改</button>` : ''}</div>` +
      (s.board.length ? `<div class="board">${s.board.map(b => `<section class="chunk block ${b.type}" data-block="${b.id}"><div class="blockhead"><h3>${esc(b.title)}</h3>
        ${mini('ws-ask', 'sparkles', '請 AI 修改 ' + b.title, b.id)}${mini('ws-remove', 'x', '移除 ' + b.title, b.id)}</div>${blockBody(b)}</section>`).join('')}</div>`
        : `<p class="blank">先勾選目標，或直接請${COPY[tab].name}幫你排。</p>`);
  }
  function pending(p) {
    if (!p) return '';
    return `<div class="answer decision">${p.meal ? `<b>${esc(p.meal.name)}</b>${mealDetails(p.meal)}<small>AI 粗估，請核對份量。</small>` : ''}${p.values ? fieldList(p.values) : ''}
      <div class="inline">${action('ws-save', '確認記錄', 'primary')}${action('ws-skip', '不用')}</div></div>`;
  }
  function assistant(tab, s) {
    const u = ui[tab], c = COPY[tab];
    if (!app.data.consent) return `<div class="aihead">${icon('sparkles')}<h2>${c.name}</h2></div><div class="consent"><p>${CONSENT}</p>${action('ws-consent', '同意並啟用', 'primary')}</div>`;
    const talk = s.chat.length ? s.chat : [{from: 'ai', text: c.hello}];
    return `<div class="aihead">${icon('sparkles')}<h2>${c.name}</h2>${s.chat.length ? action('ws-clear', '清除對話') : ''}</div>
      <div class="talk" id="talk" aria-live="polite">${talk.map(m => `<div class="${m.from === 'ai' ? 'answer' : 'mine'}"><p>${esc(m.text)}</p></div>`).join('')}${u.busy ? '<div class="answer wait"><p>正在思考並調整計畫…</p></div>' : pending(u.pending)}</div>
      ${u.busy ? '' : `<div class="choices">${c.hints.map(h => `<button class="choice" data-act="ws-hint">${h}</button>`).join('')}</div>`}
      <div class="wscompose">${u.image ? `<div class="attach"><img src="${u.image}" alt="待送出的照片">${action('ws-detach', '移除照片')}</div>` : ''}
      <div class="entry">${tab === 'diet' ? mini('ws-photo', 'camera', '附上餐點照片') : ''}<textarea id="wsText" rows="2" maxlength="800" aria-label="和${c.name}說" placeholder="${c.ask}">${esc(u.draft)}</textarea>${mini('ws-mic', 'mic', '語音輸入')}<button class="icon" data-act="ws-send" aria-label="送出" title="送出" ${u.busy ? 'disabled' : ''}>${icon('arrow-right')}</button></div></div>`;
  }
  function records(key) {
    let html = '';
    details({...ctx, show: (_, body, buttons = '') => { html = `<div class="flow">${body}</div>${buttons ? `<div class="foot">${buttons}</div>` : ''}`; }}, key);
    // The in-page assistant replaces the coach dialog on this tab.
    return html.replace('data-act="coach"', 'data-act="ws-focus"');
  }
  let shown = '';
  function draw(key = shown) {
    if (!key || key !== shown && !TAB[key]) return;
    shown = key; current = TAB[key];
    const tab = current, s = state(tab), page = $('page'), typing = document.activeElement?.id === 'wsText', caret = $('wsText')?.selectionStart;
    const warn = tab === 'move' && level(readings({[app.date]: app.data.days[app.date] || {}}).at(-1) || {}) === 'severe';
    if (tab === 'diet') {
      const planOpen = page.querySelector('#diet-plan')?.open || false;
      const l = ledgerSections(app);
      page.innerHTML = `<h1 class="wstitle" tabindex="-1">飲食管理</h1>${l.prefix}
        <div class="diet-energy chunk">${l.energy}</div>
        <div class="diet-layout">
          <div class="diet-left"><section class="diet-records wsrecords">${l.records}</section>
            <aside class="wschat diet-chat">${assistant(tab,s)}</aside></div>
          <div class="diet-right"><section class="diet-nutrition">${l.nutrition}${l.tip}</section>
            <details class="diet-plan chunk" id="diet-plan" ${planOpen?'open':''}><summary>健康指標與每日習慣</summary>
              ${goals(tab,s.goals)}${board(tab,s)}</details></div>
        </div>`;
    } else {
    page.innerHTML = `<h1 class="wstitle" tabindex="-1">${COPY[tab].title}</h1>${goals(tab, s.goals)}${warn ? '<p class="alert">今天的血壓達 180/110，請先休息並就醫確認，暫停運動。</p>' : ''}
      <div class="ws"><div class="wsmain">${board(tab, s)}</div><aside class="wschat">${assistant(tab, s)}</aside><section class="wsrecords">${records(key)}</section></div>`;
    }
    document.title = COPY[tab].title + ' · Vital-X';
    const talk = $('talk'), box = $('wsText');
    if (talk) talk.scrollTop = talk.scrollHeight;
    if (box) {
      box.oninput = () => { ui[tab].draft = box.value; };
      box.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(tab); } };
      if (typing) { box.focus({preventScroll: true}); box.setSelectionRange(caret, caret); }
    }
  }
  const redraw = () => { if (shown) draw(); };
  const pick = (done, camera) => pickPhoto(camera, done, e => toast(ctx.explain(e)));
  async function send(tab, given) {
    const u = ui[tab], message = (given ?? u.draft).trim(), image = u.image, date = app.date;
    if (u.busy) return;
    if (!message && !image) return toast('請先輸入內容。');
    if (!app.data.consent) return toast('請先同意啟用 AI 助理。');
    stopVoice?.(); stopVoice = null;
    const s = state(tab), said = message || '請看這張照片';
    Object.assign(u, {busy: true, pending: null, draft: '', image: ''});
    const past = s.chat.slice(-8);
    app.data.chats = {...app.data.chats, [tab]: [...s.chat, {from: 'user', text: said}]}; // shown now, stored with the reply
    redraw();
    abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 80000);
    try {
      const r = await coachAI({kind: 'chat', tab, text: said, history: past, context: aiContext(app.data, date, tab),
        ...(image ? {image: {mime: 'image/jpeg', data: image.split(',')[1]}} : {})}, abort.signal);
      let changed = 0;
      await commit(data => {
        const board = data.boards?.[tab] || [], chosen = data.goals?.[tab] || [], out = applyOps(board, chosen, r.ops);
        const plan = r.ops.find(o => o.op === 'plan'), day = data.days[date] ??= {};
        const usable = plan && date === today() && !activityPaused(data, date);
        changed = out.changed + (usable ? 1 : 0);
        if (changed) {
          remember(data, tab, usable ? {date, plan: day.plan || []} : {});
          put(data, 'boards', tab, out.board); put(data, 'goals', tab, out.goals);
          if (usable) { const kept = (day.plan || []).filter(p => p.done);
            day.plan = [...kept, ...plan.items.map((p, i) => ({id: 'ai-' + i + '-' + crypto.randomUUID().slice(0, 8), name: p.name, detail: p.detail, done: false}))]; }
        }
        put(data, 'chats', tab, [...(data.chats?.[tab] || []).filter((m, i, all) => !(i === all.length - 1 && m.from === 'user' && m.text === said)), {from: 'user', text: said}, {from: 'ai', text: r.message}].slice(-20));
      });
      u.pending = r.meal || r.values ? {meal: r.meal, values: r.values, date} : null;
      if (changed) toast(`已更新 ${changed} 處，可按「復原上次修改」。`);
    } catch (e) {
      app.data.chats = {...app.data.chats, [tab]: s.chat};
      u.draft ||= message; u.image ||= image;
      toast(e.name === 'AbortError' ? '等候過久，請再試一次。' : ctx.explain(e));
    } finally { clearTimeout(timer); u.busy = false; redraw(); }
  }
  async function run(key, id, el) {
    const tab = current, u = ui[tab];
    switch (key) {
      case 'ws-goal': return commit(data => {
        const next = toggleGoal(tab, id, data.boards?.[tab] || [], data.goals?.[tab] || []);
        remember(data, tab); put(data, 'boards', tab, next.board); put(data, 'goals', tab, next.goals);
      });
      case 'ws-tick': return commit((data, day) => { day.checks = {...day.checks}; if (day.checks[id]) delete day.checks[id]; else day.checks[id] = true; });
      case 'ws-remove': await commit(data => { remember(data, tab); put(data, 'boards', tab, (data.boards?.[tab] || []).filter(b => b.id !== id)); }); return toast('已移除，可按「復原上次修改」。');
      case 'ws-undo': await commit(data => {
        const list = [...(data.undo?.[tab] || [])], back = list.pop();
        if (!back) return;
        put(data, 'undo', tab, list); put(data, 'boards', tab, back.board); put(data, 'goals', tab, back.goals);
        if (back.plan) (data.days[back.date] ??= {}).plan = back.plan;
      }); return toast('已復原。');
      case 'ws-ask': u.draft = `把「${state(tab).board.find(b => b.id === id)?.title || ''}」改成`; redraw(); $('wsText')?.focus(); return $('wsText')?.scrollIntoView({block: 'center'});
      case 'ws-focus': document.querySelector('.wschat')?.scrollIntoView({block: 'start', behavior: 'smooth'}); $('wsText')?.focus({preventScroll: true}); return;
      case 'ws-consent': return commit(data => { data.consent = today(); });
      case 'ws-clear': u.pending = null; return commit(data => put(data, 'chats', tab, []));
      case 'ws-hint': send(tab, el.textContent); return;
      case 'ws-send': send(tab); return;
      case 'ws-photo': return pick(src => { ui.diet.image = src; redraw(); });
      case 'ws-detach': u.image = ''; return redraw();
      case 'ws-tongue': return pick(async src => { await ctx.cloud.addPhoto({kind: 'tongue', date: today(), image: src, note: ''}); photos = await ctx.cloud.photos(); redraw(); toast('已保存舌照。'); }, true);
      case 'ws-look': { const p = photos?.find(x => x.id === id); if (!p) return; ui.diet.image = p.image; send('diet', `這是我 ${p.date} 的舌照，請描述看到的顏色和舌苔，並調整飲食計畫。`); return; }
      case 'ws-photo-remove': if (el.dataset.sure) { await ctx.cloud.removePhoto(id); photos = photos.filter(p => p.id !== id); redraw(); return toast('已刪除舌照。'); }
        el.dataset.sure = '1'; el.classList.add('sure'); return toast('再按一次刪除，刪除後無法復原。');
      case 'ws-mic': if (stopVoice) { stopVoice(); stopVoice = null; return; }
        toast('聆聽中。語音可能由瀏覽器服務商處理，再按一次停止。');
        stopVoice = listen($('wsText'), () => { stopVoice = null; }, t => { stopVoice = null; toast(t); }); return;
      case 'ws-skip': u.pending = null; return redraw();
      case 'ws-save': { const p = u.pending; if (!p) return; u.pending = null;
        const time = new Date().toLocaleTimeString('zh-TW', {timeZone: 'Asia/Taipei', hourCycle: 'h23', hour: '2-digit', minute: '2-digit'});
        try { await commit(data => { const day = data.days[p.date] ??= {};
          if (p.meal) day.meals = [...(day.meals || []), {...p.meal, id: crypto.randomUUID(), time, tags: [], items: [], source: 'AI 粗估'}];
          if (p.values) setMeasurementValues(day, p.values, data.measurements, p.date === today() ? timeNow() : null); }); } catch (e) { u.pending = p; throw e; }
        return toast('已記錄。'); }
    }
  }
  return {draw, run, leave() { shown = ''; stopVoice?.(); stopVoice = null; }, reset() { photos = null; abort?.abort(); for (const u of Object.values(ui)) Object.assign(u, {draft: '', image: '', pending: null}); }};
}
