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

test('editor and desktop use the same effective icon, including old managed records',()=>{
 const home=fs.readFileSync('index.html','utf8');
 const code=home.slice(home.indexOf('    function effectiveAppIcon(app)'),home.indexOf('    function iconEl(app)'));
 const def=home.match(/const HANNAH_BANK = [^\n]+/)[0];
 const context={bookwormDesktopIcon:u=>u==='bookworm'?'bookworm.png':'',isGoogleIcon:u=>String(u).includes('google.com/s2/favicons'),window:{clcAppEntries:{libraryIcon:u=>u==='library'?'library.svg':''}},SECOND_BRAIN:{icon:'app-icons/second-brain.v1.svg'}};
 const xmas=home.match(/const CHRISTMAS_READING = [^\n]+/)[0];
 const pm=home.match(/const PHOTO_MEASURE = [^\n]+/)[0];
 const resolve=vm.runInNewContext(def+';'+xmas+';'+pm+';'+code+';effectiveAppIcon',context);
 for(const app of [{id:'photo-measure',url:'tools/photo-measure/',icon:''},{id:'x',url:'tools/photo-measure',icon:'https://google.com/s2/favicons'}])assert.equal(resolve(app),'tools/photo-measure/icon.svg');
 assert.equal(resolve({id:'photo-measure',url:'tools/photo-measure/',icon:'mine.png'}),'mine.png');
 for(const icon of ['', 'old.png', 'https://google.com/s2/favicons'])assert.equal(resolve({id:'hannah-bank',url:'Hannah/bank/',icon}),'Hannah/bank/kids-bank-icon.svg?v=2');
 assert.equal(resolve({id:'custom',url:'elsewhere',icon:'custom.png'}),'custom.png');
 assert.equal(resolve({url:'bookworm',icon:'old.png'}),'bookworm.png');
 assert.equal(resolve({url:'library'}),'library.svg');
 assert.equal(resolve({id:'second-brain',icon:''}),'app-icons/second-brain.v1.svg');
 assert.equal(resolve({icon:'https://google.com/s2/favicons'}),'');
 for(const app of [{id:'christmas-reading',url:'family/temp/',icon:''},{id:'x',url:'temp/2026christmas-hannah',icon:''},{id:'x',url:'temp/2026christmas-hannah/',icon:'family/temp/icon.svg'}])assert.equal(resolve(app),'temp/2026christmas-hannah/icon.svg');
 assert.equal(resolve({id:'christmas-reading',url:'temp/2026christmas-hannah/',icon:'custom.png'}),'custom.png');
 assert.ok(home.includes('const icon = effectiveAppIcon(app);'));
 assert.ok(home.includes('const curIcon = app ? effectiveAppIcon(app)'));
 assert.ok(home.includes('iconEl({ id: editingId, preset: original?.preset'));
});
