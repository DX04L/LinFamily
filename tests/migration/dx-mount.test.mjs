// 平台搬遷 M3：LF 網域 /dx/ 轉送的網址換算（functions/_lib/dx-mount.js）與轉送函式（不連網，fetch 以假資料代替）
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../functions/_lib/dx-mount.js';
import { onRequest } from '../../functions/dx/[[path]].js';

const LF = 'https://linfamily.pages.dev', DX = 'https://clc-dx04.pages.dev';

test('virtual DX paths map to LF-origin real paths', () => {
  const cases = [['/', '/dx/'], ['/?welcome=1', '/dx/?welcome=1'], ['/ya/', '/dx/ya/'], ['/sites/?site=sr', '/dx/sites/?site=sr'],
    ['/lf/', '/'], ['/lf', '/'], ['/lf?x', '/?x'], ['/lf/QT/', '/QT/'], ['/lfx', '/dx/lfx'], ['//evil.com/x', '//evil.com/x'], ['x.js', 'x.js']];
  for (const [v, r] of cases) assert.equal(M.realPath(v), r, v);
});

test('HTML attributes: root paths mounted, external untouched, DX absolute only for preview upstream', () => {
  assert.equal(M.rewriteAttr('/clc-sso.js?v=1', DX), '/dx/clc-sso.js?v=1');
  assert.equal(M.rewriteAttr('header.js', DX), 'header.js');
  assert.equal(M.rewriteAttr('//cdn.example/x.js', DX), '//cdn.example/x.js');
  assert.equal(M.rewriteAttr('https://www.gstatic.com/x.js', DX), 'https://www.gstatic.com/x.js');
  assert.equal(M.rewriteAttr(DX + '/shared/a.js', DX), DX + '/shared/a.js');
  const prev = 'https://feature-x.clc-dx04.pages.dev';
  assert.equal(M.rewriteAttr(DX + '/shared/a.js', prev), '/dx/shared/a.js');
  assert.equal(M.rewriteAttr(prev + '/lf/QT/', prev), '/QT/');
  assert.equal(M.rewriteAttr('https://clc-dx04.pages.dev.evil.com/x', prev), 'https://clc-dx04.pages.dev.evil.com/x');
});

test('upstream allowlist', () => {
  assert.equal(M.upstreamOrigin({}), DX);
  assert.equal(M.upstreamOrigin({ DX_UPSTREAM: 'https://abc.clc-dx04.pages.dev/' }), 'https://abc.clc-dx04.pages.dev');
  for (const bad of ['https://evil.com', 'http://abc.clc-dx04.pages.dev', 'https://clc-dx04.pages.dev.evil.com', 'http://localhost:8788', 'nope'])
    assert.equal(M.upstreamOrigin({ DX_UPSTREAM: bad }), DX, bad);
  assert.equal(M.upstreamOrigin({ DX_UPSTREAM: 'http://localhost:8788', DX_UPSTREAM_ALLOW_LOCAL: '1' }), 'http://localhost:8788');
  // 預覽網址自動對應同名 DX 預覽；正式網址、其他網域一律正式 DX
  assert.equal(M.upstreamOrigin({}, 'lf-mount.linfamily.pages.dev'), 'https://lf-mount.clc-dx04.pages.dev');
  assert.equal(M.upstreamOrigin({}, 'linfamily.pages.dev'), DX);
  assert.equal(M.upstreamOrigin({}, 'a.b.linfamily.pages.dev'), DX);
  assert.equal(M.upstreamOrigin({}, 'x.linfamily.pages.dev.evil.com'), DX);
  assert.equal(M.upstreamOrigin({ DX_UPSTREAM: 'https://z.clc-dx04.pages.dev' }, 'lf-mount.linfamily.pages.dev'), 'https://z.clc-dx04.pages.dev');
});

test('Location rewrite keeps external sign-in URLs', () => {
  assert.equal(M.rewriteLocation(DX + '/ya/', DX + '/ya', DX, LF), LF + '/dx/ya/');
  assert.equal(M.rewriteLocation('/venue', DX + '/ya/venue.html', DX, LF), LF + '/dx/venue');
  assert.equal(M.rewriteLocation(DX + '/lf/QT/', DX + '/x', DX, LF), LF + '/QT/');
  assert.equal(M.rewriteLocation('https://accounts.google.com/o', DX + '/', DX, LF), 'https://accounts.google.com/o');
});

test('manifest stays inside the mount', () => {
  assert.deepEqual(M.mountManifest({ name: 'DX', id: './', scope: '../' }, '/manifest.json'), { name: 'DX', id: '/dx/', start_url: '/dx/', scope: '/dx/' });
  assert.equal(M.mountManifest({ id: '/ya/' }, '/ya/manifest.json').scope, '/dx/ya/');
});

