/*
  /api/push：各站共用的推播發送（Cloudflare Pages Function；LF/DX/SR/YA 都打這支）
  前端：shared/push/push.v1.js 的 CLCPush.notify(事件代號, { name, text })
  流程：驗證登入者 → 讀事件登錄表 push_events/{站}.{事件}（沒登錄或關閉就不發）→ 讀 push_subs（該站的訂閱）→ 依「發給誰」篩選 → Web Push
  Firestore 一律用「呼叫者自己的登入憑證」讀，照各站 Firestore 規則把關，不需要服務帳號。
  需在 Cloudflare Pages（linfamily）→ 設定 → 變數和機密 加入 VAPID_PRIVATE_KEY（類型：機密；在 全站設定 → 推播通知 → 金鑰 產生）
  新站：在 SITES 加一行（該站 Firebase 專案 ID 與網頁 API key，這兩個本來就公開在網頁上）。
*/
import { sendPush } from '../_lib/webpush.js';

const SITES = {
  lf: { project: 'linfamily-31cb6', apiKey: 'AIzaSyBPcURIjgwtEVi_nTaZT569e_nwJb4IsUs' }
};
const ORIGINS = ['https://linfamily.pages.dev', 'https://clc-dx04.pages.dev'];
const SUBJECT = 'https://linfamily.pages.dev/';
// 點通知打開的頁面：後台沒填（或只填 ./）時用這裡的預設
const OPEN = { lf: { chat_new: './#family', app_new: './#apps', _test: './#family' } };

const fv = v => !v ? undefined : 'stringValue' in v ? v.stringValue : 'booleanValue' in v ? v.booleanValue
  : 'integerValue' in v ? Number(v.integerValue) : 'arrayValue' in v ? (v.arrayValue.values || []).map(fv)
  : 'mapValue' in v ? doc(v.mapValue) : 'timestampValue' in v ? v.timestampValue : null;
const doc = d => Object.fromEntries(Object.entries((d && d.fields) || {}).map(([k, v]) => [k, fv(v)]));
const fill = (t, d) => String(t || '').replace(/\{(name|text)\}/g, (_, k) => d[k] || '').trim();

export async function onRequestOptions({ request }) { return new Response(null, { status: 204, headers: cors(request) }); }
function cors(request) {
  const o = request.headers.get('Origin');
  return ORIGINS.includes(o) ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'authorization, content-type', Vary: 'Origin' } : {};
}

