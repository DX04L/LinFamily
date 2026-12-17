const assert = require('node:assert/strict');
const { test } = require('node:test');
const { chromium } = require('playwright');
const { initial } = require('../learn-hannah/chinese/3gd/js/chinese-adaptive.js');

const origin = 'http://127.0.0.1:8765';

async function withSchoolPage(run) {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true
    });
    await context.addInitScript(() => {
      const user = { email: 'student@example.test', emailVerified: true };
      const auth = () => ({
        currentUser: user,
        setPersistence: async () => {},
        onAuthStateChanged: fn => queueMicrotask(() => fn(user))
      });
      auth.Auth = { Persistence: { LOCAL: 'local' } };
      const doc = () => ({ get: async () => ({ exists: true, data: () => ({}) }), set: async () => {} });
      const firestore = () => ({ enablePersistence: async () => {}, collection: () => ({ doc }) });
      firestore.FieldValue = { serverTimestamp: () => 0, increment: n => n };
      window.firebase = { apps: [{}], auth, firestore };
    });
    await context.route('**/*', r => r.request().url().startsWith(origin + '/') ? r.continue() : r.abort());
    await run(await context.newPage());
  } finally {
    await browser.close();
  }
}

test('數學答對後換題，即使更新後仍收到舊的頁面也能繼續', () => withSchoolPage(async page => {
  const path = '/learn-hannah/math/angle.html';
  // Keep the actual renderer and answer handlers while making the generated question deterministic.
  await page.route('**/math-app.js?*', async route => {
    const response = await route.fetch();
    const original = await response.text();
    const script = original.replace(
      'const q = generateQuestion(p,replacementLevel);',
      "const q = { key: 'fixture', skill: 'angle', type: 'choice', level: 1, q: '一個直角有幾度？', opts: ['90', '180'], a: 0, ex: '直角是 90 度。' };"
    );
    assert.notEqual(script, original);
    await route.fulfill({ response, body: script });
  });
  let advertiseUpdate = false;
  await page.route('**/math/angle.html', async route => {
    if (!advertiseUpdate || route.request().isNavigationRequest()) return route.continue();
    return route.fulfill({
      contentType: 'text/html',
      body: '<script src="js/math-app.js?v=20990101v1"></script>'
    });
  });

  await page.goto(origin + path + '#/play');
  const questions = page.locator('#qa [data-i="0"]');
  const next = page.getByRole('button', { name: /下一題/ });
  const answer = async () => {
    await questions.click();
    await next.waitFor();
  };

  await answer();
  await next.click();
  await next.waitFor({ state: 'detached' });
  assert.equal(new URL(page.url()).search, '');

  advertiseUpdate = true;
  await answer();
  await next.click();
  await page.waitForURL('**/angle.html?mathv=20990101v1#/play');
  await answer();
  await next.click();
  await next.waitFor({ state: 'detached', timeout: 2000 });
  assert.equal(await page.locator('#challengeStreak').textContent(), '3');
}));

test('國語答對第五題時可以直接按下一題', () => withSchoolPage(async page => {
  const key = 'linfamily_learn_3gd_adaptive_v1_l08';
  const state = initial();
  state.stages[1].n = 4;
  state.stages[1].current = { id: 'char-word-店', order: [1, 0, 2, 3] };
  await page.addInitScript(({ key, state }) => localStorage.setItem(key, JSON.stringify(state)), { key, state });
  await page.goto(origin + '/learn-hannah/chinese/3gd/#/l08/challenge/1');
  await page.locator('#qa [data-i="0"]').click();
  assert.equal(await page.locator('.cb-ov').count(), 1);
  const next = page.getByRole('button', { name: /下一題/ });
  await next.tap({ timeout: 1500 });
  await next.waitFor({ state: 'detached' });
  const progress = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).stages[1], key);
  assert.equal(progress.n, 5);
  assert.equal(progress.pending, null);
}));
