import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLibrary} from '../tools/font-studio/firebase-library.mjs';
import fs from 'node:fs';
const rules=fs.readFileSync(new URL('../firestore.rules',import.meta.url),'utf8');
const superEmail=rules.match(/function supers\(\) \{ return (?:\/\*@identity [^*]+\*\/)?\['([^']+)'/)[1];
const id='00000000-0000-4000-8000-000000000001';
function setup(){
 const data=new Map([['admin_users/member@example.test',{active:true,role:'user'}],['admin_users/other@example.test',{active:true,role:'viewer'}],['font_studio_config/library',{enabled:true}]]),objects=new Map();
 const user=(uid,email)=>({uid,email,emailVerified:true,getIdTokenResult:async()=>({authTime:'2026-12-14T00:00:00Z'})});
 const auth={currentUser:user('member','member@example.test')},copy=x=>x&&JSON.parse(JSON.stringify(x));
 const snap=k=>({id:k.split('/').pop(),exists:()=>data.has(k),data:()=>copy(data.get(k))});
 const f={collection:(_,k)=>k,doc:(_,k,id)=>k+'/'+id,getDocFromServer:async k=>snap(k),query:(k,...where)=>({k,where}),where:(key,op,value)=>({key,value}),getDocsFromServer:async q=>({docs:[...data.keys()].filter(k=>k.startsWith((q.k||q)+'/')&&(!q.where||q.where.every(w=>data.get(k)[w.key]===w.value))).map(snap)}),updateDoc:async(k,v)=>data.set(k,{...data.get(k),...v}),runTransaction:async(_,fn)=>fn({get:async k=>snap(k),set:(k,v)=>data.set(k,copy(v)),update:(k,v)=>data.set(k,{...data.get(k),...v})})};
 const notFound=()=>Object.assign(Error('missing'),{code:'storage/object-not-found'});
 const s={ref:(_,k)=>k,getMetadata:async k=>{if(!objects.has(k))throw notFound();return objects.get(k).meta},uploadBytes:async(k,blob,meta)=>{if(objects.has(k))throw Error('overwrite');objects.set(k,{blob,meta:{...meta,size:blob.size}})},getBlob:async k=>{if(!objects.has(k))throw notFound();return objects.get(k).blob},deleteObject:async k=>{if(!objects.delete(k))throw notFound()}};
 const library=createLibrary({auth,db:{},storage:{},f,s});
 const record={id,name:'Test font',scope:'moe',created:1,hash:'a'.repeat(64),publisher:'member',blob:{size:512}};
 return {auth,data,objects,s,library,record,user,superuser:()=>auth.currentUser=user('super',superEmail),other:()=>auth.currentUser=user('other','other@example.test')};
}
test('disabled gate and visitor cannot upload',async()=>{const x=setup();x.data.delete('font_studio_config/library');assert.equal((await x.library.list()).enabled,false);await assert.rejects(()=>x.library.publish(x.record),{status:503});assert.equal(x.objects.size,0);x.auth.currentUser=null;await assert.rejects(()=>x.library.list(),{status:401});});
test('shared publish, read from second account and idempotent retry',async()=>{const x=setup();await x.library.publish(x.record);await x.library.publish(x.record);assert.equal(x.objects.size,1);x.other();assert.equal((await x.library.list()).fonts.length,1);assert.equal(await x.library.download(id),x.record.blob);});
test('regular member cannot hide or erase',async()=>{const x=setup();await x.library.publish(x.record);await assert.rejects(()=>x.library.hide(id,true),{status:403});await assert.rejects(()=>x.library.erase(id),{status:403});});
test('Superuser hide, unhide, tombstone delete and no replay',async()=>{const x=setup();await x.library.publish(x.record);x.superuser();await x.library.hide(id,true);assert.equal((await x.library.list()).fonts[0].hidden,true);x.other();assert.equal((await x.library.list()).fonts.length,0);x.superuser();await x.library.hide(id,false);await x.library.erase(id);assert.equal(x.objects.size,0);assert.equal((await x.library.list()).fonts.length,0);x.auth.currentUser=x.user('member','member@example.test');await assert.rejects(()=>x.library.publish(x.record),{status:410});});
test('retry resumes reserved object if ready transaction not committed',async()=>{const x=setup();await x.library.publish(x.record);x.data.get('font_studio_fonts/'+id).state='pending';await x.library.publish(x.record);assert.equal(x.objects.size,1);assert.equal(x.data.get('font_studio_fonts/'+id).state,'ready');});
test('failed delete revokes visibility and can be retried',async()=>{const x=setup();await x.library.publish(x.record);x.superuser();const del=x.s.deleteObject;x.s.deleteObject=async()=>{throw Error('offline')};await assert.rejects(()=>x.library.erase(id));assert.equal((await x.library.list()).fonts[0].state,'deleted');x.other();assert.equal((await x.library.list()).fonts.length,0);x.superuser();x.s.deleteObject=del;await x.library.erase(id);assert.equal(x.objects.size,0);});
test('disabled member and wrong submitter rejected',async()=>{const x=setup();x.data.get('admin_users/member@example.test').active=false;await assert.rejects(()=>x.library.member(),{status:403});x.other();await assert.rejects(()=>x.library.publish(x.record),{status:403});});
test('oversize rejected without upload',async()=>{const x=setup();await assert.rejects(()=>x.library.publish({...x.record,blob:{size:17*1024*1024}}),{status:400});assert.equal(x.objects.size,0);});
