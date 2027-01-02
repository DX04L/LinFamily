// Blood pressure page and checkup tab.
import {icon} from './icons.js?v=3';
import {$, esc, action, pageTop} from './dashboard.js?v=5';
import {mini, line, notice} from './details.js?v=5';
import {today} from './model.js?v=4';
import {NOTE_MAX, cleanNote, connect, level, plausible, readings, same, severeText, support, week722} from './bp.js?v=2';
import {CATALOG, KINDS, MAIN, STATUS, cleanEvents, cleanReport, reportFiles, referenceFlag, compare, followUps, partDate, putEvent, search, sorted, timeline} from './reports.js?v=4';
import {reportEditor} from './report-edit.js?v=3';
import {usedDevices} from './device-page.js?v=5';
import {connectHelp, copyFlag, explainConnect, remember} from './remember.js?v=3';
import {lineChart} from './charts.js?v=5';
import {addWeight, pressurePoints, readingKey, weightDay} from './measurements.js?v=1';
import {measureGear, trendSwitch, trendDot, openMeasureSettings, saveMeasureSettings} from './measure-ui.js?v=2';
import {coachAI, photo} from './input.js?v=3';
import {addVisitCandidates,cleanVisitCandidates,cleanVisits} from './visits-model.js?v=1';
import {visitFields} from './visits.js?v=1';

const LEVEL = {ok: '在目標內', high: '偏高', severe: '非常高'}, FLAG = {H: '偏高', L: '偏低', A: '異常'};
const DASH = ['weight', 'height', 'waist', 'ldl', 'hdl', 'tg', 'tc', 'fast', 'a1c'];
const badge = (kind, label) => `<span class="badge ${kind}">${label}</span>`;
const base64 = file => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result.split(',')[1]); r.onerror = () => reject(Error('無法讀取檔案。')); r.readAsDataURL(file); });