test('forwarded headers: no host/cookie, same-origin calls look like DX', () => {
  const h = M.forwardHeaders({ host: 'linfamily.pages.dev', cookie: 'a=b', origin: LF, authorization: 'Bearer t' }, LF);
  assert.equal(h.get('host'), null); assert.equal(h.get('cookie'), null);
  assert.equal(h.get('origin'), DX); assert.equal(h.get('authorization'), 'Bearer t');
  assert.equal(M.forwardHeaders({ origin: 'https://evil.com' }, LF).get('origin'), 'https://evil.com');
});

test('LF injection only on LF HTML pages', () => {
  assert.equal(M.shouldInjectLF('/', 'GET', 200, 'text/html; charset=utf-8'), true);
  assert.equal(M.shouldInjectLF('/QT/', 'GET', 200, 'text/html'), true);
  for (const p of ['/dx/', '/dx', '/api/tts']) assert.equal(M.shouldInjectLF(p, 'GET', 200, 'text/html'), false, p);
  assert.equal(M.shouldInjectLF('/', 'POST', 200, 'text/html'), false);
  assert.equal(M.shouldInjectLF('/a.js', 'GET', 200, 'application/javascript'), false);
  assert.match(M.LF_HEAD_PREPEND, /\/dx\/shared\/auth\/vault\.v1\.js/);
  assert.match(M.LF_HEAD_APPEND, /data-clc-site="lf"/);
});

async function call(path, init = {}, upstream = () => new Response('ok', { headers: { 'content-type': 'text/plain' } })) {
  const seen = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (u, i) => { seen.push([u, i]); return upstream(u, i); };
  try { return { res: await onRequest({ request: new Request(LF + path, init), env: {} }), seen }; }
  finally { globalThis.fetch = orig; }
}

test('proxy: mount root redirect, /lf/ shortcut, upstream URL and headers', async () => {
  let r = await call('/dx?x=1'); assert.equal(r.res.status, 301); assert.equal(r.res.headers.get('location'), LF + '/dx/?x=1'); assert.equal(r.seen.length, 0);
  r = await call('/dx/lf/QT/?a=1'); assert.equal(r.res.status, 302); assert.equal(r.res.headers.get('location'), LF + '/QT/?a=1');
  r = await call('/dx/ya/venue?d=1', { headers: { origin: LF, cookie: 'k=v' } });
  assert.equal(r.seen[0][0], DX + '/ya/venue?d=1');
  assert.equal(r.seen[0][1].redirect, 'manual');
  assert.equal(r.seen[0][1].headers.get('origin'), DX); assert.equal(r.seen[0][1].headers.get('cookie'), null);
  assert.equal(await r.res.text(), 'ok');
});

test('proxy: rewrites upstream redirects and manifest', async () => {
  let r = await call('/dx/ya', {}, () => new Response(null, { status: 301, headers: { location: DX + '/ya/' } }));
  assert.equal(r.res.headers.get('location'), LF + '/dx/ya/');
  r = await call('/dx/manifest.json', {}, () => Response.json({ name: 'DX', id: '/', scope: '/' }));
  assert.deepEqual(await r.res.json(), { name: 'DX', id: '/dx/', start_url: '/dx/', scope: '/dx/' });
});

test('proxy: POST body forwarded', async () => {
  const r = await call('/dx/api/site-card', { method: 'POST', body: '{"a":1}', headers: { origin: LF, 'content-type': 'application/json' } }, async (u, i) => new Response(await new Response(i.body).text()));
  assert.equal(await r.res.text(), '{"a":1}');
  assert.equal(r.seen[0][1].headers.get('origin'), DX);
});


test('preview forwarded origin matches the selected DX preview; native injection is marked for legacy proxy', () => {
  const prevLF = 'https://lf-mount.linfamily.pages.dev', prevDX = 'https://lf-mount.clc-dx04.pages.dev';
  assert.equal(M.forwardHeaders({origin: prevLF}, prevLF, prevDX).get('origin'), prevDX);
  assert.equal(M.forwardHeaders({origin: 'https://example.org'}, prevLF, prevDX).get('origin'), 'https://example.org');
  for (const block of [M.LF_HEAD_PREPEND, M.LF_HEAD_APPEND]) {
    assert.ok(block.includes('data-clc-lf-mount'));
    assert.equal((block.match(/<script\b/g)||[]).length, (block.match(/<script data-clc-lf-mount\b/g)||[]).length);
  }
});
