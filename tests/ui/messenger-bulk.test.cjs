const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const js=fs.readFileSync('js/lf-chat.js','utf8');
const css=fs.readFileSync('css/lf-chat.css','utf8');
test('recall eligibility ignores age and excludes other senders and bots',()=>{
  const fn=js.match(/function bulkEligible\(m\) \{[^\n]+\}/)[0];
  const ctx=vm.createContext({me:{uid:'a'},hidden:new Set(),bulkMode:'unsend',isSuper:()=>false});
  vm.runInContext(fn,ctx);
  assert.equal(ctx.bulkEligible({uid:'a',id:'old',t:1}),true);
  assert.equal(ctx.bulkEligible({uid:'b',id:'other'}),false);
  assert.equal(ctx.bulkEligible({uid:'a',bot:'pinky'}),false);
  assert.equal(ctx.bulkEligible({uid:'a',unsent:true}),false);
  ctx.bulkMode='silent';
  assert.equal(ctx.bulkEligible({uid:'a',id:'old'}),false);
  ctx.isSuper=()=>true;
  assert.equal(ctx.bulkEligible({uid:'a',id:'old'}),true);
  assert.equal(ctx.bulkEligible({uid:'b',id:'other'}),false);
  ctx.bulkMode='del';
  assert.equal(ctx.bulkEligible({uid:'b',id:'other'}),true);
  ctx.hidden.add('other');
  assert.equal(ctx.bulkEligible({uid:'b',id:'other'}),false);
});
test('normal composer preserved and both actions share selection',()=>{
  assert.match(js,/if \(k === 'unsend' \|\| k === 'del' \|\| \(k === 'silent' && isSuper\(\)\)\) beginBulk\(k, id\)/);
  assert.match(js,/canUnsend = mine && !m.bot/);
  assert.match(js,/batch.commit\(\)/);
  assert.match(css,/\.lfc-bulkbar\[hidden\] \{ display:none/);
  assert.match(css,/\.lfc-bulk-mode \.lfc-bar/);
});

function composerFixture() {
  let writes=[],pending=[],notifications=[],alerts=[],pinky=[];
  const ctx=vm.createContext({
    me:{uid:'a'},chatSession:1,sendingText:null,replyInFlight:new Set(),reply:{id:'r',name:'Family',text:'reply'},
    members:{b:{name:'B'}},prof:uid=>({name:uid}),FV:{serverTimestamp:()=>42},
    db:{collection:()=>({add:d=>{writes.push(d);return new Promise((resolve,reject)=>pending.push({resolve,reject}));}})},
    input:{value:'  hello @B  '},grow:()=>{},sendIcon:()=>{},$:()=>({hidden:false}),
    setReply:m=>{ctx.reply=m;},toast:m=>alerts.push(m),console:{warn:()=>{}},setTimeout:()=>{},toBottom:()=>{},
    window:{CLCPush:{notify:(_event,data)=>{notifications.push(data);return Promise.resolve({ok:true});}}},
    askPinky:t=>pinky.push(t)
  });
  const a=js.indexOf('    async function send(data) {'), b=js.indexOf('    // ---------- @PINKY-L',a);
  assert.ok(a>=0&&b>a);
  vm.runInContext(js.slice(a,b),ctx);
  return {ctx,writes,pending,notifications,alerts,pinky};
}
test('failed text preserves exact draft and reply, then retry succeeds once',async()=>{
  const f=composerFixture(),c=f.ctx,r=c.reply;
  const first=c.sendText();
  assert.equal(c.input.value,'  hello @B  ');
  assert.equal(await c.sendText(),false);
  assert.equal(f.writes.length,1);
  f.pending[0].reject({code:'permission-denied'});
  assert.equal(await first,false);
  assert.equal(c.input.value,'  hello @B  ');
  assert.equal(c.reply,r);
  assert.equal(c.sendingText,null);
  assert.equal(f.notifications.length,0);
  const second=c.sendText();
  assert.equal(f.writes[1].replyTo,r);
  assert.deepEqual(Array.from(f.writes[1].mentions),['b']);
  f.pending[1].resolve();
  assert.equal(await second,true);
  assert.equal(c.input.value,'');
  assert.equal(c.reply,null);
  assert.equal(f.notifications.length,1);
});
test('successful send leaves a newly edited draft and reply alone',async()=>{
  const f=composerFixture(),c=f.ctx;
  const p=c.sendText(); c.input.value='next'; c.reply={id:'new'};
  f.pending[0].resolve(); assert.equal(await p,true);
  assert.equal(c.input.value,'next');assert.equal(c.reply.id,'new');
});
test('old session resolution cannot clear current draft, reply or send lock',async()=>{
  const f=composerFixture(),c=f.ctx;
  const p=c.sendText(); c.chatSession++;c.me={uid:'b'};c.sendingText=null;c.replyInFlight.clear();c.input.value='new';c.reply={id:'new'};
  const next=c.sendText();const token=c.sendingText;
  f.pending[0].resolve();assert.equal(await p,true);
  assert.equal(c.input.value,'new');assert.equal(c.reply.id,'new');assert.equal(c.sendingText,token);assert.equal(f.notifications.length,0);
  f.pending[1].resolve();assert.equal(await next,true);
  assert.equal(f.notifications.length,1);
});
test('notification failure does not turn a successful database write into failure',async()=>{
  const f=composerFixture(),c=f.ctx;
  c.window.CLCPush.notify=()=>{throw Error('push failed')};
  const p=c.sendText();f.pending[0].resolve();assert.equal(await p,true);
  assert.equal(c.input.value,'');assert.equal(f.alerts.length,0);
});
test('pending reply is attached only once when another message is sent',async()=>{
  const f=composerFixture(),c=f.ctx,r=c.reply;
  const p=c.sendText(),photo=c.send({img:'photo'});
  assert.equal(f.writes[0].replyTo,r);assert.equal(f.writes[1].replyTo,undefined);
  f.pending[1].resolve();await photo;f.pending[0].reject(Error('offline'));
  assert.equal(await p,false);assert.equal(c.reply,r);
});
test('account transition resets composer state and send control reflects pending write',()=>{
  assert.match(js,/\+\+chatSession; sendingText = null; replyInFlight\.clear\(\); input\.value = ''; setReply\(null\); grow\(\); sendIcon\(\)/);
  assert.match(js,/b\.disabled = !!sendingText/);
});
