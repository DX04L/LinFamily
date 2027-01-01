// Checkup reports: pure validation and year-over-year comparison, shared with functions/api/health-coach.js.
import {ident, text} from './board.js';
// key: [label, unit, group]. Keys that also exist in model.js fields feed the dashboard.
export const CATALOG = {
  weight: ['體重', 'kg', '身體'], height: ['身高', 'cm', '身體'], bmi: ['BMI', 'kg/m2', '身體'], waist: ['腰圍', 'cm', '身體'],
  sysl: ['左手收縮壓', 'mmHg', '血壓'], dial: ['左手舒張壓', 'mmHg', '血壓'], sysr: ['右手收縮壓', 'mmHg', '血壓'], diar: ['右手舒張壓', 'mmHg', '血壓'], pulse: ['脈搏', 'bpm', '血壓'],
  fast: ['空腹血糖', 'mg/dL', '血糖'], a1c: ['HbA1c', '%', '血糖'],
  tc: ['總膽固醇', 'mg/dL', '血脂'], ldl: ['LDL', 'mg/dL', '血脂'], hdl: ['HDL', 'mg/dL', '血脂'], tg: ['三酸甘油脂', 'mg/dL', '血脂'], tchdl: ['總膽固醇/HDL', '', '血脂'],
  alt: ['ALT (GPT)', 'U/L', '肝功能'], ast: ['AST (GOT)', 'U/L', '肝功能'], alp: ['Alk-P', 'U/L', '肝功能'], ggt: ['γ-GT', 'U/L', '肝功能'], tbil: ['總膽紅素', 'mg/dL', '肝功能'], dbil: ['直接膽紅素', 'mg/dL', '肝功能'], alb: ['白蛋白', 'g/dL', '肝功能'], tp: ['全蛋白', 'g/dL', '肝功能'],
  egfr: ['eGFR', '', '腎功能'], bun: ['BUN', 'mg/dL', '腎功能'], crea: ['肌酸酐', 'mg/dL', '腎功能'], ua: ['尿酸', 'mg/dL', '腎功能'],
  hb: ['血紅素', 'g/dL', '血液'], hct: ['血球比容', '%', '血液'], rbc: ['紅血球', '10^6/uL', '血液'], wbc: ['白血球', '10^3/uL', '血液'], plt: ['血小板', '10^3/uL', '血液'], mcv: ['MCV', 'fl', '血液'], mch: ['MCH', 'pg', '血液'], mchc: ['MCHC', 'g/dL', '血液'], neu: ['嗜中性球', '%', '血液'], lym: ['淋巴球', '%', '血液'], mono: ['單核球', '%', '血液'], eos: ['嗜伊紅球', '%', '血液'], baso: ['嗜鹼性球', '%', '血液'],
  tsh: ['TSH', 'uIU/mL', '內分泌'], ft4: ['Free T4', 'ng/dL', '內分泌'], testo: ['睪固酮', 'ng/mL', '內分泌'], vitd: ['維生素 D', 'ng/mL', '內分泌'],
  na: ['鈉', 'mmol/L', '電解質'], k: ['鉀', 'mmol/L', '電解質'],
  afp: ['AFP', 'ng/mL', '腫瘤標記'], cea: ['CEA', 'ng/mL', '腫瘤標記'], ca199: ['CA-199', 'U/mL', '腫瘤標記'], psa: ['PSA', 'ng/mL', '腫瘤標記']
};
export const MAIN = ['weight', 'waist', 'sysl', 'dial', 'fast', 'a1c', 'tc', 'ldl', 'hdl', 'tg', 'alt', 'crea', 'ua', 'vitd'];
export const STATUS = {open: '待安排', booked: '已預約', observe: '長期觀察', done: '已完成'};
// Later changes reported by the owner. Original file bytes are never edited.
export const KINDS = {surgery: '手術', visit: '就診', test: '檢查結果', med: '用藥', other: '其他'};
// Pointer to the original file kept in health_files.
function cleanFile(f) {
  return typeof f?.key === 'string' && /^f-[a-z0-9-]{36}$/.test(f.key) && Number.isInteger(f.parts) && f.parts > 0 && f.parts <= 12 && Number.isInteger(f.size) &&
    ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp', 'image/avif', 'image/heic', 'image/heif', 'image/tiff'].includes(f.mime) ? {key: f.key, parts: f.parts, size: f.size, name: text(f.name, 80) || '原始報告', mime: f.mime} : null;
}
const day = value => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value ? value : '';
const rows = value => Array.isArray(value) ? value : [];

