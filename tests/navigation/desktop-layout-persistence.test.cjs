const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
for(const file of ['desk-cards.v1.js','desk-cards.app-folder.v1.js']) {
 const source=fs.readFileSync(path.join(__dirname,'../../shared/desktop',file),'utf8');
 test(file+' preserves local edits against stale snapshots and account changes',async()=>{
  const block=source.slice(source.indexOf('    const L = o.layout'),source.indexOf('    // 開頁面（還沒登入完成）'));
  const store=new Map(), listeners={}, writes=[], applied=[];
  const o={layout:{cacheKey:(m,k)=>m+':'+k,ref:m=>({
   set:v=>new Promise((resolve,reject)=>writes.push({v,resolve,reject})),
   onSnapshot:(opts,cb,err)=>{assert.equal(opts.includeMetadataChanges,true);listeners[m]={cb,err};return ()=>{};}
  })}};
  const desk={setLayout:(m,v)=>applied.push([m,v])};
  const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  const api=new Function('o','desk','localStorage','ts','initialKey','let key=initialKey; '+block+';return {watchLayouts,saveLayout,reconnectLayouts,setKey:k=>key=k}')(o,desk,localStorage,()=>0,'A');
  const snap=(layout,fromCache=false,hasPendingWrites=false)=>({exists:layout!==null,data:()=>({layout}),metadata:{fromCache,hasPendingWrites}});
  const old={app:{x:0,y:0,w:1,h:1}},fresh={app:{x:2,y:3,w:1,h:1}};
  api.watchLayouts();const first=listeners.desktop.cb;
  first(snap(null,true));assert.equal(applied.length,0);
  first(snap(old));const n=applied.length;
  const p=api.saveLayout('desktop',fresh);
  first(snap(old));first(snap(old,true));first(snap(old,false,true));
  assert.equal(applied.length,n);assert.deepEqual(JSON.parse(store.get('desktop:A')),fresh);
  // Reload before acknowledgement: replay the dirty local record rather than a remote copy.
  api.watchLayouts();assert.deepEqual(applied.at(-1)[1],fresh);
  const second=listeners.desktop.cb;const n2=applied.length;
  second(snap(old));assert.equal(applied.length,n2);
  writes[0].resolve();await p;writes[1].resolve();await Promise.resolve();
  second(snap(old,true));assert.equal(applied.length,n2);
  second(snap(old));assert.equal(applied.length,n2,"delayed server snapshot after write acknowledgement");
  second(snap(fresh));assert.deepEqual(applied.at(-1)[1],fresh);
  const offline=api.saveLayout('phone',fresh);
  writes.at(-1).reject(new Error('offline'));await assert.rejects(offline);
  const count=writes.length;
  api.reconnectLayouts();api.reconnectLayouts();assert.equal(writes.length,count+1);
  assert.deepEqual(writes.at(-1).v.layout,fresh);
  writes.at(-1).resolve();await Promise.resolve();assert.ok(!store.has('phone:A:dirty'));
  api.setKey('B');api.watchLayouts();const n3=applied.length;
  second(snap(old));assert.equal(applied.length,n3);
 });
}
for(const file of ['desktop.v1.js','desktop.app-folder.v1.js']){
 test(file+' persists explicit drag and compact synchronously',()=>{
  const s=fs.readFileSync(path.join(__dirname,'../../shared/desktop',file),'utf8');
  assert.match(s,/justDragged = Date\.now\(\); derived = false; if \(el\) delete temp\[el\.getAttribute\('gs-id'\)\]; queueSave\(\); flushSave\(\)/);
  assert.match(s,/compact: function \(\) \{ if \(!grid \|\| !loaded\[mode\]\) return; derived = false; grid\.compact\(\); queueSave\(\); flushSave\(\); \}/);
 });
}
test('offline launcher checks UID before selecting shared owner and falls back to legacy UID',()=>{
 const policy=require('../../js/offline-desktop-policy.js'), data=new Map();
 const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 let login;
 const firebase={initializeApp(){},auth:()=>({onAuthStateChanged:cb=>login=cb})};
 const window={firebase,CLCLFOfflineDesk:policy,addEventListener(){}};
 const names=[], list={replaceChildren(){names.length=0},append(li){names.push(li.name)}};
 const document={getElementById:()=>list,createElement:()=>({append(link){this.name=link.textContent}})};
 new Function('window','firebase','document','localStorage','matchMedia','lfFirebaseConfig','location',
   fs.readFileSync(path.join(__dirname,'../../js/offline-desktop.js'),'utf8'))(window,firebase,document,storage,()=>({matches:false}),{}, {href:'https://example.org/'});
 const apps=['a','b'].map((name,pos)=>({id:name,name,pos,href:'/app'}));
 for(const uid of ['one','two','other']){
   policy.save(storage,uid,apps,Date.now());
   if(uid!=='other')storage.setItem(policy.key(uid)+':owner','darren');
 }
 const show=uid=>{login({uid,emailVerified:true});return names.join('')};
 storage.setItem('linfamily_layout_desktop_one',JSON.stringify({a:{x:1,y:0},b:{x:0,y:0}}));
 assert.equal(show('one'),'ba');
 storage.setItem('linfamily_layout_desktop_darren',JSON.stringify({a:{x:1,y:0},b:{x:0,y:0}}));
 for(const uid of ['one','two'])assert.equal(show(uid),'ba');
 assert.equal(show('other'),'ab');assert.equal(show('unknown'),'');
});
