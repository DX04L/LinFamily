/* 圈詞練習的雲端同步：每個帳號一份文件 school_ciquan/{email}，每課一格 lessons.<課別> = {at, st}。
 * 規則：最後寫入勝出（at 較新的為準）；沒登入或雲端失敗時照舊只用本機；進頁面讀 1 次，變動後 30 秒合併寫 1 次，離開頁面補寫。
 * 紀錄內含每個詞的答錯／提示次數（session.words），之後模擬考會讀它，錯得多的圈詞多出（Education Engine 第12節）。 */
(function (factory) { const api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; else window.CiquanSync = api; })(function () {
  'use strict';
  const DELAY = 30000, WAIT = 6000;
  // 本機 st 與雲端紀錄誰為準：'cloud'｜'local'｜'none'
  function choose(local, cloud) {
    const la = (local && local.items && local.items.length && local.at) || 0, ca = (cloud && cloud.at) || 0;
    if (ca > la) return 'cloud';
    if (la > ca) return 'local';
    return 'none';
  }
  function create({ lessonId, auth = (typeof window !== 'undefined' ? window.SchoolAuth : null), now = Date.now, setTimer = setTimeout, clearTimer = clearTimeout }) {
    let dirty = null, timer = null, ready = null;
    const connect = () => ready || (ready = !auth || !auth.ready ? Promise.resolve(null)
      : Promise.race([auth.ready, new Promise(r => setTimeout(() => r(null), WAIT))]).then(u => (u && u.email && auth.db ? { db: auth.db, email: u.email } : null)).catch(() => null));
    const ref = c => c.db.collection('school_ciquan').doc(c.email);
    async function pull() {
      const c = await connect(); if (!c) return null;
      try { const d = await ref(c).get(); const rec = d.exists && d.data().lessons && d.data().lessons[lessonId]; if (!rec || !rec.st) return null; return { at: rec.at || 0, st: JSON.parse(rec.st) }; } catch (e) { return null; }
    }
    async function flush() {
      clearTimer(timer); timer = null; if (!dirty) return false;
      const c = await connect(); if (!c) return false;
      const st = dirty; dirty = null;
      try { await ref(c).set({ lessons: { [lessonId]: { at: st.at || now(), st: JSON.stringify(st) } }, updatedAt: new Date() }, { merge: true }); return true; } catch (e) { dirty = dirty || st; return false; }
    }
    function push(st) { dirty = st; if (!timer) timer = setTimer(flush, DELAY); }
    if (typeof document !== 'undefined') { document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); }); window.addEventListener('pagehide', () => { flush(); }); }
    return { pull, push, flush };
  }
  return { choose, create };
});
