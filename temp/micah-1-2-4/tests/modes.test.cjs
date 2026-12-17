const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const M=require('../js/memory.js'),modes=require('../js/modes.js');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const cards=[...html.matchAll(/<section[^>]*class="page[^"]*"[^>]*id="([^"]+)"[^>]*>/g)].map(m=>m[1]);
test('19 unique cards, 14 independently jumpable modes, all labels valid',()=>{
  // The mode attribute may precede id. Every target exists exactly once.
  assert.equal(cards.length,19);assert.equal(new Set(cards).size,19);assert.equal(modes.MODES.length,14);
  for(const m of modes.MODES)assert(cards.includes(m.target),m.target);
  for(const c of cards)assert(modes.TITLES[c],c);
  assert(cards.includes('page-7'));assert.match(html,/id="skip"/);
});
test('all contrast questions exactly use supplied scripture; wrong options differ',()=>{
  for(const q of modes.CONTRAST){
    assert(M.full.includes(q.before+q.correct+q.after),q.before+q.correct+q.after);
    assert(q.wrong.every(x=>!M.equal(x,q.correct)));
  }
});
test('phonetic cues are linked to correct original words, body sequence has ten cues',()=>{
  for(const p of modes.PHONETIC)assert(M.chunks[p.id].text.includes(p.word),p.word);
  assert.equal(modes.GESTURES.length,M.chunks.length);
});
test('skip passes all cards of a mode; order shuffling cannot return original order',()=>{
  assert.equal(modes.skipIndex(['overview','image','image','image','sound','final'],1),4);
  assert.equal(modes.skipIndex(['overview','image','image','image','sound','final'],3),4);
  assert.equal(modes.skipIndex(['overview','image','image','image','sound','final'],5),0);
  assert.deepEqual(modes.shuffledOrder([2,3,4],arr=>[...arr]),[3,4,2]);
});
