/* Photo Measure auto: asks the worker to look for an A4 sheet or a bank card.
   Falls back to "nothing found" when workers are unavailable, so manual tapping always works. */
(function (root) {
  'use strict';
  const MAX = 2400;
  let worker = null, next = 1;
  const waiting = new Map();

  function start() {
    if (worker) return worker;
    worker = new Worker('js/detect-worker.js?v=4');
    worker.onmessage = e => { const f = waiting.get(e.data.id); waiting.delete(e.data.id); if (f) f(e.data.found); };
    worker.onerror = () => { for (const f of waiting.values()) f([]); waiting.clear(); worker = null; };
    return worker;
  }

  /* pixels: ImageData-like { data, width, height }; cam in the same pixels. */
  function inPixels(pixels, cam) {
    return new Promise(done => {
      const id = next++, stop = setTimeout(() => { waiting.delete(id); done([]); }, 15000);
      waiting.set(id, found => { clearTimeout(stop); done(found); });
      try {
        const buffer = pixels.data.buffer;
        start().postMessage({ id, buffer, w: pixels.width, h: pixels.height, cam }, [buffer]);
      } catch { clearTimeout(stop); waiting.delete(id); done([]); }
    });
  }

  async function inPhoto(img, cam) {
    const k = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, w, h);
    const found = await inPixels(g.getImageData(0, 0, w, h), { cx: cam.cx * k, cy: cam.cy * k, f: cam.f * k, sf: cam.sf });
    return found.map(f => ({ ...f, corners: f.corners.map(p => ({ x: p.x / k, y: p.y / k, s: 1.5 / k })) }));
  }

  /* The few shapes that best fit the kind of reference the user says is in the photo. */
  function choose(found, type) {
    const rank = f => f.score + f.cost / 6 - f.costs[type] / 3;
    return found.filter(f => type in f.costs).sort((a, b) => rank(b) - rank(a)).slice(0, 3);
  }

  /* Move four tapped corners onto the visible edges, searching up to reach photo px. Null when unclear. */
  function snapCorners(photo, corners, reach) {
    const xs = corners.map(p => p.x), ys = corners.map(p => p.y);
    const side = Math.min(...corners.map((p, i) => Math.hypot(p.x - corners[(i + 1) % 4].x, p.y - corners[(i + 1) % 4].y)));
    const range = Math.min(Math.max(12, reach), side * 0.15), pad = range * 2 + 8;
    const x0 = Math.max(0, Math.floor(Math.min(...xs) - pad)), y0 = Math.max(0, Math.floor(Math.min(...ys) - pad));
    const x1 = Math.min(photo.naturalWidth, Math.ceil(Math.max(...xs) + pad)), y1 = Math.min(photo.naturalHeight, Math.ceil(Math.max(...ys) + pad));
    const k = Math.min(1, MAX / Math.max(x1 - x0, y1 - y0)), w = Math.round((x1 - x0) * k), h = Math.round((y1 - y0) * k);
    if (w <= 8 || h <= 8) return null;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(photo, x0, y0, x1 - x0, y1 - y0, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, gray = new Float32Array(w * h);
    for (let i = 0; i < gray.length; i++) gray[i] = 0.3 * d[4 * i] + 0.59 * d[4 * i + 1] + 0.11 * d[4 * i + 2];
    const found = root.PMRefine.refineQuad(gray, w, h, corners.map(p => ({ x: (p.x - x0) * k, y: (p.y - y0) * k })), range * k);
    return found && found.map(p => ({ x: p.x / k + x0, y: p.y / k + y0, s: 1.5 / k }));
  }

  root.PMAuto = { snapCorners, choose, inPhoto, inPixels };
})(window);
