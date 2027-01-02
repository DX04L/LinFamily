import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequest} from '../functions/_middleware.js';
const go = async (path, method = 'GET') => {
  const request = new Request('https://linfamily.pages.dev' + path, {method});
  const res = await onRequest({request, next: async () => new Response('served', {status: 200})});
  return res.status === 302 ? res.headers.get('location') : null;
};
test('old /health/ links and files open at /vital-x/, on LF and under the DX mount', async () => {
  for (const [from, to] of [['/health', '/vital-x/'], ['/health/', '/vital-x/'], ['/health/index.html?mode=demo', '/vital-x/index.html?mode=demo'], ['/health/js/app.js?v=13', '/vital-x/js/app.js?v=13']]) {
    const location = await go(from);
    for (const home of ['https://linfamily.pages.dev', 'https://clc-dx04.pages.dev/lf']) assert.equal(new URL(location, home + from).href, home + to, from);
  }
});
test('the API, the new folder and similar names are not redirected', async () => {
  for (const p of ['/api/health', '/api/health-coach', '/vital-x/', '/healthy/', '/temp/health/']) assert.equal(await go(p), null, p);
  assert.equal(await go('/health/', 'POST'), null);
});
