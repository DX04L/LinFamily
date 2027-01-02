// Passes the owner's blood pressure and weight between Vital-X and the private Nexus health service.
// NEXUS_HEALTH is a service binding (Cloudflare Pages settings). Nothing is stored or logged here.
import { allowed, fail, member, readBody, reply } from '../_lib/health-auth.js';
const MAX_BODY = 4000000;
export async function onRequestPost({ request, env }) {
  const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token || token.length > 8192) return fail(401, 'missing_token');
  let who;
  try { who = await member(token); } catch { return fail(503, 'auth_unavailable'); }
  if (who instanceof Response) return who;
  if (!who.owner) return fail(403, 'forbidden');
  if (!env.NEXUS_HEALTH?.fetch) return fail(503, 'unconfigured');
  if (!await allowed(env, who.uid, 'vital-sync', 60)) return fail(429, 'busy');
  const body = await readBody(request, MAX_BODY);
  if (body instanceof Response) return body;
  const confirm = typeof body?.confirm === 'string' && body.confirm.length <= 64;
  if (!confirm && !Array.isArray(body?.records)) return fail(400, 'bad_request');
  try {
    const res = await env.NEXUS_HEALTH.fetch(new Request('https://nexus-health.internal/vital-sync', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(confirm ? { format: body.format, confirm: body.confirm } : { format: body.format, records: body.records, allowLarge: body.allowLarge === true }) }));
    const v = await res.json();
    return res.ok && v && typeof v === 'object' ? reply(v) : fail(502, 'sync_failed');
  } catch { return fail(502, 'sync_failed'); }
}
