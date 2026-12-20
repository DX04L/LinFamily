/* Photo Measure app: UI state for reference + measurements. Geometry lives in geometry.js,
   drawing and gestures in viewer.js. Photos stay in the browser; nothing is uploaded. */
(function () {
  'use strict';
  const G = window.PMGeometry;
  const STORE = 'photoMeasure.v1.settings';
  const REF_COLOR = '#ffb020', MEASURE_COLOR = '#22d3ee', PENDING_COLOR = '#f472b6';
  const PRESETS = {
    line: [
      ['自訂', 0], ['信用卡長邊 8.56 cm', 85.6], ['信用卡短邊 5.398 cm', 53.98],
      ['A4 長邊 29.7 cm', 297], ['A4 短邊 21 cm', 210],
      ['1 元硬幣直徑 2 cm', 20], ['10 元硬幣直徑 2.6 cm', 26], ['50 元硬幣直徑 2.8 cm', 28]
    ],
    rect: [
      ['自訂', 0, 0], ['信用卡（橫放）8.56 × 5.398 cm', 85.6, 53.98], ['信用卡（直放）5.398 × 8.56 cm', 53.98, 85.6],
      ['A4（直放）21 × 29.7 cm', 210, 297], ['A4（橫放）29.7 × 21 cm', 297, 210]
    ]
  };
  const $ = id => document.getElementById(id);
  const el = { canvas: $('canvas'), loupe: $('loupe'), empty: $('empty'), hint: $('hint'), preset: $('preset'), len: $('len'), w: $('w'), h: $('h'), unit: $('unit'), results: $('results'), undo: $('undo'), clear: $('clear'), reset: $('reset'), toast: $('toast') };

  const settings = Object.assign({ mode: 'line', unit: 'cm', len: '', w: '', h: '' }, load());
  let ref = [], measures = [], pending = [], history = [], hasPhoto = false;

  function load() { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch { /* private mode */ } }

  let toastTimer = 0;
  function toast(msg) {
    el.toast.textContent = msg; el.toast.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.toast.hidden = true; }, 2800);
  }

  const need = () => (settings.mode === 'rect' ? 4 : 2);
  const cm = v => { const n = parseFloat(v); return n > 0 ? n * 10 : NaN; }; // input cm -> mm

  function calibration() {
    if (ref.length < need()) return null;
    if (settings.mode === 'line') {
      const mmPerPx = G.scaleFromLine(ref[0], ref[1], cm(settings.len));
      return mmPerPx ? { type: 'line', mmPerPx } : null;
    }
    const plane = G.planeFromRect(ref, cm(settings.w), cm(settings.h));
    return plane ? { type: 'rect', H: plane.H } : null;
  }

  function shapes() {
    const cal = calibration();
    const out = [{ points: ref, color: REF_COLOR, closed: settings.mode === 'rect', dashed: true, label: refLabel() }];
    measures.forEach((m, i) => out.push({ points: m, color: MEASURE_COLOR, label: `${i + 1}. ${cal ? G.formatLength(G.measure(cal, m[0], m[1]), settings.unit) : '?'}` }));
    if (pending.length) out.push({ points: pending, color: PENDING_COLOR });
    return out;
  }

  function refLabel() {
    if (ref.length < need()) return '';
    if (settings.mode === 'line') return settings.len ? `參考 ${settings.len} cm` : '參考';
    return settings.w && settings.h ? `參考 ${settings.w} × ${settings.h} cm` : '參考';
  }

  function hint() {
    if (!hasPhoto) return '按右上「選照片」或「拍照」開始。';
    const n = need(), left = n - ref.length;
    if (left > 0) {
      return settings.mode === 'line'
        ? `<b>步驟 1</b>：在參考物的兩端各點一下（還要 ${left} 點）。`
        : `<b>步驟 1</b>：點參考矩形的四個角，順序不拘（還要 ${left} 點）。`;
    }
    if (!calibration()) {
      if (settings.mode === 'rect' && cm(settings.w) > 0 && cm(settings.h) > 0) return '四個點圍不成四邊形，請拖曳角點調整，或按「重設參考」。';
      return '<b>步驟 2</b>：在下方填入參考物的實際尺寸，或選常用參考物。';
    }
    return pending.length
      ? '<b>步驟 3</b>：再點一下要量的終點。'
      : '<b>步驟 3</b>：點要量的起點和終點。拖曳點可微調，可以量很多段。';
  }

  function render() {
    el.hint.innerHTML = hint();
    document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.mode === settings.mode)));
    document.querySelectorAll('[data-for]').forEach(r => { r.hidden = r.dataset.for !== settings.mode; });
    renderResults();
    el.undo.disabled = !history.length;
    el.clear.disabled = !measures.length && !pending.length;
    el.reset.disabled = !ref.length;
    viewer.draw();
  }

  function renderResults() {
    const cal = calibration();
    el.results.replaceChildren(...measures.map((m, i) => {
      const li = document.createElement('li');
      const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = `第 ${i + 1} 段`;
      const val = document.createElement('span'); val.className = 'val';
      val.textContent = cal ? G.formatLength(G.measure(cal, m[0], m[1]), settings.unit) : '尚未校正';
      const warn = shortRefWarning(m);
      if (warn) { const w = document.createElement('span'); w.className = 'warn'; w.textContent = warn; val.append(w); }
      const del = document.createElement('button'); del.type = 'button'; del.className = 'icon-btn'; del.textContent = '×';
      del.setAttribute('aria-label', `刪除第 ${i + 1} 段`);
      del.addEventListener('click', () => { measures.splice(i, 1); history = history.filter(h => h !== 'measure'); render(); });
      li.append(tag, val, del); return li;
    }));
  }

  /* Honest precision hint: a reference much shorter than the measured segment magnifies tap error. */
  function shortRefWarning(m) {
    if (ref.length < 2) return '';
    const refPx = settings.mode === 'line' ? G.dist(ref[0], ref[1]) : Math.max(...ref.map((p, i) => G.dist(p, ref[(i + 1) % ref.length])));
    return G.dist(m[0], m[1]) > refPx * 4 ? '參考物比量測長度短很多，誤差可能較大' : '';
  }

  function onTap(p) {
    if (ref.length < need()) {
      ref.push(p); history.push('ref');
      if (ref.length === 4) { const o = G.orderCorners(ref); if (o) ref.splice(0, 4, ...o); } // draw the quad without crossing
      render(); return;
    }
    if (!calibration()) { toast('請先填入參考物的實際尺寸'); el[settings.mode === 'line' ? 'len' : 'w'].focus({ preventScroll: true }); render(); return; }
    pending.push(p);
    if (pending.length === 2) { measures.push(pending); pending = []; history.push('measure'); }
    else history.push('pending');
    render();
  }

  function undo() {
    const last = history.pop();
    if (last === 'ref') ref.pop();
    else if (last === 'pending') pending.pop();
    else if (last === 'measure') { const m = measures.pop(); if (m) pending = [m[0]]; history.push('pending'); }
    render();
  }

  function fillPresets() {
    el.preset.replaceChildren(...PRESETS[settings.mode].map((p, i) => new Option(p[0], String(i))));
    const match = PRESETS[settings.mode].findIndex((p, i) => i && (settings.mode === 'line'
      ? cm(settings.len) === p[1] : cm(settings.w) === p[1] && cm(settings.h) === p[2]));
    el.preset.value = String(Math.max(0, match));
    el.len.value = settings.len; el.w.value = settings.w; el.h.value = settings.h; el.unit.value = settings.unit;
  }

  function setMode(mode) {
    if (mode === settings.mode) return;
    if (ref.length) toast('已切換參考方式，請重新點參考點');
    settings.mode = mode; save();
    ref = []; history = history.filter(h => h !== 'ref');
    fillPresets(); render();
  }

  async function openPhoto(file) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    try { await img.decode(); } catch {
      URL.revokeObjectURL(url);
      toast('這張照片打不開，請改用 JPG 或 PNG'); return;
    }
    ref = []; measures = []; pending = []; history = []; hasPhoto = true;
    el.empty.hidden = true;
    viewer.setImage(img); // browsers apply EXIF orientation to <img>, so taps match what the user sees
    render();
  }

  const viewer = PMViewer.createViewer(el.canvas, el.loupe, { shapes, onTap, onChange: () => { renderResults(); } });

  document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
  document.querySelectorAll('[data-zoom]').forEach(b => b.addEventListener('click', () => {
    const z = b.dataset.zoom; if (z === 'fit') viewer.fit(); else viewer.zoom(z === 'in' ? 1.5 : 1 / 1.5);
  }));
  for (const id of ['pick', 'shoot']) $(id).addEventListener('change', e => { openPhoto(e.target.files[0]); e.target.value = ''; });
  el.preset.addEventListener('change', () => {
    const p = PRESETS[settings.mode][+el.preset.value];
    if (!p || !p[1]) return;
    if (settings.mode === 'line') settings.len = String(p[1] / 10); else { settings.w = String(p[1] / 10); settings.h = String(p[2] / 10); }
    save(); fillPresets(); render();
  });
  for (const key of ['len', 'w', 'h']) el[key].addEventListener('input', () => { settings[key] = el[key].value; el.preset.value = '0'; save(); render(); });
  el.unit.addEventListener('change', () => { settings.unit = el.unit.value; save(); render(); });
  el.undo.addEventListener('click', undo);
  el.clear.addEventListener('click', () => { measures = []; pending = []; history = history.filter(h => h === 'ref'); render(); });
  el.reset.addEventListener('click', () => { ref = []; history = history.filter(h => h !== 'ref'); render(); });

  fillPresets(); render();
  window.PhotoMeasure = { state: () => ({ settings, ref, measures, pending }), openPhoto }; // test hook
})();
