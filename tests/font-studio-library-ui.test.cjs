const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../font-studio/font-library.js'),'utf8');
test('shared library loads selected font bytes, changes live size, and clears at logout',async()=>{
 const id='00000000-0000-4000-8000-000000000001',elements=new Map(),loaded=[],fontSet=new Set();
 function node(tag='div'){return {tag,style:{},children:[],value:'',hidden:false,textContent:'',append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x;this.value=''},add(x){this.children.push(x)},click(){this.clicked=true}}}
 const doc={getElementById(id){if(!elements.has(id))elements.set(id,node());return elements.get(id)},createElement:node,fonts:{add:f=>fontSet.add(f),delete:f=>fontSet.delete(f)},head:node()};
 doc.getElementById('library-size').value='36';
 const auth={currentUser:{uid:'member',getIdToken:async()=>'token'},onAuthStateChanged(fn){this.listener=fn;return()=>{}}};
 const global={},top={firebase:{apps:[{}],app:()=>({options:{projectId:'lf'}}),auth:()=>auth}};
 const bytes=new Uint8Array([0,1,0,0,2,3]).buffer;
 const fetch=async()=>({ok:true,json:async()=>({superuser:false,fonts:[{id,name:'Generated Font',scope:'moe'}]}),arrayBuffer:async()=>bytes});
 const indexedDB={open(){const r={result:{transaction(){const tx={objectStore(){return {getAll:()=>({result:[]})}}};Promise.resolve().then(()=>tx.oncomplete?.());return tx}}};Promise.resolve().then(()=>r.onsuccess());return r}};
 class Face{constructor(family,b){this.family=family;this.bytes=b;loaded.push(this)}async load(){return this}}
 class Option{constructor(label,value){this.label=label;this.value=value}}
 class BlobMock{constructor(parts){this.parts=parts}}
 const URLMock={createObjectURL:()=>'blob:verified-preview',revokeObjectURL:()=>{}};
 new Function('window','top','document','lfFirebaseConfig','fetch','indexedDB','FontFace','Option','Blob','URL',source)(global,top,doc,{projectId:'lf'},fetch,indexedDB,Face,Option,BlobMock,URLMock);
 for(let i=0;i<100;i++)await Promise.resolve();
 const select=doc.getElementById('library-select'),slider=doc.getElementById('library-size'),phrase=doc.getElementById('library-phrase');
 assert.ok(select.children.some(c=>c.value===id));
 select.value=id;select.onchange();for(let i=0;i<100;i++)await Promise.resolve();
 assert.equal(loaded.length,1);assert.equal(loaded[0].bytes,bytes);assert.ok(fontSet.has(loaded[0]));assert.ok(phrase.style.fontFamily.includes(id));assert.equal(doc.getElementById('library-download').hidden,false);
 slider.value='72';slider.oninput();assert.equal(phrase.style.fontSize,'72px');assert.equal(doc.getElementById('library-size-value').textContent,'72 px');
 assert.ok(doc.getElementById('library-list').children.every(line=>!line.children.some(c=>['隱藏','刪除','取消隱藏'].includes(c.textContent))));
 auth.currentUser=null;auth.listener(null);assert.equal(fontSet.size,0);assert.equal(doc.getElementById('library-list').children.length,0);assert.equal(doc.getElementById('library-download').hidden,true);
});
