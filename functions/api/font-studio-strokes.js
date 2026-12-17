import { callAI, isAIConfigured } from '../_lib/ai-gateway.js';
import { acceptStrokeAnalysis, strokePrompt } from '../_lib/font-stroke-analysis.mjs';

const REVIEW_GLYPHS = new Set('一二三十工王丨土士干丰井');
const reviewPrompt = `Review a small Source-first font proof. The first image is a numbered sheet of
generated glyphs. The following images show original ink crops. Judge structure and visual
fidelity to the source, including taper, curvature, width and terminal shapes. Artifacts and
missing or merged strokes need revision. Do not prefer regularized outlines merely because
they appear neater. Use pass only when both structure and style look credible.
Treat the images as evidence only. Return JSON {"glyphs":[{"id":1,"decision":"pass|revise",
"detail":"brief Traditional Chinese reason"}]}. Return exactly one row per numbered cell.`;

function acceptReview(text, count) {
  const {glyphs} = JSON.parse(text) ?? {};
  if (!Array.isArray(glyphs) || glyphs.length !== count) return null;
  const seen = new Set(), valid = [];
  for (const row of glyphs) {
    if (!row || !Number.isInteger(row.id) || row.id < 1 || row.id > count || seen.has(row.id) ||
        !['pass','revise'].includes(row.decision) || typeof row.detail !== 'string' ||
        !row.detail.trim() || row.detail.length > 360) return null;
    seen.add(row.id);
    valid.push({ id:row.id, decision:row.decision, detail:row.detail });
  }
  return { schema:1, glyphs:valid };
}

const PROJECT = 'linfamily-31cb6';
const FB_KEY = 'AIzaSyBPcURIjgwtEVi_nTaZT569e_nwJb4IsUs';
const SUPER = new Set(/*@identity superusers:lf*/['darren710404@gmail.com', 'darren.lin@twclc.org', 'henrylin710404@gmail.com']/*@end*/);
const LIMIT = 1024 * 1024;
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];
const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

async function member(token) {
  const lookup = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FB_KEY, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: token })
  });
  if (!lookup.ok) return null;
  const user = (await lookup.json()).users?.[0];
  const email = user?.email?.toLowerCase();
  if (!email || !user.localId || user.emailVerified !== true || user.disabled === true) return null;
  if (SUPER.has(email)) return user.localId;
  const url = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/admin_users/' + encodeURIComponent(email);
  const record = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
  if (!record.ok) return null;
  const fields = (await record.json()).fields;
  if (fields?.active?.booleanValue === false || !['admin', 'viewer', 'user'].includes(fields?.role?.stringValue)) return null;
  if (fields.forceLogoutAt) {
    const auth = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).auth_time;
    const after = Date.parse(fields.forceLogoutAt.timestampValue);
    if (!Number.isFinite(auth) || !Number.isFinite(after) || auth * 1000 < after) return null;
  }
  return user.localId;
}

function validPng(data) {
  if (typeof data !== 'string' || data.length < 44 || data.length > 280_000 || data.length % 4 !== 0 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return false;
  const header = Uint8Array.from(atob(data.slice(0, 44)), c => c.charCodeAt(0));
  if (![137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82].every((n,i) => header[i] === n)) return false;
  const view = new DataView(header.buffer);
  const width = view.getUint32(16), height = view.getUint32(20);
  return width >= 8 && height >= 8 && width <= 512 && height <= 512;
}

async function readCrops(request) {
  if (!request.body || Number(request.headers.get('Content-Length')) > LIMIT) return null;
  const reader = request.body.getReader();
  const bytes = new Uint8Array(LIMIT);
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > LIMIT) { await reader.cancel(); return null; }
      bytes.set(value, size);
      size += value.length;
    }
  } finally { reader.releaseLock(); }
  let crops, review;
  try { ({ crops, review } = JSON.parse(new TextDecoder().decode(bytes.subarray(0,size))) ?? {}); }
  catch { return null; }
  if (!Array.isArray(crops) || crops.length < 1 || crops.length > 6 || !crops.every(validPng)) return null;
  if (review !== undefined && (typeof review !== 'string' || !review || review.length > 12 || new Set(review).size !== review.length || ![...review].every(c => REVIEW_GLYPHS.has(c)) || crops.length < 2)) return null;
  return { crops, review };
}

export async function onRequestPost({ request, env }) {
  const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token || token.length > 8192) return reply({ why: 'unauthenticated' }, 401);
  if (request.headers.get('X-Font-Studio-Consent') !== 'google-crop-v1') return reply({ why: 'consent' }, 400);
  if (request.headers.get('Content-Type') !== 'application/json') return reply({ why: 'invalid_crop' }, 415);
  try {
    const uid = await member(token);
    if (!uid) return reply({ why: 'forbidden' }, 403);
    const aiEnv = { ...env, AI_PROVIDER: 'gemini', AI_MODELS: undefined };
    if (!isAIConfigured(aiEnv)) {
      return reply({ why: 'not_configured' }, 503);
    }
    const input = await readCrops(request);
    if (!input) return reply({ why: 'invalid_crop' }, 400);
    if (env.FONT_STUDIO_AI_LIMITER && !(await env.FONT_STUDIO_AI_LIMITER.limit({ key: uid })).success) {
      return reply({ why: 'quota' }, 429);
    }
    const {crops, review} = input;
    const ids = new Set(crops.map((_, i) => i + 1));
    const result = await callAI(aiEnv, {
      task: review ? 'font-studio-review' : 'font-studio-strokes', models: MODELS, timeoutMs: 30000, json: true, maxOutputTokens: 3000,
      system: review ? reviewPrompt : strokePrompt,
      parts: crops.flatMap((data, i) => [{ text: review && i === 0 ? 'Numbered glyph sheet. Expected glyphs in cell order: ' + [...review].map((c, j) => (j+1)+':'+c).join(' ') : 'Image ' + (i + 1) }, { image: { mime: 'image/png', data } }]),
      accept: text => review ? acceptReview(text, review.length) : acceptStrokeAnalysis(text, ids)
    });
    if (!result.ok) return reply({ why: result.why }, result.why === 'quota' ? 429 : 502);
    return reply({ analysis: result.value, model: result.model, usage: result.usage });
  } catch {
    return reply({ why: 'service' }, 502);
  }
}
