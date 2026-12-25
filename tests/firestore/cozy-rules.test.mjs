import {test, before, after, beforeEach} from 'node:test';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment, assertSucceeds, assertFails} from '@firebase/rules-unit-testing';
import {doc, getDoc, setDoc, updateDoc, deleteDoc, getDocs, collection, serverTimestamp, Timestamp} from 'firebase/firestore';

// Owner addresses are read from the rules under test so they are not repeated here.
const rules = readFileSync('firestore.rules', 'utf8');
const owners = [...rules.match(/function supers\(\)[^[]*\[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
const ID = 'A'.repeat(43);
let env;
const db = (uid, email, provider = 'google.com') =>
  env.authenticatedContext(uid, {email, email_verified: true, firebase: {sign_in_provider: provider}}).firestore();
const owner = (i = 0) => db('uid' + i, owners[i]);
const session = (uid = 'uid0', minutes = 29) =>
  ({uid, expiresAt: Timestamp.fromMillis(Date.now() + minutes * 60000), revoked: false});
const seed = (path, data) => env.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(), path), data));
const visitor = () => db('v', 'v@example.test');
const profile = (email = 'v@example.test') => ({email, name: 'Visitor', lastLoginAt: Timestamp.now()});

before(async () => {
  env = await initializeTestEnvironment({projectId: 'demo-lf-messenger', firestore: {rules}});
});
after(() => env.cleanup());
beforeEach(() => env.clearFirestore());

test('each owner account can create, read and revoke its own session', async () => {
  for (let i = 0; i < owners.length; i++) {
    const ref = doc(owner(i), 'cozy_reader_sessions/' + String(i).repeat(43));
    await assertSucceeds(setDoc(ref, session('uid' + i)));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(updateDoc(ref, {revoked: true}));
    await assertFails(updateDoc(ref, {revoked: false}));
    await assertFails(deleteDoc(ref));
  }
});
test('a grant cannot be replayed and sessions cannot outlive 30 minutes', async () => {
  const ref = doc(owner(), 'cozy_reader_sessions/' + ID);
  await assertFails(setDoc(ref, session('uid0', 45)));
  await assertSucceeds(setDoc(ref, session()));
  await assertFails(setDoc(ref, session()));
});
test('any verified Google account can sign in; other providers and other people are denied', async () => {
  const path = 'cozy_reader_sessions/' + ID;
  await assertFails(setDoc(doc(db('v', 'v@example.test', 'password'), path), session('v')));
  await assertFails(setDoc(doc(visitor(), path), session('uid0')));
  await assertSucceeds(setDoc(doc(visitor(), path), session('v')));
  await assertSucceeds(getDoc(doc(visitor(), path)));
  await assertFails(getDoc(doc(db('w', 'w@example.test'), path)));
});
test('accounts write only their own profile and cannot unblock themselves', async () => {
  const ref = doc(visitor(), 'cozy_reader_users/v');
  await assertFails(setDoc(ref, profile('someone@example.test')));
  await assertFails(setDoc(ref, {...profile(), blocked: false}));
  await assertFails(setDoc(doc(visitor(), 'cozy_reader_users/w'), profile()));
  await assertSucceeds(setDoc(ref, profile()));
  await assertSucceeds(setDoc(ref, profile(), {merge: true}));
  await assertFails(getDocs(collection(visitor(), 'cozy_reader_users')));
  await assertFails(updateDoc(ref, {blocked: false, blockedAt: serverTimestamp()}));
});
test('a Superuser lists and blocks accounts, which ends access; Superusers cannot be blocked', async () => {
  await seed('cozy_reader_users/v', profile());
  await seed('cozy_reader_users/uid1', profile(owners[1]));
  await seed('cozy_reader_sessions/' + ID, session('v'));
  await assertSucceeds(getDocs(collection(owner(), 'cozy_reader_users')));
  await assertFails(updateDoc(doc(owner(), 'cozy_reader_users/uid1'), {blocked: true, blockedAt: serverTimestamp()}));
  await assertSucceeds(updateDoc(doc(owner(), 'cozy_reader_users/v'), {blocked: true, blockedAt: serverTimestamp()}));
  await assertFails(getDoc(doc(visitor(), 'cozy_reader_sessions/' + ID)));
  await assertFails(setDoc(doc(visitor(), 'cozy_reader_users/v'), profile(), {merge: true}));
  await assertSucceeds(updateDoc(doc(owner(), 'cozy_reader_users/v'), {blocked: false, blockedAt: serverTimestamp()}));
  await assertSucceeds(getDoc(doc(visitor(), 'cozy_reader_sessions/' + ID)));
});
test('only a Superuser can close sign-in; closing it stops everyone else', async () => {
  const access = 'cozy_reader_config/access', path = 'cozy_reader_sessions/' + ID;
  await assertFails(setDoc(doc(visitor(), access), {enabled: false, updatedAt: serverTimestamp()}));
  await assertSucceeds(setDoc(doc(owner(), access), {enabled: false, updatedAt: serverTimestamp()}));
  await assertFails(setDoc(doc(visitor(), path), session('v')));
  await assertSucceeds(setDoc(doc(owner(), path), session()));
});
test('entry revocations can be created and moved forward only by their owner', async () => {
  const path = 'cozy_reader_revocations/uid0/entries/' + ID;
  await assertSucceeds(getDoc(doc(owner(), path)));
  await assertSucceeds(setDoc(doc(owner(), path), {revokedAt: Timestamp.now()}));
  await assertSucceeds(setDoc(doc(owner(), path), {revokedAt: Timestamp.now()}));
  await assertFails(setDoc(doc(owner(), path), {revokedAt: Timestamp.fromMillis(Date.now() - 30000)}));
  await assertFails(setDoc(doc(owner(1), path), {revokedAt: Timestamp.now()}));
});
