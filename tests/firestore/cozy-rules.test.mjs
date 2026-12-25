import {test, before, after, beforeEach} from 'node:test';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment, assertSucceeds, assertFails} from '@firebase/rules-unit-testing';
import {doc, getDoc, setDoc, updateDoc, deleteDoc, Timestamp} from 'firebase/firestore';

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
const configure = (enabled = true) => env.withSecurityRulesDisabled(ctx =>
  setDoc(doc(ctx.firestore(), 'cozy_reader_config/access'),
    {enabled, bindings: Object.fromEntries(owners.map((e, i) => ['uid' + i, e]))}));

before(async () => {
  env = await initializeTestEnvironment({projectId: 'demo-lf-messenger', firestore: {rules}});
});
after(() => env.cleanup());
beforeEach(async () => { await env.clearFirestore(); await configure(); });

test('each configured owner can create, read and revoke its own session', async () => {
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
test('outsiders, wrong UID, wrong provider and other owners are denied', async () => {
  const path = 'cozy_reader_sessions/' + ID;
  await assertFails(setDoc(doc(db('x', 'x@example.test'), path), session('x')));
  await assertFails(setDoc(doc(db('unbound', owners[0]), path), session('unbound')));
  await assertFails(setDoc(doc(db('uid0', owners[0], 'password'), path), session()));
  await assertSucceeds(setDoc(doc(owner(0), path), session()));
  await assertFails(getDoc(doc(owner(1), path)));
});
test('registry is owner-readable, never client-writable, and disabling it blocks sessions', async () => {
  await assertSucceeds(getDoc(doc(owner(), 'cozy_reader_config/access')));
  await assertFails(getDoc(doc(db('x', 'x@example.test'), 'cozy_reader_config/access')));
  await assertFails(setDoc(doc(owner(), 'cozy_reader_config/access'), {enabled: true}));
  await configure(false);
  await assertFails(setDoc(doc(owner(), 'cozy_reader_sessions/' + ID), session()));
});
test('entry revocations can be created and moved forward only by their owner', async () => {
  const path = 'cozy_reader_revocations/uid0/entries/' + ID;
  await assertSucceeds(getDoc(doc(owner(), path)));
  await assertSucceeds(setDoc(doc(owner(), path), {revokedAt: Timestamp.now()}));
  await assertSucceeds(setDoc(doc(owner(), path), {revokedAt: Timestamp.now()}));
  await assertFails(setDoc(doc(owner(), path), {revokedAt: Timestamp.fromMillis(Date.now() - 30000)}));
  await assertFails(setDoc(doc(owner(1), path), {revokedAt: Timestamp.now()}));
});
