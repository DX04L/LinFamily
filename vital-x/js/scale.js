// Xiaomi Mi Smart Scale, first generation (XMTZC01HM, weight only), over Web Bluetooth.
// Protocol facts: https://github.com/oliexdev/openScale/wiki/Xiaomi-Bluetooth-Mi-Scale
import {fields, history} from './model.js?v=4';
import {addWeight, sameScaleWeight, weightDay, weightRows} from './measurements.js?v=1';
export const SERVICE = 0x181D, WEIGHT = 0x2A9D, CLOCK = 0x2A2B, HISTORY = '00002a2f-0000-3512-2118-0009af100700';
const ENABLE = [0x01, 0x96, 0x8A, 0xBD, 0x62], ASK = [0x01, 0xFF, 0xFF, 0x56, 0x58], SEND = [0x02], DONE = [0x03];
const NEAR = 3, SAME_MS = 120000, CLOCK_MS = 600000;
const pad = n => String(n).padStart(2, '0');
const taipei = ms => new Date(ms + 8 * 3600000).toISOString().slice(0, 19);
const ms = stamp => Date.parse(stamp + '+08:00');

function stampAt(view, at) {
  if (view.byteLength < at + 7) return '';
  const [mo, d, h, mi, s] = [2, 3, 4, 5, 6].map(i => view.getUint8(at + i));
  const stamp = `${view.getUint16(at, true)}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(mi)}:${pad(s)}`;
  return Number.isFinite(ms(stamp)) && taipei(ms(stamp)) === stamp ? stamp : '';
}
// One 10-byte record: status, weight, date and time. Returns {stamp, kg} once the weight is steady, or null.
export function parseRecord(view) {
  if (view.byteLength !== 10) return null;
  const status = view.getUint8(0), raw = view.getUint16(1, true);
  if (!(status & 0x20) || status & 0x80) return null;
  // Raw is 1/100 lb in pound mode. In kg mode it is 1/200 kg, and 1/100 jin is the same 1/200 kg.
  const kg = Math.round((status & 0x01 ? raw / 100 * 0.45359237 : raw / 200) * 100) / 100;
  return kg >= fields.weight[2] && kg <= fields.weight[3] ? {stamp: stampAt(view, 3), kg} : null;
}
export const same = (a, b) => a.kg === b.kg && Math.abs(ms(a.stamp) - ms(b.stamp)) <= SAME_MS;

