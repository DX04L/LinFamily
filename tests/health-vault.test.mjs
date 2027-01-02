import test from 'node:test';
import assert from 'node:assert/strict';
import {createVault} from '../vital-x/js/vault.js';

const slot = 'linfamily_health_v1';
const password = '十個字以上的測試用密碼';
const meal = {foods: ['燕麥', '無糖豆漿'], amount: 300, sugar: null};
function memory() {
  const entries = new Map([['linfamily_theme', 'dark']]);
  return {
    entries,
    getItem: k => entries.get(k) ?? null,
    setItem: (k, v) => entries.set(k, v),
    removeItem: k => entries.delete(k)
  };
}

test('密碼長度、原始資料及儲存裝置限制均不會建立空帳本', async () => {
  const store = memory(), vault = createVault(store);
  assert.equal(vault.exists(), false);
  assert.equal(vault.unlocked(), false);
  await assert.rejects(vault.create('   123456789', meal), /10/);
  await assert.rejects(vault.create('🐱'.repeat(5), meal), /10/);
  await assert.rejects(vault.create(password, null), /資料/);
  await assert.rejects(vault.save(meal), /解鎖/);
  await assert.rejects(vault.unlock(password), /沒有/);
  assert.equal(vault.exists(), false);
  const offline = createVault({getItem() {throw Error('blocked');}});
  assert.throws(() => offline.exists(), /儲存/);
  await assert.rejects(offline.create(password, meal), /儲存/);
});

test('加密、換新 IV、跨實例解鎖、驗證後刪除，保留其他 LF 設定', async () => {
  const store = memory(), vault = createVault(store);
  await vault.create(password, meal);
  assert.equal(vault.exists(), true);
  assert.equal(vault.unlocked(), true);
  assert.equal(store.entries.size, 2);
  const raw = store.getItem(slot), first = JSON.parse(raw);
  assert.ok(!raw.includes(password) && !raw.includes('燕麥'));
  assert.deepEqual(Object.keys(first).sort(), ['body','iv','salt','v']);
  assert.equal(atob(first.iv).length, 12);
  assert.equal(atob(first.salt).length, 16);
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:Buffer.from(first.salt,'base64'),iterations:600000},
    material, {name:'AES-GCM',length:256}, false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({name:'AES-GCM',iv:Buffer.from(first.iv,'base64'),additionalData:new TextEncoder().encode(slot)},
    key, Buffer.from(first.body,'base64'));
  assert.deepEqual(JSON.parse(new TextDecoder().decode(plain)), meal);
  await vault.save(meal);
  const second = JSON.parse(store.getItem(slot));
  assert.notEqual(first.iv, second.iv);
  assert.notEqual(first.body, second.body);
  await vault.save([meal,1]);
  vault.lock();
  assert.equal(vault.unlocked(), false);
  await assert.rejects(vault.save({}), /解鎖/);
  const fresh = createVault(store);
  await assert.rejects(fresh.unlock(password+'x'), /密碼/);
  assert.equal(fresh.unlocked(), false);
  assert.deepEqual(await fresh.unlock(password), [meal,1]);
  await assert.rejects(fresh.erase(password+'X'), /密碼/);
  assert.equal(fresh.exists(), true);
  fresh.lock();
  await fresh.erase(password);
  assert.equal(fresh.unlocked(), false);
  assert.deepEqual([...store.entries], [['linfamily_theme','dark']]);
});

test('資料被竄改或格式毀損，拒絕解鎖、刪除與覆寫', async () => {
  const store = memory(), vault = createVault(store);
  await vault.create(password,meal);
  const value = JSON.parse(store.getItem(slot));
  const corrupt = JSON.stringify({...value,body:(value.body[0] === 'A' ? 'B':'A')+value.body.slice(1)});
  store.setItem(slot,corrupt);
  await assert.rejects(vault.save({}), /變更/);
  assert.equal(vault.unlocked(), false);
  for (const raw of [corrupt,'not JSON','',JSON.stringify({...value,v:2})]) {
    store.setItem(slot,raw);
    assert.equal(vault.exists(), true);
    await assert.rejects(vault.unlock(password), /損壞/);
    await assert.rejects(vault.erase(password), /損壞/);
    await assert.rejects(vault.create(password,{}), /已有/);
    assert.equal(store.getItem(slot),raw);
  }
});

test('分頁過期快照及同時儲存不再覆蓋較新版本', async () => {
  const store = memory(), a = createVault(store), b = createVault(store);
  await a.create(password,meal);
  await b.unlock(password);
  const writes = await Promise.allSettled([a.save([1]), b.save([2])]);
  const winner = writes.findIndex(x => x.status === 'fulfilled');
  assert.notEqual(winner, -1);
  assert.match(writes[1-winner].reason.message, /變更|使用中/);
  const stale = [a,b][1-winner];
  assert.equal(stale.unlocked(), false);
  assert.deepEqual(await stale.unlock(password),[winner+1]);
  await [a,b][winner].save([3]);
  await assert.rejects(stale.erase(password), /變更/);
  assert.deepEqual(await stale.unlock(password),[3]);
});

test('平行操作、加密及驗證過程中鎖定，都不會更新金鑰或儲存內容', async () => {
  const store = memory(), vault = createVault(store);
  const creating = vault.create(password,meal);
  vault.lock();
  await assert.rejects(creating, /鎖定/);
  assert.equal(vault.exists(),false);
  await vault.create(password,meal);
  const original = store.getItem(slot);
  const saving = vault.save([]);
  await assert.rejects(vault.save({}), /使用中/);
  vault.lock();
  await assert.rejects(saving, /鎖定/);
  const opening = vault.unlock(password);
  vault.lock();
  await assert.rejects(opening, /鎖定/);
  assert.equal(vault.unlocked(),false);
  const deleting = vault.erase(password);
  vault.lock();
  await assert.rejects(deleting, /鎖定/);
  assert.equal(store.getItem(slot),original);
});

test('寫入失敗不會清空原資料，修正後可以重試', async () => {
  const store = memory(), vault = createVault(store);
  await vault.create(password,meal);
  const original = store.getItem(slot), set = store.setItem;
  store.setItem = () => {throw Error('quota exceeded');};
  await assert.rejects(vault.save({}),/儲存/);
  assert.equal(store.getItem(slot),original);
  store.setItem = set;
  await vault.save([123]);
  vault.lock();
  assert.deepEqual(await vault.unlock(password), [123]);
});
