import {test,before,after} from 'node:test';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {collection,doc,setDoc,getDoc,getDocs,query,where,updateDoc,deleteDoc,deleteField,serverTimestamp,Timestamp} from 'firebase/firestore';
let env,a,b,outsider,unverified,inactive,anon;
const projectId='demo-lf-messenger';
const user=(id,email,verified=true)=>env.authenticatedContext(id,{email,email_verified:verified}).firestore();
const note=(owner,scope='private')=>({owner,scope,title:'Synthetic note',body:'Test data only',pinned:false,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
const ref=(db,id)=>doc(db,'lf_family_notes',id);
const supersFromRules=()=>readFileSync('firestore.rules','utf8').match(/function supers\(\) \{ return (?:\/\*@identity [^*]+\*\/)?(\[[^\]]+\])/)[1];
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

test('verified owner aliases bind only their own real UID and recall only verified aliases',async()=>{
  const [primaryEmail,workEmail,thirdEmail]=JSON.parse(supersFromRules().replaceAll("'",'"'));
  const primary=user('owner-primary',primaryEmail);
  const workspace=user('owner-work',workEmail);
  const henry=user('owner-henry',thirdEmail);
  const unverifiedOwner=user('owner-unverified',thirdEmail,false);
  const binding=(db,id)=>doc(db,'lf_chat_owner_aliases',id);
  await assertFails(setDoc(binding(a,'a'),{email:primaryEmail}));
  await assertFails(setDoc(binding(henry,'a'),{email:thirdEmail}));
  await assertFails(setDoc(binding(henry,'owner-henry'),{email:primaryEmail}));
  await assertFails(setDoc(binding(unverifiedOwner,'owner-unverified'),{email:thirdEmail}));
  await assertSucceeds(setDoc(binding(primary,'owner-primary'),{email:primaryEmail}));
  await assertSucceeds(setDoc(binding(workspace,'owner-work'),{email:workEmail}));
  await assertSucceeds(setDoc(binding(henry,'owner-henry'),{email:thirdEmail}));
  await assertSucceeds(setDoc(binding(henry,'owner-henry'),{email:thirdEmail}));
  await assertFails(setDoc(binding(henry,'owner-primary'),{email:thirdEmail}));
  await assertFails(deleteDoc(binding(henry,'owner-henry')));
  await assertSucceeds(getDoc(binding(a,'owner-henry')));
  await assertFails(getDoc(binding(outsider,'owner-henry')));
  const msg=(db,id)=>doc(db,'lf_chat_messages',id);
  await assertSucceeds(setDoc(msg(primary,'alias-own'),{uid:'owner-primary',text:'original',ts:serverTimestamp()}));
  await assertSucceeds(setDoc(msg(a,'alias-fake'),{uid:'a',text:'ordinary',ts:serverTimestamp()}));
  // Editable profile email is not proof of ownership.
  await assertSucceeds(setDoc(doc(a,'lf_chat_profiles','a'),{email:primaryEmail,name:'fake'}));
  const recall={unsent:true,text:deleteField()};
  await assertFails(updateDoc(msg(henry,'alias-fake'),recall));
  await assertFails(updateDoc(msg(a,'alias-own'),recall));
  await assertFails(updateDoc(msg(henry,'alias-own'),{text:'forged'}));
  await assertFails(updateDoc(msg(henry,'alias-own'),{...recall,uid:'owner-henry'}));
  const unbound=user('owner-unbound',thirdEmail);
  await assertFails(updateDoc(msg(unbound,'alias-own'),recall));
  await assertFails(setDoc(binding(a,'a'),{email:primaryEmail,extra:true}));
  await assertFails(updateDoc(doc(henry,'lf_chat_profiles','a'),{name:'not an owner'}));
  await assertSucceeds(setDoc(doc(primary,'lf_chat_profiles','owner-primary'),{email:primaryEmail,name:'Primary'}));
  await assertSucceeds(updateDoc(doc(henry,'lf_chat_profiles','owner-primary'),{name:'Changed owner display'}));
  await assertFails(updateDoc(doc(henry,'lf_chat_profiles','owner-primary'),{layout:{w:300}}));
  await assertFails(updateDoc(doc(henry,'lf_chat_profiles','owner-primary'),{email:thirdEmail}));
  await assertSucceeds(setDoc(msg(primary,'alias-bot'),{uid:'owner-primary',bot:'pinky',text:'AI response',ts:serverTimestamp()}));
  await assertFails(updateDoc(msg(henry,'alias-bot'),recall));
  await assertSucceeds(updateDoc(msg(henry,'alias-own'),recall));
  const retained=(await getDoc(msg(primary,'alias-own'))).data();
  if(retained.uid!=='owner-primary'||retained.unsent!==true||'text' in retained)throw Error('original author must survive recall');
});

test('Identity phase 2: one person owns notes, albums and polls across verified aliases only',async()=>{
  const [e1,e2,e3]=JSON.parse(supersFromRules().replaceAll("'",'"'));
  const p1=user('p2-one',e1),p2=user('p2-two',e2),p3unbound=user('p2-three',e3);
  await env.withSecurityRulesDisabled(async ctx=>{
    const db=ctx.firestore();
    await setDoc(doc(db,'lf_chat_owner_aliases','p2-one'),{email:e1});
    await setDoc(doc(db,'lf_chat_owner_aliases','p2-two'),{email:e2});
    await setDoc(doc(db,'lf_chat_owner_aliases','a'),{email:'a@example.test'}); // forged binding for an ordinary member
  });
  // Private note written by one login is readable, editable and deletable by the other bound login.
  await assertSucceeds(setDoc(ref(p1,'p2-private'),note('p2-one')));
  await assertSucceeds(getDoc(ref(p2,'p2-private')));
  await assertSucceeds(getDocs(query(collection(p2,'lf_family_notes'),where('owner','==','p2-one'))));
  await assertSucceeds(updateDoc(ref(p2,'p2-private'),{title:'edited by alias',updatedAt:serverTimestamp()}));
  await assertFails(updateDoc(ref(p2,'p2-private'),{owner:'p2-two',updatedAt:serverTimestamp()}));
  // A login without its own binding, ordinary members (even with a forged binding) and outsiders get nothing new.
  for(const db of [p3unbound,a,b,outsider,anon])await assertFails(getDoc(ref(db,'p2-private')));
  await assertFails(getDocs(query(collection(a,'lf_family_notes'),where('owner','==','p2-one'))));
  await assertFails(setDoc(ref(p2,'p2-forged'),note('p2-one')));
  await assertSucceeds(setDoc(ref(a,'p2-a-note'),note('a')));
  await assertFails(getDoc(ref(p1,'p2-a-note')));
  await assertFails(deleteDoc(ref(p1,'p2-a-note')));
  await assertSucceeds(deleteDoc(ref(p2,'p2-private')));
  // Albums.
  const album=db=>doc(db,'lf_family_albums','p2-album');
  await assertSucceeds(setDoc(album(p1),{owner:'p2-one',title:'Synthetic',photoIds:['m1'],createdAt:serverTimestamp(),updatedAt:serverTimestamp()}));
  await assertSucceeds(updateDoc(album(p2),{title:'Renamed by alias',updatedAt:serverTimestamp()}));
  for(const db of [p3unbound,a,b])await assertFails(updateDoc(album(db),{title:'forged',updatedAt:serverTimestamp()}));
  await assertFails(deleteDoc(album(a)));
  await assertSucceeds(deleteDoc(album(p2)));
  // Polls/events: owner controls move with the person; votes stay one per login UID.
  const id='IDENTITYPHASE2000001';
  await assertSucceeds(setDoc(itemRef(p1,id),poll('p2-one')));
  await assertSucceeds(updateDoc(itemRef(p2,id),{pinned:true,updatedAt:serverTimestamp()}));
  for(const db of [p3unbound,a,b])await assertFails(updateDoc(itemRef(db,id),{pinned:false,updatedAt:serverTimestamp()}));
  await assertFails(setDoc(response(p2,id,'p2-one'),vote(['A'])));
});
