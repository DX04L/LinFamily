import {test,before,after} from 'node:test';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,deleteDoc} from 'firebase/firestore';
let env;
const owner='darren710404@gmail.com', a='a@example.test', b='b@example.test';
const entry={id:'11111111-1111-4111-8111-111111111111',kind:'income',label:'test',amount:100,date:'2026-12-15',created:1};
const bank={entries:[entry],recentLabels:['test']};
const ledger=db=>doc(db,'hannah_bank','family');
const user=(email,verified=true)=>env.authenticatedContext(email,{email,email_verified:verified}).firestore();
before(async()=>{
 if(!process.env.FIRESTORE_EMULATOR_HOST)throw Error('Emulator only');
 env=await initializeTestEnvironment({projectId:'demo-hannah-bank',firestore:{rules:readFileSync('firestore.rules','utf8')}});
 await env.clearFirestore();
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.firestore();
  await setDoc(doc(db,'linfamily_desktops',owner),{hannahBank:bank,privateDesktop:'do not expose'});
  for(const email of [a,b])await setDoc(doc(db,'admin_users',email),{role:'user',active:true});
  await setDoc(doc(db,'admin_users','inactive@example.test'),{role:'user',active:false});
 });
});
after(async()=>{await env?.cleanup()});
test('family ledger: one exact migration, authorized common read/append, original desktop remains private',async()=>{
 const superDb=user(owner), member=user(a), other=user(b);
 await assertFails(setDoc(ledger(member),{hannahBank:bank}));
 await assertFails(setDoc(ledger(superDb),{hannahBank:{entries:[]}}));
 await assertSucceeds(setDoc(ledger(superDb),{hannahBank:bank}));
 await assertSucceeds(getDoc(ledger(member)));
 await assertSucceeds(getDoc(ledger(other)));
 await assertFails(getDoc(doc(member,'linfamily_desktops',owner)));
 const added={...entry,id:'22222222-2222-4222-8222-222222222222',kind:'expense',amount:15};
 const next={...bank,entries:[entry,added]};
 await assertSucceeds(setDoc(ledger(member),{hannahBank:next}));
 const snapshot=await assertSucceeds(getDoc(ledger(other)));
 if(snapshot.data().hannahBank.entries.length!==2)throw Error('not shared');
 await assertFails(setDoc(ledger(other),{hannahBank:bank}));
 await assertFails(setDoc(ledger(other),{hannahBank:{...next,entries:[{...entry,amount:999},added]}}));
 await assertSucceeds(setDoc(ledger(superDb),{hannahBank:bank}));
 await assertFails(deleteDoc(ledger(superDb)));
 for(const db of [user('stranger@example.test'),user('inactive@example.test'),user(a,false),env.unauthenticatedContext().firestore()]){
  await assertFails(getDoc(ledger(db)));await assertFails(setDoc(ledger(db),{hannahBank:next}));
 }
});

test('Isaac is an independent empty ledger and arbitrary ledger IDs stay private',async()=>{
 const member=user(a), other=user(b), stranger=user('stranger@example.test');
 const isaac=db=>doc(db,'hannah_bank','isaac');
 const empty={hannahBank:{entries:[],recentLabels:[]}};
 await assertFails(setDoc(isaac(member),{hannahBank:bank}));
 await assertSucceeds(setDoc(isaac(member),empty));
 await assertSucceeds(getDoc(isaac(other)));
 await assertSucceeds(setDoc(isaac(member),{hannahBank:bank}));
 const h=await assertSucceeds(getDoc(ledger(other)));
 if(h.data().hannahBank.entries.length!==1)throw Error('Hannah changed');
 await assertFails(getDoc(isaac(stranger)));
 await assertFails(setDoc(doc(member,'hannah_bank','unknown'),empty));
 await assertFails(getDoc(doc(member,'hannah_bank','unknown')));
});
