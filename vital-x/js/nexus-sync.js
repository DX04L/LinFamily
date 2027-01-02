// Sends blood pressure and weight to Nexus and saves what comes back. Runs with the owner's own sign-in while Vital-X is open.
import {applyRecords, toRecords} from './sync-model.js?v=2';
import {FORMAT} from '../vendor/health-records.v1.mjs?v=1';
import {esc} from './dashboard.js?v=6';
let line = '';
// Shown on the blood pressure and weight pages. Empty until Nexus is connected.
export const syncLine = () => `<p class="sync-line" role="status"${line ? '' : ' hidden'}>${line}</p>`;
const clock = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(11, 16);

export function nexusSync({app, save, token, fetch = (...a) => globalThis.fetch(...a), wait = 1500}) {
  let running = null, again = false, off = false, timer = 0, last = '';
  // Only this line changes, so a page being typed in is left alone.
  const show = text => { line = text; globalThis.document?.querySelectorAll('.sync-line').forEach(p => { p.innerHTML = text; p.hidden = !text; }); };
  const call = async body => {
    const res = await fetch('../api/vital-sync', {method: 'POST', cache: 'no-store', redirect: 'error', headers: {Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json'}, body: JSON.stringify({format: FORMAT, ...body})});
    const v = await res.json().catch(() => null);
    if (v?.why === 'unconfigured') { off = true; return null; }
    if (!res.ok || v?.ok !== true) throw Error('sync');
    return v;
  };
  async function once(allowLarge) {
    // A record edited here while waiting for the answer starts over with the newer one.
    for (let n = 0; n < 4; n++) {
      const sent = toRecords(app.data), r = await call({records: sent, ...(allowLarge ? {allowLarge: true} : {})});
      if (!r) return show('');
      if (r.stopped) return show(r.stopped === 'many' ? `${esc(r.message)}<button class="link" data-act="nexus-allow">確認刪除並同步</button>` : esc(r.message));
      if (r.save.length && !await save(data => applyRecords(data, r.save, sent))) continue;
      await call({confirm: r.token}); last = clock();
      return show('已和 Nexus 同步 ' + last);
    }
    throw Error('busy');
  }
  const usable = () => !off && app.mode === 'cloud' && app.owner;
  function run(allowLarge = false) {
    clearTimeout(timer);
    if (!usable()) return Promise.resolve();
    if (running) { again = true; return running; }
    return running = once(allowLarge).catch(() => { if (usable()) { show('還沒同步到 Nexus，稍後會自動再試。' + (last ? '上次同步 ' + last : '')); timer = setTimeout(run, 60000); } })
      .finally(() => { running = null; if (again) { again = false; soon(); } });
  }
  function soon() { if (usable()) { clearTimeout(timer); timer = setTimeout(run, wait); } }
  return {run, soon, stop() { clearTimeout(timer); line = ''; last = ''; }};
}
