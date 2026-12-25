// Small dependency-free line chart with hover readout. Colors come from --s1/--s2, checked on both surfaces.
import {esc} from './dashboard.js?v=3';
const W = 600, H = 190, L = 40, R = 52, T = 14, B = 26;

function ticks(low, high) {
  const step = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000].find(s => (high - low) / s <= 4) || 2000;
  const from = Math.floor(low / step) * step, out = [];
  for (let v = from; v < high + step; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}
// series: [{name, points:[{x: ms, label, v}]}], all in one unit. lines: [{v, name}] reference values.
export function lineChart(series, {unit = '', lines = [], title = ''} = {}) {
  const all = series.flatMap(s => s.points);
  if (all.length < 2) return '';
  const values = [...all.map(p => p.v), ...lines.map(l => l.v)], grid = ticks(Math.min(...values), Math.max(...values));
  const [low, high] = [grid[0], grid.at(-1)], xs = all.map(p => p.x), x0 = Math.min(...xs), x1 = Math.max(...xs);
  const X = x => x1 === x0 ? (W + L - R) / 2 : L + (x - x0) / (x1 - x0) * (W - L - R), Y = v => T + (high - v) / (high - low) * (H - T - B);
  const first = all.reduce((a, b) => a.x <= b.x ? a : b), last = all.reduce((a, b) => a.x >= b.x ? a : b);
  const slots = [...new Set(xs)].sort((a, b) => a - b).map(x => ({x: X(x), at: series.flatMap((s, i) => s.points.filter(p => p.x === x).map(p => ({i, name: s.name, y: Y(p.v), v: p.v, label: p.label})))}));
  const body = grid.map(v => `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 7}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('') +
    lines.map(l => `<line class="ref" x1="${L}" x2="${W - R}" y1="${Y(l.v)}" y2="${Y(l.v)}"/>`).join('') +
    `<text x="${L}" y="${H - 6}">${esc(first.label)}</text>${x1 > x0 ? `<text x="${W - R}" y="${H - 6}" text-anchor="end">${esc(last.label)}</text>` : ''}` +
    series.map((s, i) => `<g class="s${i + 1}"><polyline points="${s.points.map(p => X(p.x).toFixed(1) + ',' + Y(p.v).toFixed(1)).join(' ')}"/>` +
      (s.points.length <= 14 ? s.points : s.points.slice(-1)).map(p => `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="4"/>`).join('') +
      `</g><text class="end" x="${W - R + 9}" y="${Y(s.points.at(-1).v) + 4}">${s.points.at(-1).v}</text>`).join('') +
    slots.map((s, i) => { const from = i ? (slots[i - 1].x + s.x) / 2 : L, to = i < slots.length - 1 ? (s.x + slots[i + 1].x) / 2 : W - R;
      return `<g class="hit" tabindex="0"><rect x="${from}" y="0" width="${Math.max(1, to - from)}" height="${H}"/><line x1="${s.x}" x2="${s.x}" y1="${T}" y2="${H - B}"/><title>${esc(s.at[0].label + '　' + s.at.map(p => (series.length > 1 ? p.name + ' ' : '') + p.v + ' ' + unit).join('、'))}</title></g>`; }).join('');
  const key = [...(series.length > 1 ? series.map((s, i) => `<span><i class="s${i + 1}"></i>${esc(s.name)}</span>`) : []), ...lines.filter(l => l.name).map(l => `<span><i class="ref"></i>${esc(l.name)}</span>`)].join('');
  return `<figure class="chart">${key ? `<div class="key">${key}</div>` : ''}<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(title)}">${body}</svg><output class="readout" aria-live="off"></output></figure>`;
}
// One delegated listener serves every chart, including charts drawn later.
export function chartHover(root) {
  const show = e => {
    const hit = e.target.closest?.('.chart .hit');
    root.querySelectorAll('.hit.on').forEach(x => x !== hit && x.classList.remove('on'));
    root.querySelectorAll('.readout').forEach(x => { if (!hit || !x.parentElement.contains(hit)) x.textContent = ''; });
    if (!hit) return;
    hit.classList.add('on');
    hit.closest('.chart').querySelector('.readout').textContent = hit.querySelector('title').textContent;
  };
  for (const type of ['pointermove', 'pointerdown', 'focusin']) root.addEventListener(type, show);
}
