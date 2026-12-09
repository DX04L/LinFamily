import {test,before,after} from 'node:test';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {collection,doc,setDoc,getDoc,getDocs,query,where,updateDoc,deleteDoc,serverTimestamp} from 'firebase/firestore';
let env,a,b,outsider,unverified,inactive,anon;
const projectId='demo-lf-messenger';
const user=(id,email,verified=true)=>env.authenticatedContext(id,{email,email_verified:verified}).firestore();
const note=(owner,scope='private')=>({owner,scope,title:'Synthetic note',body:'Test data only',pinned:false,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
const ref=(db,id)=>doc(db,'lf_family_notes',id);
before(async()=>{
  if(!process.env.FIRESTORE_EMULATOR_HOST)throw Error('Emulator only');
  env=await initializeTestEnvironment({projectId,firestore:{rules:readFileSync('firestore.rules','utf8')}});
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx=>{
    const db=ctx.firestore();
    for(const [email,active] of [['a@example.test',true],['b@example.test',true],['inactive@example.test',false]])
      await setDoc(doc(db,'admin_users',email),{role:'user',active});
  });
  a=user('a','a@example.test');b=user('b','b@example.test');outsider=user('c','c@example.test');
  unverified=user('unverified','a@example.test',false);inactive=user('inactive','inactive@example.test');
  anon=env.unauthenticatedContext().firestore();
});
after(async()=>{await env?.cleanup()});
test('private notes are accessible only to their active verified owner',async()=>{
  await assertSucceeds(setDoc(ref(a,'private-a'),note('a')));
  await assertSucceeds(getDoc(ref(a,'private-a')));
  for(const db of [b,outsider,unverified,inactive,anon])await assertFails(getDoc(ref(db,'private-a')));
  await assertSucceeds(getDocs(query(collection(a,'lf_family_notes'),where('owner','==','a'))));
  await assertFails(getDocs(collection(b,'lf_family_notes')));
  await assertFails(getDocs(query(collection(b,'lf_family_notes'),where('owner','==','a'))));
});
test('family notes are read by verified members; only author may edit or delete',async()=>{
  await assertSucceeds(setDoc(ref(a,'shared-a'),note('a','family')));
  await assertSucceeds(getDoc(ref(b,'shared-a')));
  await assertSucceeds(getDocs(query(collection(b,'lf_family_notes'),where('scope','==','family'))));
  for(const db of [outsider,unverified,inactive,anon])await assertFails(getDoc(ref(db,'shared-a')));
  await assertFails(updateDoc(ref(b,'shared-a'),{title:'forged',updatedAt:serverTimestamp()}));
  await assertFails(deleteDoc(ref(b,'shared-a')));
  await assertSucceeds(updateDoc(ref(a,'shared-a'),{title:'updated',updatedAt:serverTimestamp()}));
  await assertFails(updateDoc(ref(a,'shared-a'),{owner:'b',updatedAt:serverTimestamp()}));
  await assertFails(updateDoc(ref(a,'shared-a'),{scope:'private',updatedAt:serverTimestamp()}));
  await assertSucceeds(deleteDoc(ref(a,'shared-a')));
});
test('new note schema rejects invalid owner, visibility, unexpected fields and inactive users',async()=>{
  await assertFails(setDoc(ref(a,'forged'),note('b')));
  await assertFails(setDoc(ref(a,'invalid-scope'),note('a','public')));
  await assertFails(setDoc(ref(a,'extra'),{...note('a'),extra:true}));
  await assertFails(setDoc(ref(a,'long'),{...note('a'),title:'x'.repeat(121)}));
  for(const db of [outsider,unverified,inactive,anon])await assertFails(setDoc(ref(db,'unauthorized'),note('a')));
});
test('legacy desktop note ownership remains unchanged',async()=>{
  const path=db=>doc(db,'linfamily_desktops','a@example.test');
  await assertSucceeds(setDoc(path(a),{familyNote:'legacy text'}));
  await assertSucceeds(getDoc(path(a)));
  await assertFails(getDoc(path(b)));
  await assertFails(setDoc(path(b),{familyNote:'overwrite'}));
});
test('restored source fingerprints accept valid anchors and reject malformed values',async()=>{
  const q={subject:'chinese',term:'a',lesson:'1',q:'Synthetic?',opts:['A','B'],a:0,ex:'Synthetic answer',skill:'test',level:1,reportedWrong:false,sourceDate:'2026-12-09',source:'family-import',createdAt:123,sourceBatch:'a'.repeat(36),sourceFingerprint:'a'.repeat(64),sourceKind:'manual',sourceLabel:'test'};
  const qref=(id)=>doc(a,'school_personal_questions','a@example.test','items',id);
  await assertSucceeds(setDoc(qref('ok'),{...q,id:'ok'}));
  await assertFails(setDoc(qref('bad'),{...q,id:'bad',sourceFingerprint:'a'.repeat(64)+'x'}));
});