// Must start from a click. onLive gets one steady weight, onHistory gets the stored list in one go.
export async function connect({onLive, onHistory, onState, onEnd, find = ask => ask(), bluetooth = navigator.bluetooth, now = Date.now}) {
  const device = await find(() => bluetooth.requestDevice({
    filters: [{services: [SERVICE]}, ...['MI_SCALE', 'MI SCALE'].map(namePrefix => ({namePrefix}))], optionalServices: [SERVICE]}));
  onState('連線中…');
  let stored = [], quiet, dated = true, ended = false;
  const flush = () => { clearTimeout(quiet); if (stored.length && !ended) { const list = stored; stored = []; onHistory(list); } };
  const over = () => { flush(); ended = true; onEnd(); };
  device.addEventListener('gattserverdisconnected', over);
  const stop = () => { ended = true; clearTimeout(quiet); device.removeEventListener('gattserverdisconnected', over); if (device.gatt.connected) device.gatt.disconnect(); };
  // Web Bluetooth allows one operation at a time.
  let line = Promise.resolve();
  const turn = job => { const next = line.then(job); line = next.catch(() => {}); return next; };
  const write = (channel, bytes) => turn(() => channel.writeValueWithResponse
    ? channel.writeValueWithResponse(new Uint8Array(bytes)) : channel.writeValue(new Uint8Array(bytes)));
  try {
    const server = await device.gatt.connect();
    let service;
    try { service = await server.getPrimaryService(SERVICE); }
    catch { throw Error('這台裝置沒有小米體重計的體重服務，目前無法接收。請先手動輸入。'); }
    const find = id => turn(() => service.getCharacteristic(id)).catch(() => null);
    const live = await find(WEIGHT), past = await find(HISTORY), clock = await find(CLOCK);
    if (!live && !past) throw Error('這台體重計沒有開放讀取體重，目前無法接收。請先手動輸入。');
    // A wrong clock means the stored dates are doubtful. Note it, then set the clock.
    if (clock) {
      const shown = await turn(() => clock.readValue()).then(v => stampAt(v, 0)).catch(() => null);
      dated = shown === null || shown !== '' && Math.abs(ms(shown) - now()) <= CLOCK_MS;
      const t = taipei(now()).split(/\D/).map(Number);
      await write(clock, [t[0] & 255, t[0] >> 8, ...t.slice(1), 0, 0, 1]).catch(() => {});
    }
    live?.addEventListener('characteristicvaluechanged', e => {
      const r = parseRecord(e.target.value);
      // This weight is being measured now, so a wrong scale clock must not move it to another day.
      if (r && !ended) onLive({kg: r.kg, stamp: r.stamp && Math.abs(ms(r.stamp) - now()) <= CLOCK_MS ? r.stamp : taipei(now()), live: true, dated: true});
    });
    past?.addEventListener('characteristicvaluechanged', e => {
      const v = e.target.value;
      if (v.byteLength === 1 && v.getUint8(0) === 3) {
        // Deliberately no 0x04 "received" message: the records stay available to other family members.
        write(past, DONE).catch(() => {});
        return flush();
      }
      if (!v.byteLength || v.byteLength % 10) return; // replies to commands
      for (let at = 0; at < v.byteLength; at += 10) {
        const r = parseRecord(new DataView(v.buffer, v.byteOffset + at, 10));
        if (r?.stamp && ms(r.stamp) <= now() + CLOCK_MS) stored.push({...r, live: false, dated});
      }
      clearTimeout(quiet); quiet = setTimeout(flush, 2000);
    });
    // Same order as openScale, which is proven on the real scale. Either half may fail on its own.
    const works = job => job.then(() => true, () => false);
    const listing = past && await works(write(past, ENABLE)) && await works(turn(() => past.startNotifications()));
    const watching = live && await works(turn(() => live.startNotifications()));
    const asked = listing && await works(write(past, ASK)) && await works(write(past, SEND));
    const ready = watching || asked;
    if (!ready || ended) throw Error('連線中斷。請再踩一下體重計讓它亮起來，然後重試。');
    onState('已連線。請站上體重計，等數字停住。');
  } catch (error) { stop(); throw error; }
  return stop;
}

// Compare with this account's own weights. Only a suggestion: nothing is stored until the user confirms.
export function describe(reading, data) {
  const date = reading.stamp.slice(0, 10), days = Object.keys(data.days).sort().filter(d => weightDay(data.days[d], data.measurements).value !== null);
  const last = history(data, date).profile.weight ?? weightDay(data.days[days[0]], data.measurements).value;
  const diff = last === null ? null : Math.round((reading.kg - last) * 10) / 10;
  return {...reading, date, diff, near: diff !== null && Math.abs(diff) <= NEAR, saved: weightDay(data.days[date], data.measurements).value};
}
// Adds readings to the inbox. Stored ones already offered before go to the `old` side.
export function receive(inbox, list, data) {
  const seen = data.scale?.seen || '', out = inbox.slice();
  for (const r of list.slice().sort((a, b) => a.stamp < b.stamp ? -1 : 1)) {
    if (out.some(x => same(x, r))) continue;
    const row = {...describe(r, data), pick: false};
    const existing = weightRows(data.days[row.date]);
    const duplicate = existing.some(x => sameScaleWeight(x, {kg: r.kg, time: r.stamp.slice(11)}));
    row.old = duplicate || !r.live && (Boolean(seen) && ms(r.stamp) <= ms(seen) + SAME_MS || existing.some(x => !x.time && x.kg === r.kg));
    // The user still confirms ownership. Every eligible fresh measurement may be selected.
    row.pick = row.near && r.dated && !row.old;
    out.push(row);
  }
  return out.sort((a, b) => a.stamp < b.stamp ? 1 : -1);
}
// Keep every confirmed, non-duplicate raw measurement; the daily value is a representative.
export function store(data, inbox) {
  const picked = inbox.filter(r => r.pick).sort((a, b) => a.stamp < b.stamp ? -1 : 1), dates = new Set();
  for (const r of picked) { const day = data.days[r.date] ??= {}; if (addWeight(day, r.kg, r.stamp.slice(11), 'ble', data.measurements)) dates.add(r.date); }
  const seen = [data.scale?.seen || '', ...inbox.map(r => r.stamp)].sort().at(-1);
  data.scale = {seen};
  return dates.size;
}
