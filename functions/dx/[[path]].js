/*
  /dx/* → DX（clc-dx04.pages.dev）同網域轉送（2026-12-06 平台搬遷 M3）
  讓 LF 網域成為最高層入口：LF＝/、DX＝/dx/、YA＝/dx/ya/、SR＝/dx/sr/。DX 獨立使用仍在 DX 自己的網域。
  只做網址換算，不碰登入資料；登入規則照 DX 的 Vault／SSO（LF 網域一律是 LF 入口）。
  預覽測試：兩個 repo 推同名分支（例：lf-mount），LF 預覽會自動接 DX 同名預覽；或在 Preview 環境變數設 DX_UPSTREAM。
*/
import { MOUNT, realPath, upstreamOrigin, rewriteLocation, rewriteAttr, mountManifest, forwardHeaders } from '../_lib/dx-mount.js';

const ATTRS = ['src', 'href', 'action', 'formaction', 'poster', 'data-home'];

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const rest = url.pathname.slice(MOUNT.length);
  if (rest === '') return Response.redirect(url.origin + MOUNT + '/' + url.search, 301);
  // DX 網域上的 /lf/ 在這裡就是根目錄，不再轉一圈
  if (/^\/lf(?:\/|$)/i.test(rest)) return Response.redirect(url.origin + realPath(rest) + url.search, 302);

  const upstream = upstreamOrigin(env, url.hostname);
  const upstreamUrl = upstream + rest + url.search;
  const init = { method: request.method, headers: forwardHeaders(request.headers, url.origin, upstream), redirect: 'manual' };
  if (request.method !== 'GET' && request.method !== 'HEAD') init.body = request.body;
  const res = await fetch(upstreamUrl, init);

  const location = res.headers.get('location');
  if (location) {
    const h = new Headers(res.headers);
    h.set('location', rewriteLocation(location, upstreamUrl, upstream, url.origin));
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  }

  if (request.method === 'GET' && res.ok && /\/manifest\.json$/.test(rest)) {
    try {
      const m = await res.clone().json();
      return Response.json(mountManifest(m, rest), { headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'no-cache' } });
    } catch (_) { return res; }
  }

  const type = res.headers.get('content-type') || '';
  if (res.status !== 200 || !/text\/html/i.test(type) || typeof HTMLRewriter === 'undefined') return res;
  const fix = {
    element(el) {
      for (const a of ATTRS) {
        const v = el.getAttribute(a);
        if (v != null) { const n = rewriteAttr(v, upstream); if (n !== v) el.setAttribute(a, n); }
      }
    }
  };
  return new HTMLRewriter().on('[src],[href],[action],[formaction],[poster],[data-home]', fix).transform(res);
}
