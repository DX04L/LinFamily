import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = f => readFileSync(new URL('../vital-x/' + f, import.meta.url), 'utf8');
const html = read('index.html'), details = read('js/details.js');
const menu = html.match(/<div id="vx-menu"[\s\S]*?\n  <\/div>/)[0];
const header = html.match(/<header class="datebar">[\s\S]*?<\/header>/)[0];

test('page menu lists each destination once', () => {
  assert.deepEqual([...menu.matchAll(/data-act="(\w+)"/g)].map(m => m[1]), ['profile', 'devices', 'week', 'options', 'theme', 'signout']);
});
test('header shows the name first and the menu button last', () => {
  assert.ok(header.indexOf('Vital-X') < header.indexOf('data-act="prev"'));
  assert.ok(header.indexOf('data-act="next"') < header.indexOf('popovertarget="vx-menu"'));
});
test('header reads logo, name, sync state, and the advisor sits left of the menu button', () => {
  assert.match(header, /<img [^>]*><span>Vital-X<\/span><small id="modeNote">/);
  assert.match(header, /data-act="ask"[\s\S]*<\/button>\s*<button popovertarget="vx-menu"/);
  assert.equal(html.match(/data-act="ask"/g).length, 1);
});
test('settings sheet does not repeat menu items', () => {
  const sheet = details.slice(details.indexOf("case 'options'"), details.indexOf("case 'create'"));
  for (const key of ['profile', 'theme', 'signout']) assert.ok(!sheet.includes(`nav('${key}'`), key);
});
test('blood pressure is an overview card with its own page, not a tab', () => {
  const tabs = html.match(/<nav class="tabs"[\s\S]*?<\/nav>/)[0];
  assert.deepEqual([...tabs.matchAll(/data-act="(\w+)"/g)].map(m => m[1]), ['home', 'ledger', 'plan', 'checkup']);
  assert.match(html, /id="pulsebp"/);
  assert.match(read('js/pages.js'), /routes=\[[^\]]*'bp'/);
});
