const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const js=fs.readFileSync('js/lf-chat.js','utf8');
const css=fs.readFileSync('css/lf-chat.css','utf8');
test('recall eligibility ignores age and excludes other senders and bots',()=>{
  const fn=js.match(/function bulkEligible\(m\) \{[^\n]+\}/)[0];
  const ctx=vm.createContext({me:{uid:'a'},hidden:new Set(),bulkMode:'unsend'});
  vm.runInContext(fn,ctx);
  assert.equal(ctx.bulkEligible({uid:'a',id:'old',t:1}),true);
  assert.equal(ctx.bulkEligible({uid:'b',id:'other'}),false);
  assert.equal(ctx.bulkEligible({uid:'a',bot:'pinky'}),false);
  assert.equal(ctx.bulkEligible({uid:'a',unsent:true}),false);
  ctx.bulkMode='del';
  assert.equal(ctx.bulkEligible({uid:'b',id:'other'}),true);
  ctx.hidden.add('other');
  assert.equal(ctx.bulkEligible({uid:'b',id:'other'}),false);
});
test('normal composer preserved and both actions share selection',()=>{
  assert.match(js,/if \(k === 'unsend' \|\| k === 'del'\) beginBulk\(k, id\)/);
  assert.match(js,/canUnsend = mine && !m.bot/);
  assert.match(js,/batch.commit\(\)/);
  assert.match(css,/\.lfc-bulkbar\[hidden\] \{ display:none/);
  assert.match(css,/\.lfc-bulk-mode \.lfc-bar/);
});
