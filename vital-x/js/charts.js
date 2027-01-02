// Dependency-free neon line chart, drawn at its real pixel width so text and strokes stay crisp at any size.
// Colors come from --s1/--s2, checked on both surfaces.
import {esc} from './dashboard.js?v=5';
const L = 38, R = 48, T = 16, B = 30;
const n1 = v => v.toFixed(1);

function ticks(low, high) {
  const step = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000].find(s => (high - low) / s <= 6) || 2000;
  const from = Math.floor(low / step) * step, out = [];
  for (let v = from; v < high + step; v += step) out.push(Math.round(v * 100) / 100);
  return out.length > 1 ? out : [from, from + step];
}
// Monotone cubic (Fritsch–Carlson): smooth, passes through every point and never bulges past a reading.
export function curve(points) {
  const n = points.length, slope = [], tangent = [];
  for (let i = 0; i < n - 1; i++) { const h = points[i + 1][0] - points[i][0]; slope.push(h > 0 ? (points[i + 1][1] - points[i][1]) / h : 0); }
  for (let i = 0; i < n; i++) {
    const a = slope[i - 1] ?? slope[i] ?? 0, b = slope[i] ?? a;
    tangent.push(a * b <= 0 ? 0 : 2 * a * b / (a + b));
  }
  return points.map(([x, y], i) => {
    if (!i) return `M${n1(x)},${n1(y)}`;
    const [px, py] = points[i - 1], h = (x - px) / 3;
    return `C${n1(px + h)},${n1(py + tangent[i - 1] * h)} ${n1(x - h)},${n1(y - tangent[i] * h)} ${n1(x)},${n1(y)}`;
  }).join('');
}
// Axis labels that fit: the newest always stays, older ones are kept only where there is room.
function fit(labels, room) {
  const out = [];
  for (const l of [...labels].reverse()) if (!out.length || out.at(-1).x - l.x >= room) out.push(l);
  return out;
}
// Returns the SVG for one width, and the slots (one per moment) used by the hover readout.
export function drawChart({series, unit = '', lines = [], title = '', even = false}, width, id = 'c') {
  const W = Math.max(260, Math.round(width)), H = Math.round(Math.min(320, Math.max(230, W * 0.32)));
  const all = series.flatMap(s => s.points), values = [...all.map(p => p.v), ...lines.map(l => l.v)];
  const grid = ticks(Math.min(...values), Math.max(...values)), low = grid[0], high = grid.at(-1);
  const left = L + 12, right = W - R - 10, base = H - B, times = [...new Set(all.map(p => p.x))].sort((a, b) => a - b);
  const Y = v => T + (high - v) / (high - low) * (base - T), span = times.at(-1) - times[0];
  const X = x => times.length < 2 ? (left + right) / 2 : left + (right - left) * (even ? times.indexOf(x) / (times.length - 1) : (x - times[0]) / span);
  // A point may carry a note and an important flag (one per moment); every series at that moment shows the same ones.
  const slots = times.map(x => { const at = series.flatMap((s, i) => s.points.filter(p => p.x === x).map(p => ({i, name: s.name, y: Y(p.v), v: p.v, label: p.label, note: p.note, important: p.important}))); const note = at.find(p => p.note)?.note; return {x: X(x), label: at[0].label, at, ...(note ? {note} : {}), ...(at.some(p => p.important) ? {important: true} : {})}; });
  const gap = Math.min(...slots.slice(1).map((s, i) => s.x - slots[i].x), 99), r = gap >= 24 ? 4 : gap >= 13 ? 3 : 2;

  // Even spacing hides elapsed time, so days are separated and named below the plot.
  const days = [];
  if (even) for (const s of slots) { const day = s.label.split(' ')[0]; if (days.at(-1)?.day === day) days.at(-1).to = s.x; else days.push({day, from: s.x, to: s.x}); }
  const splits = days.slice(1).map((d, i) => (days[i].to + d.from) / 2);
  const names = even ? days.map(d => ({x: (d.from + d.to) / 2, text: d.day})) : slots.map(s => ({x: s.x, text: s.label}));

  const ends = series.map((s, i) => ({i, v: s.points.at(-1).v, y: Y(s.points.at(-1).v)})).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 17);
  const box = `x="0" y="0" width="${W}" height="${H}" filterUnits="userSpaceOnUse"`;
  const defs = `<defs><filter id="${id}-glow" ${box}><feGaussianBlur stdDeviation="5"/></filter>` +
    `<pattern id="${id}-dots" width="12" height="12" patternUnits="userSpaceOnUse" x="${L}" y="${T}"><circle class="dot" cx="6" cy="6" r=".7"/></pattern>` +
    series.map((s, i) => { const top = Math.min(...s.points.map(p => Y(p.v))); return `<linearGradient id="${id}-a${i + 1}" class="s${i + 1}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${n1(top)}" y2="${n1(Math.min(base, top + (base - T) * 0.6))}"><stop offset="0" class="from"/><stop offset="1" class="to"/></linearGradient>`; }).join('') + '</defs>';
  const c = 9, x2 = W - R, corners = `M${L},${T + c}V${T}H${L + c}M${x2 - c},${T}H${x2}V${T + c}M${x2},${base - c}V${base}H${x2 - c}M${L + c},${base}H${L}V${base - c}`;
  const svg = defs + `<rect x="${L}" y="${T}" width="${x2 - L}" height="${base - T}" fill="url(#${id}-dots)"/>` +
    grid.map(v => `<line class="grid" x1="${L}" x2="${x2}" y1="${n1(Y(v))}" y2="${n1(Y(v))}"/><text x="${L - 9}" y="${n1(Y(v) + 4)}" text-anchor="end">${v}</text>`).join('') +
    splits.map(x => `<line class="split" x1="${n1(x)}" x2="${n1(x)}" y1="${T}" y2="${base}"/>`).join('') +
    `<path class="corners" d="${corners}"/>` +
    lines.map(l => `<line class="ref${l.s ? ' s' + l.s : ''}" x1="${L}" x2="${x2}" y1="${n1(Y(l.v))}" y2="${n1(Y(l.v))}"/>`).join('') +
    fit(names, 46).map(l => `<text x="${n1(l.x)}" y="${H - 8}" text-anchor="middle">${esc(l.text)}</text>`).join('') +
    // Important events: a dashed line across the plot, as event annotations usually are, plus a ring on each series below.
    slots.filter(s => s.important).map(s => `<line class="event" x1="${n1(s.x)}" x2="${n1(s.x)}" y1="${T}" y2="${base}"/>`).join('') +
    `<line class="cross" y1="${T}" y2="${base}" hidden/>` +
    series.map((s, i) => {
      const at = s.points.map(p => [X(p.x), Y(p.v)]), d = curve(at), k = i + 1, [ex, ey] = at.at(-1);
      return `<g class="s${k}">${at.length > 1 ? `<path class="area" fill="url(#${id}-a${k})" d="${d}V${base}H${n1(at[0][0])}Z"/><path class="glow" filter="url(#${id}-glow)" d="${d}"/><path class="ln" d="${d}"/><path class="core" d="${d}"/>` : ''}` +
        `<circle class="halo" cx="${n1(ex)}" cy="${n1(ey)}" r="${r + 5}"/>` +
        s.points.map((p, j) => p.important ? `<circle class="mark" cx="${n1(at[j][0])}" cy="${n1(at[j][1])}" r="${r + 5}"/><circle class="mark-pulse" cx="${n1(at[j][0])}" cy="${n1(at[j][1])}" r="${r + 5}"/>` : '').join('') +
        at.map(([x, y], j) => `<circle class="pt${j === at.length - 1 ? ' last' : ''}" data-x="${n1(x)}" cx="${n1(x)}" cy="${n1(y)}" r="${r}"/>`).join('') + '</g>';
    }).join('') +
    ends.map(e => `<text class="end" x="${x2 + 9}" y="${n1(e.y + 5)}">${e.v}</text>`).join('');
  return {W, H, slots, unit, svg: `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" tabindex="0" role="group" aria-label="${esc(title)}，可用左右鍵逐筆查看">${svg}</svg>`};
}

