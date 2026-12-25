/* Photo Measure viewer: draws the photo and overlay shapes on a canvas, handles
   tap-to-add, hold-to-aim and drag-to-adjust (with a magnifier), one-finger pan, pinch and wheel zoom.
   Each placed point carries .s, its likely error in photo pixels, so results can state their precision. */
(function (root) {
  'use strict';
  const HIT = 26;      // CSS px radius for grabbing a handle
  const ON_HANDLE = 10; // holding this close to a point adjusts it; holding a little further off places a new one
  const TAP_MOVE = 8;  // CSS px movement that still counts as a tap
  const HOLD_MS = 220; // press this long to aim with the magnifier before placing
  const LOUPE = 150, LOUPE_ZOOM = 3, LOUPE_MIN = 0.6; // the magnifier shows at least 0.6 screen px per photo px

  function createViewer(canvas, loupe, opts) {
    const ctx = canvas.getContext('2d');
    const lctx = loupe.getContext('2d');
    let img = null, view = { s: 1, x: 0, y: 0 }, dpr = 1, cssW = 0, cssH = 0;
    const pointers = new Map();
    let gesture = null; // {type:'tap'|'pan'|'drag'|'pinch', ...}
    let frame = 0, holdTimer = 0;

    const toImage = (sx, sy) => ({ x: (sx - view.x) / view.s, y: (sy - view.y) / view.s });
    const toScreen = p => ({ x: p.x * view.s + view.x, y: p.y * view.s + view.y });
    const loupeScale = () => Math.max(view.s * LOUPE_ZOOM, LOUPE_MIN);
    const aimError = () => 2 / loupeScale(); // placed under the magnifier
    const tapError = () => 3 / view.s;       // placed by a quick fingertip tap
    const local = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

    function resize() {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      const changed = r.width !== cssW || r.height !== cssH;
      cssW = r.width; cssH = r.height;
      canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
      loupe.width = loupe.height = Math.round(LOUPE * dpr);
      if (changed && img) fit(); else draw();
    }

    function fit() {
      if (!img || !cssW) return;
      const s = Math.min(cssW / img.naturalWidth, cssH / img.naturalHeight);
      view = { s, x: (cssW - img.naturalWidth * s) / 2, y: (cssH - img.naturalHeight * s) / 2 };
      draw();
    }

    function minScale() { return img ? Math.min(cssW / img.naturalWidth, cssH / img.naturalHeight) * 0.5 : 0.01; }
    function zoomAt(sx, sy, factor) {
      const s = Math.max(minScale(), Math.min(view.s * factor, 8));
      const p = toImage(sx, sy);
      view = { s, x: sx - p.x * s, y: sy - p.y * s };
      draw();
    }

    function draw() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(render);
    }

    function render() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);
      if (!img) return;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, view.x, view.y, img.naturalWidth * view.s, img.naturalHeight * view.s);
      for (const shape of opts.shapes()) drawShape(ctx, shape);
      if (gesture && gesture.type === 'aim') drawShape(ctx, { points: [gesture.point], color: gesture.color });
      renderLoupe();
    }

    function drawShape(c, shape) {
      const pts = shape.points.map(toScreen);
      c.lineWidth = 2.5; c.strokeStyle = shape.color; c.setLineDash(shape.dashed ? [8, 6] : []);
      if (pts.length > 1) {
        c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
        for (const p of pts.slice(1)) c.lineTo(p.x, p.y);
        if (shape.closed && pts.length > 2) c.closePath();
        c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 3; c.stroke(); c.shadowBlur = 0;
      }
      c.setLineDash([]);
      for (const p of shape.bare ? [] : pts) {
        c.beginPath(); c.arc(p.x, p.y, 7, 0, Math.PI * 2);
        c.fillStyle = 'rgba(255,255,255,.85)'; c.fill(); c.lineWidth = 2.5; c.stroke();
        c.beginPath(); c.arc(p.x, p.y, 1.5, 0, Math.PI * 2); c.fillStyle = shape.color; c.fill();
      }
      if (shape.label && pts.length >= 2) {
        const a = pts[0], b = pts[pts.length > 2 ? 2 : 1];
        const mx = shape.closed ? pts.reduce((s, p) => s + p.x, 0) / pts.length : (a.x + b.x) / 2;
        const my = shape.closed ? Math.min(...pts.map(p => p.y)) - 10 : (a.y + b.y) / 2; // above the reference, so its corners stay visible
        c.font = '600 15px Arial, "Microsoft JhengHei", sans-serif';
        const w = c.measureText(shape.label).width + 14;
        c.fillStyle = 'rgba(0,0,0,.72)'; roundRect(c, mx - w / 2, my - 26, w, 24, 8); c.fill();
        c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(shape.label, mx, my - 14);
      }
    }

    function roundRect(c, x, y, w, h, r) {
      c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    }

    function renderLoupe() {
      const drag = gesture && (gesture.type === 'drag' || gesture.type === 'aim') ? gesture : null;
      loupe.hidden = !drag;
      if (!drag) return;
      const p = drag.point, sp = toScreen(p);
      loupe.style.left = (sp.x < cssW / 2 ? cssW - LOUPE - 12 : 12) + 'px';
      const k = loupeScale(); // screen px per image px inside the loupe
      lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      lctx.clearRect(0, 0, LOUPE, LOUPE);
      lctx.save(); lctx.beginPath(); lctx.arc(LOUPE / 2, LOUPE / 2, LOUPE / 2, 0, Math.PI * 2); lctx.clip();
      lctx.fillStyle = '#000'; lctx.fillRect(0, 0, LOUPE, LOUPE);
      lctx.imageSmoothingEnabled = k < 4;
      lctx.drawImage(img, LOUPE / 2 - p.x * k, LOUPE / 2 - p.y * k, img.naturalWidth * k, img.naturalHeight * k);
      lctx.restore();
      lctx.strokeStyle = drag.color; lctx.lineWidth = 1.5;
      lctx.beginPath(); lctx.moveTo(LOUPE / 2, 12); lctx.lineTo(LOUPE / 2, LOUPE - 12);
      lctx.moveTo(12, LOUPE / 2); lctx.lineTo(LOUPE - 12, LOUPE / 2); lctx.stroke();
    }

    function hitTest(s) {
      let best = null, bestD = HIT;
      for (const shape of opts.shapes()) {
        if (shape.locked) continue;
        for (const point of shape.points) {
          const d = Math.hypot(toScreen(point).x - s.x, toScreen(point).y - s.y);
          if (d < bestD) { bestD = d; best = { point, color: shape.color, d }; }
        }
      }
      return best;
    }

    function onDown(e) {
      if (!img) return;
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, local(e));
      clearTimeout(holdTimer);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        gesture = { type: 'pinch', d: Math.hypot(b.x - a.x, b.y - a.y), c: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
        draw(); return;
      }
      if (pointers.size > 2) return;
      const s = local(e), hit = hitTest(s);
      gesture = { type: 'tap', start: s, last: s, hit };
      holdTimer = setTimeout(() => {
        if (!gesture || gesture.type !== 'tap') return;
        if (hit && (hit.d < ON_HANDLE || !opts.canAdd())) startDrag(s);
        else if (opts.canAdd()) gesture = { type: 'aim', point: toImage(s.x, s.y), color: '#f472b6', last: s, t: performance.now() };
        draw();
      }, HOLD_MS);
      draw();
    }

    function startDrag(s) {
      gesture = { type: 'drag', point: gesture.hit.point, color: gesture.hit.color, last: s, t: performance.now() };
    }

    /* Slow finger = fine control (the magnified picture follows the finger 1:1); fast finger = normal speed. */
    function movePoint(s) {
      const now = performance.now(), dx = s.x - gesture.last.x, dy = s.y - gesture.last.y;
      const speed = Math.hypot(dx, dy) / Math.max(now - gesture.t, 1);
      const w = Math.max(0, Math.min(1, (speed - 0.12) / 0.5));
      const gain = (1 - w) / loupeScale() + w / view.s;
      const p = gesture.point;
      p.x = Math.max(0, Math.min(img.naturalWidth, p.x + dx * gain));
      p.y = Math.max(0, Math.min(img.naturalHeight, p.y + dy * gain));
      gesture.last = s; gesture.t = now;
    }

    function onMove(e) {
      if (!pointers.has(e.pointerId) || !gesture) return;
      const s = local(e);
      pointers.set(e.pointerId, s);
      if (gesture.type === 'pinch' && pointers.size >= 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(b.x - a.x, b.y - a.y), c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        view.x += c.x - gesture.c.x; view.y += c.y - gesture.c.y;
        if (gesture.d > 0) zoomAt(c.x, c.y, d / gesture.d);
        gesture.d = d; gesture.c = c; draw(); return;
      }
      if (gesture.type === 'drag') {
        // Move relative to the finger so the finger never has to cover the point.
        movePoint(s); gesture.point.s = aimError(); opts.onChange(); draw(); return;
      }
      if (gesture.type === 'aim') { movePoint(s); draw(); return; }
      if (gesture.type === 'tap' && Math.hypot(s.x - gesture.start.x, s.y - gesture.start.y) > TAP_MOVE) {
        clearTimeout(holdTimer);
        if (gesture.hit) startDrag(s); else gesture.type = 'pan';
        draw();
      }
      if (gesture.type === 'pan') { view.x += s.x - gesture.last.x; view.y += s.y - gesture.last.y; gesture.last = s; draw(); }
    }

    function onUp(e) {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId); clearTimeout(holdTimer);
      if (gesture && gesture.type === 'tap' && e.type === 'pointerup') {
        const p = toImage(gesture.start.x, gesture.start.y);
        if (p.x >= 0 && p.y >= 0 && p.x <= img.naturalWidth && p.y <= img.naturalHeight) opts.onTap({ ...p, s: tapError() });
      }
      if (gesture && gesture.type === 'aim' && e.type === 'pointerup') opts.onTap({ ...gesture.point, s: aimError() });
      if (gesture && gesture.type === 'drag') opts.onChange(true);
      gesture = pointers.size ? { type: 'pan', last: [...pointers.values()][0] } : null;
      draw();
    }

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('wheel', e => { e.preventDefault(); const s = local(e); zoomAt(s.x, s.y, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    new ResizeObserver(resize).observe(canvas);

    return {
      setImage(next) { img = next; cssW = 0; resize(); },
      fit, draw,
      zoom(f) { zoomAt(cssW / 2, cssH / 2, f); },
      /* Photo pixels covered by one CSS pixel right now. */
      pxPerScreen() { return 1 / view.s; }
    };
  }

  root.PMViewer = { createViewer };
})(window);
