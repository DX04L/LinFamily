// Google sign-in and Firestore storage. Each account has its own record.
// The three owner accounts are one person, so they share users/darren (DEV-GUIDE, Owner aliases).
// Documents: main, m-YYYY-MM, c-<report id> and reserved c-vx-visit-index / c-vx-med-index. Each uses a transaction revision.
const CDN = 'https://www.gstatic.com/firebasejs/10.8.0/';
const PART = 850000;
export const recordOf = (uid, owner) => owner ? 'darren' : uid;
export const MAX_FILE = 10e6;
export class Conflict extends Error {}
export const PARTS = ['coach', 'goals', 'boards', 'undo', 'chats', 'events', 'consent', 'scale', 'devices', 'measurements'];

function script(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.onload = resolve; s.onerror = () => reject(Error('載入服務失敗，請確認網路連線。'));
    document.head.append(s);
  });
}
// Always this window's SDK. Plain objects from an iframe are rejected by a parent window's Firestore.
export async function firebaseHere(withStore = false) {
  if (!window.firebase) await script(CDN + 'firebase-app-compat.js');
  if (!window.firebase.auth) await script(CDN + 'firebase-auth-compat.js');
  if (withStore && !window.firebase.firestore) await script(CDN + 'firebase-firestore-compat.js');
  if (!window.firebase.apps.length) window.firebase.initializeApp(lfFirebaseConfig);
  return window.firebase;
}
export async function signIn() {
  const fb = window.firebase; // loaded beforehand so the click can open the popup directly
  const provider = new fb.auth.GoogleAuthProvider();
  provider.setCustomParameters({prompt: 'select_account'});
  await fb.auth().signInWithPopup(provider);
}

// Pure split and join between the app's single object and its documents.
export function split(data) {
  const docs = {main: Object.fromEntries(PARTS.filter(k => data[k] !== undefined).map(k => [k, data[k]]))};
  for (const [date, day] of Object.entries(data.days)) (docs['m-' + date.slice(0, 7)] ??= {days: {}}).days[date] = day;
  for (const [id, report] of Object.entries(data.checkups || {})) if(id!=='vx-visit-index'&&id!=='vx-med-index') docs['c-' + id] = report;
  // Reserved compatible document ID under existing owner-only health rules. Older clients ignore it as a non-report, so their main writes cannot erase visits.
  if(Array.isArray(data.visits)&&data.visits.length) docs['c-vx-visit-index']={visits:data.visits};
  if(Array.isArray(data.medications)&&data.medications.length) docs['c-vx-med-index']={medications:data.medications};
  return docs;
}
export function join(docs) {
  const data = {coach: {}, ...docs.main, days: {}, checkups: {}};
  for (const [id, body] of Object.entries(docs)) {
    if (id.startsWith('m-')) Object.assign(data.days, body.days);
    if (id==='c-vx-visit-index') data.visits=body?.visits;
    else if (id==='c-vx-med-index') data.medications=body?.medications;
    else if (id.startsWith('c-')) data.checkups[id.slice(2)] = body;
  }
  return data;
}
const canon = value => JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v);
export function changes(before, after) {
  const a = split(before), b = split(after), out = {};
  for (const id of Object.keys(b)) if (canon(a[id]) !== canon(b[id])) out[id] = JSON.parse(JSON.stringify(b[id]));
  for (const id of Object.keys(a)) if (!(id in b)) out[id] = id.startsWith('m-') ? {days: {}} : null;
  return out;
}
export function explain(error) {
  if (error?.code === 'permission-denied') return '資料庫尚未開放 Vital-X，請先發布 Firestore 規則。目前沒有儲存。';
  if (['unavailable', 'deadline-exceeded', 'failed-precondition'].includes(error?.code)) return '連不上資料庫，這次沒有儲存。請確認網路後重試。';
  if (error?.code === 'resource-exhausted') return '資料庫今日額度已用完，這次沒有儲存。';
  return error?.message || '資料庫暫時無法使用。';
}