export async function onRequestPost({ request, env }) {
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: Object.assign({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, cors(request)) });
  let p; try { p = await request.json(); } catch (_) { return json({ ok: false, error: '格式錯誤' }, 400); }
  const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1] || String(p.idToken || ''); // 經 DX /lf/ 轉送時標頭可能被拿掉，body 也帶一份
  const site = SITES[p.site], ev = String(p.event || '');
  const test = ev === '_test'; // 「傳送測試通知」：只發給自己的裝置，不查事件登錄表
  if (!token || !site || !(test || /^[a-z0-9_]{1,40}$/.test(ev))) return json({ ok: false, error: '參數錯誤' }, 400);
  if (!env.VAPID_PRIVATE_KEY) return json({ ok: false, error: '尚未在 Cloudflare 設定 VAPID_PRIVATE_KEY' }, 500);

  // 1. 誰在發：Firebase 登入憑證（JWT）裡的 email。憑證是否有效由下面的 Firestore 讀取把關（無效就 401/403）
  let u = null; try { u = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch (_) {}
  if (!u || u.aud !== site.project || !u.email || !u.email_verified) return json({ ok: false, error: '沒有權限（登入憑證無效）' }, 403);
  const me = String(u.email).toLowerCase();

  const base = `https://firestore.googleapis.com/v1/projects/${site.project}/databases/(default)/documents`;
  const auth = { Authorization: 'Bearer ' + token };
  const get = path => fetch(`${base}/${path}`, { headers: auth });

  // 2. 事件登錄表＋金鑰（讀不到＝規則不允許＝不是成員）
  const query = (collectionId, field, value) => fetch(`${base}:runQuery`, { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, auth), body: JSON.stringify({ structuredQuery: {
    from: [{ collectionId }], where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: value } } }, limit: 500 } }) });
  const rows = async r => (await r.json()).filter(x => x.document).map(x => Object.assign(doc(x.document), { _path: x.document.name.split('/documents/')[1] }));
  // 事件用「site＝本站」查詢再找 key（不依賴文件 ID 的寫法）
  const [er, cr] = await Promise.all([test ? null : query('push_events', 'site', p.site), get(`push_config/${p.site}`)]);
  if ((er && (er.status === 401 || er.status === 403)) || cr.status === 401 || cr.status === 403) return json({ ok: false, error: '沒有權限（' + (cr.status === 401 ? '登入過期，請重新整理' : 'Firestore 規則') + '）' }, 403);
  if (er && !er.ok) return json({ ok: false, error: '讀取事件失敗 ' + er.status + ' ' + (await er.text()).slice(0, 120) }, 502);
  const evs = er ? await rows(er) : [];
  const e = test ? { enabled: true, name: '測試通知', title: '測試通知', body: '收到這則就代表推播正常 👍', url: './' } : evs.find(x => x.key === ev), c = cr.ok ? doc(await cr.json()) : {};
  if (!e || e.enabled === false || e.enabled === 'false') return json({ ok: true, sent: 0, skip: !e ? `事件未登錄（本站 ${evs.length} 個事件：${evs.map(x => x.key).join(',')}）` : '事件已關閉' });
  if (!c.vapidPublicKey) return json({ ok: false, error: '還沒產生推播金鑰' }, 500);

  // 3. 該站的訂閱
  const q = await query('push_subs', 'site', p.site);
  if (!q.ok) return json({ ok: false, error: '讀取訂閱失敗 ' + q.status }, 502);
  const subs = await rows(q);
  const pq = await query('push_prefs', 'site', p.site); // 每人「收哪些項目」（跟著帳號）；規則還沒發布時讀不到就用裝置上的設定
  const prefs = Object.fromEntries((pq.ok ? await rows(pq) : []).map(x => [x.email, x]));
  const pf = s => prefs[s.email] || s;

  // 4. 發給誰：後台「測試名單／所有人」＋每人自己的開關（off／on）；不發給自己
  const list = (e.testEmails || []).map(x => String(x).toLowerCase());
  const targets = test ? subs.filter(s => s.endpoint && s.keys && s.email === me) : subs.filter(s => s.endpoint && s.keys && s.email !== me && s.key === c.vapidPublicKey
    && (e.audience === 'all' || list.includes(s.email))
    && !(pf(s).off || []).includes(ev) && (e.defaultOn !== false || (pf(s).on || []).includes(ev)));

  const d = { name: String(p.data?.name || '').slice(0, 30), text: String(p.data?.text || '').slice(0, 140) };
  const payload = { site: p.site, event: ev, title: fill(e.title, d) || e.name || '新通知', body: fill(e.body, d), url: String(e.url && e.url !== './' ? e.url : (OPEN[p.site] || {})[ev] || './'), tag: `${p.site}-${ev}` };
  const vapid = { publicKey: c.vapidPublicKey, privateKey: env.VAPID_PRIVATE_KEY, subject: SUBJECT };
  let sent = 0; const fails = [];
  await Promise.allSettled(targets.map(async s => {
    const r = await sendPush(s, payload, vapid);
    if (r.ok) sent++;
    else if (r.status === 404 || r.status === 410) await fetch(`${base.split('/documents')[0]}/documents/${s._path}`, { method: 'DELETE', headers: auth }); // 裝置已取消訂閱
    else { const t = await r.text().catch(() => ''); fails.push(r.status + ' ' + t.slice(0, 80)); console.warn('push', r.status, t); }
  }));
  const why = test ? {} : { self: subs.filter(s => s.email === me).length, oldKey: subs.filter(s => s.email !== me && s.key !== c.vapidPublicKey).length,
    notInList: e.audience === 'all' ? 0 : subs.filter(s => s.email !== me && !list.includes(s.email)).length, off: subs.filter(s => (pf(s).off || []).includes(ev)).length };
  return json({ ok: true, sent, total: targets.length, subs: subs.length, mine: subs.filter(s => s.email === me).length, fails, why });
}