export function reportFiles(report) {
  const seen = new Set();
  return rows(report?.files).concat(report?.file || []).map(cleanFile).filter(f => f && !seen.has(f.key) && seen.add(f.key)).slice(0, 6);
}

// Compare numeric values only against a clearly stated, single reference interval.
export function referenceFlag(value,ref,unit='') {
  if(!Number.isFinite(value)||typeof ref!=='string')return null;
  let r=ref.normalize('NFKC').trim().replace(/[–—−－]/g,'-').replace(/[～〜]/g,'~').replace(/≦/g,'≤').replace(/≧/g,'≥');
  const suffix=typeof unit==='string'?unit.normalize('NFKC').trim():'';
  if(suffix&&r.toLowerCase().endsWith(suffix.toLowerCase()))r=r.slice(0,-suffix.length).trim();
  const num='([+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+))';
  const between=r.match(new RegExp('^'+num+'\\s*(?:~|-|至)\\s*'+num+'$'));
  if(between){const lo=Number(between[1]),hi=Number(between[2]);return lo>hi?null:value<lo?'L':value>hi?'H':'';}
  const limit=r.match(new RegExp('^(<=|>=|≤|≥|<|>)\\s*'+num+'$'));
  if(!limit)return null;
  const n=Number(limit[2]);switch(limit[1]){
    case '<':return value>=n?'H':'';
    case '<=':case '≤':return value>n?'H':'';
    case '>':return value<=n?'L':'';
    case '>=':case '≥':return value<n?'L':'';
  }
  return null;
}
function cleanItem(raw) {
  const known = typeof raw?.key === 'string' && Object.hasOwn(CATALOG, raw.key) ? CATALOG[raw.key] : null;
  const displayName=text(raw?.displayName,40),displayGroup=text(raw?.displayGroup,12);
  const key = known ? raw.key : ident(raw?.key), name = known ? displayName||known[0] : text(raw?.name,40);
  // A blank or null reading is missing, not zero. Number('') and Number(null) are both 0.
  const given = raw?.value === null || raw?.value === undefined || typeof raw.value === 'string' && !raw.value.trim() ? NaN : Number(raw.value);
  const value = Number.isFinite(given) && Math.abs(given) < 1e6 ? given : null, note = text(raw?.text, 60);
  if (!key || !name || value === null && !note) return null;
  return {key, name, group: known ? displayGroup||known[2] : text(raw.group,12)||'其他', ...(known&&displayName&&displayName!==known[0]?{displayName}:{}), ...(known&&displayGroup&&displayGroup!==known[2]?{displayGroup}:{}), value, text: note,
    unit: text(raw.unit, 14) || known?.[1] || '', ref: text(raw.ref, 60), flag: referenceFlag(value, raw.ref, raw.unit || known?.[1]) ?? (['H', 'L', 'A'].includes(raw.flag) ? raw.flag : '')};
}
export function cleanReport(raw, id) {
  const date = day(raw?.date);
  if (!date) return null;
  const seen = new Set();
  const items = rows(raw.items).slice(0, 160).map(cleanItem).filter(x => x && !seen.has(x.key) && seen.add(x.key));
  const findings = rows(raw.findings).slice(0, 30).map((f, i) => ({id: ident(f?.id) || 'f' + i, title: text(f?.title, 80), advice: text(f?.advice, 240),
    dept: text(f?.dept, 40), due: day(f?.due), level: [1, 2, 3].includes(f?.level) ? f.level : 3, status: Object.hasOwn(STATUS, f?.status) ? f.status : 'open'})).filter(f => f.title);
  if (!items.length && !findings.length) return null;
  const files = reportFiles(raw);
  return {id: ident(id ?? raw.id) || 'r-' + date, date, clinic: text(raw.clinic, 40), items, findings, ...(files.length ? {file: files[0]} : {}), ...(files.length > 1 ? {files} : {})};
}
// Dates may be a year, a month or a day, because people often do not remember the exact day.
export const partDate = value => typeof value === 'string' && /^\d{4}(-\d\d(-\d\d)?)?$/.test(value) && day((value + '-01-01').slice(0, 10)) ? value : '';
export function cleanEvents(raw) {
  const seen = new Set();
  return rows(raw).slice(0, 200).map(e => {
    const id = ident(e?.id), title = text(e?.title, 60), report = ident(e?.report), finding = ident(e?.finding);
    if (!id || !title || seen.has(id)) return null;
    seen.add(id);
    return {id, date: partDate(e.date), kind: Object.hasOwn(KINDS, e.kind) ? e.kind : 'other', title, note: text(e.note, 300), added: day(e.added), ...(report && finding ? {report, finding} : {})};
  }).filter(Boolean);
}
// Newest first. Undated entries fall back to the day they were entered.
export const timeline = events => [...(events || [])].sort((a, b) => (b.date || b.added).localeCompare(a.date || a.added));
// Adds or replaces one entry and sets the linked finding's progress. Returns the changed parts only.
export function putEvent(data, event, status) {
  const [clean] = cleanEvents([event]);
  if (!clean) return {};
  const old = data.events || [], out = {events: old.some(e => e.id === clean.id) ? old.map(e => e.id === clean.id ? clean : e) : [...old, clean]};
  const report = clean.report && data.checkups?.[clean.report];
  if (report && Object.hasOwn(STATUS, status)) out.checkups = {...data.checkups, [report.id]: {...report, findings: report.findings.map(f => f.id === clean.finding ? {...f, status} : f)}};
  return out;
}
export const sorted = reports => Object.values(reports || {}).sort((a, b) => a.date.localeCompare(b.date));

