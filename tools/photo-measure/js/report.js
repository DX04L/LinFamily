/* Photo Measure report: compares results with a tape measure and exports one picture (photo, points,
   numbers) that the user can send for diagnosis. Nothing leaves the phone unless the user shares it. */
(function (root) {
  'use strict';

  /* '' when there is nothing to compare; otherwise e.g. "差 0.4 cm（1.3%）". */
  function difference(mm, tapeCm) {
    const t = parseFloat(tapeCm) * 10;
    if (!(t > 0) || !Number.isFinite(mm)) return '';
    return `差 ${(Math.abs(mm - t) / 10).toFixed(1)} cm（${(100 * Math.abs(mm / t - 1)).toFixed(1)}%）`;
  }

  /* shapes: [{ points, color, closed, label }] in photo pixels; lines: text under the photo. */
  function picture(photo, shapes, lines) {
    const k = Math.min(1, 1600 / Math.max(photo.naturalWidth, photo.naturalHeight));
    const w = Math.max(900, Math.round(photo.naturalWidth * k)), h = Math.round(photo.naturalHeight * k), row = 30;
    const c = document.createElement('canvas'); c.width = w; c.height = h + row * (lines.length + 1);
    const g = c.getContext('2d');
    g.fillStyle = '#111'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(photo, 0, 0, photo.naturalWidth * k, h);
    g.font = '600 22px Arial, "Microsoft JhengHei", sans-serif'; g.lineWidth = 2;
    for (const s of shapes) {
      const p = s.points.map(q => ({ x: q.x * k, y: q.y * k }));
      if (!p.length) continue;
      g.strokeStyle = s.color; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
      if (s.closed) g.closePath();
      g.stroke();
      if (s.label) { g.fillStyle = '#000c'; g.fillRect(p[0].x, p[0].y - 34, g.measureText(s.label).width + 12, 28); g.fillStyle = '#fff'; g.fillText(s.label, p[0].x + 6, p[0].y - 13); }
    }
    g.fillStyle = '#fff'; g.font = '19px Arial, "Microsoft JhengHei", sans-serif';
    lines.forEach((t, i) => g.fillText(t, 12, h + row * (i + 1), w - 24));
    return c;
  }

  async function share(canvas) {
    const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.9));
    const file = new File([blob], `photo-measure-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}.jpg`, { type: 'image/jpeg' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (err) { if (err.name === 'AbortError') return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  root.PMReport = { difference, picture, share };
})(window);
