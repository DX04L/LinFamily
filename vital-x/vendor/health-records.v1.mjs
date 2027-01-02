// Shared format and checks for health records that two systems keep in step (core-AI SYNC-STD-001).
// Pure: no storage, screen, network or personal data. Consumers keep an exact copy; see README.
// FORMAT goes up when a field is added, removed or changes meaning. Two sides with different numbers must not sync.
export const FORMAT = 1;
export const LIMITS = {sys: [50, 280], dia: [30, 180], pulse: [25, 250], kg: [20, 450], note: 80};
const whole = (v, [low, high]) => Number.isInteger(v) && v >= low && v <= high;
const only = (f, names) => !!f && typeof f === 'object' && !Array.isArray(f) && Object.keys(f).every(k => names.includes(k));
export const isDate = x => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x) && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0, 10) === x;
export const isClock = x => typeof x === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(x);
export const isClockSeconds = x => typeof x === 'string' && /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(x);
export const validKg = v => Number.isFinite(v) && v >= LIMITS.kg[0] && v <= LIMITS.kg[1];
export const plausible = r => whole(r.sys, LIMITS.sys) && whole(r.dia, LIMITS.dia) && r.sys > r.dia && (r.pulse === null || whole(r.pulse, LIMITS.pulse));
export const cleanNote = x => typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, LIMITS.note) : '';

// fields: every allowed field. valid(fields): may be stored. key(fields): equal keys are one measurement received twice; '' = never assume so.
// important: fields whose conflict must be confirmed by a person.
export const KINDS = {
  bp: {
    fields: ['date', 'time', 'sys', 'dia', 'pulse', 'src', 'note'], sources: ['ble', 'manual'], important: [],
    key: f => [f.date, f.time, f.sys, f.dia].join('|'),
    valid: f => only(f, KINDS.bp.fields) && isDate(f.date) && isClock(f.time) && plausible(f) && KINDS.bp.sources.includes(f.src) && (f.note === undefined || f.note !== '' && cleanNote(f.note) === f.note),
  },
  weight: {
    fields: ['date', 'time', 'kg', 'src'], sources: ['ble', 'manual', 'legacy', 'report'], important: [],
    key: f => f.time ? [f.date, f.time, f.kg].join('|') : '',
    valid: f => only(f, KINDS.weight.fields) && isDate(f.date) && (f.time === null || isClockSeconds(f.time)) && validKg(f.kg) && KINDS.weight.sources.includes(f.src),
  },
};
// A record as it travels: {id: 'kind:...', kind, fields, at, deleted}.
export const validRecord = r => !!r && typeof r.id === 'string' && /^[a-z]+:[a-zA-Z0-9-]{1,80}$/.test(r.id) && Object.hasOwn(KINDS, r.kind) && r.id.startsWith(r.kind + ':')
  && typeof r.at === 'string' && typeof r.deleted === 'boolean' && KINDS[r.kind].valid(r.fields);
