// Blood pressure: standard Bluetooth Blood Pressure Service (0x1810) as used by Medisana BU 5xx monitors.
export const SERVICE = 0x1810, MEASUREMENT = 0x2A35;

// IEEE-11073 16-bit SFLOAT. Reserved codes (NaN, NRes, +/-INFINITY) become null.
export function sfloat(raw) {
  let mantissa = raw & 0x0fff, exponent = raw >> 12;
  if (mantissa >= 0x07fe && mantissa <= 0x0802) return null;
  if (mantissa >= 0x0800) mantissa -= 0x1000;
  if (exponent >= 8) exponent -= 16;
  return mantissa * 10 ** exponent;
}
const pad = n => String(n).padStart(2, '0');
const taipei = ms => new Date(ms + 8 * 3600000).toISOString();
export function plausible({sys, dia, pulse}) {
  return Number.isInteger(sys) && Number.isInteger(dia) && sys >= 50 && sys <= 280 && dia >= 30 && dia <= 180 && sys > dia &&
    (pulse === null || Number.isInteger(pulse) && pulse >= 25 && pulse <= 250);
}
// Returns {date, time, sys, dia, pulse, user} or null. The cuff clock is local time and is used as written.
export function parseMeasurement(view, now = Date.now()) {
  if (view.byteLength < 7) return null;
  const flags = view.getUint8(0), scale = flags & 1 ? 7.50062 : 1;
  const read = at => at + 2 <= view.byteLength ? sfloat(view.getUint16(at, true)) : null;
  const s = read(1), d = read(3);
  let at = 7, stamp = taipei(now), dated = false, pulse = null, user = null;
  if (flags & 2) {
    if (at + 7 > view.byteLength) return null;
    const y = view.getUint16(at, true), [mo, da, h, mi] = [2, 3, 4, 5].map(i => view.getUint8(at + i));
    if (y >= 2015 && mo >= 1 && mo <= 12 && da >= 1 && da <= 31 && h < 24 && mi < 60) {
      const own = `${y}-${pad(mo)}-${pad(da)}T${pad(h)}:${pad(mi)}`;
      // An unset cuff clock must not file a reading under a future or impossible day.
      if (Number.isFinite(Date.parse(own + 'Z')) && taipei(Date.parse(own + 'Z') - 8 * 3600000).slice(0, 10) === own.slice(0, 10) &&
          own.slice(0, 10) <= stamp.slice(0, 10)) { stamp = own; dated = true; }
    }
    at += 7;
  }
  if (flags & 4) { const p = read(at); pulse = p === null ? null : Math.round(p); at += 2; }
  if (flags & 8 && at < view.byteLength) { const u = view.getUint8(at); user = u === 255 ? null : u; }
  if (s === null || d === null) return null;
  const reading = {date: stamp.slice(0, 10), time: stamp.slice(11, 16), sys: Math.round(s * scale), dia: Math.round(d * scale), pulse, user, dated};
  return plausible(reading) ? reading : null;
}
// A short free-text note kept with one reading. Blank means no note.
export const NOTE_MAX = 80;
export const cleanNote = x => typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX) : '';
export const same = (a, b) => a.date === b.date && a.time === b.time && a.sys === b.sys && a.dia === b.dia;

export function support(nav = globalThis.navigator) {
  if (nav?.bluetooth?.requestDevice) return '';
  const apple = /iPhone|iPad|iPod/.test(nav?.userAgent || '') || nav?.platform === 'MacIntel' && nav?.maxTouchPoints > 1;
  return apple ? 'iPhone／iPad 的瀏覽器不開放網頁藍牙。請改用 Android 或電腦的 Chrome 接收，或在下方手動輸入。'
    : '這個瀏覽器不支援網頁藍牙。請用 Android 或電腦的 Chrome、Edge，或在下方手動輸入。';
}
// Must start from a click. The monitor sends stored readings as soon as notifications are on.
export async function connect({onReading, onState, onEnd = () => {}, find = ask => ask(), bluetooth = navigator.bluetooth}) {
  const names = ['Medisana', 'medisana', 'BU', 'BW', 'BM'];
  const device = await find(() => bluetooth.requestDevice({
    filters: [{services: [SERVICE]}, ...names.map(namePrefix => ({namePrefix}))], optionalServices: [SERVICE]}));
  onState('連線中…');
  const ended = () => { onState('血壓計已結束連線。'); onEnd(); };
  device.addEventListener('gattserverdisconnected', ended);
  const stop = () => { device.removeEventListener('gattserverdisconnected', ended); if (device.gatt.connected) device.gatt.disconnect(); };
  try {
    const server = await device.gatt.connect();
    let service;
    try { service = await server.getPrimaryService(SERVICE); }
    catch { throw Error('這台裝置沒有標準血壓服務，目前無法接收。請記下型號，先用手動輸入。'); }
    const channel = await service.getCharacteristic(MEASUREMENT);
    channel.addEventListener('characteristicvaluechanged', e => {
      const reading = parseMeasurement(e.target.value);
      if (reading) onReading(reading); else onState('收到一筆無法判讀的資料，已略過。');
    });
    await channel.startNotifications();
    onState('已連線，等待血壓計傳送…');
  } catch (error) { stop(); throw error; }
  return stop;
}

export function readings(days) {
  return Object.keys(days || {}).sort().flatMap(date => (days[date].bp || []).map(r => ({...r, date})))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}
const mean = xs => xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;
// Taiwan "722": 7 days, 2 sessions a day, 2 readings each.
export function week722(days, date) {
  const from = new Date(Date.parse(date) - 6 * 86400000).toISOString().slice(0, 10);
  const list = readings(days).filter(r => r.date >= from && r.date <= date);
  const part = xs => ({sys: mean(xs.map(r => r.sys)), dia: mean(xs.map(r => r.dia)), count: xs.length});
  const morning = list.filter(r => r.time < '12:00'), evening = list.filter(r => r.time >= '17:00');
  const full = new Set([morning, evening].flatMap((xs, i) => xs.filter(r => xs.filter(q => q.date === r.date).length >= 2).map(r => r.date + i)));
  return {all: part(list), morning: part(morning), evening: part(evening), sessions: full.size};
}
// What the overview shows for a day: the latest reading, the latest pulse (a reading may lack one) and 7-day averages.
export function glance(days, date) {
  const list = readings(days).filter(r => r.date <= date), from = new Date(Date.parse(date) - 6 * 86400000).toISOString().slice(0, 10);
  const pulses = list.filter(r => r.pulse);
  return {last: list.at(-1) || null, pulse: pulses.at(-1) || null, week: week722(days, date).all, weekPulse: mean(pulses.filter(r => r.date >= from).map(r => r.pulse))};
}
export function level({sys, dia}) {
  if (sys === null || sys === undefined) return '';
  if (sys >= 180 || dia >= 110) return 'severe';
  return sys >= 130 || dia >= 80 ? 'high' : 'ok';
}
export const severeText = '這筆血壓很高。請先坐著休息 5 分鐘再量一次，今天先不要運動。若仍達 180/110，請儘快就醫；若有胸痛、喘、無力、視力或說話異常，請立刻打 119。';
