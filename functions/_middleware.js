/*
  LF 網域自己的頁面插入入口程式（2026-12-06 平台搬遷 M3）
  與 DX Worker 給 clc-dx04.pages.dev/lf/ 頁面插的同一組（登入保管箱、SSO、回首頁），LF 網域因此成為 LF 入口 Sandbox。
  /dx/* 由 dx/[[path]].js 轉送（DX 已插好），/api/* 不處理。
*/
import { LF_HEAD_PREPEND, LF_HEAD_APPEND, shouldInjectLF } from './_lib/dx-mount.js';

export async function onRequest({ request, next }) {
  const url = new URL(request.url);
  // Font Studio parked 2026-12-15: preserve source, stop live entry and dedicated AI calls.
  if (/^\/(?:lf\/)?(?:tools\/)?font-studio(?:\/|$)/.test(url.pathname)) {
    return new Response('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Font Studio — 暫停</title><main style="font:1rem system-ui;padding:2rem"><h1>Font Studio 暫停開發</h1><p>研究成果已保留，待重新開案。</p></main></html>', {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
  }
  if (/^\/(?:lf\/)?api\/font-studio-strokes\/?$/.test(url.pathname)) {
    return Response.json({why:'parked'},{status:503,headers:{'Cache-Control':'no-store'}});
  }
  // Vital-X moved from /health/ to /vital-x/ (2027-01-02). Relative, so it also holds under the DX mount (/lf/health/). Not for /api/health.
  const moved = /^\/health(?:\/(.*))?$/.exec(url.pathname);
  if (moved && (request.method === 'GET' || request.method === 'HEAD')) {
    const rest = moved[1];
    return new Response(null, {status:302, headers:{Location:(rest === undefined ? '' : '../'.repeat(rest.split('/').length)) + 'vital-x/' + (rest || '') + url.search, 'Cache-Control':'no-store'}});
  }
  const res = await next();
  // Exact public read-only routes: no personal data or API responses.
  if (request.method === 'GET' && !url.search && ['/offline/','/QT/offline/','/ebooks/kids-proverbs/','/learn-hannah/offline/'].includes(url.pathname) && res.status === 200 && /^text\/html\b/i.test(res.headers.get('content-type') || '') && !res.headers.has('set-cookie') && !/\b(?:private|no-store)\b/i.test(res.headers.get('cache-control') || '')) {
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
