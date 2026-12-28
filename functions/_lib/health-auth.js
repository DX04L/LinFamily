// Shared by api/health.js and api/health-coach.js: LF member check, burst limit, bounded body.
const PROJECT = 'linfamily-31cb6';
// Same LF permissions as pinky-assistant.js and firestore.rules, excluding school-only accounts.
const SUPER = /*@identity superusers:lf*/['darren710404@gmail.com', 'darren.lin@twclc.org', 'henrylin710404@gmail.com']/*@end*/;
const KEYS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
export const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
export const fail = (status, why) => new Response(JSON.stringify({ ok: false, why }), { status, headers });
export const reply = value => new Response(JSON.stringify({ ok: true, ...value }), { headers });

let keys, expiresAt = 0;
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const decode = s => JSON.parse(new TextDecoder().decode(bytes(s)));

export async function verifyFirebaseToken(token) {
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return null;
  const parts = token.split('.');
  let h, claims, signature;
  try {
    h = decode(parts[0]);
    claims = decode(parts[1]);
    signature = bytes(parts[2]);
  } catch { return null; }

  const now = Math.floor(Date.now() / 1000);
  if (h?.alg !== 'RS256' || typeof h.kid !== 'string' ||
      claims?.aud !== PROJECT || claims.iss !== 'https://securetoken.google.com/' + PROJECT ||
      typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 128 ||
      !Number.isFinite(claims.exp) || claims.exp <= now ||
      !Number.isFinite(claims.iat) || claims.iat > now + 60 ||
      !Number.isFinite(claims.auth_time) || claims.auth_time > now + 60) return null;

  if (!keys || expiresAt <= Date.now()) {
    const res = await fetch(KEYS);
    if (!res.ok) throw Error('keys_unavailable');
    const data = await res.json();
    if (!Array.isArray(data.keys)) throw Error('keys_unavailable');
    keys = data.keys;
    const age = Number(res.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1] || 300);
    expiresAt = Date.now() + Math.min(age, 3600) * 1000;
  }
  const jwk = keys.find(k => k.kid === h.kid);
  if (!jwk) return null;
  const alg = 'RSASSA-PKCS1-v1_5';
  const key = await crypto.subtle.importKey('jwk', jwk, { name: alg, hash: 'SHA-256' }, false, ['verify']);
  const source = new TextEncoder().encode(parts[0] + '.' + parts[1]);
  return await crypto.subtle.verify(alg, key, signature, source) ? claims : null;
}

// A current LF member, by the same admin_users record and roles as isMember() in firestore.rules.
// The caller's own token reads the record, so the rules still apply. School-only accounts have none.
async function listed(email, token, signedInAt) {
  const res = await fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/admin_users/' + encodeURIComponent(email),
    { headers: { Authorization: 'Bearer ' + token } });
  if (res.status === 403 || res.status === 404) return false;
  if (!res.ok) throw Error('members_unavailable');
  const { fields } = await res.json();
  if (fields?.active?.booleanValue === false || !['admin', 'viewer', 'user'].includes(fields?.role?.stringValue)) return false;
  return !fields.forceLogoutAt || signedInAt * 1000 >= Date.parse(fields.forceLogoutAt.timestampValue);
}
// Returns {uid, owner} or a refusal. The three owner accounts are one person and share one record.
export async function member(token) {
  const claims = await verifyFirebaseToken(token);
  if (!claims) return fail(401, 'invalid_token');
  const email = typeof claims.email === 'string' && claims.email.toLowerCase();
  if (!email || claims.email_verified !== true) return fail(403, 'forbidden');
  if (SUPER.includes(email)) return { uid: claims.sub, owner: true };
  return await listed(email, token, claims.auth_time) ? { uid: claims.sub, owner: false } : fail(403, 'forbidden');
}

// Rate Limiting bindings are preferred. The fallback limits one isolate, not global spend.
const bursts = new Map();
export async function allowed(env, uid, bucket = 'health', cap = 6) {
  const limiter = env.HEALTH_LIMITER || env.LEARN_COACH_LIMITER;
  if (limiter) return (await limiter.limit({ key: bucket + ':' + uid })).success === true;
  const now = Date.now();
  for (const [key, item] of bursts) if (item.until <= now) bursts.delete(key);
  const slot = bucket + ':' + uid;
  if (!bursts.has(slot)) {
    if (bursts.size >= 512) return false;
    bursts.set(slot, { until: now + 60000, count: 0 });
  }
  return ++bursts.get(slot).count <= cap;
}

// Bound bytes even when Content-Length was omitted by an intermediary.
export async function readBody(request, max) {
  if (!request.body) return fail(400, 'bad_request');
  const reader = request.body.getReader(), decoder = new TextDecoder('utf-8', { fatal: true });
  let raw = '', size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) {
        await reader.cancel();
        return fail(413, 'too_large');
      }
      raw += decoder.decode(value, { stream: true });
    }
    return JSON.parse(raw + decoder.decode());
  } catch { return fail(400, 'bad_request'); }
}

