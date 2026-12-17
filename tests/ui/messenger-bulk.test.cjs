const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const js=fs.readFileSync('js/lf-chat.js','utf8');
const css=fs.readFileSync('css/lf-chat.css','utf8');
test('recall eligibility ignores age and excludes other senders and bots',()=>{
  const fn=js.match(/function bulkEligible\(m\) \{[^\n]+\}/)[0];
  const ctx=vm.createContext({me:{uid:'a'},hidden:new Set(),bulkMode:'unsend',isSuper:()=>false,isMine:uid=>uid==='a'});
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
    members:{b:{name:'B'}},memberIds:()=>['b'],identity:()=>({keysFor:id=>[id]}),prof:uid=>({name:uid==='b'?'B':uid}),FV:{serverTimestamp:()=>42},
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

function searchFixture(){
  const nodes={},jumps=[],alerts=[];
  const c=vm.createContext({me:{uid:'a'},chatSession:1,collapsed:false,noMore:false,msgs:[{id:'a',text:'hello',uid:'a'}],hidden:new Set(),
    prof:()=>({name:'Family'}),list:{querySelectorAll:()=>[],querySelector:()=>null},CSS:{escape:x=>x},
    $:id=>nodes[id]??(nodes[id]={}),go:id=>jumps.push(id),setCollapsed:()=>{},toast:m=>alerts.push(m),
    loadOlder:async()=>{c.msgs.unshift({id:'b',text:'hello',uid:'a'});c.noMore=true;return 'end';}
  });
  const a=js.indexOf("    // 只在明確要求往更早搜尋"),b=js.indexOf("    function react(id, emo)",a);
  assert.ok(a>=0&&b>a);vm.runInContext(js.slice(a,b),c);
  return {c,nodes,jumps,alerts};
}
test('search moves through loaded matches then explicitly fetches older history',async()=>{
  const f=searchFixture(),c=f.c;
  let calls=0;const orig=c.loadOlder;c.loadOlder=async()=>{calls++;return orig()};
  c.search(' HELLO ');assert.equal(calls,0);assert.match(f.nodes.lfcFindN.textContent,/繼續搜尋/);
  await c.findStep(1);assert.deepEqual(f.jumps,['a']);assert.equal(calls,0);
  await c.findStep(1);assert.deepEqual(f.jumps,['a','b']);assert.equal(calls,1);
  assert.match(f.nodes.lfcFindN.textContent,/已載入全部歷史/);
  await c.findStep(-1);assert.deepEqual(f.jumps,['a','b','a']);
});
test('search scans at most three pages and never claims partial results complete',async()=>{
  const f=searchFixture(),c=f.c;let calls=0;
  c.loadOlder=async()=>{calls++;return 'loaded'};
  c.search('not found');await c.findStep(1);
  assert.equal(calls,3);assert.match(f.nodes.lfcFindN.textContent,/繼續搜尋/);assert.deepEqual(f.jumps,[]);
});
test('query change prevents old async search from moving to previous results',async()=>{
  const f=searchFixture(),c=f.c;let release;
  c.loadOlder=()=>new Promise(r=>release=r);
  c.search('older');const p=c.findStep(1);c.search('new');
  c.msgs.unshift({id:'b',text:'older',uid:'a'});release('loaded');await p;
  assert.deepEqual(f.jumps,[]);assert.match(f.nodes.lfcFindN.textContent,/目前沒有符合/);
});
test('history cursor includes document ID and cached results cannot assert completion',async()=>{
  assert.match(js,/\.orderBy\(firebase\.firestore\.FieldPath\.documentId\(\), 'desc'\)\.startAfter\(oldest\.ts, oldest\.id\)/);
  assert.match(js,/s\.docs\.length < PAGE && !s\.metadata\.fromCache && !s\.metadata\.hasPendingWrites/);
  assert.match(js,/if \(!current\(\)\) return 'stale'/);
  assert.match(js,/noMore = false; loadingOlder = false; search\(''\)/);
});

test('notes visibility, sorting, search and legacy storage stay separate',()=>{
  const c=vm.createContext({});
  const a=js.indexOf('    function noteMillis'), b=js.indexOf('    function openNotes',a);
  assert.ok(a>=0&&b>a);vm.runInContext(js.slice(a,b),c);
  const mk=(id,scope,owner,title,pinned,t)=>({id,scope,owner,title,body:'text',pinned,updatedAt:{toMillis:()=>t}});
  const notes=[mk('a','private','a','alpha',false,2),mk('b','private','b','beta',true,3),mk('c','family','b','family',true,1),mk('d','family','a','delta',false,5)];
  assert.deepEqual(Array.from(c.visibleNotes(notes,'private','a')).map(x=>x.id),['a']);
  // Identity phase 2: a verified alias predicate shows the same person's private notes from every login.
  assert.deepEqual(Array.from(c.visibleNotes(notes,'private','a','',id=>id==='a'||id==='b')).map(x=>x.id),['b','a']);
  assert.deepEqual(Array.from(c.visibleNotes(notes,'family','a')).map(x=>x.id),['c','d']);
  assert.deepEqual(Array.from(c.visibleNotes(notes,'family','a','DELTA')).map(x=>x.id),['d']);
  assert.match(js,/desktopDoc\(\)\.set\(\{ familyNote: area.value \}/);
  assert.match(js,/col\.add\(\{\.\.\.patch,owner:uid,scope:targetScope,createdAt:FV.serverTimestamp\(\)\}\)/);
  // Ownership is the signed-in person: this login or one of its verified aliases (Identity phase 2).
  assert.match(js,/const editable = !n \|\| isMine\(n\.owner\)/);
  assert.match(js,/myOwnerKeys\(\)\.map\(k => col\.where\('owner','==',k\)\)/);
  assert.match(js,/openFeature\('legacy-note'\)/);
});

test('link cards are local and safely escaped without remote image requests',()=>{
  const c=vm.createContext({URL,prof:()=>({name:'Family'})});
  const esc=js.split('\n').find(l=>l.includes('const esc = v =>'));
  assert.ok(esc);vm.runInContext(esc,c);
  const a=js.indexOf('    function safeChatUrl'),b=js.indexOf('    function readCount',a);
  vm.runInContext(js.slice(a,b),c);
  const out=c.textHtml({text:'Hi @Family https://example.test/a?x=1&y=2. <script>alert(1)</script>',mentions:['b']});
  assert.match(out,/lfc-link-card/);assert.match(out,/example\.test/);assert.match(out,/noopener noreferrer/);
  assert.match(out,/&lt;script&gt;/);assert.doesNotMatch(out,/<script|<img/);assert.match(out,/x=1&amp;y=2/);
  assert.equal(c.safeChatUrl('javascript:alert(1)'),null);
  assert.equal(c.safeChatUrl('https://name:secret@example.test'),null);
  assert.doesNotMatch(c.textHtml({text:'https://name:secret@example.test'}),/href=/);
});
test('full-site contact settings reuse Messenger phone collection',()=>{
  const admin=fs.readFileSync('admin-users.html','utf8');
  assert.match(admin,/id: 'family-contacts'/);
  assert.match(admin,/db\.collection\('lf_chat_phones'\)\.doc\(c\.id\)\.set\(\{phone\}\)/);
  assert.match(admin,/SUPERUSERS\.includes\(\(u\.email\|\|''\)\.toLowerCase\(\)\)/);
});

test('family collaboration counts multi-choice responses once and respects deadlines',()=>{
  const c=vm.createContext({window:{},Date});vm.runInContext(fs.readFileSync('js/lf-family-collab.js','utf8'),c);
  const api=c.window.LFFamilyCollab;
  const totals=api.tally(['A','B'],[{choices:['A','A','B']},{choices:['A']}]);
  assert.deepEqual(Array.from(totals).map(x=>[x.value,x.count]),[['A',2],['B',1]]);
  assert.equal(api.isOpen({kind:'poll',closed:false,archived:false,endsAt:{toMillis:()=>100}},99),true);
  assert.equal(api.isOpen({kind:'poll',closed:false,archived:false,endsAt:{toMillis:()=>100}},100),false);
  assert.equal(api.isOpen({kind:'event',closed:true,eventAt:{toMillis:()=>100}},99),false);
  assert.deepEqual(Array.from(api.choicesFrom(' A \n\n B ')),['A','B']);
  const ics=api.icsText({title:'test; hello\nworld',description:'a,b',location:'place',eventAt:{toMillis:()=>Date.UTC(2026,11,10,4,0)}},'fixture',0);
  assert.match(ics,/DTSTART:20261210T040000Z/);assert.match(ics,/SUMMARY:test\\; hello\\nworld/);assert.match(ics,/TRIGGER:-PT30M/);
  assert.match(js,/data-family-item/);assert.match(js,/familyCollab\.open\(null,item\.dataset\.familyItem\)/);
});

test('album grouping excludes recalled or unsafe photos and preserves unique references',()=>{
  const c=vm.createContext({window:{},Date});vm.runInContext(fs.readFileSync('js/lf-family-album.js','utf8'),c);
  const api=c.window.LFFamilyAlbum;
  const photo=(id,t,img='data:image/jpeg;base64,YQ==',unsent=false)=>({id,t,img,unsent});
  const list=[photo('a',new Date(2026,11,9).getTime()),photo('b',new Date(2026,10,1).getTime()),photo('c',new Date(2026,11,10).getTime()),photo('x',1,'https://example.test/private'),photo('z',1,undefined,true)];
  const groups=api.groupPhotos(list);
  assert.deepEqual(Array.from(groups).map(x=>[x[0],Array.from(x[1]).map(y=>y.id)]),[['2026 年 12 月',['c','a']],['2026 年 11 月',['b']]]);
  assert.deepEqual(Array.from(api.combineIds(['a','b'],['b','c','bad/path'])),['a','b','c']);
  assert.equal(api.safePhoto(photo('bad',1,'data:image/svg+xml;base64,YQ==')),false);
  const src=fs.readFileSync('js/lf-family-album.js','utf8');
  assert.match(src,/get\(\{source:'server'\}\)/);assert.match(src,/vendor\/jszip\/jszip-3\.10\.2\.min\.js/);
  assert.doesNotMatch(src,/https?:\/\/cdn/);
});
test('vendored zip generates a real archive from synthetic bytes',async()=>{
  const Zip=require('../../vendor/jszip/jszip-3.10.2.min.js');
  assert.equal(Zip.version,'3.10.2');const zip=new Zip();
  zip.file('photo.jpg','YQ==',{base64:true});
  const bytes=await zip.generateAsync({type:'nodebuffer',compression:'STORE'});
  assert.equal(bytes.readUInt32LE(0),0x04034b50);
  const loaded=await Zip.loadAsync(bytes);
  assert.equal(await loaded.file('photo.jpg').async('string'),'a');
});

test('video preview only recognizes exact public HTTPS YouTube host and ID',()=>{
  const c=vm.createContext({window:{},URL});
  vm.runInContext(fs.readFileSync('js/lf-messenger-preview.js','utf8'),c);
  const id=c.window.LFMessengerPreview.videoId;
  for(const url of ['https://youtu.be/Abcde12345_?si=private','https://www.youtube.com/watch?v=Abcde12345_&token=secret','https://youtube.com/shorts/Abcde12345_'])assert.equal(id(url),'Abcde12345_');
  for(const url of ['https://youtube.com.evil.test/watch?v=Abcde12345_','https://name:pass@youtube.com/watch?v=Abcde12345_','http://youtu.be/Abcde12345_','https://youtu.be/Abcde12345_/extra','https://youtube.com:444/watch?v=Abcde12345_'])assert.equal(id(url),'');
  assert.match(js,/data-preview-video/);
  const src=fs.readFileSync('js/lf-messenger-preview.js','utf8');
  assert.match(src,/load\.onclick=async/);assert.match(src,/不會傳送其他聊天內容/);
});

test('calendar lead and foreground event reminder respect opt-in, time and session',async()=>{
  const c=vm.createContext({window:{},Date});vm.runInContext(fs.readFileSync('js/lf-family-collab.js','utf8'),c);
  const api=c.window.LFFamilyCollab,now=Date.UTC(2026,11,9,10,0),mk=(id,ms,extra={})=>({id,kind:'event',eventAt:{toMillis:()=>ms},title:id,...extra});
  const events=[mk('soon',now+5*60000),mk('later',now+31*60000),mk('past',now-1),mk('archived',now+1000,{archived:true}),mk('poll',now+1000,{kind:'poll'})];
  assert.deepEqual(Array.from(api.dueEvents(events,now,30,new Set())).map(x=>x.id),['soon']);
  assert.match(api.icsText(events[0],'fixture',now,10),/TRIGGER:-PT10M/);assert.doesNotMatch(api.icsText(events[0],'fixture',now,0),/VALARM/);
  let user={uid:'a'},session=1,visible=true,reads=0,alerts=[],prefs=new Map(),resolve;
  const reminder=api.createReminder({getUser:()=>user,getSession:()=>session,getVisible:()=>visible,read:async()=>{reads++;return events;},notify:s=>alerts.push(s),storage:{getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v)},clock:()=>now,schedule:()=>1,cancel:()=>{}});
  reminder.sync();await reminder.check();assert.equal(reads,0);
  assert.equal(reminder.setEnabled(true),true);await new Promise(r=>setImmediate(r));assert.equal(alerts.length,1);await reminder.check();assert.equal(alerts.length,1);
  visible=false;reminder.sync();await reminder.check();assert.equal(alerts.length,1);
  visible=true;user={uid:'b'};session++;reminder.sync();await reminder.check();assert.equal(alerts.length,1);assert.equal(reminder.preference(),false);
  const pending=api.createReminder({getUser:()=>user,getSession:()=>session,getVisible:()=>visible,read:()=>new Promise(r=>resolve=r),notify:s=>alerts.push(s),storage:{getItem:()=> '1'},clock:()=>now,schedule:()=>1,cancel:()=>{}});
  pending.sync();user={uid:'c'};session++;pending.stop();resolve(events);await new Promise(r=>setImmediate(r));assert.equal(alerts.length,1);
});


test('verified Messenger aliases share one logical person; profile email alone never grants identity',()=>{
  const {create}=require('../../shared/auth/identity.v1.js');
  const aliases={a:{email:'owner1@example.test'},b:{email:'owner2@example.test'},c:{email:'owner3@example.test'}};
  const profiles={a:{name:'Owner'},b:{name:'Other owner name'},c:{name:'Henry'},fake:{email:'owner1@example.test',name:'Family'},normal:{name:'Normal'}};
  const emails=['owner1@example.test','owner2@example.test','owner3@example.test'];
  const i=create(aliases,profiles,emails);
  assert.equal(i.same('a','c'),true); assert.equal(i.same('a','fake'),false);
  assert.deepEqual(i.members(),['a','fake','normal']);
  assert.equal(i.representative('b'),'a');
  assert.equal(i.readAt('c',{a:10,b:20,c:5}),20);
  assert.equal(i.countRead('normal',10,{a:10,b:20,c:5,fake:10}),2);
  assert.equal(i.countRead('a',10,{a:10,b:20,c:5,fake:10}),1);
  assert.deepEqual(i.reactions({a:'A',b:'B',normal:'A'}),{'person:owner':'A','uid:normal':'A'});
  assert.equal(i.phone('c',{b:'legacy phone'}),'legacy phone');
  assert.equal(create({},profiles,emails).members().length,5);
});

test('historical owner aliases are own from every verified session; impostor and bot stay separate',()=>{
  const {create}=require('../../shared/auth/identity.v1.js');
  const emails=['p@example.test','w@example.test','n@example.test'];
  const profiles={p:{name:'Owner'},w:{name:'Historic alias'},n:{name:'New'},impostor:{email:emails[0],name:'Owner'}};
  const aliases={p:{email:emails[0]},w:{email:emails[1]},n:{email:emails[2]},external:{email:'other@example.test'}};
  const model=create(aliases,profiles,emails);
  const fn=js.match(/function bulkEligible\(m\) \{[^\n]+\}/)[0];
  for(const uid of ['p','w','n']){
    const c=vm.createContext({me:{uid},hidden:new Set(),bulkMode:'unsend',isSuper:()=>true,isMine:sender=>model.same(sender,uid)});
    vm.runInContext(fn,c);
    for(const author of ['p','w','n']) assert.equal(c.bulkEligible({id:author,uid:author}),true);
    assert.equal(c.bulkEligible({id:'x',uid:'impostor'}),false);
    assert.equal(c.bulkEligible({id:'bot',uid:'w',bot:'pinky'}),false);
    c.bulkMode='silent';
    assert.equal(c.bulkEligible({id:'historic',uid:uid==='p'?'w':'p'}),false);
  }
  assert.equal(model.same('p','external'),false);
  assert.equal(model.same('p','impostor'),false);
  // No trusted binding means no cross-UID ownership, including after account switch.
  assert.equal(create({},profiles,emails).same('p','w'),false);
  assert.equal(create(aliases,profiles,emails.slice(0,1)).same('p','w'),false);
  assert.match(js,/mine = !bot && isMine\(m.uid\)/);
  assert.match(js,/s\.metadata\.fromCache \|\| s\.metadata\.hasPendingWrites/);
  assert.match(js,/members = \{\}; ownerBindings = \{\}; ownerBindingsReady = false/);
});
