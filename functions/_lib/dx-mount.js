/*
  LF 網域掛載 DX（2026-12-06 平台搬遷 M3）— 純函式，可在 Node 測試。
  linfamily.pages.dev/dx/*  ⇄  clc-dx04.pages.dev/*（DX 的 /ya/、/sr/ 由 DX 自己的 Worker 轉送）
  DX 網域上的 /lf/* 就是 LF 網域根目錄。與 DX 端 shared/auth/vault.v1.js 的 CLCPath 同一套換算。
*/
export const DX_PROD = 'https://clc-dx04.pages.dev';
export const MOUNT = '/dx';

// DX 的「虛擬路徑」→ LF 網域的實際路徑
export function realPath(p) {
  if (typeof p !== 'string' || p[0] !== '/' || p[1] === '/') return p;
  if (/^\/lf(?=$|[/?#])/.test(p)) return p.slice(3).replace(/^(?=[?#]|$)/, '/');
  return MOUNT + p;
}

// 上游：環境變數 DX_UPSTREAM（只接受 https 的 *.clc-dx04.pages.dev）；沒設時，LF 預覽網址 <分支>.linfamily.pages.dev 自動對應 <分支>.clc-dx04.pages.dev
// （兩個 repo 用同名分支即可，不必設變數）；正式網址一律 DX 正式站。
export function upstreamOrigin(env, host) {
  const raw = env && env.DX_UPSTREAM;
  if (!raw) {
    const m = /^([a-z0-9-]{1,63})\.linfamily\.pages\.dev$/.exec(host || '');
    return m ? `https://${m[1]}.clc-dx04.pages.dev` : DX_PROD;
  }
  try {
    const u = new URL(raw);
    if (u.protocol === 'https:' && (u.hostname === 'clc-dx04.pages.dev' || u.hostname.endsWith('.clc-dx04.pages.dev'))) return u.origin;
    // 本機端對端測試專用（需同時設 DX_UPSTREAM_ALLOW_LOCAL=1；正式環境不設）
    if (env.DX_UPSTREAM_ALLOW_LOCAL === '1' && u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname)) return u.origin;
  } catch (_) {}
  return DX_PROD;
}

// 上游回應的 Location → LF 網域。外部網址（Google 登入等）照舊。
export function rewriteLocation(location, upstreamUrl, upstream, ownOrigin) {
  let t;
  try { t = new URL(location, upstreamUrl); } catch (_) { return location; }
  if (t.origin !== upstream && t.origin !== DX_PROD) return location;
  return ownOrigin + realPath(t.pathname) + t.search + t.hash;
}

// HTML 屬性裡的網址：根目錄路徑換成掛載路徑；預覽上游時，DX 正式網址也換成同網域（才會用到預覽版程式）
export function rewriteAttr(value, upstream) {
  if (typeof value !== 'string') return value;
  const v = value.trim();
  if (v[0] === '/' && v[1] !== '/') return realPath(v);
  if (upstream !== DX_PROD) {
    for (const o of [DX_PROD, upstream]) {
      if (v === o || v.indexOf(o + '/') === 0) return realPath(v.slice(o.length) || '/');
    }
  }
  return value;
}

// 掛載下的 manifest：只在 /dx/… 範圍內，不搶 LF 的 App 身分
export function mountManifest(manifest, rest) {
  const dir = MOUNT + rest.replace(/[^/]*$/, '');
  return { ...manifest, id: dir, start_url: dir, scope: dir };
}

// 轉送請求標頭：同網域呼叫視同 DX 本身（與 DX Worker 轉送 YA／SR 相同）；不帶 LF 的 cookie
export function forwardHeaders(input, ownOrigin, upstream = DX_PROD) {
  const h = new Headers(input);
  h.delete('host');
  h.delete('cookie');
  if (h.get('origin') === ownOrigin) h.set('origin', upstream);
  return h;
}

// LF 網域自己的 HTML 頁（不在 /dx/ 底下）插入的入口程式：與 DX Worker 給 /lf/ 頁面插的同一組
export const LF_HEAD_PREPEND = '<script data-clc-lf-mount src="/dx/shared/auth/vault.v1.js?v=20261209-entryfix1"></script>';
export const LF_HEAD_APPEND = '<script data-clc-lf-mount src="/dx/verse-wait.js?v=20261209-entry2"></script><script data-clc-lf-mount src="/shared/snapshot/snapshot.v1.js?v=1"></script><script data-clc-lf-mount src="/dx/clc-site-enter.js?v=20261209-entry2&snapshot=1"></script>' +
  '<script data-clc-lf-mount src="/dx/clc-sso.js?v=20261209-entryfix1&snapshot=1" data-clc-site="lf" defer></script>' +
  '<script data-clc-lf-mount src="https://linfamily.pages.dev/js/scrollbars.js?v=20261118-1"></script><script data-clc-lf-mount src="/dx/lf-back.js?v=20261211-pinkyhover" defer></script>';

export function shouldInjectLF(pathname, method, status, contentType) {
  if (method !== 'GET' || status !== 200 || !/text\/html/i.test(contentType || '')) return false;
  return !/^\/(?:dx|api)(?:\/|$)/.test(pathname);
}
