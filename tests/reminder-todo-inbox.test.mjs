import test from 'node:test';
import assert from 'node:assert/strict';
import {readLfTodos,projectTodo,createTodoInbox} from '../reminder/todo-inbox.mjs';
const doc=(id,data)=>({id,data:()=>data});
const task=(id,due='',time='')=>doc(id,{title:id,done:false,due,time});
function fakeDb(pages){const calls=[];const q={orderBy(field){calls.push(['orderBy',field]);return this},limit(n){calls.push(['limit',n]);return this},startAfter(d){calls.push(['after',d.id]);return this},async get(options){calls.push(['get',options]);return pages.shift()}};const db={collection(name){calls.push(['collection',name]);return {doc(id){calls.push(['doc',id]);return {collection(name){calls.push(['collection',name]);return q}}}}}};return {db,calls};}
test('read projection: fixed shared LF owner path, only server reads, pending only, due not a reminder time',async()=>{
 const {db,calls}=fakeDb([{docs:[task('undated'),task('later','2027-01-02'),task('earlier','2027-01-01','09:00'),doc('done',{done:true,title:'completed'}),doc('invalid',{title:'wrong',done:null})]}]);
 const r=await readLfTodos(db,'__name__');assert.deepEqual(r.rows.map(r=>r.id),['earlier','later','undated']);assert.equal(r.rows[2].due,'');assert.equal(r.rows[0].source,'lf-todo');assert.equal('at' in r.rows[0],false);assert.deepEqual(calls.slice(0,3),[['collection','users'],['doc','darren'],['collection','todos']]);assert.deepEqual(calls.filter(c=>c[0]==='get'),[['get',{source:'server'}]]);
});
test('paginates, deduplicates same document and rejects cached data',async()=>{const first=Array.from({length:100},(_,i)=>task(String(i)));const {db,calls}=fakeDb([{docs:first},{docs:[first[0],task('new')]}]);const r=await readLfTodos(db,'__name__');assert.equal(r.rows.length,101);assert.deepEqual(calls.find(c=>c[0]==='after'),['after','99']);await assert.rejects(readLfTodos(fakeDb([{docs:[],metadata:{fromCache:true}}]).db,'__name__'),/Live read unavailable/);});
test('malformed dates and completed tasks do not become notifications',()=>{assert.equal(projectTodo(doc('x',{title:'done',done:true})),null);assert.deepEqual(projectTodo(task('x','bad','25:00')),{id:'x',source:'lf-todo',title:'x',due:'',time:''});});
test('signed out, unverified and stale account requests cannot display private rows',async()=>{const views=[],resolvers=[];const i=createTodoInbox({show:v=>views.push(v),read:()=>new Promise(resolve=>resolvers.push(resolve))});await i.setAccount(null);await i.setAccount({email:'a@example.test',emailVerified:false});assert.equal(resolvers.length,0);const a=i.setAccount({email:'a@example.test',emailVerified:true});const b=i.setAccount({email:'b@example.test',emailVerified:true});resolvers[1]({rows:[{title:'B'}]});await b;resolvers[0]({rows:[{title:'A'}]});await a;assert.equal(views.at(-1).rows[0].title,'B');await i.setAccount(null);assert.deepEqual(views.at(-1),{state:'signed-out',rows:[]});});
test('denied and failed reads clear existing rows without fallback',async()=>{const views=[];let mode='ready';const i=createTodoInbox({show:v=>views.push(v),read:async()=>{if(mode!=='ready')throw Object.assign(Error('failed'),{code:mode});return {rows:[{title:'private'}]}}});await i.setAccount({email:'a@example.test',emailVerified:true});mode='permission-denied';await i.refresh();assert.deepEqual(views.at(-1),{state:'denied',rows:[]});mode='other';await i.refresh();assert.deepEqual(views.at(-1),{state:'unavailable',rows:[]});});
test('account switches stop pagination and bounded results are marked limited',async()=>{const pages=Array.from({length:10},(_,n)=>({docs:Array.from({length:100},(_,i)=>task(n+'-'+i))}));const {db}=fakeDb(pages);assert.equal((await readLfTodos(db,'__name__')).limited,true);let checks=0;await assert.rejects(readLfTodos(fakeDb([{docs:[]}]).db,'__name__',()=>++checks===1),/Live read unavailable/);});
test('DOM projection renders plain text and clears on logout',async()=>{
 const {mountTodoInbox}=await import('../reminder/todo-inbox.mjs');
 const make=()=>({children:[],hidden:false,textContent:'',append(...nodes){this.children.push(...nodes)},replaceChildren(...nodes){this.children=nodes}});
 const original=globalThis.document;
 globalThis.document={createElement:()=>make()};
 try{
  const section=make(),status=make(),list=make();
  const inbox=mountTodoInbox({section,status,list,read:async()=>({rows:[{title:'<img src=x onerror=alert(1)>',due:'',time:''},{title:'dated',due:'2027-01-01',time:'09:00'}],limited:false})});
  await inbox.setAccount({email:'test@example.test',emailVerified:true});
  assert.equal(section.hidden,false);assert.equal(list.children.length,2);assert.equal(list.children[0].children[0].children[0].textContent,'<img src=x onerror=alert(1)>');assert.equal(list.children[0].children[0].children[1].textContent,'未指定期限');assert.equal(list.children[1].children[0].children[1].textContent,'待辦期限：2027-01-01 09:00');
  await inbox.setAccount(null);assert.equal(section.hidden,true);assert.equal(list.children.length,0);
 }finally{globalThis.document=original;}
});
