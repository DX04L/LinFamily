// Meal photo flow: camera first, then one tap for advice or a text record. The photo lives in memory only.
import {icon} from './icons.js?v=3';
import {$, esc, action, tip} from './dashboard.js?v=4';
import {mealDetails, notice} from './details.js?v=4';
import {fmt, history, today} from './model.js?v=4';
import {coachAI, pickPhoto, thumbnail} from './input.js?v=3';
import {CONSENT, aiContext} from './workspace.js?v=2';

export const ADVICE = {now: ['utensils', '這餐怎麼吃'], swap: ['rotate-ccw', '可以換成什麼'], next: ['calendar-clock', '下一餐怎麼配']};
// One Firestore document holds a whole month (1 MiB limit), so a very full month keeps the text and drops the picture.
export const roomForThumb = (days, date) =>
  JSON.stringify(Object.entries(days).filter(([d]) => d.slice(0, 7) === date.slice(0, 7))).length < 700000;

export function plate(ctx) {
  const {app, show, close, commit, toast} = ctx;
  let s = null, abort = null;
  const alive = job => s === job && !!$('plate');

  function open(camera = true) {
    // A past day is usually filled in from the album, so let the phone offer both.
    pickPhoto(camera && app.date === today(), src => {
      clean();
      s = {src, note: '', want: '', busy: false, result: null, saved: null};
      draw();
    }, e => toast(ctx.explain(e)));
  }
  function clean() { abort?.abort(); abort = null; s = null; }

  const noteBox = label => `<label class="platenote">${label}<textarea id="plateNote" rows="1" maxlength="300" placeholder="例如：飯只吃一半、飲料無糖">${esc(s.note)}</textarea></label>`;
  const button = (key, glyph, label, cls) => action(key, icon(glyph) + label, cls);
  function result() {
    const {meal, message, advice} = s.result;
    const cards = s.want === 'advice' && advice ? `<div class="advice">${Object.entries(ADVICE).filter(([k]) => advice[k]).map(([k, [glyph, title]]) =>
      `<section><h3>${icon(glyph)}${title}</h3><p>${esc(advice[k])}</p></section>`).join('')}</div>` : '';
    return `<div class="platehead"><img src="${s.src}" alt="這次拍的餐點"><div>${s.saved ? `<span class="savedtag">${icon('circle-check')}已記錄 ${esc(s.saved.time)}</span>` : ''}
      <h3>${esc(meal?.name || '沒有認出餐點')}</h3>${meal ? `<p>${esc(meal.items.join('、'))}</p>` : ''}</div></div>` +
      (meal ? mealDetails(meal) : '') + (meal && !cards ? '' : notice(message)) + cards +
      (meal ? '<small>AI 依照片粗估，份量不對可以補充一句再估一次。</small>' : '') + noteBox('補充或更正') + `<div class="inline">${action('pl-again', '重新估算')}${s.saved ? action('pl-undo', '取消這筆紀錄') : ''}</div>`;
  }
  function draw() {
    const agreed = !!app.data.consent, r = s.result;
    let body, foot = '';
    if (s.busy) body = `<img class="plateshot" src="${s.src}" alt="這次拍的餐點"><p class="wait" role="status">${s.want === 'advice' ? '正在看照片、準備建議…' : '正在把照片整理成文字紀錄…'}</p>`;
    else if (r) {
      body = result();
      foot = (s.want !== 'advice' && r.advice ? button('pl-advice', 'sparkles', '給建議', 'secondary') : button('pl-camera', 'camera', s.saved ? '再拍一張' : '重拍', 'secondary')) +
        (s.saved || !r.meal ? action('close', '完成', 'primary') : button('pl-record', 'check', '記錄這餐', 'primary'));
    } else {
      body = `<img class="plateshot" src="${s.src}" alt="這次拍的餐點">${noteBox('補充說明（可不填）')}${agreed ? '' : notice(CONSENT)}
        <small>照片只用來分析，不會存檔。記錄時只留文字和一張小縮圖。</small><div class="inline">${action('pl-camera', '重拍')}${action('pl-text', '改用文字輸入')}</div>`;
      foot = button('pl-advice', 'sparkles', agreed ? '給建議' : '同意並給建議', 'secondary') + button('pl-record', 'check', agreed ? '記錄' : '同意並記錄', 'primary');
    }
    show('記錄飲食', `<div id="plate">${body}</div>`, foot);
    if ($('plateNote')) $('plateNote').oninput = e => { s.note = e.target.value; };
  }

  async function analyse() {
    const job = s, mine = abort = new AbortController(), timer = setTimeout(() => mine.abort(), 60000);
    let problem = '';
    job.busy = true; draw();
    try {
      if (!app.data.consent) await commit(data => { data.consent = today(); });
      if (!alive(job)) return;
      const reply = await coachAI({kind: 'plate', text: job.note.trim(), context: aiContext(app.data, app.date, 'diet'),
        image: {mime: 'image/jpeg', data: job.src.split(',')[1]}}, mine.signal);
      if (!alive(job)) return;
      job.result = {meal: reply.meal, message: reply.message, advice: reply.advice};
      // A correction to a saved meal replaces that same record.
      if (reply.meal && (job.want === 'record' || job.saved)) await save(job);
    } catch (e) {
      problem = e.name === 'AbortError' ? '等候過久，請再試一次。' : ctx.explain(e);
    } finally {
      clearTimeout(timer); job.busy = false;
      if (alive(job)) { draw(); if (problem) toast(problem); } // drawing clears the message
    }
  }
  async function save(job) {
    const {meal} = job.result, thumb = await thumbnail(job.src).catch(() => '');
    if (!alive(job)) return;
    const id = job.saved?.id || crypto.randomUUID();
    const time = job.saved?.time || new Date().toLocaleTimeString('zh-TW', {timeZone: 'Asia/Taipei', hourCycle: 'h23', hour: '2-digit', minute: '2-digit'});
    await commit((data, day) => {
      const item = {...meal, id, time, tags: [], source: 'AI 看照片粗估', query: meal.items.join('、') || meal.name,
        ...(thumb && roomForThumb(data.days, app.date) ? {thumb} : {})};
      const meals = day.meals || [];
      day.meals = meals.some(m => m.id === id) ? meals.map(m => m.id === id ? item : m) : [...meals, item];
    });
    job.saved = {id, time};
    if (alive(job)) setTimeout(() => alive(job) && toast(`已記錄 ${fmt(meal.kcal)} kcal · ` + tip(app.data.days[app.date], history(app.data, app.date).profile)));
  }
  async function run(key) {
    if (key === 'pl-camera' || key === 'pl-album') return open(key === 'pl-camera');
    if (key === 'pl-text') { clean(); return ctx.chat.begin('meal'); }
    if (!s || s.busy) return;
    const job = s;
    switch (key) {
      case 'pl-advice': s.want = 'advice'; if (s.result) return draw(); analyse(); return;
      case 'pl-record': s.want = s.result ? s.want : 'record';
        if (!s.result) { analyse(); return; }
        await save(job); if (alive(job)) draw(); return;
      case 'pl-again': if (!s.note.trim()) { toast('先寫一句要補充或更正的內容。'); $('plateNote').focus(); return; } analyse(); return;
      case 'pl-undo': {
        const {id} = s.saved;
        await commit((data, day) => { day.meals = (day.meals || []).filter(m => m.id !== id); });
        job.saved = null; if (alive(job)) { draw(); toast('已取消這筆紀錄。'); }
      }
    }
  }
  return {open, run, clean};
}
