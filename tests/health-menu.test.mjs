import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = f => readFileSync(new URL('../health/' + f, import.meta.url), 'utf8');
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
test('settings sheet does not repeat menu items', () => {
  const sheet = details.slice(details.indexOf("case 'options'"), details.indexOf("case 'create'"));
  for (const key of ['profile', 'theme', 'signout']) assert.ok(!sheet.includes(`nav('${key}'`), key);
});
