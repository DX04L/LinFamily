const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
test('family bank has one managed outer icon, preserves original inner identities and ledger IDs',()=>{
 const home=fs.readFileSync('index.html','utf8'),html=fs.readFileSync('Hannah/bank/index.html','utf8'),js=fs.readFileSync('Hannah/bank/js/bank.mjs','utf8');
 const def=home.match(/const HANNAH_BANK = [^\n]+/)[0];
 const bank=vm.runInNewContext(def+';HANNAH_BANK');
 assert.equal(bank.id,'hannah-bank');assert.equal(bank.url,'Hannah/bank/');assert.equal(bank.icon,'Hannah/bank/kids-bank-icon.svg?v=1');
 assert.ok(home.includes('if (app.id === HANNAH_BANK.id) icon = HANNAH_BANK.icon;'));
 assert.ok(fs.existsSync('Hannah/bank/kids-bank-icon.svg'));
 assert.ok(html.includes('type="image/svg+xml" href="kids-bank-icon.svg?v=1"'));
 assert.ok(js.includes("doc: 'family', title: 'Hannah Bank', icon: 'apple-touch-icon.png'"));
 assert.ok(js.includes("doc: 'isaac', title: 'Isaac Bank', icon: 'isaac-icon.svg'"));
 assert.ok(!js.includes('querySelector(\'link[rel="icon"]\').href'));
});
