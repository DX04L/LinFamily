/* Photo Measure app: UI state for reference + measurements. Geometry lives in geometry.js and pose.js,
   edge snapping in refine.js (via auto.js), focal length in exif.js, drawing and gestures in viewer.js. Photos stay in the browser; nothing is uploaded. */
(function () {
  'use strict';
  const G = window.PMGeometry, Pose = window.PMPose, Exif = window.PMExif;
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

  const settings = Object.assign({ unit: 'cm' }, load(), { mode: 'rect', len: '', w: '', h: '', preset: false });
  let ref = [], measures = [], pending = [], history = [], hasPhoto = false;
  let offers = [], searching = false; // references found automatically, waiting for the user to pick one
  let kind = '', spotted = null; // reference the user says is in the photo; all shapes found (null = still looking)
  let photo = null, cam = null, unsnapped = null; // unsnapped: corners as tapped, to undo edge snapping

  function load() { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } }
  function save() { try { localStorage.setItem(STORE, JSON.stringify({ unit: settings.unit })); } catch { /* private mode */ } }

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
    if (offers.length) return offers.map(o => ({ points: o.corners, color: '#4ade80', closed: true, bare: true, locked: true, label: `${REF_NAMES[kind]}？` }));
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
    if (!hasPhoto) return '把 A4 紙和要量的東西貼在同一面，按右上「拍照」。';
    if (!kind) return '<b>步驟 1</b>：照片裡有哪一個參考物？';
    if (kind === 'none') return '<b>這張照片量不出真正的公分</b>，因為沒有已知大小的東西可以比。請把 A4 紙貼在要量的東西旁邊，重新拍一張。';
    if (searching) return `正在找${REF_NAMES[kind]}…`;
    if (offers.length) return `<b>步驟 2</b>：綠框有對準${REF_NAMES[kind]}嗎？<b>點一下正確的綠框</b>。`;
    const aim = '<b>按住不放</b>可用放大鏡對準。';
    const n = need(), left = n - ref.length;
    if (left > 0) {
      return settings.mode === 'line'
        ? `<b>步驟 2</b>：在參考物的兩端各點一下（還要 ${left} 點）。${aim}`
        : `<b>步驟 2</b>：點${REF_NAMES[kind] || '參考物'}的四個角，順序不拘（還要 ${left} 點）。${aim}`;
    }
    if (!calibration()) {
      if (settings.mode === 'rect' && cm(settings.w) > 0 && cm(settings.h) > 0) return '四個點圍不成四邊形，請拖曳角點調整，或按「重選參考物」。';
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
    $('kinds').hidden = !hasPhoto || (!!kind && kind !== 'none');
    $('modes').hidden = $('sizes').hidden = kind !== 'other';
    $('tools').hidden = !kind || kind === 'none' || searching || offers.length > 0;
    $('export').hidden = !measures.length;
    el.manual.hidden = !offers.length;
    el.snap.hidden = settings.mode !== 'rect' || ref.length < 4;
    el.snap.textContent = unsnapped ? '取消貼齊' : '貼齊邊緣';
    el.undo.disabled = !history.length;
    el.clear.disabled = !measures.length && !pending.length;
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
      if (r && usable(r)) {
        const row = document.createElement('label'); row.className = 'tape'; row.append('捲尺量到');
        const input = document.createElement('input'); input.type = 'number'; input.inputMode = 'decimal'; input.min = '0'; input.step = '0.1'; input.value = m.tape || '';
        const diff = document.createElement('span'); diff.textContent = window.PMReport.difference(r.mm, m.tape);
        input.addEventListener('input', () => { m.tape = input.value; diff.textContent = window.PMReport.difference(r.mm, m.tape); });
        row.append(input, 'cm', diff); val.append(row);
      }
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
    if (cal.mismatch) return `四個角的形狀不像${REF_NAMES[kind] || '這個尺寸的參考物'}，結果不可靠。請檢查角點，以及選的參考物對不對。`;
    if (cal.unsure) return '參考物在照片裡太小，看不出是橫放還是直放。請靠近拍或把角點對得更準。';
    if (cal.swapped && !settings.preset) return '看起來寬和高填反了，已自動對調計算。';
    const v = Pose.viewpoint(cal), far = v.distance >= 1000 ? `${(v.distance / 1000).toFixed(1)} 公尺` : `${Math.round(v.distance / 10)} 公分`;
    const parts = [`推算你離參考物約 ${far}。差很多的話，代表框錯東西了。`];
    if (v.tilt > 40) parts.push(`相機斜了約 ${Math.round(v.tilt)} 度，請正對著重拍會更準。`);
    if (!cam.known) parts.push('這張照片沒有可用的焦距資料，誤差會比較大，請用相機原圖。');
    const check = selfCheck(cal);
    if (check) parts.push(check);
    return parts.join('');
  }

  /* When the other known object lies next to the reference, measure it: an accuracy test without a tape. */
  function selfCheck(cal) {
    const other = kind === 'a4' ? 'card' : kind === 'card' ? 'a4' : '';
    if (!other || !spotted) return '';
    const real = [Math.max(...REF_SIZES[other]), Math.min(...REF_SIZES[other])];
    for (const s of spotted) {
      if (!(other in s.costs)) continue;
      const side = [0, 1, 2, 3].map(i => Pose.measure(cal, s.corners[i], s.corners[(i + 1) % 4]).mm);
      const got = [(side[0] + side[2]) / 2, (side[1] + side[3]) / 2].sort((a, b) => b - a);
      if (got.every((v, i) => Math.abs(v / real[i] - 1) < 0.12)) return `準度檢查：${REF_NAMES[other]}長邊量到 ${(got[0] / 10).toFixed(1)} cm，實際 ${(real[0] / 10).toFixed(1)} cm，誤差 ${(100 * Math.abs(got[0] / real[0] - 1)).toFixed(1)}%。`;
    }
    return '';
  }

  function onTap(p) {
    if (!kind || kind === 'none' || searching) { toast(searching ? '正在找參考物，請稍等' : '請先在下方選照片裡的參考物'); return; }
    if (offers.length) {
      const pick = offers.filter(o => G.inQuad(o.corners, p)).sort((a, b) => G.dist(a.corners[0], a.corners[2]) - G.dist(b.corners[0], b.corners[2]))[0];
      if (!pick) { toast('請點綠框裡面，或按「都沒框對」'); return; }
      ref = pick.corners.map(q => ({ ...q })); history = ['ref', 'ref', 'ref', 'ref']; offers = [];
      render(); return;
    }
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
    const found = window.PMAuto.snapCorners(photo, ref, 4 * viewer.pxPerScreen());
    if (!found) { toast(auto ? '找不到清楚的邊緣，請按住角點拖曳對準' : '找不到清楚的邊緣'); return; }
    unsnapped = ref.map(p => ({ ...p }));
    ref.forEach((p, i) => Object.assign(p, found[i]));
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
    kind = ''; offers = []; searching = false; spotted = null; render();
    const mine = photo, found = await window.PMAuto.inPhoto(photo, cam); // runs while the user answers step 1
    if (photo !== mine) return;
    spotted = found;
    if (searching) offer(); else renderResults();
  }

  function chooseKind(next) {
    kind = next; offers = []; searching = false; ref = []; measures = []; pending = []; history = []; unsnapped = null;
    settings.len = settings.w = settings.h = ''; settings.preset = false;
    if (kind in REF_SIZES) {
      settings.mode = 'rect'; settings.preset = true;
      [settings.w, settings.h] = REF_SIZES[kind].map(v => String(+(v / 10).toFixed(3)));
      if (spotted) offer(); else searching = true;
    }
    fillPresets(); render();
  }

  function offer() {
    searching = false; offers = window.PMAuto.choose(spotted, kind);
    if (!offers.length) toast(`沒有自動找到${REF_NAMES[kind]}，請點它的四個角`);
    render();
  }

  function exportReport() {
    const cal = calibration(), v = cal && cal.type === 'pose' ? Pose.viewpoint(cal) : null;
    const lines = [`Photo Measure ${new Date().toLocaleString()}　參考物：${REF_NAMES[kind] || refLabel()}　單位 mm`];
    lines.push(`照片 ${photo.naturalWidth}×${photo.naturalHeight}　焦距 ${Math.round(cam.f)} px（${cam.known ? 'EXIF' : '假設值'}）${v ? `　距離 ${Math.round(v.distance)}　傾斜 ${v.tilt.toFixed(0)}°　擬合 ${cal.solutions[0].cost.toFixed(1)}` : ''}`);
    lines.push(`參考點 ${ref.map(p => `(${p.x.toFixed(1)}, ${p.y.toFixed(1)})`).join(' ')}`);
    measures.forEach((m, i) => {
      const r = cal && measure(cal, m);
      lines.push(`${i + 1}. App ${r ? r.mm.toFixed(1) : '—'} ± ${r ? r.err.toFixed(1) : '—'}　捲尺 ${m.tape ? (m.tape * 10).toFixed(1) : '未填'}　${r ? window.PMReport.difference(r.mm, m.tape) : ''}　點 ${m.map(p => `(${p.x.toFixed(1)}, ${p.y.toFixed(1)})`).join(' ')}`);
    });
    const check = cal && cal.type === 'pose' ? selfCheck(cal) : '';
    if (check) lines.push(check);
    lines.push(navigator.userAgent);
    return window.PMReport.share(window.PMReport.picture(photo, shapes(), lines));
  }

  const viewer = PMViewer.createViewer(el.canvas, el.loupe, { shapes, onTap, canAdd: () => !!kind && kind !== 'none' && !searching && !offers.length && (ref.length < need() || !!calibration()), onChange: () => { renderResults(); } });

  document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
  document.querySelectorAll('[data-zoom]').forEach(b => b.addEventListener('click', () => {
    const z = b.dataset.zoom; if (z === 'fit') viewer.fit(); else viewer.zoom(z === 'in' ? 1.5 : 1 / 1.5);
  }));
  for (const id of ['pick', 'shoot']) $(id).addEventListener('change', e => { openPhoto(e.target.files[0]); e.target.value = ''; });
  el.preset.addEventListener('change', () => {
    const p = PRESETS[settings.mode][+el.preset.value];
    if (!p || !p[1]) return;
    if (settings.mode === 'line') settings.len = String(+(p[1] / 10).toFixed(3)); else { settings.w = String(+(p[1] / 10).toFixed(3)); settings.h = String(+(p[2] / 10).toFixed(3)); settings.preset = true; }
    fillPresets(); render();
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
  el.reset.addEventListener('click', () => chooseKind(''));
  document.querySelectorAll('[data-kind]').forEach(b => b.addEventListener('click', () => chooseKind(b.dataset.kind)));
  $('export').addEventListener('click', exportReport);

  window.PMArPanel.connect({ sizes: REF_SIZES, names: REF_NAMES, toast, format: mm => G.formatLength(mm, settings.unit) });

  fillPresets(); render();
  window.PhotoMeasure = { state: () => ({ settings, ref, measures, pending, cam, kind, offers, searching, spotted, results: measures.map(m => { const c = calibration(); return c && measure(c, m); }) }), openPhoto }; // test hook
})();
