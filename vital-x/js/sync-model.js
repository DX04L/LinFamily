// Blood pressure and weight as single records for the two-way sync with Nexus (core-AI SYNC-STD-001). Pure.
// day.sync[record id] = {at} for the last edit, or {at, gone: {kind, fields}} for a deleted record.
import {plausible, cleanNote} from './bp.js?v=2';
import {cleanWeights, syncWeight, weightRows} from './measurements.js?v=1';
const copy = x => JSON.parse(JSON.stringify(x));
const canon = o => JSON.stringify(Object.entries(o).filter(([, v]) => v !== undefined).sort(([a], [b]) => a < b ? -1 : 1));
// Old daily weights have no id of their own, so the day is their id.
const weightId = (date, id) => 'weight:' + (id === 'legacy' ? 'legacy-' + date : id);

export function toRecords(data) {
  const out = new Map(), marks = new Map();
  for (const day of Object.values(data.days)) for (const [id, m] of Object.entries(day.sync || {})) if (!marks.has(id) || marks.get(id).at < m.at) marks.set(id, m);
  const add = (id, kind, fields) => { if (!out.has(id)) out.set(id, {id, kind, fields: copy(fields), at: marks.get(id)?.at || '', deleted: false}); };
  for (const [date, day] of Object.entries(data.days)) {
    for (const {id, ...r} of day.bp || []) add('bp:' + id, 'bp', {date, ...r});
    for (const {id, ...r} of weightRows(day)) add(weightId(date, id), 'weight', {date, ...r});
  }
  for (const [id, m] of marks) if (m.gone && !out.has(id)) out.set(id, {id, kind: m.gone.kind, fields: copy(m.gone.fields), at: m.at, deleted: true});
  return [...out.values()];
}
const same = (a, b) => !a === !b && (!a || a.deleted === b.deleted && canon(a.fields) === canon(b.fields));
const index = rows => new Map(rows.map(r => [r.id, r]));
function mark(data, id, date, value) {
  for (const day of Object.values(data.days)) if (day.sync?.[id]) { const {[id]: old, ...rest} = day.sync; day.sync = rest; }
  const day = data.days[date] ??= {}; day.sync = {...day.sync, [id]: value};
}
// Called with every change before it is saved: notes when a record was edited, and keeps a mark for each deleted one.
// Returns whether any record changed.
export function stamp(before, after, at) {
  let changed = false;
  const a = index(toRecords(before)), b = index(toRecords(after));
  for (const [id, r] of b) if (!r.deleted && !same(a.get(id), r)) { mark(after, id, r.fields.date, {at}); changed = true; }
  for (const [id, r] of a) if (!r.deleted && (!b.has(id) || b.get(id).deleted)) { mark(after, id, r.fields.date, {at, gone: {kind: r.kind, fields: r.fields}}); changed = true; }
  return changed;
}
export function acceptable(r) {
  if (!r || typeof r.id !== 'string' || !/^(bp|weight):[a-zA-Z0-9-]{1,80}$/.test(r.id) || !r.id.startsWith(r.kind + ':') || typeof r.at !== 'string') return false;
  const f = r.fields;
  if (!f || !/^\d{4}-\d\d-\d\d$/.test(f.date)) return false;
  return r.kind === 'bp' ? /^\d\d:\d\d$/.test(f.time) && plausible(f) && (f.note === undefined || cleanNote(f.note) === f.note) : cleanWeights([{id: 'x', ...f}]).length === 1;
}
// Puts records from Nexus into the data. Returns false, changing nothing, when one of them was edited here after `sent` was read.
export function applyRecords(data, records, sent) {
  if (!records.every(acceptable)) throw Error('Nexus 傳回的資料格式不正確，這次沒有同步。');
  const was = index(sent), now = index(toRecords(data));
  if (records.some(r => !same(was.get(r.id), now.get(r.id)))) return false;
  const touched = new Set();
  for (const r of records) {
    const key = r.id.slice(r.kind.length + 1), {date, ...row} = copy(r.fields), name = r.kind === 'bp' ? 'bp' : 'weights';
    for (const [d, day] of Object.entries(data.days)) {
      const rows = r.kind === 'bp' ? day.bp || [] : weightRows(day), left = rows.filter(x => (r.kind === 'bp' ? 'bp:' + x.id : weightId(d, x.id)) !== r.id);
      if (left.length !== rows.length) { day[name] = left; touched.add(d); }
    }
    if (!r.deleted) {
      const day = data.days[date] ??= {}, rows = r.kind === 'bp' ? day.bp || [] : weightRows(day);
      day[name] = [...rows, {id: key === 'legacy-' + date ? 'legacy' : key, ...row}].sort((a, b) => (a.time || '').localeCompare(b.time || '')); touched.add(date);
    }
    mark(data, r.id, date, r.deleted ? {at: r.at, gone: {kind: r.kind, fields: r.fields}} : {at: r.at});
  }
  for (const d of touched) if (Array.isArray(data.days[d].weights)) syncWeight(data.days[d], data.measurements);
  return true;
}
