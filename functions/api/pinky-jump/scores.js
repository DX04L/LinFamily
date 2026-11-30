/*
  /api/pinky-jump/scores：Pinky Jump 全球排行榜（Cloudflare D1）
  GET  → { ok, all:[…Top100], motion:[…Top10] }（邊緣快取 10 秒）
  POST { name, score, motion, owner } → 登記分數，回傳最新榜單
  POST { action:'delete'|'rename'|'import', … } + Authorization: Bearer <LF 登入 idToken> → 超級用戶管理
  需在 Cloudflare Pages（linfamily）→ 設定 → 繫結 加入 D1：變數名稱 PINKY_DB。資料表第一次呼叫時自動建立。
  名字規則與前端共用 games/pinky-jump/name-filter.js。
*/
import '../../../games/pinky-jump/name-filter.js';

const F = globalThis.PinkyNameFilter;
const API_KEY = 'AIzaSyBPcURIjgwtEVi_nTaZT569e_nwJb4IsUs';
const FS = 'https://firestore.googleapis.com/v1/projects/linfamily-31cb6/databases/(default)/documents';
const LIMIT = { all: 100, motion: 10 };
const MAX_SCORE = 999999;
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS pinky_scores (
    board TEXT NOT NULL CHECK (board IN ('all','motion')),
    key TEXT NOT NULL, name TEXT NOT NULL, owner TEXT,
    score INTEGER NOT NULL, motion INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL,
    PRIMARY KEY (board, key))`,
  `CREATE INDEX IF NOT EXISTS pinky_scores_rank ON pinky_scores (board, score DESC)`
];
// 每個名字一筆最高分；名字拼法跟最新一次登記。
const UPSERT = `INSERT INTO pinky_scores (board,key,name,owner,score,motion,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7)
  ON CONFLICT (board,key) DO UPDATE SET name=excluded.name, owner=excluded.owner, updated_at=excluded.updated_at,
  motion=CASE WHEN excluded.score>score THEN excluded.motion ELSE motion END, score=max(score,excluded.score)`;

const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), {
  status, headers: Object.assign({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, extra) });
const cacheKey = request => new Request(new URL(request.url).origin + '/api/pinky-jump/scores');

// 第一次使用（還沒有資料表）時自動建表後重試。
async function run(db, fn) {
  try { return await fn(); } catch (err) {
    if (!/no such table/i.test(String(err && err.message))) throw err;
    await db.batch(SCHEMA.map(s => db.prepare(s)));
    return fn();
  }
}
async function boards(db) {
  const q = b => db.prepare('SELECT name,key,score,motion FROM pinky_scores WHERE board=? ORDER BY score DESC, updated_at ASC LIMIT ?').bind(b, LIMIT[b]);
  const [a, m] = await run(db, () => db.batch([q('all'), q('motion')]));
  const rows = r => r.results.map(x => ({ name: x.name, key: x.key, score: x.score, motion: x.motion === 1 }));
  return { ok: true, all: rows(a), motion: rows(m) };
}

export async function onRequestGet({ request, env, waitUntil }) {
  if (!env.PINKY_DB) return json({ ok: false, error: '尚未設定 D1（PINKY_DB）' }, 500);
  const hit = await caches.default.match(cacheKey(request));
  if (hit) return hit;
  const res = json(await boards(env.PINKY_DB), 200, { 'cache-control': 'public, max-age=10' });
  waitUntil(caches.default.put(cacheKey(request), res.clone()));
  return res;
}

export async function onRequestPost({ request, env, waitUntil }) {
  const db = env.PINKY_DB;
  if (!db) return json({ ok: false, error: '尚未設定 D1（PINKY_DB）' }, 500);
  let p; try { p = await request.json(); } catch (_) { return json({ ok: false, error: '格式錯誤' }, 400); }
  const done = async (extra = {}) => {
    waitUntil(caches.default.delete(cacheKey(request)));
    return json(Object.assign(await boards(db), extra));
  };
  const now = Date.now();

  if (!p.action) {
    const score = Math.floor(Number(p.score));
    if (!Number.isFinite(score) || score < 1 || score > MAX_SCORE || F.check(p.name)) return json({ ok: false, error: '參數錯誤' }, 400);
    const { name, key } = F.clean(p.name), owner = String(p.owner || '').slice(0, 40), motion = p.motion === true ? 1 : 0;
    const st = [db.prepare(UPSERT).bind('all', key, name, owner, score, motion, now)];
    if (motion) st.push(db.prepare(UPSERT).bind('motion', key, name, owner, score, 1, now));
    await run(db, () => db.batch(st));
    return done();
  }

  // 超級用戶：用呼叫者自己的 LF 登入憑證查 Firestore。firestore.rules 只允許 isSuper()
  // 列出超過 10 筆的 pinky_jump_scores，所以超級用戶名單仍只在規則裡維護一份。
  const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  const auth = { 'content-type': 'application/json', Authorization: 'Bearer ' + token };
  const isSuper = token && await fetch(`${FS}:runQuery`, { method: 'POST', headers: auth,
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'pinky_jump_scores' }], limit: 11 } }) }).then(r => r.ok).catch(() => false);
  if (!isSuper) return json({ ok: false, error: '沒有權限' }, 403);

  if (p.action === 'delete') {
    if (!LIMIT[p.board]) return json({ ok: false, error: '參數錯誤' }, 400);
    await run(db, () => db.prepare('DELETE FROM pinky_scores WHERE board=? AND key=?').bind(p.board, String(p.key || '')).run());
    return done();
  }
  if (p.action === 'rename') {
    // 兩個榜都改名；新名字已存在時保留較高分。
    if (F.check(p.name)) return json({ ok: false, error: '這個名字不能使用' }, 400);
    const { name, key } = F.clean(p.name), from = String(p.key || '');
    const get = (b, k) => db.prepare('SELECT score,motion FROM pinky_scores WHERE board=? AND key=?').bind(b, k).first();
    const st = [];
    for (const b of ['all', 'motion']) {
      const old = await run(db, () => get(b, from));
      if (!old) continue;
      const target = key === from ? null : await get(b, key);
      const keep = target && target.score >= old.score;
      st.push(db.prepare('INSERT OR REPLACE INTO pinky_scores (board,key,name,owner,score,motion,updated_at) VALUES (?,?,?,?,?,?,?)')
        .bind(b, key, name, 'super', keep ? target.score : old.score, keep ? target.motion : old.motion, now));
      if (key !== from) st.push(db.prepare('DELETE FROM pinky_scores WHERE board=? AND key=?').bind(b, from));
    }
    if (st.length) await db.batch(st);
    return done();
  }
  if (p.action === 'import') {
    // 一次性：把 Firestore 舊榜搬進 D1（重複執行沒關係，分數取較高者）。
    const fv = v => !v ? undefined : 'stringValue' in v ? v.stringValue : 'booleanValue' in v ? v.booleanValue
      : 'integerValue' in v ? Number(v.integerValue) : 'doubleValue' in v ? Number(v.doubleValue)
      : 'timestampValue' in v ? Date.parse(v.timestampValue) : null;
    let imported = 0;
    for (const [col, b, limit] of [['pinky_jump_board', 'all', 100], ['pinky_jump_motion_board', 'motion', 10]]) {
      let after = null;
      for (let page = 0; page < 500; page++) {
        const r = await fetch(`${FS}:runQuery`, { method: 'POST', headers: auth, body: JSON.stringify({ structuredQuery: {
          from: [{ collectionId: col }], orderBy: [{ field: { fieldPath: '__name__' } }], limit,
          ...(after ? { startAt: { values: [{ referenceValue: after }], before: false } } : {}) } }) });
        if (!r.ok) return json({ ok: false, error: '讀取 Firestore 失敗 ' + r.status }, 502);
        const docs = (await r.json()).filter(x => x.document).map(x => x.document);
        const st = [];
        for (const d of docs) {
          const f = Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, fv(v)]));
          const score = Math.floor(Number(f.score));
          if (!f.key || !Number.isFinite(score) || score < 1) continue;
          st.push(db.prepare(UPSERT).bind(b, String(f.key).slice(0, 40), String(f.name || f.key).slice(0, 12),
            String(f.owner || '').slice(0, 40), Math.min(score, MAX_SCORE), b === 'motion' || f.motion === true ? 1 : 0, Number(f.updatedAt) || now));
        }
        if (st.length) { await run(db, () => db.batch(st)); imported += st.length; }
        if (docs.length < limit) break;
        after = docs[docs.length - 1].name;
      }
    }
    return done({ imported });
  }
  return json({ ok: false, error: '參數錯誤' }, 400);
}
