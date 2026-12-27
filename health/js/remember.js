// Reconnect to a Bluetooth device chosen before, without the browser's chooser.
// Within one visit this always works. Across visits it needs Chrome's flag below (off by default),
// which also turns on getDevices() and watchAdvertisements().
import {esc, action} from './dashboard.js?v=3';
export const FLAG = 'enable-web-bluetooth-new-permissions-backend';
const WAIT = 30000;
export const flagUrl = (nav = globalThis.navigator) => (/Edg/.test(nav?.userAgent || '') ? 'edge' : 'chrome') + '://flags/#' + FLAG;
export const lasting = (bluetooth = globalThis.navigator?.bluetooth) => typeof bluetooth?.getDevices === 'function';

// A device found by getDevices() can only be connected once it is heard, so wait for it to wake up.
function heard(device, signal, wait) {
  if (typeof device.watchAdvertisements !== 'function') return Promise.resolve();
  return new Promise((resolve, reject) => {
    const watch = new AbortController();
    const done = error => { clearTimeout(timer); watch.abort(); device.removeEventListener('advertisementreceived', ok); signal?.removeEventListener('abort', off); error ? reject(error) : resolve(); };
    const ok = () => done(), off = () => done(new DOMException('cancelled', 'AbortError'));
    const timer = setTimeout(() => done(new DOMException('not heard', 'TimeoutError')), wait);
    device.addEventListener('advertisementreceived', ok);
    signal?.addEventListener('abort', off);
    device.watchAdvertisements({signal: watch.signal}).catch(error => { if (!watch.signal.aborted) done(error); });
  });
}
export function remember(kind, {store = globalThis.localStorage, bluetooth = () => navigator.bluetooth, wait = WAIT} = {}) {
  const key = 'vitalx_ble_' + kind;
  const read = () => { try { return store?.getItem(key) || ''; } catch { return ''; } };
  let device = null, last = null;
  return {
    known: () => Boolean(device || lasting(bluetooth()) && read()),
    forget() { device = null; try { store?.removeItem(key); } catch { /* storage may be blocked */ } },
    // `ask` opens the chooser. It is only used when nothing is remembered.
    async find(ask, {signal, onWait = () => {}} = {}) {
      let old = device;
      if (!old && lasting(bluetooth()) && read()) old = (await bluetooth().getDevices().catch(() => [])).find(d => d.id === read()) || null;
      if (!old) return last = await ask();
      onWait();
      await heard(old, signal, wait);
      return last = old;
    },
    keep() { device = last; try { if (device) store?.setItem(key, device.id); } catch { /* works for this visit only */ } },
    // Without the flag, a failed reconnect falls back to the chooser on the next press.
    failed() { if (!lasting(bluetooth())) device = null; }
  };
}
export function explainConnect(error, thing, wake) {
  if (error.name === 'NotFoundError') return '沒有選擇裝置。';
  if (error.name === 'AbortError') return '已取消。';
  if (error.name === 'TimeoutError') return `沒有找到記住的${thing}。${wake}，然後再按一次。`;
  return error.name === 'NetworkError' ? `連線中斷。${wake}，然後再按一次。` : error.message;
}
// Shown under the connect button.
export function connectHelp(memory, prefix) {
  if (lasting()) return memory.known() ? action(prefix + '-other', '換一台裝置') : '<p>第一次請從清單選擇，之後按一次就會直接連。</p>';
  return `<details><summary>想按一次就連，不用每次選裝置？</summary><p>Chrome 要先開啟一個實驗功能，每台電腦或手機各做一次：</p>
    <p>1. 複製這個網址，貼到新分頁的網址列：<br><code>${esc(flagUrl())}</code></p>${action(prefix + '-copy', '複製網址', 'secondary')}
    <p>2. 把標示的項目改成 Enabled，再按 Relaunch 重新啟動瀏覽器。</p><p>3. 回到這裡連接，最後一次從清單選裝置。</p></details>`;
}
export async function copyFlag(toast) {
  try { await navigator.clipboard.writeText(flagUrl()); toast('已複製，請貼到新分頁的網址列。'); }
  catch { toast('無法自動複製，請長按或選取網址複製。'); }
}