export function compare(reports) {
  const columns = sorted(reports).slice(-6), keys = [];
  for (const r of columns) for (const x of r.items) if (!keys.includes(x.key)) keys.push(x.key);
  const order = Object.keys(CATALOG), rank = k => { const i = order.indexOf(k); return i < 0 ? 999 : i; };
  keys.sort((a, b) => rank(a) - rank(b));
  const lines = keys.map(key => {
    const cells = columns.map(r => r.items.find(x => x.key === key) || null), latest = cells.findLast(Boolean);
    const numeric = cells.filter(x => x && x.value !== null), [prev, last] = numeric.slice(-2);
    const same = numeric.length > 1 && prev.unit.toLowerCase() === last.unit.toLowerCase();
    return {key, name: latest.name, group: latest.group, unit: latest.unit, ref: latest.ref, flag: latest.flag, cells,
      delta: same ? Math.round((last.value - prev.value) * 100) / 100 : null};
  });
  return {columns, lines, groups: [...new Set(lines.map(x => x.group))]};
}
export function followUps(reports) {
  return sorted(reports).flatMap(r => r.findings.map(f => ({...f, report: r.id, date: r.date})))
    .sort((a, b) => (a.status === 'done') - (b.status === 'done') || a.level - b.level || (a.due || '9').localeCompare(b.due || '9'));
}

// Free-text lookup across every year: item names, values, notes and findings.
export function search(reports, query) {
  const words = text(query, 60).toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  const hit = (...parts) => { const s = parts.join(' ').toLowerCase(); return words.every(w => s.includes(w)); };
  return sorted(reports).reverse().map(r => ({id: r.id, date: r.date,
    items: r.items.filter(x => hit(r.date, x.name, x.key, x.group, x.text, x.flag ? '異常' : '正常')),
    findings: r.findings.filter(f => hit(r.date, f.title, f.advice, f.dept, '異常'))})).filter(r => r.items.length || r.findings.length);
}