export function clinic(ctx) {
  const {app, commit, toast} = ctx;
  const memory = remember('bp');
  let shown = '', stop = null, trying = null, status = '', inbox = [], form = {sys: '', dia: '', pulse: ''};
  let filter = 'all', noting = false, notes = {}, armed = ''; // notes: what is being typed, by reading key, until saved. armed: the record whose X was pressed once
  const saving = new Map();
  let draft = null, originals = [], working = '', query = '', all = false;
  let visitDraft = [];
  let update = null, extra = []; // the open update form, and updates that came with a data file
  const page = () => $('page');
  const editing=reportEditor(ctx,()=>redraw());
  let photoRoot = null, picker = null, importEpoch = 0;
  function clearPicker() { picker?.destroy(); photoRoot?.remove(); picker = photoRoot = null; }
  function mountPicker() {
    const slot = $('cl-photo-slot');
    if (!slot) { picker?.setDisabled(true); return; }
    if (!picker && typeof globalThis.mountPhotoInput === 'function') {
      photoRoot = document.createElement('div'); photoRoot.className = 'report-photo-picker';
      slot.append(photoRoot);
      picker = globalThis.mountPhotoInput(photoRoot, {onError: toast});
    } else if (picker) slot.append(photoRoot);
    if (picker) picker.setDisabled(false);
    else { slot.textContent = '照片引擎載入失敗，請重新整理，或使用報告檔案備用入口。'; $('cl-photo-submit').hidden = true; }
  }
  function normalizeOriginal(f) {
    const types = {jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',bmp:'image/bmp',avif:'image/avif',heic:'image/heic',heif:'image/heif',tif:'image/tiff',tiff:'image/tiff'};
    const mime = f.type || types[f.name?.split('.').pop().toLowerCase()];
    if (mime !== 'application/pdf' && !Object.values(types).includes(mime)) throw Error('請使用 PDF 或常見的照片格式（JPEG、PNG、WebP 等）。');
    if (f.size > 10e6) throw Error('每個原始檔請控制在 10 MB 以內。');
    return f.name && f.type === mime ? f : new File([f], f.name || '照片', {type: mime});
  }

  const recordHead = rows => `<div class="measure-head"><h3>紀錄</h3>${!rows ? '' : noting ? action('cl-note-done', '完成', 'secondary bp-note-done')
    : `<button class="measure-gear" data-act="cl-note-start" aria-label="寫備註或刪除紀錄" title="寫備註或刪除紀錄">${icon('pencil')}</button>`}</div>`;
  function record(r, used) {
    const key = readingKey(r), note = notes[key] ?? r.note ?? '';
    const side = noting
      ? `<input class="bp-note-input" data-bp-note="${esc(key)}" maxlength="${NOTE_MAX}" value="${esc(note)}" placeholder="備註" aria-label="${esc(r.date + ' ' + r.time)} 的備註"><label class="bp-important"><input type="checkbox" data-bp-important="${esc(key)}" ${r.important ? 'checked' : ''} aria-label="${esc(r.date + ' ' + r.time)} 標為重要事件"><span>重要</span></label><button class="bp-note-x${armed === key ? ' sure' : ''}" data-act="cl-record-delete" data-id="${esc(key)}" aria-label="刪除這筆紀錄" title="刪除這筆紀錄">${icon('x')}</button>`
      : `${r.note ? `<span class="bp-note-text">${esc(r.note)}</span>` : ''}${r.important ? badge('important', '重要') : ''}${badge(level(r), LEVEL[level(r)])}`;
    return `<div class="mealrow measure-record${noting ? ' noting' : ''}${r.important ? ' important' : ''}">${trendDot(used)}<div><b>${r.sys}/${r.dia}</b><small>${r.date} ${r.time}${r.pulse ? ` · 脈搏 ${r.pulse}` : ''} · ${r.src === 'ble' ? '藍牙' : '手動'}</small></div>${side}</div>`;
  }
  async function saveNote(key, value) {
    const note = cleanNote(value), [date, id] = [key.slice(0, 10), key.slice(11)];
    const row = app.data.days[date]?.bp?.find(r => r.id === id);
    if (!row) { delete notes[key]; return; }
    if ((row.note || '') === note) { delete notes[key]; return; }
    if (saving.get(key) === note) return;
    saving.set(key, note);
    try {
      await commit(data => { const r = data.days[date]?.bp?.find(x => x.id === id); if (!r) return; if (note) r.note = note; else delete r.note; });
      if (notes[key] === value) delete notes[key];
      redraw();
    } catch (error) { toast(ctx.explain ? ctx.explain(error) : String(error.message || error)); }
    finally { if (saving.get(key) === note) saving.delete(key); }
  }

  async function saveImportant(key, on) {
    const [date, id] = [key.slice(0, 10), key.slice(11)];
    try {
      await commit(data => { const r = data.days[date]?.bp?.find(x => x.id === id); if (!r) return; if (on) r.important = true; else delete r.important; });
      redraw();
    } catch (error) { toast(ctx.explain ? ctx.explain(error) : String(error.message || error)); redraw(); }
  }

  function bpPage() {
    const list = readings(app.data.days).filter(r => r.date <= app.date), w = week722(app.data.days, app.date), why = support();
    const cell = (name, x) => `<div><span>${name}</span><b>${x.sys === null ? '—' : x.sys + '/' + x.dia}</b><small>${x.count} 次</small></div>`;
    const recent = pressurePoints(list, app.data.measurements, filter).slice(-30);
    const marked = new Set(recent.map(readingKey));
    const line2 = key => recent.map((r, x) => ({x, label: r.date.slice(5).replace('-', '/') + ' ' + r.time, v: r[key], ...(r.note ? {note: r.note} : {}), ...(r.important ? {important: true} : {})}));
    const users = [...new Set(inbox.map(r => r.user))].length > 1;
    const pulses = recent.map((r, x) => ({x, label: r.date.slice(5).replace('-', '/') + ' ' + r.time, v: r.pulse, ...(r.note ? {note: r.note} : {}), ...(r.important ? {important: true} : {})})).filter(p => p.v);
    return `<div class="two">
      <section class="chunk"><h3>近 7 天平均</h3><p class="figure"><b>${w.all.sys === null ? '—' : w.all.sys + '/' + w.all.dia}</b> mmHg ${w.all.count ? badge(level(w.all), LEVEL[level(w.all)]) : ''}</p>
        <div class="split">${cell('早上', w.morning)}${cell('晚上', w.evening)}<div><span>722 進度</span><b>${w.sessions} / 14</b><small>回合</small></div></div>
        <p>722：連續 7 天，早晚各量一回，每回量 2 次。居家目標低於 130/80。</p></section>
      <section class="chunk"><h3>藍牙血壓計</h3>${usedDevices(app.data, 'bp')}${why ? `<p>${why}</p>` : `<p>${memory.known() ? '量完血壓後按下連接，會自動找到你的血壓計。' : '量完血壓後按下連接，再選你的血壓計。第一次可能需要在血壓計上按住藍牙或記憶鍵。'}</p>
        ${stop || trying ? action('cl-stop', stop ? '結束接收' : '取消連接', 'secondary wide') : `<button class="primary wide" data-act="cl-connect">${icon('activity')}連接血壓計</button>${connectHelp(memory, 'cl')}`}`}
        <p class="state" role="status">${esc(status)}</p>
        ${inbox.length ? `<div class="inbox"><b>收到 ${inbox.length} 筆新讀數</b>${users ? '<p>血壓計上有不同使用者的紀錄，請只勾選自己的。</p>' : ''}${inbox.map((r, i) => `<label class="pickrow"><input type="checkbox" data-pick="${i}" ${r.pick ? 'checked' : ''}><span>${r.date.slice(5)} ${r.time}${users && r.user !== null ? ` · 使用者 ${r.user}` : ''}${r.dated ? '' : ' · 接收時間'}</span><b>${r.sys}/${r.dia}</b></label>`).join('')}${action('cl-keep', '存入勾選的讀數', 'primary wide')}</div>` : ''}</section></div>
      <section class="chunk"><h3>手動輸入${app.date === today() ? '' : `（記在 ${app.date}）`}</h3><div class="bpform">${[['sys', '收縮壓', 120], ['dia', '舒張壓', 75], ['pulse', '脈搏（選填）', 72]].map(([k, l, p]) => `<label>${l}<input inputmode="numeric" maxlength="3" data-bp="${k}" value="${esc(form[k])}" placeholder="例 ${p}"></label>`).join('')}${action('cl-add', '記錄', 'primary')}</div></section>
      <section class="chunk"><div class="measure-head"><h3>趨勢（最近 ${recent.length} 次）</h3>${trendSwitch('cl', filter)}</div>
        ${recent.length ? lineChart([{name: '收縮壓', points: line2('sys')}, {name: '舒張壓', points: line2('dia')}], {unit: 'mmHg', title: '血壓趨勢', even: true, single: true, lines: [{v: 130, name: '目標上限 130/80', s: 1}, {v: 80, name: '', s: 2}]}) : '<p>這個時段尚無紀錄。</p>'}<p class="hint">依量測設定選取早晚代表值，缺測不補值。點一下或滑過可看時間與數值。</p></section>
      <section class="chunk" id="pulseTrend"><div class="measure-head"><h3>心跳趨勢（最近 ${pulses.length} 次）</h3>${trendSwitch('cl', filter)}</div>${pulses.length ? lineChart([{name: '心跳', points: pulses}], {unit: '次/分', title: '心跳趨勢', even: true, single: true}) : '<p>這個時段尚無心跳紀錄。</p>'}<p class="hint">跟隨血壓趨勢的量測，有心跳數值才顯示。</p></section>
      <section class="chunk">${recordHead(list.length)}<p class="hint">${noting ? '在右側欄位寫備註，離開欄位或按 Enter 就會儲存。勾「重要」會在趨勢圖上圈出來。按叉叉兩次可刪除整筆紀錄。' : '彩色圓點＝納入目前趨勢圖；所有有效讀數均保留。按筆可寫備註或刪除。'}</p>
        ${list.length ? list.slice(-60).reverse().map(r => record(r, marked.has(readingKey(r)))).join('') : '<p>還沒有血壓紀錄。</p>'}</section>`;
  }

  function table() {
    const {columns, lines, groups} = compare(app.data.checkups), rows = all ? lines : lines.filter(x => MAIN.includes(x.key) || x.cells.some(c => c?.flag));
    const show = c => c ? `${c.value ?? esc(c.text)}${c.flag ? ' ' + badge('flag', (referenceFlag(c.value,c.ref,c.unit)===null?'原報告：':'')+FLAG[c.flag]) : ''}` : '—';
    const change = x => x.delta === null ? '—' : x.delta === 0 ? '持平' : (x.delta > 0 ? '▲ ' : '▼ ') + Math.abs(x.delta);
    const dateLabel = c => esc(c.date.replaceAll('-', '/'));
    const grouped = groups.map(g=>({g,items:rows.filter(x=>x.group===g)})).filter(g=>g.items.length);
    const wide = `<div class="tablewrap report-compare-table"><table><thead><tr><th scope="col">項目</th>${columns.map(c => `<th scope="col">${c.date.slice(0, 4)}<small>${c.date.slice(5).replace('-', '/')}</small></th>`).join('')}${columns.length > 1 ? '<th scope="col">變化</th>' : ''}<th scope="col">參考值</th></tr></thead>
      <tbody>${grouped.map(({g,items})=>`<tr class="group"><th colspan="${columns.length + (columns.length > 1 ? 3 : 2)}" scope="colgroup">${esc(g)}</th></tr>`+items.map(x=>`<tr><th scope="row">${esc(x.name)}<small>${esc(x.unit)}</small></th>${x.cells.map(c=>`<td>${show(c)}</td>`).join('')}${columns.length>1?`<td>${change(x)}</td>`:''}<td class="refcell">${esc(x.ref)}</td></tr>`).join('')).join('')}</tbody></table></div>`;
    const mobile = `<div class="report-compare-mobile">${grouped.map(({g,items})=>`<section class="report-compare-group"><h4>${esc(g)}</h4>${items.map(x=>`<div class="report-compare-item"><div class="report-compare-name"><b>${esc(x.name)}</b><small>${esc(x.unit)}</small></div><dl class="report-compare-values">${columns.map((col,i)=>`<div><dt>${dateLabel(col)}</dt><dd>${show(x.cells[i])}</dd></div>`).join('')}</dl><dl class="report-compare-meta">${columns.length>1?`<div><dt>變化</dt><dd>${change(x)}</dd></div>`:''}<div><dt>參考值</dt><dd>${esc(x.ref)||'—'}</dd></div></dl></div>`).join('')}</section>`).join('')}</div>`;
    return wide + mobile + action('cl-all', all ? '只看重點項目' : `顯示全部 ${lines.length} 項`);
  }
  const about = e => app.data.checkups?.[e.report]?.findings.find(f => f.id === e.finding);
  const when = e => e.date ? e.date.replaceAll('-', '/') : '日期未填';
  function updates() {
    const list = timeline(app.data.events), linked = update?.finding && about(update);
    const options = (map, chosen) => Object.entries(map).map(([k, v]) => `<option value="${k}" ${k === chosen ? 'selected' : ''}>${v}</option>`).join('');
    const formHtml = () => `<div class="updform">${linked ? `<p>更新「${esc(linked.title)}」</p>` : ''}
      <div class="bpform"><label>類型<select data-upd="kind">${options(KINDS, update.kind)}</select></label>
      <label>日期（可只填年月）<input data-upd="date" maxlength="10" placeholder="例 2026-12" value="${esc(update.date)}"></label>
      ${linked ? `<label>追蹤進度<select data-upd="status">${options(STATUS, update.status)}</select></label>` : ''}</div>
      <label>發生了什麼<input data-upd="title" maxlength="80" placeholder="例如：完成某項手術、開始用藥" value="${esc(update.title)}"></label>
      <label>處置方式（選填）<textarea data-upd="note" rows="2" maxlength="300" placeholder="填寫已採取的處置、就診結果或後續安排">${esc(update.note)}</textarea></label>
      <div class="inline">${action('cl-upd-save', '儲存更新', 'primary')}${action('cl-upd-cancel', '取消', 'secondary')}</div></div>`;
    return `<section class="chunk" id="clUpdates">${editing.header("events","狀況更新")}${editing.mode()==="events"?editing.eventRows():`<p>健檢後的手術、就診或用藥變化記在這裡。原始報告不會被改動，AI 助理會以這裡的最新狀況為準。</p>
      ${update ? formHtml() : action('cl-upd-new', '新增更新', 'secondary')}
      ${list.map(e => `<div class="mealrow"><div><b>${esc(e.title)}</b><small>${esc([when(e), KINDS[e.kind], about(e) && '關於：' + about(e).title].filter(Boolean).join(' · '))}</small>${e.note ? `<small>處置方式：${esc(e.note)}</small>` : ''}</div></div>`).join('')}`}</section>`;
  }
  const openUpdate = value => { update = {kind: 'other', date: '', title: '', note: '', ...value}; redraw(); $('clUpdates')?.scrollIntoView({block: 'center'}); page().querySelector(value.finding?'[data-upd="note"]':'[data-upd="title"]')?.focus({preventScroll: true}); };
  function results() {
    const found = search(app.data.checkups, query);
    if (!found) return '';
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const later = timeline(app.data.events).filter(e => { const s = [e.date, KINDS[e.kind], e.title, e.note, about(e)?.title].join(' ').toLowerCase(); return words.every(w => s.includes(w)); });
    const newer = later.length ? `<h4>狀況更新</h4>${later.map(e => `<div class="found"><b>${esc(e.title)}</b><p>${esc([when(e), KINDS[e.kind], e.note].filter(Boolean).join(' · '))}</p></div>`).join('')}` : '';
    return newer + (found.length ? found.map(r => `<h4>${r.date}</h4>` + r.items.map(x => line(x.name, `${x.value ?? x.text} ${x.unit}${x.flag ? '（' + FLAG[x.flag] + '）' : ''}`)).join('') +
      r.findings.map(f => `<div class="found"><b>${esc(f.title)}</b><p>${esc(f.advice)}</p></div>`).join('')).join('') : newer ? '' : '<p>沒有符合的項目，換個關鍵字試試。</p>');
  }
  function visitReview() {
    return visitDraft.length ? `<h4>辨識到的看診／回診</h4><p>勾選要加入回診頁面的項目。請確認日期及時間；無法確認可留空。</p>${visitDraft.map((v,i)=>`<div class="report-visit"><label class="pickrow"><input type="checkbox" data-visit-pick="${i}" ${v.keep?'checked':''}>加入回診紀錄</label>${visitFields(v,'data-review-visit="'+i+'" data-visit-field')}</div>`).join('')}` : '';
  }
  const selectedVisits = () => {
    const selected=visitDraft.filter(v=>v.keep);
    if(selected.some(v=>!v.item.trim()))throw Error('請填寫已勾選的回診項目，或取消勾選。');
    return cleanVisitCandidates(selected);
  };
  function stageVisits(raw) { visitDraft=cleanVisitCandidates(raw).map(v=>({...v,keep:true})); }
  function carryVisits(data,source,candidates) {
    const before=cleanVisits(data.visits);
    const next=addVisitCandidates(before,candidates,source,()=>crypto.randomUUID());
    if(next.length>=500 && candidates.some(c=>!next.some(v=>v.date===c.date&&v.time===c.time&&v.item===c.item&&v.clinic===c.clinic)))throw Error('回診紀錄已達上限，請先整理。');
    data.visits=next;
  }
  async function saveVisitsOnly() {
    const candidates=selectedVisits();
    if(!candidates.length)return toast('請選取至少一項回診紀錄。');
    const source=draft?.date?'r-'+draft.date:'';
    await commit(data=>carryVisits(data,source,candidates));
    draft=null;originals=[];extra=[];visitDraft=[];working='';redraw();
    toast('已加入回診紀錄；這次未另存健檢報告與照片。');
  }
  function editor() {
    if(!draft)return `<section class="chunk"><h3>確認看診／回診</h3>${visitReview()}<div class="inline">${action('cl-visits-save','儲存回診','primary')}${action('cl-cancel','取消','secondary')}</div></section>`;
    return `<section class="chunk"><h3>確認後再存入</h3><p>請對照原始報告核對數字。留空的項目不會存。${originals.length ? (app.mode === 'cloud' ? `確認後會保存 ${originals.length} 個未裁切的原始檔。` : '目前非資料庫模式，不會保存原始檔。') : ''}</p>
      <div class="bpform"><label>檢查日期<input type="date" data-rep="date" max="${today()}" value="${esc(draft.date)}"></label><label>院所（選填）<input data-rep="clinic" maxlength="40" value="${esc(draft.clinic || '')}"></label></div>
      <div class="edititems">${draft.items.map((x, i) => `<label><span>${esc(x.name)}<small>${esc(x.unit)}</small></span><input data-item="${i}" maxlength="60" value="${esc(x.value ?? x.text ?? '')}"></label>`).join('')}</div>
      ${draft.findings.length ? `<h4>異常與追蹤</h4>${draft.findings.map(f => `<p>${esc(f.title)}${f.due ? `（${f.due} 前）` : ''}</p>`).join('')}` : ''}
      ${extra.length ? `<h4>一起加入的狀況更新</h4>${extra.map(e => `<p>${esc(e.title)}（${esc(when(e))}）</p>`).join('')}` : ''}
      ${visitReview()}
      <div class="inline">${action('cl-save', '確認存入', 'primary')}${visitDraft.length?action('cl-visits-save','只儲存回診','secondary'):''}${action('cl-cancel', '取消', 'secondary')}</div></section>`;
  }
  const originalControls=(r,attach=true)=>reportFiles(r).length ? `<div class="report-originals">${reportFiles(r).map((f,i)=>`<button class="link" data-act="cl-file" data-id="${r.id}" data-part="${i}" aria-label="下載 ${esc(f.name)}">${icon('file-heart')}原始檔${reportFiles(r).length>1?' '+(i+1):''}</button>`).join('')}</div>` : attach&&app.mode==='cloud'?`<button class="link" data-act="cl-attach" data-id="${r.id}">補上原始檔</button>`:'';
  function checkupPage() {
    const reports = sorted(app.data.checkups), todo = followUps(app.data.checkups), open = todo.filter(f => f.status !== 'done');
    return `<h1 class="wstitle" tabindex="-1">健檢紀錄</h1>
      ${working ? notice(working) : (draft || visitDraft.length) ? editor() : `<section class="chunk"><h3>新增健檢報告</h3><p>拍照、選擇或拖入報告照片（最多 6 張），可先裁切。按下 AI 辨識後，才會把選好的照片傳給 Google Gemini；核對後再存入。回診資訊也會帶入供確認。PDF 選取後送辨識，JSON 不經 AI。</p>
        <div id="cl-photo-slot"></div>
        <div class="inline"><button id="cl-photo-submit" class="primary" data-act="cl-photo">AI 辨識照片</button><button class="secondary" data-act="cl-import">${icon('clipboard-list')}PDF／JSON</button>${action('cl-manual', '手動輸入', 'secondary')}</div></section>`}
      ${updates()}
      ${open.length ? `<section class="chunk"><h3>健康追蹤（${open.length}）</h3>${open.map(f => `<div class="follow ${f.status}"><div><b>${esc(f.title)}</b><small>${[f.date.slice(0, 4) + ' 健檢', f.dept, f.due ? f.due + ' 前' : ''].filter(Boolean).map(esc).join(' · ')}</small>${f.advice ? `<details><summary>報告建議</summary><p>${esc(f.advice)}</p></details>` : ''}<button class="link" data-act="cl-upd-new" data-id="${f.report}_${f.id}" aria-label="更新狀況：${esc(f.title)}">更新狀況</button></div>
        ${f.level === 1 && f.status !== 'done' ? badge('flag', '優先') : ''}<span class="report-follow-choice"><select class="status report-follow-status" data-cl-follow-status="${f.report}_${f.id}" aria-label="追蹤狀態">${Object.entries(STATUS).map(([k,v])=>`<option value="${k}" ${k===f.status?"selected":""}>${v}</option>`).join("")}</select>${icon("chevron-down")}</span></div>`).join('')}</section>` : ''}
      ${reports.length ? `<section class="chunk"><h3>查詢</h3><label>輸入項目或關鍵字<input id="clQuery" type="search" maxlength="60" placeholder="例如：膽固醇、超音波、2026 異常" value="${esc(query)}"></label><div id="clFound">${results()}</div></section>
      <section class="chunk report-compare-section">${editing.header("compare","逐年比較")}${editing.mode()==="compare"?editing.compareTable():table()}${reports.length === 1 ? '<p>再加入另一年的報告，就會顯示變化。</p>' : ''}</section>
      <section class="chunk report-list-section">${editing.header("list","報告清單")}${editing.mode()==="list"?editing.listRows(r=>originalControls(r,false)):reports.slice().reverse().map(r=>`<div class="mealrow"><div><b>${r.date}</b><small>${esc(r.clinic)} · ${r.items.length} 項</small></div>${originalControls(r)}</div>`).join("")}</section>` : ""}`;
  }
  function draw(key = shown, force=false) {
    if (!['bp', 'checkup'].includes(key)) return;
    if(!force&&shown===key&&key==='checkup'&&editing.active()&&page().querySelector('.report-page'))return;
    if (shown === key && key === 'checkup' && picker?.isEditing() && !working && !draft) return;
    if (shown !== key) { noting = false; notes = {}; }
    if (key !== 'checkup') clearPicker();
    else if (photoRoot) photoRoot.remove();
    shown = key;
    const focus = document.activeElement?.dataset, mark = focus?.bp ? `[data-bp="${focus.bp}"]` : focus?.bpNote ? `[data-bp-note="${focus.bpNote}"]` : '';
    page().innerHTML = `${key === 'bp' ? pageTop('血壓與心跳', measureGear('cl')) : ''}<div class="flow clinic${key === 'checkup' ? ' report-page' : ''}">${key === 'bp' ? bpPage() : checkupPage()}</div>`;
    if (key === 'checkup') mountPicker();
    document.title = (key === 'bp' ? '血壓與心跳' : '健檢紀錄') + ' · Vital-X';
    const again = mark && page().querySelector(mark);
    if (again) { again.focus({preventScroll: true}); if (again.dataset.bpNote) again.setSelectionRange?.(again.value.length, again.value.length); }
  }
  const redraw = () => { if (shown) draw(shown,true); };
  document.addEventListener('input', e => {
    const d = e.target.dataset || {};
    if (d.bp) form[d.bp] = e.target.value;
    if (d.bpNote) notes[d.bpNote] = e.target.value;
    if (d.pick) inbox[d.pick].pick = e.target.checked;
    if (d.upd && update) update[d.upd] = e.target.value;
    if (d.visitPick !== undefined && visitDraft[d.visitPick]) visitDraft[d.visitPick].keep=e.target.checked;
    if (d.reviewVisit !== undefined && visitDraft[d.reviewVisit] && ['date','time','item','clinic'].includes(d.visitField)) visitDraft[d.reviewVisit][d.visitField]=e.target.value;
    if (d.rep && draft) draft[d.rep] = e.target.value;
    if (d.item && draft) { const x = draft.items[d.item], v = e.target.value.trim(), n = v === '' ? NaN : Number(v); x.value = Number.isFinite(n) ? n : null; x.text = Number.isFinite(n) ? '' : v; }
    if (e.target.id === 'clQuery') { query = e.target.value; $('clFound').innerHTML = results(); }
  });

  document.addEventListener('change', e => { const key = e.target.dataset?.bpNote; if (key && shown === 'bp') saveNote(key, e.target.value); });
  document.addEventListener('change', e => { const key = e.target.dataset?.bpImportant; if (key && shown === 'bp') saveImportant(key, e.target.checked); });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset?.bpNote) { e.preventDefault(); e.target.blur(); } });
  document.addEventListener('change',async e=>{
    const key=e.target.dataset?.clFollowStatus;if(!key)return;
    const [report,finding]=key.split('_'),status=e.target.value;
    if(!Object.hasOwn(STATUS,status)||!await editing.confirmLeave())return redraw();
    try{await commit(data=>{const f=data.checkups?.[report]?.findings.find(x=>x.id===finding);if(f)f.status=status;});redraw();toast('已更新健康追蹤。');}
    catch(error){toast(ctx.explain(error));redraw();}
  });
  function choose(accept, multiple, done) {
    const input = document.createElement('input');
    Object.assign(input, {type: 'file', accept, multiple});
    input.hidden = true; document.body.append(input);
    input.oncancel = () => input.remove();
    input.onchange = () => { input.remove(); if (input.files.length) done([...input.files]).catch(e => { working = ''; toast(ctx.explain(e)); redraw(); }); };
    input.click();
  }
  async function importFiles(files, sourceFiles = files) {
    const epoch = importEpoch;
    if (working) return;
    const json = files.find(f => /\.json$/i.test(f.name)), docs = files.filter(f => f !== json), pdf = docs.find(f => f.type === 'application/pdf');
    if (json) {
      if (json.size > 500000) throw Error('資料檔太大。');
      let raw; try { raw = JSON.parse(await json.text()); } catch { throw Error('資料檔格式不正確。'); }
      if (epoch !== importEpoch) return;
      if (!pdf && docs.length > 6) throw Error('每份報告最多保存 6 個原始檔。');
      const keep = (pdf ? [pdf] : docs).map(normalizeOriginal);
      stageVisits(raw.visits);
      draft = cleanReport({...raw, file: null, files: null}); extra = cleanEvents(raw.events).map(e => ({...e, status: raw.events.find(x => x?.id === e.id).status}));
      if (extra.length && (!draft || app.data.checkups?.[draft.id]) && !visitDraft.length) { // the report is already stored, so add only what is new
        const fresh = extra.filter(e => !(app.data.events || []).some(x => x.id === e.id));
        draft = null; extra = [];
        await commit(data => addEvents(data, fresh)); redraw();
        return toast(fresh.length ? `已加入 ${fresh.length} 筆狀況更新。` : '這些狀況更新先前已加入。');
      }
      if (!draft && !visitDraft.length) throw Error('資料檔裡沒有可用的健檢或回診資料。');
      originals = keep;
    } else {
      extra = [];
      if (!pdf && docs.length > 6) throw Error('每次最多辨識 6 張照片，請先移除多餘照片。');
      const keep = (pdf ? [pdf] : sourceFiles).map(normalizeOriginal);
      if (!keep.length) throw Error('請先加入報告照片。');
      working = 'AI 正在讀取報告，頁數多時約需一分鐘，請不要關閉頁面。'; redraw();
      const send = pdf ? [{mime: 'application/pdf', data: await base64(pdf)}] : [];
      if (!pdf) for (const f of docs) send.push({mime: 'image/jpeg', data: (await photo(f)).split(',')[1]});
      if (!send.length) throw Error('請選擇 PDF、照片或資料檔。');
      if (send[0].data.length > 11200000) throw Error('PDF 請控制在 8 MB 以內。');
      if (epoch !== importEpoch) return;
      const result = await coachAI({kind: 'report', files: send});
      if (epoch !== importEpoch) return;
      stageVisits(result.visits);
      if (!result.report && !visitDraft.length) throw Error('無法辨識報告，請調整裁切後再試。');
      draft = result.report; originals = keep;
    }
    clearPicker(); working = '';
    redraw();
  }
  function addEvents(data, events) {
    for (const e of events) Object.assign(data, putEvent(data, e, e.status));
  }
  async function save() {
    const report = cleanReport(draft && {...draft, id: undefined, items: draft.items, file: null, files: null});
    if (!report) return toast('請填檢查日期和至少一個項目。');
    if (report.date > today()) return toast('檢查日期不能是未來。');
    if (Object.values(app.data.checkups||{}).some(r=>r.date===report.date)) return toast('這一天已有報告，請先編輯既有報告。');
    if(app.data.checkups?.[report.id])report.id='r-'+report.date+'-'+crypto.randomUUID().slice(0,8);
    const candidates=selectedVisits();
    const uploaded = [];
    try {
      if (originals.length && app.mode === 'cloud') {
        working = '正在保存原始檔…'; redraw();
        for (const f of originals) uploaded.push(await ctx.cloud.addFile(f));
        report.file = uploaded[0]; if (uploaded.length > 1) report.files = uploaded;
      }
      await commit(data => {
        data.checkups = {...data.checkups, [report.id]: report};
        if(candidates.length)carryVisits(data,report.id,candidates);
        addEvents(data, extra.filter(e => !(data.events || []).some(x => x.id === e.id)));
        const day = data.days[report.date] ??= {};
        const values = Object.fromEntries(report.items.filter(x => DASH.includes(x.key) && x.value !== null && x.unit.toLowerCase() === CATALOG[x.key][1].toLowerCase()).map(x => [x.key, x.value]));
        if (values.weight !== undefined && weightDay(day, data.measurements).value === null) addWeight(day, values.weight, null, 'report', data.measurements);
        delete values.weight;
        if (Object.keys(values).length) day.values = {...values, ...day.values};
      });
    } catch (e) { for (const f of uploaded) await ctx.cloud.removeFile(f).catch(() => {}); throw e; }
    draft = null; originals = []; extra = []; visitDraft=[]; working = ''; redraw();
    toast(app.mode === 'cloud' ? '已存入健檢紀錄。' : '已加入。目前不是資料庫模式，原始檔沒有保存。');
  }
  const end = () => { trying?.abort(); trying = null; stop?.(); stop = null; };
  async function receiveNow() {
    if (trying || stop) return;
    const mine = trying = new AbortController(), current = () => trying === mine;
    let gone = false, linked = false;
    const live = () => current() || linked, saved = readings(app.data.days);
    status = memory.known() ? '正在找血壓計…' : '請在清單中選擇血壓計。'; redraw();
    try {
      const close = await connect({
        find: ask => memory.find(ask, {signal: mine.signal, onWait: () => { status = '等血壓計出現，會自動連線。如果沒反應，請在血壓計上按住藍牙或記憶鍵。'; redraw(); }}),
        onState: s => { if (live()) { status = s; redraw(); } },
        onEnd: () => { gone = true; if (live()) { stop = null; redraw(); } },
        onReading: r => {
          if (!live()) return;
          if (saved.some(k => same(k, r)) || inbox.some(k => same(k, r))) { status = '已連線，這筆先前已存過。'; return redraw(); }
          inbox.push({...r, pick: true});
          status = level(r) === 'severe' ? severeText : '已連線，持續接收中。'; redraw();
        }});
      memory.keep();
      if (!current()) return close();
      linked = true; if (!gone) stop = () => { linked = false; close(); };
    } catch (e) {
      if (!['AbortError', 'NotFoundError'].includes(e.name)) memory.failed();
      if (current()) status = explainConnect(e, '血壓計', '請再量一次，或讓血壓計進入傳輸狀態');
    }
    if (current()) { trying = null; redraw(); }
  }
  async function run(key, id, el) {
    if(key.startsWith('cl-re-'))return editing.run(key.slice(6),id);
    switch (key) {
      case 'cl-other': memory.forget(); // falls through: choose again right away
      case 'cl-connect': receiveNow(); return; // not awaited, so the page stays usable while waiting
      case 'cl-copy': return copyFlag(toast);
      case 'cl-stop': status = stop ? '已結束接收。' : '已取消。'; end(); return redraw();
      case 'cl-keep': {
        const mine = inbox.filter(r => r.pick);
        if (!mine.length) return toast('請至少勾選一筆。');
        await commit(data => { for (const {date, time, sys, dia, pulse} of mine) { const day = data.days[date] ??= {};
          if (!(day.bp || []).some(x => x.time === time && x.sys === sys && x.dia === dia)) day.bp = [...(day.bp || []), {id: crypto.randomUUID(), time, sys, dia, pulse, src: 'ble'}]; } });
        inbox = []; end(); status = `已存入 ${mine.length} 筆。`; return redraw();
      }
      case 'cl-add': {
        const n = k => form[k].trim() === '' ? null : Number(form[k]), r = {sys: n('sys'), dia: n('dia'), pulse: n('pulse')};
        if (!plausible(r)) return toast('請確認數字。收縮壓要高於舒張壓。');
        const time = new Date(Date.now() + 8 * 3600000).toISOString().slice(11, 16);
        await commit((data, day) => { day.bp = [...(day.bp || []), {id: crypto.randomUUID(), time, ...r, src: 'manual'}]; });
        form = {sys: '', dia: '', pulse: ''}; status = ''; redraw();
        return toast(level(r) === 'severe' ? severeText : '已記錄血壓。');
      }
      case 'cl-settings': return openMeasureSettings(ctx, 'bp', 'cl');
      case 'cl-settings-save': return saveMeasureSettings(ctx, 'bp');
      case 'cl-filter': if (['all', 'morning', 'evening'].includes(id)) { filter = id; redraw(); } return;
      case 'cl-note-start': noting = true; notes = {}; armed = ''; return redraw();
      case 'cl-note-done': {
        const open = Object.entries(notes); noting = false; notes = {}; armed = '';
        for (const [key, value] of open) await saveNote(key, value);
        return redraw();
      }
      case 'cl-record-delete': {
        if (!id) return;
        if (armed !== id) { armed = id; el?.classList.add('sure'); page().querySelectorAll?.('.bp-note-x.sure').forEach(x => x !== el && x.classList.remove('sure')); return toast('再按一次叉叉刪除整筆紀錄，刪除後無法復原。'); }
        armed = '';
        const date = id.slice(0, 10), rid = id.slice(11);
        await commit(data => { const day = data.days[date]; if (day?.bp) day.bp = day.bp.filter(r => r.id !== rid); });
        delete notes[id]; toast('已刪除這筆血壓與心跳紀錄。'); return redraw();
      }
      case 'cl-delete':
        if (!el.dataset.sure) { el.dataset.sure = '1'; el.classList.add('sure'); return toast('再按一次刪除，刪除後無法復原。'); }
        { const files = reportFiles(app.data.checkups[id]); await commit(data => { data.checkups = {...data.checkups}; delete data.checkups[id]; });
          if (app.mode === 'cloud') for (const file of files) await ctx.cloud.removeFile(file); return toast('已刪除報告和原始檔。日期當天的數值仍保留在健康檔案。'); }
      case 'cl-photo': {
        if (!picker || picker.isEditing() || working) return;
        const items = picker.getItems();
        if (!items.length) return toast('請先加入照片。');
        const epoch = importEpoch;
        try { return await importFiles(items.map(i => i.file.type ? i.file : normalizeOriginal(i.file)), items.map(i => i.original)); }
        finally { if (epoch === importEpoch && working) { working = ''; redraw(); } }
      }
      case 'cl-import': return choose(picker ? '.json,application/pdf' : '.json,application/pdf,image/*', true, importFiles);
      case 'cl-manual': draft = {date: today(), clinic: '', findings: [], items: MAIN.map(k => ({key: k, name: CATALOG[k][0], unit: CATALOG[k][1], value: null, text: '', ref: '', flag: ''}))}; originals = []; visitDraft=[]; clearPicker(); return redraw();
      case 'cl-cancel': draft = null; originals = []; extra = []; visitDraft=[]; clearPicker(); return redraw();
      case 'cl-visits-save': return saveVisitsOnly();
      case 'cl-save': try { return await save(); } finally { if (working) { working = ''; redraw(); } }
      case 'cl-all': all = !all; return redraw();
      case 'cl-status': { const [report, finding] = id.split('_'), order = Object.keys(STATUS);
        return commit(data => { data.checkups = structuredClone(data.checkups); const f = data.checkups[report].findings.find(x => x.id === finding); f.status = order[(order.indexOf(f.status) + 1) % order.length]; }); }
      case 'cl-upd-new': { const [report, finding] = (id || '').split('_'), f = finding && about({report, finding});
        return openUpdate(f ? {report, finding, status: f.status, title: f.title} : {}); }
      case 'cl-upd-edit': { const e = app.data.events.find(x => x.id === id); return openUpdate({...e, status: about(e)?.status}); }
      case 'cl-upd-cancel': update = null; return redraw();
      case 'cl-upd-save': {
        const date = update.date.trim().replaceAll('/', '-'), {status: progress, ...rest} = update;
        if (!update.title.trim()) return toast('請寫下發生了什麼。');
        if (date && !partDate(date)) return toast('日期請填 2026、2026-12 或 2026-12-10 這樣的格式，也可以留空。');
        if (date > today()) return toast('日期不能是未來。');
        await commit(data => { Object.assign(data, putEvent(data, {added: today(), ...rest, date, id: rest.id || crypto.randomUUID()}, progress)); });
        update = null; redraw(); return toast('已更新狀況。');
      }
      case 'cl-upd-delete':
        if (!el.dataset.sure) { el.dataset.sure = '1'; el.classList.add('sure'); return toast('再按一次刪除，刪除後無法復原。'); }
        if (update?.id === id) update = null;
        await commit(data => { data.events = data.events.filter(e => e.id !== id); }); return toast('已刪除這筆更新。追蹤進度沒有改變。');
      case 'cl-file': {
        const file = reportFiles(app.data.checkups[id])[Number(el.dataset.part || 0)]; if (!file) return;
        const url = URL.createObjectURL(await ctx.cloud.getFile(file));
        const a = Object.assign(document.createElement('a'), {href: url, download: file.name}); a.click();
        setTimeout(() => URL.revokeObjectURL(url), 60000); return toast('已下載原始檔。');
      }
      case 'cl-attach': return choose('application/pdf,image/jpeg,image/png', false, async ([f]) => {
        const file = await ctx.cloud.addFile(f);
        try { await commit(data => { data.checkups = {...data.checkups, [id]: {...data.checkups[id], file}}; }); } catch (e) { await ctx.cloud.removeFile(file).catch(() => {}); throw e; }
        toast('已保存原始檔。');
      });
    }
  }
  return {draw, run, confirmEdits:editing.confirmLeave, hasEdits:editing.active, leave() { editing.reset();clearPicker(); shown = ''; end(); inbox = []; status = ''; noting = false; notes = {}; armed = ''; }, reset() { editing.reset();noting = false; notes = {}; armed = ''; filter = 'all'; end(); importEpoch++; clearPicker(); draft = update = null; originals = []; working = ''; extra = []; visitDraft=[]; inbox = []; query = ''; }};
}
