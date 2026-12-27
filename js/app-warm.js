// 登入後的輕量預載（Core AI 06-auth.md「App 預載」）。
// 首頁閒下來後，只先抓「站內開啟、這台裝置最近最常開」的幾個 App 的網頁、JS、CSS。
// 只抓檔案、不執行：不會多讀 Firestore，也不會替任何 App 登入。
(() => {
  'use strict';
  const KEY = 'linfamily_app_opens';
  const MAX_APPS = 3;
  const RECENT_MS = 30 * 24 * 60 * 60 * 1000;
  const NEVER = ['second-brain']; // Nexus 不預載（Henry 2026-12-27）
  const ASSET_HOSTS = ['clc-dx04.pages.dev']; // 共用元件

  const read = () => {
    try {
      const value = JSON.parse(localStorage.getItem(KEY));
      return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    } catch (_) { return {}; }
  };
  function count(id, now = Date.now()) {
    const opens = read();
    opens[id] = { n: (opens[id]?.n || 0) + 1, t: now };
    for (const [key, open] of Object.entries(opens)) if (!(now - open.t < RECENT_MS)) delete opens[key];
    try { localStorage.setItem(KEY, JSON.stringify(opens)); } catch (_) {}
  }

  // 站內開啟的同網域網址；另開分頁和別的網域回傳 ''（瀏覽器把它們的快取分開放，預載用不到）。
  function pageOf(link) {
    if (!link || link.newTab) return '';
    try {
      let url = new URL(link.href, location.href);
      if (url.origin === location.origin && /\/open(?:\.html)?$/.test(url.pathname)) url = new URL(url.searchParams.get('u'));
      const home = new URL('./', location.href).pathname;
      if (url.origin !== location.origin || url.pathname === home) return '';
      url.hash = '';
      return url.href;
    } catch (_) { return ''; }
  }
  function pick(apps, linkOf, now = Date.now()) {
    const opens = read();
    const pages = apps
      .filter(app => !NEVER.includes(app.id) && now - opens[app.id]?.t < RECENT_MS)
      .sort((a, b) => opens[b.id].n - opens[a.id].n || opens[b.id].t - opens[a.id].t)
      .map(app => pageOf(linkOf(app)))
      .filter(Boolean);
    return [...new Set(pages)].slice(0, MAX_APPS);
  }

  function prefetch(url, as) {
    const link = document.createElement('link');
    if (!link.relList?.supports?.('prefetch')) { // Safari
      return fetch(url, { mode: 'no-cors', priority: 'low' }).catch(() => {});
    }
    link.rel = 'prefetch';
    link.as = as;
    link.href = url;
    document.head.append(link);
  }
  async function warm(page) {
    prefetch(page, 'document');
    const response = await fetch(page, { priority: 'low' });
    if (!response.ok || !/^text\/html\b/i.test(response.headers.get('content-type') || '')) return;
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    const base = new URL(doc.querySelector('base')?.getAttribute('href') || '', page);
    for (const el of doc.querySelectorAll('script[src], link[rel="stylesheet"][href]')) {
      let url;
      try { url = new URL(el.getAttribute('src') || el.getAttribute('href'), base); } catch (_) { continue; }
      if (url.origin !== location.origin && !ASSET_HOSTS.includes(url.hostname)) continue;
      if (wanted.has(url.href)) continue;
      wanted.add(url.href);
      prefetch(url.href, el.tagName === 'SCRIPT' ? 'script' : 'style');
    }
  }
  const wanted = new Set([...document.querySelectorAll('script[src], link[rel="stylesheet"]')].map(el => el.src || el.href));

  let started = false;
  // 省流量模式、慢速網路、離線時不預載。每次載入首頁只做一次。
  function start(getApps, linkOf) {
    const net = navigator.connection;
    if (started || !navigator.onLine || net?.saveData || /(^|-)[23]g$/.test(net?.effectiveType || '')) return;
    started = true;
    const idle = window.requestIdleCallback || (run => setTimeout(run, 0));
    setTimeout(() => idle(async () => {
      if (document.hidden) { started = false; return; }
      for (const page of pick(getApps(), linkOf)) await warm(page).catch(() => {});
    }), 3000);
  }

  // Cozy Reader 用來確認「這個瀏覽器裡登入的是同一個人」，是的話就不用再傳一次登入（cozy-auth/README.md）。
  async function cozySame(email) {
    if (!email || !window.crypto?.subtle) return '';
    const text = new TextEncoder().encode('cozy-reader:' + email.toLowerCase());
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', text));
    return '#same=' + Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  addEventListener('click', event => {
    const id = event.target.closest?.('a[data-lf-app-id]')?.dataset.lfAppId;
    if (id) count(id);
  }, true);
  window.lfAppWarm = { start, pick, count, cozySame };
})();
