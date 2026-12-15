const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
test('family bank has one managed outer icon, preserves original inner identities and ledger IDs',()=>{
 const home=fs.readFileSync('index.html','utf8'),html=fs.readFileSync('Hannah/bank/index.html','utf8'),js=fs.readFileSync('Hannah/bank/js/bank.mjs','utf8');
 const def=home.match(/const HANNAH_BANK = [^\n]+/)[0];
 const bank=vm.runInNewContext(def+';HANNAH_BANK');
 assert.equal(bank.id,'hannah-bank');assert.equal(bank.url,'Hannah/bank/');assert.equal(bank.icon,'Hannah/bank/kids-bank-icon.svg?v=2');
 assert.ok(home.includes('if (app.id === HANNAH_BANK.id) icon = HANNAH_BANK.icon;'));
 assert.ok(fs.existsSync('Hannah/bank/kids-bank-icon.svg'));
 assert.ok(html.includes('type="image/svg+xml" href="kids-bank-icon.svg?v=2"'));
 assert.ok(js.includes("doc: 'family', title: 'Hannah Bank', icon: 'apple-touch-icon.png'"));
 assert.ok(js.includes("doc: 'isaac', title: 'Isaac Bank', icon: 'isaac-icon.svg'"));
 assert.ok(!js.includes('querySelector(\'link[rel="icon"]\').href'));
});

test('both bank reading palettes are light with soft gradients and a white transaction surface',()=>{const css=fs.readFileSync('Hannah/bank/js/bank.css','utf8');const html=fs.readFileSync('Hannah/bank/index.html','utf8');const svg=fs.readFileSync('Hannah/bank/kids-bank-icon.svg','utf8');assert.ok(css.includes('background:radial-gradient(ellipse at top right,var(--glow)'));assert.ok(css.includes('background:linear-gradient(130deg,var(--card-start),var(--card-end))'));assert.match(css,/\.history\{[^}]*background:#fff/);assert.ok(!css.includes('prefers-color-scheme:dark'));assert.ok(css.includes('orientation:landscape'));assert.ok(html.includes('js/bank.css?v=9'));assert.ok(svg.includes('data:image/webp;base64,'));});
