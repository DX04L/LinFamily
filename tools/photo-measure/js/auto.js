/* Photo Measure auto: asks the worker to look for an A4 sheet or a bank card.
   Falls back to "nothing found" when workers are unavailable, so manual tapping always works. */
(function (root) {
  'use strict';
  const MAX = 2400;
  let worker = null, next = 1;
  const waiting = new Map();

  function start() {
    if (worker) return worker;
    worker = new Worker('js/detect-worker.js?v=3');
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

  root.PMAuto = { inPhoto, inPixels };
})(window);
