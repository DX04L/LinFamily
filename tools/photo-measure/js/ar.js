/* Photo Measure AR: two-point and height measuring with WebXR (Android Chrome + ARCore).
   Starts in plain AR (M3); once an A4 sheet or card has been seen, lengths are scaled by it (M1).
   Everything is drawn on a 2D canvas in the DOM overlay; maths lives in ar-math.js. */
(function (root) {
  'use strict';
  const A = root.PMArMath, SAMPLES = 24, CAPTURES = 3;
  const $ = id => document.getElementById(id);

  async function supported() {
    try { return !!(navigator.xr && await navigator.xr.isSessionSupported('immersive-ar')); } catch { return false; }
  }

  /* opts: { format(mm) -> text, sizes, names, onResult({ mm, err, calibrated, kind }), onEnd(message) } */
  async function start(opts) {
    const ui = { root: $('ar'), canvas: $('arCanvas'), hint: $('arHint'), mode: $('arMode'), value: $('arValue'), add: $('arAdd'), undo: $('arUndo'), cal: $('arCal'), kind: $('arKind'), exit: $('arExit') };
    const session = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['hit-test', 'dom-overlay'], optionalFeatures: ['camera-access'], domOverlay: { root: ui.root }
    });
    const ctx = ui.canvas.getContext('2d'), gl = document.createElement('canvas').getContext('webgl2', { xrCompatible: true }) || document.createElement('canvas').getContext('webgl', { xrCompatible: true });
    let space, planes, points, layer, binding = null;
    const stop = new AbortController(), on = (el, ev, fn) => el.addEventListener(ev, fn, { signal: stop.signal });
    let ended = false, problem = '';
    session.addEventListener('end', () => { ended = true; stop.abort(); ui.root.hidden = true; opts.onEnd(problem); });
    try {
      if (gl.makeXRCompatible) await gl.makeXRCompatible();
      layer = new XRWebGLLayer(session, gl);
      await session.updateRenderState({ baseLayer: layer });
      space = await session.requestReferenceSpace('local');
      const viewer = await session.requestReferenceSpace('viewer');
      planes = await session.requestHitTestSource({ space: viewer, entityTypes: ['plane'] });
      points = await session.requestHitTestSource({ space: viewer, entityTypes: ['point'] }).catch(() => null);
      if (root.XRWebGLBinding) { try { binding = new XRWebGLBinding(session, gl); } catch { binding = null; } }
    } catch (err) { problem = 'AR 啟動失敗，請改用照片量測'; if (!ended) await session.end(); throw err; }

    let kind = 'flat', first = null, segments = [], target = null, sampling = null, scale = 1, calType = '', cam = null;
    let capture = null, message = '', messageUntil = 0;
    const say = (text, ms = 3500) => { message = text; messageUntil = performance.now() + ms; };
    ui.root.hidden = false;

    const measured = (a, b) => {
      const L = A.dist(a.p, b.p) * scale;
      return { mm: L * 1000, err: A.lengthError(L, a.spread * scale, b.spread * scale, !!calType) * 1000, calibrated: !!calType, kind: b.kind };
    };

    function finishSampling() {
      const s = sampling; sampling = null;
      const point = { ...A.average(s.list), plane: s.plane, kind };
      if (point.spread > 0.02) { say('手機晃動太大，請拿穩再按一次'); return; }
      if (!first) { first = point; return; }
      const seg = { a: first, b: point }; segments.push(seg); first = null;
      if (navigator.vibrate) navigator.vibrate(30);
      const r = measured(seg.a, seg.b);
      if (r.mm < 200) say('AR 量 20 公分以下誤差很大，小東西請用照片量測', 5000);
    }

    /* Where the centre of the screen points: a detected surface, the first point's surface, or its vertical line. */
    function aim(frame, view) {
      const m = view.transform.matrix, r = A.ray(view.projectionMatrix, m, 0.5, 0.5);
      if (first && kind === 'height') { const p = A.hitVertical(r, first.p); return p && { p, quality: 'line' }; }
      const read = src => {
        const hit = src && frame.getHitTestResults(src)[0], pose = hit && hit.getPose(space);
        if (!pose) return null;
        const t = pose.transform.matrix;
        return { p: { x: t[12], y: t[13], z: t[14] }, plane: { p: { x: t[12], y: t[13], z: t[14] }, n: { x: t[4], y: t[5], z: t[6] } } };
      };
      const hit = read(planes);
      if (first && first.plane) { // stay on the first surface when the new hit is on it, or when nothing is detected
        const on = A.hitPlane(r, first.plane);
        const near = hit && Math.abs(A.dot(A.sub(hit.p, first.plane.p), first.plane.n)) < 0.04;
        if (on && (near || !hit)) return { p: on, plane: first.plane, quality: 'plane' };
      }
      if (hit) return { ...hit, quality: 'plane' };
      const loose = read(points);
      return loose && { p: loose.p, plane: null, quality: 'point' };
    }

    /* Copy the camera picture of this frame, together with where the camera and the surface were. */
    function grab(view) {
      const image = view.camera, tex = image && binding && binding.getCameraImage(image);
      if (!tex) return null;
      const w = image.width, h = image.height, fb = gl.createFramebuffer(), data = new Uint8Array(w * h * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      if (ok) gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
      gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer); gl.deleteFramebuffer(fb);
      if (!ok) return null;
      const P = view.projectionMatrix;
      return { data, width: w, height: h, P: Array.from(P), pose: Array.from(view.transform.matrix), plane: target.plane,
        cam: { cx: w * (1 - P[8]) / 2, cy: h * (1 + P[9]) / 2, f: (P[0] * w + P[5] * h) / 4, sf: 0.04 } };
    }

    async function readReference(shot) {
      const job = capture; job.busy = true; job.tries++;
      const found = await root.PMAuto.inPixels(shot, shot.cam);
      if (ended || capture !== job) return;
      job.busy = false;
      let best = null;
      for (const f of found) {
        const c = f.corners.map(p => ({ x: p.x / shot.width, y: p.y / shot.height }));
        const mid = c.reduce((s, p) => Math.max(s, Math.abs(p.x - 0.5)), 0);
        for (const type of Object.keys(f.costs)) { // the AR size tells a card from a sheet
          const r = A.scaleEitherWayUp(c, opts.sizes[type].map(v => v / 1000), shot.P, shot.pose, shot.plane);
          if (r && mid < 0.5 && r.misfit < 0.05 && r.scale > 0.8 && r.scale < 1.25 && (!best || r.misfit < best.misfit)) best = { ...r, type };
        }
      }
      if (best) job.got.push(best);
      const same = job.got.filter(g => g.type === job.got[0].type);
      if (same.length >= CAPTURES) {
        const v = same.map(g => g.scale).sort((a, b) => a - b);
        capture = null;
        if (v[v.length - 1] / v[0] > 1.04) { say('校正結果不穩定，請靠近一點再試一次'); return; }
        scale = v[v.length >> 1]; calType = same[0].type; report();
        say(`已用 ${opts.names[calType]} 校正（修正 ${((scale - 1) * 100).toFixed(1)}%）`);
      } else if (job.tries >= 10) {
        capture = null; say('找不到 A4 或信用卡，先用純 AR 量測。請把它平放、對準畫面中央再試', 5000);
      }
    }

    function report() { opts.onResult(segments.map(s => measured(s.a, s.b))); }

    on(ui.root, 'beforexrselect', e => e.preventDefault());
    on(ui.add, 'click', () => { if (target && !sampling && !capture) { sampling = { list: [], plane: target.plane || null, lost: 0 }; ui.add.disabled = true; } });
    on(ui.undo, 'click', () => { if (sampling) sampling = null; else if (first) first = null; else segments.pop(); report(); });
    on(ui.kind, 'click', () => { kind = kind === 'flat' ? 'height' : 'flat'; sampling = null; });
    on(ui.exit, 'click', () => session.end());
    on(ui.cal, 'click', () => {
      if (capture) { capture = null; return; }
      if (!cam) { say('這支手機的瀏覽器不提供相機畫面，無法在 AR 裡校正', 5000); return; }
      if (!target || target.quality !== 'plane') { say('先對準放著 A4 或信用卡的平面'); return; }
      sampling = null; capture = { got: [], tries: 0, busy: false };
    });

    function frameLoop(time, frame) {
      if (ended) return;
      session.requestAnimationFrame(frameLoop);
      gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const pose = frame.getViewerPose(space), view = pose && pose.views[0];
      if (!view) { target = null; if (sampling) sampling = null; draw(null); return; }
      try { cam = binding ? view.camera || null : null; } catch { cam = null; }
      target = aim(frame, view);
      if (sampling) {
        if (target) sampling.list.push(target.p); else if (++sampling.lost > 15) { sampling = null; say('追蹤中斷，請重新對準'); }
        if (sampling && sampling.list.length >= SAMPLES) { const had = segments.length; finishSampling(); if (segments.length !== had) report(); }
      }
      if (capture && !capture.busy && target && target.quality === 'plane') {
        const shot = grab(view);
        if (shot) readReference(shot); else { capture = null; say('讀不到相機畫面，先用純 AR 量測'); }
      }
      draw(view);
    }

    function draw(view) {
      const dpr = Math.min(root.devicePixelRatio || 1, 2), W = ui.canvas.clientWidth, H = ui.canvas.clientHeight;
      if (ui.canvas.width !== Math.round(W * dpr) || ui.canvas.height !== Math.round(H * dpr)) { ui.canvas.width = Math.round(W * dpr); ui.canvas.height = Math.round(H * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const at = p => { const q = view && A.project(view.projectionMatrix, view.transform.inverse.matrix, p); return q && { x: q.x * W, y: q.y * H }; };
      const line = (a, b, color, text) => {
        const p = at(a), q = at(b);
        if (p && q) {
          for (const [w, c] of [[6, 'rgba(0,0,0,.5)'], [3, color]]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
          if (text) {
            ctx.font = '600 17px Arial, "Microsoft JhengHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            const x = (p.x + q.x) / 2, y = (p.y + q.y) / 2 - 20, w = ctx.measureText(text).width + 16;
            ctx.fillStyle = 'rgba(0,0,0,.72)'; ctx.fillRect(x - w / 2, y - 14, w, 28); ctx.fillStyle = '#fff'; ctx.fillText(text, x, y);
          }
        }
        for (const s of [p, q]) if (s) { ctx.beginPath(); ctx.arc(s.x, s.y, 6, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = color; ctx.stroke(); }
      };
      for (const s of segments) line(s.a.p, s.b.p, '#22d3ee', opts.format(measured(s.a, s.b).mm));
      const live = first && target ? A.dist(first.p, target.p) * scale * 1000 : NaN;
      if (first) line(first.p, target ? target.p : first.p, '#f472b6', '');
      const x = W / 2, y = H / 2, good = target && target.quality !== 'point';
      ctx.lineWidth = 3; ctx.strokeStyle = !target ? '#aaa' : good ? '#4ade80' : '#ffb020';
      ctx.beginPath(); ctx.arc(x, y, 18, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 2, 0, 7); ctx.stroke();
      if (sampling) { ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 26, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * sampling.list.length / SAMPLES); ctx.stroke(); }

      const last = segments[segments.length - 1], r = last && measured(last.a, last.b);
      ui.value.textContent = Number.isFinite(live) ? opts.format(live) : r ? `約 ${opts.format(r.mm)}` : '—';
      ui.mode.textContent = calType ? `AR＋${opts.names[calType]} 校正` : '純 AR（未校正）';
      ui.kind.textContent = kind === 'flat' ? '改量高度' : '改量長度';
      ui.cal.textContent = capture ? '取消校正' : calType ? '重新校正' : '用 A4／卡片校正';
      ui.add.disabled = !target || !!sampling || !!capture;
      ui.undo.disabled = !segments.length && !first && !sampling;
      ui.hint.textContent = performance.now() < messageUntil ? message
        : sampling ? '拿穩不要動…'
        : capture ? '讓 A4 或信用卡完整出現在畫面中央，拿穩…'
        : !target ? '慢慢移動手機，讓它認識地面、桌面或牆面'
        : !good ? '這裡還沒偵測到平面，準度較差。多移動幾下再量'
        : first ? (kind === 'height' ? '往上移到頂端，按 ＋' : '移到終點，按 ＋')
        : !calType && cam && !segments.length ? '想更準：先把 A4 平放在旁邊，對準它按「校正」。或直接對準起點按 ＋'
        : kind === 'height' ? '對準物體底部接觸地面的位置，按 ＋' : '對準起點，按 ＋';
    }
    session.requestAnimationFrame(frameLoop);
    return session;
  }

  root.PMAr = { supported, start };
})(window);
