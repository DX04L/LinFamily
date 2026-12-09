// 平台搬遷 M3 本機端對端煙霧測試（不進 CI：需要本機同時跑 DX 與 LF 的 wrangler pages dev）
//   DX: wrangler pages dev <clc-dx04> --port 8788
//   LF: （在 LF 目錄）wrangler pages dev . --port 8789 --binding DX_UPSTREAM=http://localhost:8788 --binding DX_UPSTREAM_ALLOW_LOCAL=1
// 用 Playwright 把 https://linfamily.pages.dev、https://clc-dx04.pages.dev 導到本機；其他外部網址一律擋掉（不連正式服務、不登入）。
const { chromium } = require('playwright');
const LF = process.env.LF_LOCAL || 'http://127.0.0.1:8789', DX = process.env.DX_LOCAL || 'http://127.0.0.1:8788';
let fail = 0;
const ok = (name, cond, extra) => { if (!cond) fail++; console.log((cond ? '✓ ' : '✗ ') + name + (extra ? '  ' + JSON.stringify(extra) : '')); };
async function route(ctx) {
  await ctx.route('**/*', async r => {
    const u = new URL(r.request().url());
    const base = u.origin === 'https://linfamily.pages.dev' ? LF : u.origin === 'https://clc-dx04.pages.dev' ? DX : null;
    if (!base) return r.abort();
    const res = await fetch(base + u.pathname + u.search, { method: r.request().method(), headers: { ...r.request().headers(), host: undefined }, body: r.request().postDataBuffer() || undefined, redirect: 'manual' });
    const headers = Object.fromEntries(res.headers); delete headers['content-encoding']; delete headers['content-length'];
    if (headers.location) headers.location = headers.location.replace(LF, 'https://linfamily.pages.dev').replace(DX, 'https://clc-dx04.pages.dev');
    await r.fulfill({ status: res.status, headers, body: Buffer.from(await res.arrayBuffer()) });
  });
}
(async () => {
  const b = await chromium.launch();
  for (const mobile of [false, true]) {
    const tag = mobile ? '[手機] ' : '[電腦] ';
    const ctx = await b.newContext(mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1200, height: 800 } });
    await route(ctx);
    const p = await ctx.newPage(); const missing = [];
    p.on('response', r => { const u = new URL(r.url()); if (r.status() === 404 && ['https://linfamily.pages.dev', 'https://clc-dx04.pages.dev'].includes(u.origin)) missing.push(u.pathname); });

    await p.goto('https://linfamily.pages.dev/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500);
    const lf = await p.evaluate(() => ({ mount: window.CLCPath?.mount, entry: window.CLCVault?.entry, sso: !!window.CLCSSO, stored: sessionStorage.getItem('clc_entry_site') }));
    ok(tag + 'LF 根目錄：掛載＝/dx、入口＝lf、SSO 已載入', lf.mount === '/dx' && lf.entry === 'lf' && lf.sso, lf);

    await p.goto('https://linfamily.pages.dev/dx/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2000);
    const dx = await p.evaluate(() => ({ url: location.pathname + location.search, entry: window.CLCVault?.entry, sites: (window.CLC_SITES || []).map(s => s.url), v: window.CLCPath?.v(location.pathname), local: window.CLCPath?.local('https://clc-ya-portal.pages.dev/x') }));
    ok(tag + 'LF /dx/：入口仍是 lf（不建立 DX Sandbox）', dx.entry === 'lf', dx);
    ok(tag + 'LF /dx/：站台切換連結留在同網域', dx.sites.length === 0 || dx.sites.every(s => s.startsWith('/dx/')), dx.sites);
    ok(tag + 'LF /dx/：沒有離開 LF 網域', (await p.evaluate(() => location.origin)) === 'https://linfamily.pages.dev');
    ok(tag + 'LF /dx/：虛擬路徑與 YA 換算', dx.local === 'https://linfamily.pages.dev/dx/ya/x', dx);

    await p.goto('https://linfamily.pages.dev/dx/sites/?site=dx&lfhome=' + encodeURIComponent('https://linfamily.pages.dev/'), { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2000);
    const tr = await p.evaluate(() => ({ entry: window.CLCVault?.entry, frames: [...document.querySelectorAll('#clcTrack iframe')].map(f => new URL(f.src).pathname), path: location.pathname }));
    ok(tag + '換站軌道：入口 lf，站框都在 /dx/ 底下', tr.entry === 'lf' && tr.frames.every(f => f.startsWith('/dx/')), tr);

    const r1 = await fetch(LF + '/dx/lf/QT/', { redirect: 'manual' });
    ok(tag + '/dx/lf/… 轉回 LF 根目錄', r1.status === 302 && /\/QT\/$/.test(r1.headers.get('location') || ''), { s: r1.status, l: r1.headers.get('location') });
    const uniq = [...new Set(missing)];
    ok(tag + '同網域資源沒有 404', uniq.length === 0, uniq);
    await ctx.close();
  }
  // DX 網域本身：不受影響
  const ctx = await b.newContext(); await route(ctx); const p = await ctx.newPage();
  await p.goto('https://clc-dx04.pages.dev/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500);
  const d = await p.evaluate(() => ({ mount: window.CLCPath?.mount, entry: window.CLCVault?.entry, sites: (window.CLC_SITES || []).map(s => s.url) }));
  ok('[DX 網域] 掛載關閉、入口 dx、站台連結不變', d.mount === '' && d.entry === 'dx' && (d.sites.length === 0 || d.sites[0] === 'https://clc-dx04.pages.dev/'), d);
  await b.close();
  console.log(fail ? `FAIL ${fail}` : 'PASS'); process.exit(fail ? 1 : 0);
})();
