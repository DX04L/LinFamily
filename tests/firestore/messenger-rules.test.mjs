import {test,before,after} from 'node:test';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {collection,doc,setDoc,getDoc,getDocs,query,where,updateDoc,deleteDoc,serverTimestamp,Timestamp,deleteField} from 'firebase/firestore';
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

const future=()=>Timestamp.fromMillis(Date.now()+86400000);
const poll=(owner,multi=false)=>({owner,kind:'poll',title:'Synthetic poll',description:'',location:'',options:['A','B'],multi,endsAt:future(),eventAt:null,pinned:false,closed:false,archived:false,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
const event=owner=>({owner,kind:'event',title:'Synthetic event',description:'',location:'Test',options:[],multi:false,endsAt:null,eventAt:future(),pinned:false,closed:false,archived:false,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
const itemRef=(db,id)=>doc(db,'lf_family_items',id);
const response=(db,id,uid)=>doc(db,'lf_family_items',id,'responses',uid);
const vote=choices=>({choices,updatedAt:serverTimestamp()});
test('family poll single choice, membership, immutable options and one response per UID',async()=>{
  const id='AAAAAAAAAAAAAAAAAAAA';
  await assertSucceeds(setDoc(itemRef(a,id),poll('a')));
  await assertSucceeds(getDoc(itemRef(b,id)));
  for(const db of [outsider,unverified,inactive,anon])await assertFails(getDoc(itemRef(db,id)));
  await assertFails(setDoc(response(b,id,'a'),vote(['A'])));
  await assertFails(setDoc(response(b,id,'b'),vote(['A','B'])));
  await assertFails(setDoc(response(b,id,'b'),vote(['C'])));
  await assertSucceeds(setDoc(response(b,id,'b'),vote(['A'])));
  await assertSucceeds(setDoc(response(b,id,'b'),vote(['B'])));
  await assertSucceeds(getDoc(response(a,id,'b')));
  await assertFails(updateDoc(itemRef(b,id),{closed:true,updatedAt:serverTimestamp()}));
  await assertFails(updateDoc(itemRef(a,id),{options:['A','C'],updatedAt:serverTimestamp()}));
  await assertSucceeds(updateDoc(itemRef(a,id),{closed:true,updatedAt:serverTimestamp()}));
  await assertFails(setDoc(response(b,id,'b'),vote(['A'])));
  await assertFails(deleteDoc(response(b,id,'b')));
  await assertFails(updateDoc(itemRef(a,id),{closed:false,updatedAt:serverTimestamp()}));
  await assertFails(deleteDoc(itemRef(a,id)));
  await assertSucceeds(setDoc(doc(a,'lf_chat_messages','poll-link'),{uid:'a',ts:serverTimestamp(),text:'poll',itemId:id}));
  await assertFails(setDoc(doc(a,'lf_chat_messages','bad-link'),{uid:'a',ts:serverTimestamp(),text:'poll',itemId:'ZZZZZZZZZZZZZZZZZZZZ'}));
});
test('multi-choice and event responses enforce allowed values and deadline',async()=>{
  const p='BBBBBBBBBBBBBBBBBBBB',e='CCCCCCCCCCCCCCCCCCCC';
  await assertSucceeds(setDoc(itemRef(a,p),poll('a',true)));
  await assertSucceeds(setDoc(response(b,p,'b'),vote(['A','B'])));
  await assertFails(setDoc(response(b,p,'b'),vote(['A','A'])));
  await assertSucceeds(deleteDoc(response(b,p,'b')));
  await assertSucceeds(setDoc(itemRef(a,e),event('a')));
  await assertSucceeds(setDoc(response(b,e,'b'),vote(['yes'])));
  await assertFails(setDoc(response(b,e,'b'),vote(['yes','no'])));
  await assertFails(setDoc(response(b,e,'b'),vote(['A'])));
  await assertSucceeds(updateDoc(itemRef(a,e),{archived:true,closed:true,updatedAt:serverTimestamp()}));
  await assertFails(setDoc(response(b,e,'b'),vote(['maybe'])));
  const invalid={...poll('a'),endsAt:Timestamp.fromMillis(Date.now()-1000)};
  await assertFails(setDoc(itemRef(a,'DDDDDDDDDDDDDDDDDDDD'),invalid));
});

test('named albums share references with family but only owner can edit',async()=>{
  const path=db=>doc(db,'lf_family_albums','album-test');
  const payload={owner:'a',title:'Synthetic album',photoIds:['message1','message2'],createdAt:serverTimestamp(),updatedAt:serverTimestamp()};
  await assertSucceeds(setDoc(path(a),payload));
  await assertSucceeds(getDoc(path(b)));
  for(const db of [outsider,inactive,unverified,anon])await assertFails(getDoc(path(db)));
  await assertFails(updateDoc(path(b),{title:'forged',updatedAt:serverTimestamp()}));
  await assertFails(updateDoc(path(a),{owner:'b',updatedAt:serverTimestamp()}));
  await assertFails(updateDoc(path(a),{photoIds:['a','a'],updatedAt:serverTimestamp()}));
  await assertFails(updateDoc(path(a),{photoIds:Array.from({length:101},(_,i)=>'x'+i),updatedAt:serverTimestamp()}));
  await assertSucceeds(updateDoc(path(a),{title:'Renamed',photoIds:['message2'],updatedAt:serverTimestamp()}));
  await assertFails(deleteDoc(path(b)));
  await assertSucceeds(deleteDoc(path(a)));
});

test('attachment metadata is message-scoped and immutable except recall',async()=>{const id='Z'.repeat(20),r=doc(a,'lf_chat_messages',id),base={uid:'a',ts:serverTimestamp(),text:'test',attachment:{id,name:'test.pdf',mime:'application/pdf',size:3}};await assertFails(setDoc(doc(a,'lf_chat_messages','Y'.repeat(20)),base));await assertFails(setDoc(r,{...base,attachment:{...base.attachment,size:20971521}}));await assertSucceeds(setDoc(r,base));await assertFails(updateDoc(r,{'attachment.name':'changed'}));await assertSucceeds(getDoc(doc(b,'lf_chat_messages',id)));await assertFails(getDoc(doc(outsider,'lf_chat_messages',id)));await assertFails(updateDoc(r,{attachment:null}));await assertSucceeds(updateDoc(r,{unsent:true,attachment:deleteField()}));await assertFails(updateDoc(r,{unsent:false}));await assertFails(updateDoc(r,{attachment:base.attachment}));});

test('abandon marker is private, immutable and blocks late attachment creation',async()=>{
 const id='Q'.repeat(20),mark=db=>doc(db,'lf_attachment_abandoned','a','items',id),message=db=>doc(db,'lf_chat_messages',id);
 const data={owner:'a',createdAt:serverTimestamp()};
 await assertFails(setDoc(mark(b),data));await assertSucceeds(setDoc(mark(a),data));await assertFails(getDoc(mark(b)));await assertFails(deleteDoc(mark(a)));
 await assertFails(setDoc(message(a),{uid:'a',ts:serverTimestamp(),text:'late',attachment:{id,name:'test.pdf',mime:'application/pdf',size:3}}));
});
