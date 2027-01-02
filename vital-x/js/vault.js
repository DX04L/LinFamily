// One opt-in, password-protected record per origin. No recovery key or plaintext cache.
// Version 1 binds the slot name, PBKDF2 parameters and AES-GCM authentication tag.
const SLOT = 'linfamily_health_v1';
const encoder = new TextEncoder();
const identity = encoder.encode(SLOT);
class VaultError extends Error {}
const busyMessage = '加密紀錄使用中，請稍後再試。';
const brokenMessage = '密碼不正確或紀錄已損壞，原資料保持不變。';

function encode(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i+8192));
  return btoa(binary);
}
function decode(text) {
  const binary = atob(text);
  if (btoa(binary) !== text) throw new VaultError(brokenMessage);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
const random = length => crypto.getRandomValues(new Uint8Array(length));

async function derive(password, salt) {
  if (typeof password !== 'string' || [...password.trim()].length < 10) {
    throw new VaultError('密碼至少需要 10 個字元，不含前後空白。');
  }
  const source = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2', salt, iterations:600000, hash:'SHA-256'}, source,
    {name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
}

function serialize(data) {
  try {
    if (!data || typeof data !== 'object') throw Error();
    const text = JSON.stringify(data, (_,value) => {
      if (typeof value === 'number' && !Number.isFinite(value)) throw Error();
      if (['bigint','function','symbol','undefined'].includes(typeof value)) throw Error();
      return value;
    });
    if (!text.startsWith('{') && !text.startsWith('[')) throw Error();
    return encoder.encode(text);
  } catch {
    throw new VaultError('紀錄資料格式不正確，無法儲存。');
  }
}

async function seal(key, salt, plaintext) {
  const iv = random(12);
  const body = await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:identity}, key, plaintext);
  return JSON.stringify({v:1, salt:encode(salt), iv:encode(iv), body:encode(new Uint8Array(body))});
}

async function open(raw, password) {
  try {
    const {v,salt,iv,body} = JSON.parse(raw);
    if (v !== 1 || raw !== JSON.stringify({v,salt,iv,body}) ||
        ![salt,iv,body].every(x => typeof x === 'string')) throw Error();
    const seed = decode(salt), nonce = decode(iv);
    if (seed.length !== 16 || nonce.length !== 12) throw Error();
    const key = await derive(password,seed);
    const plain = await crypto.subtle.decrypt({name:'AES-GCM',iv:nonce,additionalData:identity}, key, decode(body));
    const data = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain));
    if (!data || typeof data !== 'object') throw Error();
    return {key, salt:seed, data};
  } catch (error) {
    if (error instanceof VaultError) throw error;
    throw new VaultError(brokenMessage);
  }
}

export function createVault(storage) {
  // Resolve localStorage lazily. Even reading that property can fail in private browsers.
  const store = () => storage ?? globalThis.localStorage;
  let session = null, pending = false, generation = 0;
  function read() {
    try { return store().getItem(SLOT); }
    catch { throw new VaultError('瀏覽器已限制本機儲存，請檢查隱私設定。'); }
  }
  function lock() { generation++; session = null; }

  async function run(task) {
    if (pending) throw new VaultError(busyMessage);
    if (!globalThis.crypto?.subtle) throw new VaultError('這個環境不支援安全加密，請用新版瀏覽器和 HTTPS。');
    const token = generation;
    const check = expected => {
      if (token !== generation) throw new VaultError('紀錄已鎖定，操作已取消。');
      if (read() !== expected) {
        lock();
        throw new VaultError('另一個分頁已變更紀錄，請重新解鎖。');
      }
    };
    pending = true;
    try { return await task(check); }
    catch (error) {
      if (error instanceof VaultError) throw error;
      throw new VaultError('無法完成加密操作，請檢查瀏覽器設定。');
    } finally { pending = false; }
  }

  // Keep the compare + write synchronous inside a same-origin cross-tab lock.
  // Custom in-memory adapters in isolated tests have no cross-tab peers.
  async function commit(check, before, next) {
    function write() {
      check(before);
      try {
        if (next) store().setItem(SLOT,next.raw);
        else store().removeItem(SLOT);
      } catch {
        throw new VaultError('無法更新本機紀錄，請檢查儲存空間與瀏覽器設定。');
      }
      session = next;
    }
    const locks = globalThis.navigator?.locks;
    if (!locks?.request) {
      if (typeof window === 'undefined' && storage) return write();
      throw new VaultError('此瀏覽器無法保護分頁間的儲存，請改用新版瀏覽器。');
    }
    // Reject via Promise so a failed compare also releases the lock on Node 24.
    await locks.request(SLOT, {mode:'exclusive', ifAvailable:true}, async handle => {
      if (!handle) { lock(); throw new VaultError(busyMessage); }
      write();
    });
  }

  return {
    exists: () => read() !== null,
    unlocked: () => session !== null,
    lock,
    create: (password, data) => run(async check => {
      if (read() !== null) throw new VaultError('這個瀏覽器已有加密紀錄，請先解鎖。');
      const plain = serialize(data), salt = random(16);
      const key = await derive(password,salt);
      const raw = await seal(key,salt,plain);
      await commit(check,null,{key,salt,raw});
    }),
    unlock: password => run(async check => {
      const raw = read();
      if (raw === null) throw new VaultError('這個瀏覽器沒有加密紀錄。');
      const {key,salt,data} = await open(raw,password);
      check(raw);
      session = {key,salt,raw};
      return data;
    }),
    save: data => run(async check => {
      if (!session) throw new VaultError('請先解鎖加密紀錄。');
      const {key,salt,raw:before} = session;
      check(before);
      const raw = await seal(key,salt,serialize(data));
      await commit(check,before,{key,salt,raw});
    }),
    erase: password => run(async check => {
      const raw = session?.raw ?? read();
      if (raw === null) throw new VaultError('這個瀏覽器沒有加密紀錄。');
      check(raw);
      await open(raw,password);
      await commit(check,raw,null);
    })
  };
}
