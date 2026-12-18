/*
  LF 網域自己的頁面插入入口程式（2026-12-06 平台搬遷 M3）
  與 DX Worker 給 clc-dx04.pages.dev/lf/ 頁面插的同一組（登入保管箱、SSO、回首頁），LF 網域因此成為 LF 入口 Sandbox。
  /dx/* 由 dx/[[path]].js 轉送（DX 已插好），/api/* 不處理。
*/
import { LF_HEAD_PREPEND, LF_HEAD_APPEND, shouldInjectLF } from './_lib/dx-mount.js';

export async function onRequest({ request, next }) {
  const res = await next();
  const url = new URL(request.url);
  // Exact public read-only routes: no personal data or API responses.
  if (request.method === 'GET' && !url.search && ['/offline/','/family/temp/','/QT/offline/','/ebooks/kids-proverbs/','/learn-hannah/offline/'].includes(url.pathname) && res.status === 200 && /^text\/html\b/i.test(res.headers.get('content-type') || '') && !res.headers.has('set-cookie') && !/\b(?:private|no-store)\b/i.test(res.headers.get('cache-control') || '')) {
    const out = new Response(res.body, res); out.headers.set('X-CLC-Offline-Public','1'); out.headers.set('Cache-Control','public, max-age=0, must-revalidate');
    // Guide has no auth, no need to inject entrance scripts. Existing reader is unchanged online.
    if (url.pathname === '/offline/' || url.pathname === '/QT/offline/' || url.pathname === '/learn-hannah/offline/') return out;
    return typeof HTMLRewriter === 'undefined' ? out : new HTMLRewriter().on('head',{element(el){el.prepend(LF_HEAD_PREPEND,{html:true});el.append(LF_HEAD_APPEND,{html:true});}}).transform(out);
  }
  if (typeof HTMLRewriter === 'undefined' || !shouldInjectLF(url.pathname, request.method, res.status, res.headers.get('content-type'))) return res;
  return new HTMLRewriter().on('head', {
    element(el) { el.prepend(LF_HEAD_PREPEND, { html: true }); el.append(LF_HEAD_APPEND, { html: true }); }
  }).transform(res);
}
