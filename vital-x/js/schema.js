// Validate everything read back from Firestore or the local vault. Unknown or damaged parts are dropped.
import {GOALS, cleanBoard, cleanGoals, ident, text} from './board.js?v=1';
import {cleanVisits} from './visits-model.js?v=1';
import {cleanMedications} from './medications-model.js?v=2';
import {cleanEvents, cleanReport} from './reports.js?v=4';
import {cleanDevices} from './devices.js?v=1';
import {cleanNote, plausible} from './bp.js?v=2';
import {fields} from './model.js?v=4';
import {cleanWeights, measurementSettings, syncWeight} from './measurements.js?v=1';
import {cleanActivity} from './health-connect.js?v=1';
const record = o => o && typeof o === 'object' && !Array.isArray(o);
const short = x => typeof x === 'string' && x.length <= 600;
const safe = x => short(x) && /^[a-zA-Z0-9-]{1,80}$/.test(x);
const isThumb = x => typeof x === 'string' && x.length <= 20000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(x);
const TABS = Object.keys(GOALS);

export function valid(data) {
  return record(data) && record(data.coach) && record(data.days) && Object.entries(data.days).every(([date, d]) =>
    /^\d{4}-\d\d-\d\d$/.test(date) && record(d) &&
    Object.entries(d.values || {}).every(([k, v]) => Object.hasOwn(fields, k) && (k === 'sex' ? short(v) : Number.isFinite(v))) &&
    (!d.plan || Array.isArray(d.plan) && d.plan.every(p => safe(p.id) && short(p.name) && short(p.detail) && typeof p.done === 'boolean')) &&
    (!d.meals || Array.isArray(d.meals) && d.meals.every(m => safe(m.id) && short(m.name) && short(m.source) && short(m.time) &&
      (!m.items || Array.isArray(m.items) && m.items.every(short)) && Array.isArray(m.tags) && m.tags.every(short) &&
      [m.kcal, m.fat, m.carbs, m.sugar ?? 0, m.sugarKnown ?? 0].every(Number.isFinite))));
}
const perTab = fn => Object.fromEntries(TABS.map(tab => [tab, fn(tab)]));
const cleanPlan = raw => (Array.isArray(raw) ? raw : []).filter(p => record(p) && safe(p.id) && short(p.name) && short(p.detail) && typeof p.done === 'boolean');
// Adds the parts introduced after the first release, so older vaults keep opening.
export function complete(data) {
  const out = {...data};
  out.goals = perTab(tab => cleanGoals(tab, data.goals?.[tab]));
  out.boards = perTab(tab => cleanBoard(data.boards?.[tab]));
  out.undo = perTab(tab => (Array.isArray(data.undo?.[tab]) ? data.undo[tab] : []).slice(-5).map(u => ({
    board: cleanBoard(u?.board), goals: cleanGoals(tab, u?.goals), ...(short(u?.date) && Array.isArray(u?.plan) ? {date: u.date, plan: cleanPlan(u.plan)} : {})})));
  out.chats = perTab(tab => (Array.isArray(data.chats?.[tab]) ? data.chats[tab] : []).slice(-20)
    .map(m => ({from: m?.from === 'ai' ? 'ai' : 'user', text: text(m?.text, 900)})).filter(m => m.text));
  out.checkups = {};
  for (const [id, raw] of Object.entries(record(data.checkups) ? data.checkups : {})) {
    const report = ident(id) && cleanReport(raw, id);
    if (report) out.checkups[id] = report;
  }
  out.events = cleanEvents(data.events);
  out.visits = cleanVisits(data.visits);
  out.medications = cleanMedications(data.medications);
  out.consent = short(data.consent) ? data.consent : '';
  if (Array.isArray(data.devices)) out.devices = cleanDevices(data.devices); else delete out.devices;
  out.scale = {seen: /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(data.scale?.seen) ? data.scale.seen : ''};
  out.measurements = measurementSettings(data.measurements);
  out.days = Object.fromEntries(Object.entries(data.days).map(([date, day]) => {
    const d = {...day};
    if ('activity' in d) {const activity=cleanActivity(d.activity);if(activity)d.activity=activity;else delete d.activity;}
    if (d.bp) d.bp = (Array.isArray(d.bp) ? d.bp : []).filter(r => record(r) && safe(r.id) && /^\d\d:\d\d$/.test(r.time) && plausible(r))
      .map(({id, time, sys, dia, pulse, src, note, important}) => ({id, time, sys, dia, pulse, src: src === 'ble' ? 'ble' : 'manual', ...(cleanNote(note) ? {note: cleanNote(note)} : {}), ...(important === true ? {important} : {})}));
    if (Array.isArray(d.weights)) { d.weights = cleanWeights(d.weights); syncWeight(d, out.measurements); } else delete d.weights;
    if (d.meals?.some(m => 'thumb' in m)) d.meals = d.meals.map(({thumb, ...m}) => isThumb(thumb) ? {...m, thumb} : m);
    if (d.checks) d.checks = Object.fromEntries(Object.entries(record(d.checks) ? d.checks : {}).filter(([k, v]) => /^[a-z0-9_-]{1,90}$/.test(k) && v === true));
    return [date, d];
  }));
  return out;
}
