const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { resolve } = require('../../shared/navigation/share-url.v1.js');
const DX = 'https://clc-dx04.pages.dev';
const LF = 'https://linfamily.pages.dev';
const YA = 'https://clc-ya-portal.pages.dev';
const SR = 'https://clc-sr-portal.pages.dev';
const shell = url => DX + '/lf/?app=' + encodeURIComponent(url);
const open = url => DX + '/lf/open.html?layout=app&u=' + encodeURIComponent(url);
const ext = 'https://example.org/page?app=abc&lfhome=keep&u=keep#section';
const cases = [
  ['native QT', LF + '/QT/', LF + '/QT/'],
  ['proxy QT', DX + '/lf/QT/', LF + '/QT/'],
  ['proxy QT no trailing slash', DX + '/lf/QT', LF + '/QT'],
  ['LF home shares LF origin', LF + '/', LF + '/'],
  ['LF home alias', DX + '/lf/index.html', LF + '/'],
  ['Hannah', DX + '/lf/HannahProjects/?mode=a#part', LF + '/HannahProjects/?mode=a#part'],
  ['YA', DX + '/ya/venue?day=1#t', YA + '/venue?day=1#t'],
  ['SR', DX + '/sr/sr-serve/?year=2026&lfhome=x#t', SR + '/sr-serve/?year=2026#t'],
  ['DX', DX + '/?lfhome=x', DX + '/'],
  ['native SR', SR + '/sr-serve/?lfhome=x', SR + '/sr-serve/'],
  ['new shell QT', shell(DX + '/lf/QT/'), LF + '/QT/'],
  ['old wrapper QT', open(DX + '/lf/QT/'), LF + '/QT/'],
  ['nested shell and wrapper', shell(open(LF + '/QT/')), LF + '/QT/'],
  ['nested external', shell(open(ext)), ext],
  ['external untouched', ext, ext],
  ['legitimate app param', LF + '/QT/?app=keep&u=keep#part', LF + '/QT/?app=keep&u=keep#part'],
  ['track YA', shell(DX + '/sites/?site=ya&lfhome=x'), YA + '/'],
  ['track SR', DX + '/sites/?site=sr', SR + '/'],
  ['track DX', DX + '/sites/?site=dx', DX + '/'],
  ['unknown track', DX + '/sites/?site=unknown', null],
  ['DX unresolved wrapper', DX + '/open.html?id=unknown', null],
  ['invalid shell destination', shell('https://example.org/'), null],
  ['unsafe protocol', open('javascript:alert(1)'), null],
  ['credentials', 'https://user:pass@example.org/', null],
  ['malformed wrapper', DX + '/lf/?app=bad', null],
  ['external lookalike', 'https://clc-dx04.pages.dev.example.org/lf/QT/', 'https://clc-dx04.pages.dev.example.org/lf/QT/'],
  ['relative', '/lf/QT/', LF + '/QT/'],
];
for (const [name, input, expected] of cases) test(name, () => assert.equal(resolve(input, DX), expected));
test('bounded nesting', () => { let url = LF + '/QT/'; for (let i=0;i<9;i++) url = open(url); assert.equal(resolve(url), null); });
test('LF menu uses explicit app URL, resolver and safe offline fallback', () => {
  const source = fs.readFileSync(require.resolve('../../js/lf-menu.js'), 'utf8');
  new vm.Script(source);
  const start = source.indexOf('  const lfOrigin = ');
  const end = source.indexOf('  let menu =', start);
  assert.ok(start >= 0 && end > start);
  const get = (href, explicit, online) => vm.runInNewContext(source.slice(start,end) + '\nshareUrl()', {
    URL, location:{href}, document:{body:{dataset:{lfShareUrl:explicit}}},
    window: online ? {CLCShareURL:{resolve}} : {}
  });
  assert.equal(get(shell(DX+'/lf/QT/'), undefined, true), LF+'/QT/');
  assert.equal(get(DX+'/lf/QT/', LF+'/QT/', true), LF+'/QT/');
  assert.equal(get(DX+'/lf/QT/', undefined, false), LF+'/QT/');
  assert.equal(get(shell(DX+'/lf/QT/'), undefined, false), null);
  assert.match(source, /const url = shareUrl\(\);\s*if \(!url\)/);
});

test('LF-origin /dx/ mount resolves to native DX/YA/SR URLs', () => {
  const m = [
    [LF + '/dx/', DX + '/'],
    [LF + '/dx', DX + '/'],
    [LF + '/dx/?lfhome=x', DX + '/'],
    [LF + '/dx/ya/venue?day=1#t', YA + '/venue?day=1#t'],
    [LF + '/dx/sr/sr-serve/?lfhome=x', SR + '/sr-serve/'],
    [LF + '/dx/sites/?site=ya&lfhome=x', YA + '/'],
    [LF + '/dx/admin-users', DX + '/admin-users'],
    [LF + '/dxfoo/', LF + '/dxfoo/'],
    [LF + '/QT/', LF + '/QT/']
  ];
  for (const [input, want] of m) assert.equal(resolve(input, LF + '/'), want, input);
});


test('native LF shell shares mounted apps and rejects unrelated origins', () => {
  const mounted = url => LF + '/?app=' + encodeURIComponent(url);
  assert.equal(resolve(mounted(LF+'/dx/ya/venue?day=1#t')), YA+'/venue?day=1#t');
  assert.equal(resolve(mounted(LF+'/dx/sites/?site=sr')), SR+'/');
  assert.equal(resolve(mounted(LF+'/QT/')), LF+'/QT/');
  assert.equal(resolve(mounted(DX+'/lf/QT/')), LF+'/QT/');
  assert.equal(resolve(mounted('https://example.org/')), null);
  assert.equal(resolve(mounted(LF+'/')), null);
  assert.equal(resolve(shell(LF+'/QT/')), null);
});
