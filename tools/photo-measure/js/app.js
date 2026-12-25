/* Photo Measure app: UI state for reference + measurements. Geometry lives in geometry.js and pose.js,
   edge snapping in refine.js, focal length in exif.js, drawing and gestures in viewer.js. Photos stay in the browser; nothing is uploaded. */
(function () {
  'use strict';
  const G = window.PMGeometry, Pose = window.PMPose, Exif = window.PMExif, Refine = window.PMRefine;
  const STORE = 'photoMeasure.v2.settings'; // v2: rectangle is the default, sizes are asked again per photo
  const REF_NAMES = { a4: 'A4 紙', card: '信用卡' }, REF_SIZES = { a4: [210, 297], card: [85.6, 53.98] }; // mm, same as PRESETS
  const TARGET = 0.03, UNUSABLE = 0.25; // accuracy goal, and the ± beyond which no number is shown
  const REF_COLOR = '#ffb020', MEASURE_COLOR = '#22d3ee', PENDING_COLOR = '#f472b6';
  const PRESETS = {
    line: [
      ['請選擇或自己填長度', 0], ['信用卡長邊 8.56 cm', 85.6], ['信用卡短邊 5.398 cm', 53.98],
      ['A4 長邊 29.7 cm', 297], ['A4 短邊 21 cm', 210],
      ['1 元硬幣直徑 2 cm', 20], ['10 元硬幣直徑 2.6 cm', 26], ['50 元硬幣直徑 2.8 cm', 28]
    ],
    rect: [
      ['請選擇或自己填尺寸', 0, 0], ['A4 紙 21 × 29.7 cm', 210, 297], ['信用卡 8.56 × 5.398 cm', 85.6, 53.98]
    ]
  };
  const $ = id => document.getElementById(id);
  const el = { canvas: $('canvas'), loupe: $('loupe'), empty: $('empty'), hint: $('hint'), preset: $('preset'), len: $('len'), w: $('w'), h: $('h'), unit: $('unit'), results: $('results'), undo: $('undo'), clear: $('clear'), reset: $('reset'), snap: $('snap'), manual: $('manual'), notice: $('notice'), toast: $('toast') };

  const settings = Object.assign({ mode: 'rect', unit: 'cm' }, load(), { len: '', w: '', h: '', preset: false });
  let ref = [], measures = [], pending = [], history = [], hasPhoto = false;
  let offers = [], searching = false; // references found automatically, waiting for the user to pick one
  let photo = null, cam = null, unsnapped = null; // unsnapped: corners as tapped, to undo edge snapping

  function load() { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } }
  function save() { try { localStorage.setItem(STORE, JSON.stringify({ mode: settings.mode, unit: settings.unit })); } catch { /* private mode */ } }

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
    const w = cm(settings.w), h = cm(settings.h);
    if (!(w > 0) || !(h > 0) || !G.isConvexQuad(ref)) return null;
    return Pose.calibrate(ref, w, h, cam, settings.preset);
  }

  function measure(cal, m) {
    if (cal.type === 'pose') return Pose.measure(cal, m[0], m[1]);
    const mm = G.measure(cal, m[0], m[1]);
    return { mm, err: G.lineError(ref, m[0], m[1], mm) };
  }
  const usable = r => Number.isFinite(r.mm) && r.err / r.mm <= UNUSABLE;

  function shapes() {
    const cal = calibration();
    if (offers.length) return offers.map(o => ({ points: o.corners, color: '#4ade80', closed: true, bare: true, locked: true, label: `${REF_NAMES[o.type]}？` }));
    const out = [{ points: ref, color: REF_COLOR, closed: settings.mode === 'rect', dashed: true, label: refLabel() }];
    measures.forEach((m, i) => out.push({ points: m, color: MEASURE_COLOR, label: `${i + 1}. ${label(cal, m)}` }));
    if (pending.length) out.push({ points: pending, color: PENDING_COLOR });
    return out;
  }

  function label(cal, m) {
    const r = cal && measure(cal, m);
    return r && usable(r) ? `${G.formatLength(r.mm, settings.unit)} ±${parseFloat(G.formatLength(Math.max(r.err, 1), settings.unit))}` : '?';
  }

  function refLabel() {
    if (ref.length < need()) return '';
    if (settings.mode === 'line') return settings.len ? `參考 ${settings.len} cm` : '參考';
    return settings.w && settings.h ? `參考 ${settings.w} × ${settings.h} cm` : '參考';
  }

  function hint() {
    if (!hasPhoto) return '按右上「選照片」或「拍照」開始。';
    if (searching) return '正在找照片裡的 A4 紙或信用卡…也可以直接點四個角。';
    if (offers.length) return `找到 ${offers.length} 個可能的參考物，<b>點一下正確的那個</b>。`;
    const aim = '<b>按住不放</b>可用放大鏡對準。';
    const n = need(), left = n - ref.length;
    if (left > 0) {
      return settings.mode === 'line'
        ? `<b>步驟 1</b>：在參考物的兩端各點一下（還要 ${left} 點）。${aim}`
        : `<b>步驟 1</b>：點參考矩形的四個角，順序不拘（還要 ${left} 點）。${aim}`;
    }
    if (!calibration()) {
      if (settings.mode === 'rect' && cm(settings.w) > 0 && cm(settings.h) > 0) return '四個點圍不成四邊形，請拖曳角點調整，或按「重設參考」。';
      return '<b>步驟 2</b>：在下方填入參考物的實際尺寸，或選常用參考物。';
    }
    return pending.length
      ? `<b>步驟 3</b>：點要量的終點。${aim}`
      : `<b>步驟 3</b>：點要量的起點和終點，可以量很多段。${aim}`;
  }

  function render() {
    el.hint.innerHTML = hint();
    document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.mode === settings.mode)));
    document.querySelectorAll('[data-for]').forEach(r => { r.hidden = r.dataset.for !== settings.mode; });
    renderResults();
    el.manual.hidden = !offers.length;
    el.snap.hidden = settings.mode !== 'rect' || ref.length < 4;
    el.snap.textContent = unsnapped ? '取消貼齊' : '貼齊邊緣';
    el.undo.disabled = !history.length;
    el.clear.disabled = !measures.length && !pending.length;
    el.reset.disabled = !ref.length;
    viewer.draw();
  }

  function renderResults() {
    const cal = calibration(), note = notice(cal);
    el.notice.textContent = note; el.notice.hidden = !note;
    el.results.replaceChildren(...measures.map((m, i) => {
      const li = document.createElement('li');
      const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = `第 ${i + 1} 段`;
      const val = document.createElement('span'); val.className = 'val';
      const r = cal && measure(cal, m);
      val.textContent = !r ? '尚未校正' : usable(r) ? G.formatLength(r.mm, settings.unit) : '無法可靠量測';
      if (r && usable(r)) {
        const err = document.createElement('span'); err.className = 'err';
        err.textContent = `± ${G.formatLength(Math.max(r.err, 1), settings.unit)}（${(100 * r.err / r.mm).toFixed(1)}%）`; val.append(err);
      }
      const warn = r ? precisionWarning(r) : '';
      li.classList.toggle('bad', !!r && !usable(r));
      if (warn) { const w = document.createElement('span'); w.className = 'warn'; w.textContent = warn; val.append(w); }
      const del = document.createElement('button'); del.type = 'button'; del.className = 'icon-btn'; del.textContent = '×';
      del.setAttribute('aria-label', `刪除第 ${i + 1} 段`);
      del.addEventListener('click', () => { measures.splice(i, 1); history = history.filter(h => h !== 'measure'); render(); });
      li.append(tag, val, del); return li;
    }));
  }

  function precisionWarning(r) {
    if (!usable(r)) return '參考物在照片裡太小。請改用 A4、靠近一點拍，或按住對準後重新點。';
    return r.err / r.mm > TARGET ? '誤差可能超過 3%。放大後拖曳各點微調，或改用較大的參考物。' : '';
  }

  /* One line about the calibration itself: the most serious problem first. */
  function notice(cal) {
    if (!cal) return '';
    if (cal.type === 'line') return '參考線段不會校正斜拍，相機要正對著量的平面。斜拍請改用參考矩形。';
    if (cal.mismatch) return '四個角和參考物的比例對不起來。請檢查角點位置，以及選的參考物對不對。';
    if (cal.unsure) return '參考物在照片裡太小，看不出是橫放還是直放。請靠近拍或把角點對得更準。';
    if (cal.swapped && !settings.preset) return '看起來寬和高填反了，已自動對調計算。';
    return cam.known ? '' : '這張照片沒有可用的焦距資料，誤差會比較大。請盡量用相機原圖。';
  }

  function onTap(p) {
    if (offers.length) {
      const pick = offers.filter(o => G.inQuad(o.corners, p)).sort((a, b) => G.dist(a.corners[0], a.corners[2]) - G.dist(b.corners[0], b.corners[2]))[0];
      if (!pick) { toast('請點綠框裡面，或選「都不是」'); return; }
      const preset = PRESETS.rect.findIndex(q => q[1] === REF_SIZES[pick.type][0]);
      ref = pick.corners; history = ['ref', 'ref', 'ref', 'ref']; offers = [];
      el.preset.value = String(preset); el.preset.dispatchEvent(new Event('change'));
      toast(`已選${REF_NAMES[pick.type]}。如果其實是別的東西，請在下方改參考物`); return;
    }
    searching = false;
    const n = need();
    const rival = ref.length < n ? ref : pending; // a second tap on the same spot is a slip, not a new point
    if (rival.some(q => G.dist(p, q) < 6 * viewer.pxPerScreen())) { toast('這裡已經有點了，拖曳它可以微調'); return; }
    if (ref.length < n) {
      ref.push(p); history.push('ref');
      if (ref.length === 4) {
        const o = G.orderCorners(ref); if (o) ref.splice(0, 4, ...o); // draw the quad without crossing
        snap(true);
      }
      render(); return;
    }
    if (!calibration()) { toast('請先填入參考物的實際尺寸'); el.preset.focus({ preventScroll: true }); render(); return; }
    pending.push(p);
    if (pending.length === 2) { measures.push(pending); pending = []; history.push('measure'); }
    else history.push('pending');
    render();
  }

  /* Snap the four corners to the visible edges of the reference. */
  function snap(auto) {
    if (!G.isConvexQuad(ref)) return;
    const xs = ref.map(p => p.x), ys = ref.map(p => p.y);
    const side = Math.min(...ref.map((p, i) => G.dist(p, ref[(i + 1) % 4])));
    const range = Math.min(Math.max(12, 4 * viewer.pxPerScreen()), side * 0.15), pad = range * 2 + 8;
    const x0 = Math.max(0, Math.floor(Math.min(...xs) - pad)), y0 = Math.max(0, Math.floor(Math.min(...ys) - pad));
    const x1 = Math.min(photo.naturalWidth, Math.ceil(Math.max(...xs) + pad)), y1 = Math.min(photo.naturalHeight, Math.ceil(Math.max(...ys) + pad));
    const k = Math.min(1, 2400 / Math.max(x1 - x0, y1 - y0)), w = Math.round((x1 - x0) * k), h = Math.round((y1 - y0) * k);
    let found = null;
    if (w > 8 && h > 8) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(photo, x0, y0, x1 - x0, y1 - y0, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data, gray = new Float32Array(w * h);
      for (let i = 0; i < gray.length; i++) gray[i] = 0.3 * d[4 * i] + 0.59 * d[4 * i + 1] + 0.11 * d[4 * i + 2];
      found = Refine.refineQuad(gray, w, h, ref.map(p => ({ x: (p.x - x0) * k, y: (p.y - y0) * k })), range * k);
    }
    if (!found) { toast(auto ? '找不到清楚的邊緣，請按住角點拖曳對準' : '找不到清楚的邊緣'); return; }
    unsnapped = ref.map(p => ({ ...p }));
    ref.forEach((p, i) => { p.x = found[i].x / k + x0; p.y = found[i].y / k + y0; p.s = 1.5 / k; });
    toast('已貼齊參考物邊緣，請看四個角有沒有對準');
  }

  function undo() {
    const last = history.pop();
    if (last === 'ref') { ref.pop(); unsnapped = null; }
    else if (last === 'pending') pending.pop();
    else if (last === 'measure') { const m = measures.pop(); if (m) pending = [m[0]]; history.push('pending'); }
    render();
  }

  function fillPresets() {
    el.preset.replaceChildren(...PRESETS[settings.mode].map((p, i) => new Option(p[0], String(i))));
    const match = settings.mode === 'rect' && !settings.preset ? 0 : PRESETS[settings.mode].findIndex((p, i) => i && (settings.mode === 'line'
      ? cm(settings.len) === p[1] : cm(settings.w) === p[1] && cm(settings.h) === p[2]));
    el.preset.value = String(Math.max(0, match));
    el.len.value = settings.len; el.w.value = settings.w; el.h.value = settings.h; el.unit.value = settings.unit;
  }

  function setMode(mode) {
    if (mode === settings.mode) return;
    if (ref.length) toast('已切換參考方式，請重新點參考點');
    offers = []; searching = false;
    settings.mode = mode; settings.preset = false; save();
    ref = []; unsnapped = null; history = history.filter(h => h !== 'ref');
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
    let exif = null;
    try { exif = Exif.parse(await file.slice(0, 262144).arrayBuffer()); } catch { /* unreadable header: use the default lens */ }
    photo = img; cam = Exif.camera(exif, img.naturalWidth, img.naturalHeight);
    ref = []; measures = []; pending = []; history = []; unsnapped = null; hasPhoto = true;
    settings.len = settings.w = settings.h = ''; settings.preset = false; fillPresets(); // a new photo may use another reference
    el.empty.hidden = true;
    viewer.setImage(img); // browsers apply EXIF orientation to <img>, so taps match what the user sees
    findReference();
  }

  async function findReference() {
    const mine = photo;
    offers = []; searching = settings.mode === 'rect'; render();
    if (!searching) return;
    const found = await window.PMAuto.inPhoto(photo, cam);
    if (photo !== mine || !searching || ref.length) return; // the user moved on
    searching = false; offers = found;
    if (!found.length) toast('沒有自動找到參考物，請點它的四個角');
    render();
  }

  const viewer = PMViewer.createViewer(el.canvas, el.loupe, { shapes, onTap, canAdd: () => !offers.length && (ref.length < need() || !!calibration()), onChange: () => { renderResults(); } });

  document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
  document.querySelectorAll('[data-zoom]').forEach(b => b.addEventListener('click', () => {
    const z = b.dataset.zoom; if (z === 'fit') viewer.fit(); else viewer.zoom(z === 'in' ? 1.5 : 1 / 1.5);
  }));
  for (const id of ['pick', 'shoot']) $(id).addEventListener('change', e => { openPhoto(e.target.files[0]); e.target.value = ''; });
  el.preset.addEventListener('change', () => {
    const p = PRESETS[settings.mode][+el.preset.value];
    if (!p || !p[1]) return;
    if (settings.mode === 'line') settings.len = String(+(p[1] / 10).toFixed(3)); else { settings.w = String(+(p[1] / 10).toFixed(3)); settings.h = String(+(p[2] / 10).toFixed(3)); settings.preset = true; }
    save(); fillPresets(); render();
  });
  for (const key of ['len', 'w', 'h']) el[key].addEventListener('input', () => { settings[key] = el[key].value; settings.preset = false; el.preset.value = '0'; save(); render(); });
  el.unit.addEventListener('change', () => { settings.unit = el.unit.value; save(); render(); });
  el.manual.addEventListener('click', () => { offers = []; render(); });
  el.undo.addEventListener('click', undo);
  el.snap.addEventListener('click', () => {
    if (unsnapped) { ref.forEach((p, i) => Object.assign(p, unsnapped[i])); unsnapped = null; } else snap(false);
    render();
  });
  el.clear.addEventListener('click', () => { measures = []; pending = []; history = history.filter(h => h === 'ref'); render(); });
  el.reset.addEventListener('click', () => { ref = []; unsnapped = null; history = history.filter(h => h !== 'ref'); render(); });

  /* AR is offered only where the browser supports it; everywhere else the photo mode is the app. */
  const arStart = $('arStart');
  window.PMAr.supported().then(ok => { arStart.hidden = !ok; });
  arStart.addEventListener('click', async () => {
    arStart.disabled = true;
    try {
      await window.PMAr.start({
        sizes: REF_SIZES, names: REF_NAMES, format: mm => G.formatLength(mm, settings.unit),
        onResult: list => {
          $('arPanel').hidden = !list.length;
          $('arResults').replaceChildren(...list.map((r, i) => {
            const li = document.createElement('li');
            li.textContent = `${i + 1}. ${r.kind === 'height' ? '高度 ' : ''}${G.formatLength(r.mm, settings.unit)} ± ${G.formatLength(r.err, settings.unit)}（${r.calibrated ? '已校正' : '純 AR'}）`;
            return li;
          }));
        },
        onEnd: msg => { arStart.disabled = false; if (msg) toast(msg); }
      });
    } catch (err) {
      arStart.disabled = false;
      toast(err && err.name === 'NotAllowedError' ? '沒有相機權限，請在瀏覽器設定允許後再試' : 'AR 無法啟動，請改用照片量測');
    }
  });

  fillPresets(); render();
  window.PhotoMeasure = { state: () => ({ settings, ref, measures, pending, cam, offers, searching, results: measures.map(m => { const c = calibration(); return c && measure(c, m); }) }), openPhoto }; // test hook
})();
