// Raw measurements and configurable chart representatives. No browser or storage dependency.
const clock = /^([01]\d|2[0-3]):[0-5]\d$/;
const weightClock = /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/;
const weightModes = ['morning-first', 'average', 'first', 'last'];
export const DEFAULT_MEASUREMENTS = {bp: {morningEnd: '12:00', eveningStart: '17:00', morning: 'first', evening: 'last'}, weight: {morningEnd: '12:00', method: 'morning-first'}};
export function measurementSettings(raw) {
  const bp = raw?.bp || {}, wt = raw?.weight || {}, d = DEFAULT_MEASUREMENTS;
  const morningEnd = clock.test(bp.morningEnd) ? bp.morningEnd : d.bp.morningEnd;
  const eveningStart = clock.test(bp.eveningStart) ? bp.eveningStart : d.bp.eveningStart;
  return {
    bp: {...(morningEnd <= eveningStart ? {morningEnd, eveningStart} : {morningEnd: d.bp.morningEnd, eveningStart: d.bp.eveningStart}),
      morning: bp.morning === 'last' ? 'last' : 'first', evening: bp.evening === 'first' ? 'first' : 'last'},
    weight: {morningEnd: clock.test(wt.morningEnd) ? wt.morningEnd : d.weight.morningEnd, method: weightModes.includes(wt.method) ? wt.method : d.weight.method}
  };
}
export const readingKey = r => r.date + '_' + r.id;
const compare = (a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''));
export function pressurePoints(list, raw, filter = 'all') {
  const {bp} = measurementSettings(raw), groups = new Map(), selected = [];
  for (const r of [...list].sort(compare)) {
    if (!groups.has(r.date)) groups.set(r.date, []);
    groups.get(r.date).push(r);
  }
  for (const rows of groups.values()) {
    if (rows.length === 1) { selected.push(rows[0]); continue; }
    const morning = rows.filter(r => r.time < bp.morningEnd);
    const evening = rows.filter(r => r.time >= bp.eveningStart);
    if (filter !== 'evening' && morning.length) selected.push(bp.morning === 'first' ? morning[0] : morning.at(-1));
    if (filter !== 'morning' && evening.length) selected.push(bp.evening === 'first' ? evening[0] : evening.at(-1));
  }
  return selected.sort(compare);
}
export const timeNow = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(11, 19);
const asTime = t => weightClock.test(t) ? t : clock.test(t) ? t + ':00' : null;
const validKg = v => Number.isFinite(v) && v >= 20 && v <= 450;
export function cleanWeights(raw) {
  const seen = new Set();
  return (Array.isArray(raw) ? raw : []).filter(r => r && typeof r.id === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(r.id) && !seen.has(r.id) && validKg(r.kg) && (r.time === null || asTime(r.time)) && seen.add(r.id))
    .map(r => ({id: r.id, kg: r.kg, time: asTime(r.time), src: ['ble', 'manual', 'legacy', 'report'].includes(r.src) ? r.src : 'manual'}));
}
// Old daily-only values stay intact, with an explicitly unknown measurement time.
export function weightRows(day = {}) {
  return Array.isArray(day.weights) ? cleanWeights(day.weights) : validKg(day.values?.weight) ? [{id: 'legacy', kg: day.values.weight, time: null, src: 'legacy'}] : [];
}
export function weightDay(day, raw) {
  const rows = weightRows(day), {weight} = measurementSettings(raw);
  if (!rows.length) return {value: null, ids: []};
  const timed = rows.filter(r => r.time).sort((a, b) => a.time.localeCompare(b.time));
  const ordered = [...rows.filter(r => !r.time), ...timed];
  const early = timed.find(r => r.time < weight.morningEnd);
  const selected = weight.method === 'first' ? [ordered[0]] : weight.method === 'last' ? [ordered.at(-1)] :
    weight.method === 'morning-first' && early ? [early] : ordered;
  return {value: Math.round(selected.reduce((sum, r) => sum + r.kg, 0) / selected.length * 100) / 100, ids: selected.map(r => r.id)};
}
// The old values.weight field remains a compatibility projection, never the source once weights exists.
export function syncWeight(day, raw) {
  const {value} = weightDay(day, raw);
  if (value === null) { if (day.values) { const {weight, ...other} = day.values; day.values = other; } }
  else day.values = {...day.values, weight: value};
}
export function sameScaleWeight(a, b) {
  if (!a.time || !b.time || a.kg !== b.kg) return false;
  const seconds = t => t.split(':').reduce((n, v) => n * 60 + Number(v), 0);
  return Math.abs(seconds(a.time) - seconds(b.time)) <= 120;
}
export function addWeight(day, kg, time, src, raw, id = crypto.randomUUID()) {
  if (!validKg(kg)) return false;
  const rows = weightRows(day), r = {id, kg, time: asTime(time), src};
  if (rows.some(x => x.id === id || src === 'ble' && sameScaleWeight(x, r))) return false;
  day.weights = [...rows, r]; syncWeight(day, raw); return true;
}
export function setMeasurementValues(day, patch, raw, time = timeNow(), id = crypto.randomUUID()) {
  const {weight, ...other} = patch;
  if (weight !== undefined) addWeight(day, weight, time, 'manual', raw, id);
  if (Object.keys(other).length) day.values = {...day.values, ...other};
}
export function removeWeights(day, ids, raw) {
  day.weights = weightRows(day).filter(r => !ids.has(r.id));
  syncWeight(day, raw);
}
