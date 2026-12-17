// Identity Engine consumer test: every LF Superuser list is generated from the registry
// (DX04L/shared-engines auth/identity/people.json), including the AI APIs that used to miss a login.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { run } from '../../shared/identity/sync.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const People = createRequire(import.meta.url)('../../shared/identity/people.v1.js');

test('no Superuser list drifted from the registry', () => {
  const r = run('check', root, { log: () => {} });
  assert.deepEqual(r.drift, []);
  assert.ok(r.markers >= 22);
});

test('AI APIs and rules accept every LF Superuser login', () => {
  const lf = People.superusers('lf');
  assert.ok(lf.length >= 3);
  for (const f of ['functions/api/learn-coach.js', 'functions/api/learn-import.js', 'functions/api/scripture-explain.js', 'firestore.rules']) {
    const src = readFileSync(root + f, 'utf8');
    assert.match(src, /\/\*@identity superusers:lf\*\//, f);
    for (const e of lf) assert.ok(src.includes("'" + e + "'"), f + ' ' + e);
  }
  const chat = readFileSync(root + 'js/lf-chat.js', 'utf8');
  for (const e of People.emailsOf(People.personOf(lf[0]))) assert.ok(chat.includes("'" + e + "'"), 'lf-chat ' + e);
});