// series: [{name, points:[{x: ms, label, v}]}], all in one unit. lines: [{v, name, s}] reference values, s = the series it belongs to.
// even: one equal step per reading instead of a time scale, for readings taken in bursts. x is then the reading's order and labels start with the day.
export function lineChart(series, {unit = '', lines = [], title = '', even = false, single = false} = {}) {
  if (series.flatMap(s => s.points).length < (single ? 1 : 2)) return '';
  const key = [...(series.length > 1 ? series.map((s, i) => `<span><i class="s${i + 1}"></i>${esc(s.name)}</span>`) : []), ...lines.filter(l => l.name).map(l => `<span><i class="ref"></i>${esc(l.name)}</span>`),
    ...(series.some(s => s.points.some(p => p.important)) ? ['<span><i class="mark"></i>重要事件</span>'] : [])].join('');
  return `<figure class="chart">${key ? `<div class="key">${key}</div>` : ''}<vx-chart data-chart="${esc(JSON.stringify({series, unit, lines, title, even}))}"></vx-chart></figure>`;
}

let count = 0;
if (globalThis.customElements && !customElements.get('vx-chart')) customElements.define('vx-chart', class extends HTMLElement {
  connectedCallback() {
    if (!this.spec) {
      this.spec = JSON.parse(this.dataset.chart); this.uid = 'vx' + ++count; this.on = -1;
      this.innerHTML = '<div class="plot"></div><output class="tip" aria-live="polite" hidden></output>';
      const near = e => { const x = e.clientX - this.getBoundingClientRect().left; this.pick(this.view.slots.reduce((best, s, i, a) => Math.abs(s.x - x) < Math.abs(a[best].x - x) ? i : best, 0)); };
      this.addEventListener('pointermove', near);
      this.addEventListener('pointerdown', near);
      this.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') this.pick(-1); });
      this.addEventListener('focusout', () => this.pick(-1));
      this.addEventListener('keydown', e => {
        const end = this.view.slots.length - 1, from = this.on < 0 ? end + 1 : this.on;
        const to = {ArrowLeft: Math.max(0, from - 1), ArrowRight: Math.min(end, from + 1), Home: 0, End: end, Escape: -1}[e.key];
        if (to === undefined) return;
        e.preventDefault(); this.pick(to);
      });
    }
    this.size = new ResizeObserver(() => this.draw());
    this.size.observe(this); this.draw();
  }
  disconnectedCallback() { this.size?.disconnect(); }
  draw() {
    const width = Math.round(this.clientWidth);
    if (!width || width === this.width) return;
    const focused = this.contains(document.activeElement);
    this.width = width; this.on = -1; this.view = drawChart(this.spec, width, this.uid);
    this.lastChild.hidden = true; this.firstChild.innerHTML = this.view.svg;
    if (focused) this.querySelector('svg').focus({preventScroll: true});
  }
  pick(i) {
    if (i === this.on || !this.view) return;
    this.on = i;
    const s = this.view.slots[i], cross = this.querySelector('.cross'), tip = this.lastChild;
    this.querySelectorAll('.pt').forEach(p => p.classList.toggle('on', !!s && p.dataset.x === n1(s.x)));
    cross.toggleAttribute('hidden', !s); tip.hidden = !s;
    if (!s) return;
    cross.setAttribute('x1', s.x); cross.setAttribute('x2', s.x);
    tip.innerHTML = `<small>${esc(s.label)}</small>${s.at.map(p => `<span><i class="s${p.i + 1}"></i>${esc(p.name)}<b>${p.v}</b>${esc(this.view.unit)}</span>`).join('')}${s.important ? '<em class="tip-flag">重要事件</em>' : ''}${s.note ? `<em class="tip-note">${esc(s.note)}</em>` : ''}`;
    // Phones: one row above the plot, so it never covers the lines.
    const slim = this.view.W < 560;
    tip.classList.toggle('slim', slim);
    if (slim) { tip.style.left = ''; return; }
    // Sit beside the crosshair, on whichever side has room.
    const w = tip.offsetWidth, x = s.x + 14 + w <= this.view.W ? s.x + 14 : s.x - 14 - w;
    tip.style.left = Math.max(0, x) + 'px';
  }
});
