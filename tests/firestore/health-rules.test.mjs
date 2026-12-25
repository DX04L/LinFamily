import {test,before,after} from 'node:test';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,deleteDoc,collection,getDocs,serverTimestamp,Bytes} from 'firebase/firestore';
let env;
// Synthetic owners replace the generated list, so no real account appears in this test.
const owners=['one@example.test','two@example.test','three@example.test'];
const source=readFileSync('firestore.rules','utf8'),marker=/(@identity superusers:lf\*\/)\[[^\]]*\]/;
const rules=source.replace(marker,(_,m)=>m+JSON.stringify(owners).replaceAll('"',"'"));
const user=(who,verified=true)=>env.authenticatedContext(who,{email:who,email_verified:verified}).firestore();
const at=(db,id,name='health',uid='darren')=>doc(db,'users',uid,name,id);
const body=(rev,extra={})=>({v:1,rev,body:{days:{}},updatedAt:serverTimestamp(),...extra});
before(async()=>{
 if(!process.env.FIRESTORE_EMULATOR_HOST)throw Error('Emulator only');
 if(!marker.test(source))throw Error('owner marker not found');
 env=await initializeTestEnvironment({projectId:'demo-vital-x',firestore:{rules}});
 await env.clearFirestore();
 await env.withSecurityRulesDisabled(async c=>{for(const [e,role] of [['a@example.test','user'],['admin@example.test','admin']])await setDoc(doc(c.firestore(),'admin_users',e),{role,active:true});});
});
after(async()=>{await env?.cleanup()});
test('three owner accounts share one record, with rev and shape enforced',async()=>{
 await assertSucceeds(setDoc(at(user(owners[0]),'m-2026-12'),body(1)));
 await assertSucceeds(setDoc(at(user(owners[1]),'m-2026-12'),body(2)));
 await assertSucceeds(getDoc(at(user(owners[2]),'m-2026-12')));
 const db=user(owners[2]);
 await assertSucceeds(getDocs(collection(db,'users','darren','health')));
 for(const bad of [body(2),body(4),body(3,{x:1}),body(3,{body:'x'}),body(3,{updatedAt:new Date(0)})])await assertFails(setDoc(at(db,'m-2026-12'),bad));
 await assertFails(setDoc(at(db,'other'),body(1)));
 await assertFails(setDoc(at(db,'main'),body(5)));
 await assertFails(deleteDoc(at(db,'m-2026-12')));
 await assertSucceeds(setDoc(at(db,'c-r-2026-01-02'),body(1)));
 await assertSucceeds(deleteDoc(at(db,'c-r-2026-01-02')));
 await assertFails(setDoc(at(db,'main','health','someone'),body(1)));
});
test('photos and original files: owner only, bounded, append and delete only',async()=>{
 const db=user(owners[2]),photo={kind:'tongue',date:'2026-12-25',image:'data:image/jpeg;base64,/9j/',note:'',createdAt:serverTimestamp()};
 await assertSucceeds(setDoc(at(db,'p','health_photos'),photo));
 await assertFails(setDoc(at(db,'p','health_photos'),{...photo,note:'edit'}));
 await assertFails(setDoc(at(db,'q','health_photos'),{...photo,image:'data:image/svg+xml,x'}));
 const part={report:'f-1',n:0,data:Bytes.fromUint8Array(new Uint8Array(850000)),createdAt:serverTimestamp()};
 await assertSucceeds(setDoc(at(db,'f-1_0','health_files'),part));
 await assertFails(setDoc(at(db,'f-1_1','health_files'),part));
 await assertFails(setDoc(at(db,'f-2_0','health_files'),{...part,report:'f-2',data:Bytes.fromUint8Array(new Uint8Array(900001))}));
 await assertSucceeds(deleteDoc(at(db,'f-1_0','health_files')));
});
test('members, site admins, unverified and signed-out visitors are refused everywhere',async()=>{
 for(const db of [user('a@example.test'),user('admin@example.test'),user(owners[0],false),env.unauthenticatedContext().firestore()])
  for(const name of ['health','health_photos','health_files']){await assertFails(getDocs(collection(db,'users','darren',name)));await assertFails(setDoc(at(db,'main',name),body(1)));}
});