export function createCloud(getDb) {
  let revs = {}, db, record = '';
  const col = name => { if (!record) throw Error('請先登入。'); return db.collection('users').doc(record).collection(name); };
  const stamp = () => window.firebase.firestore.FieldValue.serverTimestamp();
  const photos = () => col('health_photos'), files = () => col('health_files');
  async function open() { db ??= await getDb(); }
  return {
    // Set once after sign-in. Switching accounts reloads the page.
    use(id) { record = id; revs = {}; },
    async load() {
      await open();
      const snap = await col('health').get({source: 'server'}), docs = {};
      revs = {};
      snap.forEach(d => { const v = d.data(); revs[d.id] = v.rev; docs[d.id] = v.body; });
      return {data: join(docs), empty: snap.empty};
    },
    async save(before, after) {
      const todo = Object.entries(changes(before, after));
      if (!todo.length) return;
      await open();
      const next = {};
      await db.runTransaction(async tx => {
        const refs = todo.map(([id]) => col('health').doc(id));
        const snaps = [];
        for (const ref of refs) snaps.push(await tx.get(ref));
        snaps.forEach((s, i) => { if ((s.exists ? s.data().rev : 0) !== (revs[todo[i][0]] || 0)) throw new Conflict('資料已在其他裝置更新。'); });
        todo.forEach(([id, body], i) => {
          if (body === null) { tx.delete(refs[i]); next[id] = 0; return; }
          next[id] = (revs[id] || 0) + 1;
          tx.set(refs[i], {v: 1, rev: next[id], body, updatedAt: stamp()});
        });
      });
      Object.assign(revs, next);
    },
    async photos(limit = 24) {
      await open();
      const snap = await photos().orderBy('date', 'desc').limit(limit).get(), out = [];
      snap.forEach(d => out.push({...d.data(), id: d.id}));
      return out;
    },
    // Original checkup files. Each upload gets its own key, so a failed upload never damages a stored file.
    async addFile(file) {
      if (file.size > MAX_FILE) throw Error('原始檔請控制在 10 MB 以內。');
      await open();
      const bytes = new Uint8Array(await file.arrayBuffer()), key = 'f-' + crypto.randomUUID(), parts = Math.ceil(bytes.length / PART);
      try {
        for (let n = 0; n < parts; n++) await files().doc(key + '_' + n).set({report: key, n, createdAt: stamp(),
          data: window.firebase.firestore.Blob.fromUint8Array(bytes.slice(n * PART, (n + 1) * PART))});
      } catch (error) { await this.removeFile({key, parts}).catch(() => {}); throw error; }
      return {key, parts, size: bytes.length, name: file.name.slice(0, 80), mime: file.type};
    },
    async getFile({key, parts, size, mime}) {
      await open();
      const got = await Promise.all(Array.from({length: parts}, (_, n) => files().doc(key + '_' + n).get()));
      if (got.some(d => !d.exists)) throw Error('原始檔不完整，請重新上傳。');
      const blob = new Blob(got.map(d => d.data().data.toUint8Array()), {type: mime});
      if (blob.size !== size) throw Error('原始檔不完整，請重新上傳。');
      return blob;
    },
    async removeFile({key, parts}) { await open(); for (let n = 0; n < parts; n++) await files().doc(key + '_' + n).delete(); },
    async addPhoto(photo) { await open(); return (await photos().add({...photo, createdAt: stamp()})).id; },
    async removePhoto(id) { await open(); await photos().doc(id).delete(); }
  };
}
export async function defaultDb() {
  const fb = await firebaseHere(true), auth = fb.auth();
  if (!auth.currentUser) await new Promise(resolve => { const off = auth.onAuthStateChanged(() => { off(); resolve(); }, resolve); });
  if (!auth.currentUser) throw Error('請先用 Google 登入。');
  return fb.firestore();
}
