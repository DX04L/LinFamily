const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../tools/font-studio/font-library.js'),'utf8');
test('selected TTF bytes, live size, member controls and logout',async()=>{
 const id='00000000-0000-4000-8000-000000000001',els=new Map(),loaded=[],fonts=new Set();
 function node(){return{style:{},children:[],value:'',hidden:false,textContent:'',append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x;this.value=''},add(x){this.children.push(x)}}}
 const doc={getElementById(id){if(!els.has(id))els.set(id,node());return els.get(id)},createElement:node,fonts:{add:f=>fonts.add(f),delete:f=>fonts.delete(f)}};
 const global={},auth={currentUser:{uid:'member'},onAuthStateChanged(fn){this.listener=fn}},bytes=new Uint8Array([0,1,0,0,2,3]).buffer;
 const backend={auth,member:async()=>({uid:'member',superuser:false}),list:async()=>({enabled:true,superuser:false,fonts:[{id,name:'Test',scope:'moe',state:'ready'}]}),download:async()=>({arrayBuffer:async()=>bytes})};
 const indexedDB={open(){const r={result:{transaction(){const tx={objectStore(){return{getAll:()=>({result:[]})}}};Promise.resolve().then(()=>tx.oncomplete?.());return tx}}};Promise.resolve().then(()=>r.onsuccess());return r}};
 class Face{constructor(family,b){this.family=family;this.bytes=b;loaded.push(this)}async load(){return this}}
 class Option{constructor(label,value){this.label=label;this.value=value}}
 class BlobMock{constructor(parts){this.parts=parts}}
 const URLMock={createObjectURL:()=>'blob:preview',revokeObjectURL(){}};
 const inj=source.replace("await import('./firebase-library.mjs?v=1')","await Promise.resolve({connectFirebase:async()=>mockService})");
 new Function('window','top','document','lfFirebaseConfig','indexedDB','FontFace','Option','Blob','URL','mockService',inj)(global,global,doc,{},indexedDB,Face,Option,BlobMock,URLMock,backend);
 for(let i=0;i<100;i++)await Promise.resolve();
 const select=doc.getElementById('library-select'),slider=doc.getElementById('library-size'),phrase=doc.getElementById('library-phrase');
 assert.ok(select.children.some(c=>c.value===id));
 select.value=id;select.onchange();for(let i=0;i<100;i++)await Promise.resolve();
 assert.equal(loaded.length,1);assert.equal(loaded[0].bytes,bytes);assert.equal(fonts.size,1);assert.ok(phrase.style.fontFamily.includes(id));
 slider.value='72';slider.oninput();assert.equal(phrase.style.fontSize,'72px');
 assert.ok(doc.getElementById('library-list').children.every(line=>!line.children.some(c=>['隱藏','刪除','取消隱藏'].includes(c.textContent))));
 auth.currentUser=null;auth.listener(null);assert.equal(fonts.size,0);assert.equal(doc.getElementById('library-list').children.length,0);assert.equal(doc.getElementById('library-download').hidden,true);
});