/*
  Web Push 發送（VAPID＋aes128gcm 加密，RFC 8291／8292），只用 WebCrypto，Cloudflare Worker／Pages Function 皆可用。
  sendPush(sub, payloadObj, { publicKey, privateKey, subject }) → Response
    sub：{ endpoint, keys: { p256dh, auth } }（瀏覽器 PushSubscription.toJSON()）
    publicKey：VAPID 公鑰（base64url，65 bytes 未壓縮點）；privateKey：VAPID 私鑰 d（base64url，只放 Cloudflare 機密變數）
*/
const enc = new TextEncoder();
export const b64u = {
  dec(s) { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); const b = atob(s + '='.repeat((4 - s.length % 4) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); },
  enc(u) { u = new Uint8Array(u); let s = ''; for (const c of u) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
};
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}

async function encrypt(sub, plain) {
  const uaPub = b64u.dec(sub.keys.p256dh), auth = b64u.dec(sub.keys.auth);
  const local = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const localPub = new Uint8Array(await crypto.subtle.exportKey('raw', local.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, local.privateKey, 256));
  const ikm = await hkdf(auth, shared, cat(enc.encode('WebPush: info\0'), uaPub, localPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(plain, new Uint8Array([2]))));
  const head = new Uint8Array(21); head.set(salt); new DataView(head.buffer).setUint32(16, 4096); head[20] = 65;
  return cat(head, localPub, ct);
}

const keyCache = new Map();
async function signer(publicKey, privateKey) {
  const id = publicKey + privateKey.slice(0, 6);
  if (keyCache.has(id)) return keyCache.get(id);
  const p = b64u.dec(publicKey);
  const k = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: privateKey, x: b64u.enc(p.slice(1, 33)), y: b64u.enc(p.slice(33, 65)), ext: true },
    { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  keyCache.set(id, k); return k;
}
async function vapidJwt(aud, subject, publicKey, privateKey) {
  const part = o => b64u.enc(enc.encode(JSON.stringify(o)));
  const data = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject });
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await signer(publicKey, privateKey), enc.encode(data));
  return data + '.' + b64u.enc(sig);
}

export async function sendPush(sub, payload, v) {
  const body = await encrypt(sub, enc.encode(JSON.stringify(payload)));
  const jwt = await vapidJwt(new URL(sub.endpoint).origin, v.subject, v.publicKey, v.privateKey);
  return fetch(sub.endpoint, { method: 'POST', body, headers: {
    Authorization: `vapid t=${jwt}, k=${v.publicKey}`, TTL: '86400', Urgency: 'high',
    'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream' } });
}
