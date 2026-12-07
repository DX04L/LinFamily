/* 圈詞練習（獨立於星星／愛心之外的 bonus）。
 * 流程：輸入圈詞 → 出題（課文內建的詞用課文資料；其他詞請 AI 一次出好）→ 孩子把答案寫在紙上 →
 * 按「看答案」自己對照 → 對了打勾、錯了稍後再出 → 全部打勾為止。沒看提示寫對才打勾（打勾的詞不再出）；看提示或寫錯的詞會再出；一次就寫對且沒看提示另得 1 分。不影響星星愛心。
 * 提示三層：①詞義 ②線索（課文詞＝注音；AI 詞＝AI 線索）③字數與第一個字（仍不給完整答案）。 */
(function (factory) { const api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; else window.LearnCiquan = api; })(function () {
  'use strict';
  const MAX = 30, CJK = /[㐀-鿿]+/g;
  const plain = s => String(s ?? '').replace(/\{\d\}/g, '');
  const mix = (a, r = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // 輸入（打字或語音）→ 詞語陣列：頓號、逗號、空白、換行都可分隔；只留中文字，去重，最多 30 個
  function parseWords(text) {
    const parts = String(text ?? '').split(/[\s、，,；;。．.\/|]+/), out = [];
    for (const p of parts) { const m = p.match(CJK); const w = m ? m.join('') : ''; if (w && w.length <= 8 && !out.includes(w)) out.push(w); }
    return out.slice(0, MAX);
  }
  // 課文內建圈詞 → 題目（已校對，不必問 AI）
  function fromLesson(c) { return { w: plain(c.w), sent: c.sent, mean: c.mean, h2: '注音：' + (c.zy || []).join(' '), src: 'lesson' }; }
  // 家長用自己的 AI：產生提示詞、檢查貼回的結果（外部文字一律當不可信：只收固定欄位、限制長度、擋洩漏答案）
  function buildPrompt(words) {
    return `你是台灣國小三年級的國語老師，請幫小朋友出「圈詞」填空練習。小朋友會把答案寫在紙上，所以題目要讓他能想出那個詞。\n\n請為下面每個詞各出一題，只輸出 JSON 陣列，不要加任何說明，也不要用 Markdown 程式碼框。格式：\n[{"w":"詞語（照原樣）","sent":"一個適合三年級、生活化的短句，詞語的位置換成 [] （恰好一個 []，句中不可再出現該詞）","mean":"用小朋友聽得懂的話解釋詞義，不可含該詞本身","h2":"第二層線索：近義詞、情境，或這個詞某個字的部首或結構，但不可直接說出整個詞"}]\n\n規則：繁體中文（台灣用語）；每個詞一題、順序照清單；不要有個資或不適合兒童的內容。\n\n詞語清單：${words.join('、')}`;
  }
  function validateItems(words, raw) {
    let txt = String(raw ?? '').trim().replace(/^```[a-z]*\s*|```\s*$/gi, '').trim();
    const i = Math.min(...['[', '{'].map(c => { const k = txt.indexOf(c); return k < 0 ? 1e9 : k; })), j = Math.max(txt.lastIndexOf(']'), txt.lastIndexOf('}'));
    if (i === 1e9 || j < i) return { items: [], problems: [], parseError: '看不到 JSON。請確認貼的是 AI 回的整段內容，格式是以 [ 開頭的清單。' };
    let data; try { data = JSON.parse(txt.slice(i, j + 1)); } catch (e) { return { items: [], problems: [], parseError: 'JSON 格式有錯（可能被截斷或多了文字）。請請 AI 再輸出一次，並說「只輸出 JSON」。' }; }
    const arr = Array.isArray(data) ? data : Array.isArray(data && data.items) ? data.items : null;
    if (!arr) return { items: [], problems: [], parseError: '格式不對：需要一個題目清單。' };
    const items = [], problems = [];
    for (const w of words) {
      const it = arr.find(x => x && x.w === w);
      if (!it) { problems.push({ w, why: 'AI 沒有出這個詞的題' }); continue; }
      const sent = String(it.sent ?? '').trim().slice(0, 80), mean = String(it.mean ?? '').trim().slice(0, 80), h2 = String(it.h2 ?? '').trim().slice(0, 80);
      if ((sent.match(/\[\]/g) || []).length !== 1) { problems.push({ w, why: '句子要剛好有一個 []' }); continue; }
      if (sent.replace('[]', '').includes(w)) { problems.push({ w, why: '句子裡直接寫出了答案' }); continue; }
      if (!mean || !h2) { problems.push({ w, why: '缺少解釋或線索' }); continue; }
      const mask = t => t.split(w).join('○'.repeat(w.length));
      items.push({ w, sent, mean: mask(mean), h2: mask(h2), src: 'self' });
    }
    return { items, problems, parseError: '' };
  }
  function hint3(w) { return `一共 ${w.length} 個字，第一個字是「${w[0]}」。`; }
  function hintsOf(it) { return [`意思：${it.mean}`, it.h2, hint3(it.w)]; }
  // 一輪的狀態：queue 是待答順序；錯的稍後再出（隔 3 題），全部 done 才結束
  // 規則：
  //  ✓ 打勾（這個詞不再出）＝這次沒看提示就寫對。看了提示（含聽語音）即使寫對也不打勾，等一下會再出；寫錯也會再出。
  //  +1 分＝一次就寫對、沒看提示（沒寫錯過）。分數只用來看「連續得分」，打勾才決定何時結束。
  function newSession(items, rnd = Math.random) { return { queue: mix(items.map(i => i.w), rnd), done: [], missed: [], helped: [], score: 0, streak: 0, best: 0, tries: 0, hint: 0, shown: false, last: null }; }
  function answer(s, ok) {
    const w = s.queue.shift(), usedHint = s.hint > 0, wasMissed = s.missed.includes(w), ticked = ok && !usedHint, scored = ticked && !wasMissed && !s.helped.includes(w);
    s.tries++; s.hint = 0; s.shown = false;
    if (ticked) { s.done.push(w); if (scored) { s.score++; s.streak++; s.best = Math.max(s.best, s.streak); } else s.streak = 0; }
    else {
      if (!ok && !wasMissed) s.missed.push(w);
      if (ok && usedHint && !s.helped.includes(w)) s.helped.push(w);
      s.queue.splice(Math.min(s.queue.length, 3), 0, w); s.streak = 0;
    }
    s.last = { ok, ticked, scored, usedHint, wasMissed };
    return s;
  }
  function feedback(r) {
    if (!r) return '';
    if (!r.ok) return '這題先放一邊，等一下會再出一次。';
    if (r.usedHint) return '答對囉！這題有看提示，所以還不能打勾，等一下會再出現，下次試試不要看提示喔。';
    if (r.scored) return '答對囉！+1 分，打勾 🎉';
    return '答對囉！打勾了（這題之前寫錯或看過提示，不加分）。';
  }
  const finished = s => s.queue.length === 0;

  function mount(ctx) {
    const { L, app, head, zy, esc, toast, TTS } = ctx, key = 'linfamily_learn_3gd_ciquan_v1_' + L.id;
    let st = { text: '', items: [], session: null, bestEver: 0, ai: { date: '', n: 0 } };
    try { const r = JSON.parse(localStorage.getItem(key)); if (r && Array.isArray(r.items)) st = { ...st, ...r }; } catch (e) {}
    const save = () => { try { localStorage.setItem(key, JSON.stringify(st)); } catch (e) { toast('本機儲存失敗，請先不要關閉頁面。'); } };
    const back = () => { location.hash = '#/' + L.id; };
    const setHead = t => { head(t, true); const b = document.querySelector('#setBtn'); if (b) b.hidden = true; };
    const item = w => st.items.find(i => i.w === w);
    const blank = it => zy(it.sent).replace('[]', '<span class="ci-blank cq-blank">' + '＿'.repeat(Math.max(2, it.w.length)) + '</span>');
    const fill = it => zy(it.sent).replace('[]', '<b class="cq-fill">' + esc(it.w) + '</b>');
    const css = '.cq-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.cq-chip{min-width:34px;height:34px;border-radius:17px;display:inline-flex;align-items:center;justify-content:center;border:2px solid var(--main);font-weight:700;font-size:14px}.cq-chip.on{background:var(--main);color:#fff}html.dark .cq-chip.on{color:#111}.cq-sent{font-size:26px;line-height:2.2;margin:6px 0}.cq-fill{color:var(--ok,#2e7d32);border-bottom:3px solid currentColor}.cq-bar{display:flex;gap:14px;flex-wrap:wrap;font-weight:700}.cq-row{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}.cq-row .btn{flex:1;min-width:140px}.cq-ta{width:100%;min-height:120px;font-size:18px;padding:10px;border-radius:12px;border:2px solid var(--main);box-sizing:border-box;background:transparent;color:inherit}.cq-hint{margin:8px 0;padding:10px 12px;border-radius:12px;background:rgba(244,180,0,.18)}';
    if (!document.getElementById('cqStyle')) { const s = document.createElement('style'); s.id = 'cqStyle'; s.textContent = css; document.head.appendChild(s); }

    async function generate(words) {
      const date = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });
      if (st.ai.date !== date) st.ai = { date, n: 0 };
      if (st.ai.n >= 10) throw new Error('今天 AI 出題次數用完了，明天再試，或只用課文內建的詞。');
      const user = window.firebase && window.firebase.auth().currentUser;
      if (!user) throw new Error('AI 出題需要登入。');
      st.ai.n++; save();
      const token = await user.getIdToken(), prefix = /^\/lf(\/|$)/.test(location.pathname) ? '/lf' : '';
      const r = await fetch(prefix + '/api/learn-ciquan', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ lesson: L.id, words }), signal: AbortSignal.timeout ? AbortSignal.timeout(30000) : undefined });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) {
        const why = { quota: 'AI 的用量額度用完了（Gemini 回 429）。', key: 'AI 金鑰有問題或沒有權限（Gemini 回 400/401/403）。', model: 'AI 模型名稱不存在（Gemini 回 404）。', timeout: 'AI 回應太久，逾時了，少放幾個詞再試。', bad_output: 'AI 回的題目格式不對或洩漏答案，被擋掉了，再按一次出題。', service: 'AI 服務暫時出錯，稍後再試。' }[j.why];
        throw new Error(r.status === 503 ? 'AI 還沒設定好（Cloudflare 缺 GEMINI_API_KEY）。' : r.status === 403 || r.status === 401 ? '登入驗證沒過（不在使用名單，或登入過期，請重新登入）。' : r.status === 429 ? '操作太頻繁，請稍後再試。' : why || 'AI 暫時無法出題，稍後再試。');
      }
      return j.items.map(i => ({ ...i, src: 'ai' }));
    }

    let bankP = null;
    const loadBank = () => bankP || (bankP = fetch('lessons/ciquan-bank.json?v=20261207p').then(r => r.ok ? r.json() : {}).then(j => j.words || {}).catch(() => ({})));

    function setup() {
      setHead('圈詞練習');
      const lessonWords = (L.ci || []).map(c => plain(c.w)), s = st.session, going = s && !finished(s) && st.items.length;
      app.innerHTML = `<div class="hero"><p>第${L.no}課・bonus</p><h2>⭕ 圈詞練習</h2><p>不計星星、不扣愛心，只是練習</p></div>
      <div class="card"><b>1. 輸入要練習的圈詞</b><p class="muted" style="margin:6px 0">用頓號、逗號、空白或換行分開；可以打字，也可以用鍵盤的語音輸入。最多 ${MAX} 個。</p>
      <textarea id="cqText" class="cq-ta" placeholder="例如：理髮店、圍巾、近視眼">${esc(st.text)}</textarea>
      <div class="cq-row"><button class="btn ghost" id="cqLesson">📚 帶入本課圈詞（${lessonWords.length} 個）</button><button class="btn" id="cqGo">出題</button></div><p id="cqMsg" class="muted" role="status"></p></div>
      <details class="card" id="cqSelf"><summary><b>👨‍👩‍👧 家長：用自己的 AI 出題</b></summary>
        <p class="muted" style="margin:8px 0">站上的 AI 出不了題時，可以用你自己的 AI（ChatGPT、Gemini、Claude 都可以）。題目只存在這台裝置。</p>
        <ol style="margin:0 0 8px;padding-left:22px"><li>先在上面輸入圈詞。</li><li><button class="btn ghost" id="cqCopy" style="min-height:40px;padding:6px 14px">📋 複製提示詞</button></li><li>到你的 AI 貼上提示詞，等它回答。</li><li>把 AI 回的整段貼在下面。</li></ol>
        <textarea id="cqPaste" class="cq-ta" placeholder="貼上 AI 回的內容（以 [ 開頭的清單）"></textarea>
        <div class="cq-row"><button class="btn" id="cqCheck">檢查並開始</button></div><p id="cqSelfMsg" class="muted" role="status"></p></details>
      ${going ? `<div class="card"><b>上次練習還沒完成</b><p>已打勾 ${s.done.length} / ${st.items.length}，得分 ${s.score}。</p><div class="cq-row"><button class="btn" id="cqResume">繼續練習</button></div></div>` : ''}
      ${st.bestEver ? `<p class="muted">歷史最高連續得分：${st.bestEver} 個</p>` : ''}`;
      const ta = app.querySelector('#cqText'), msg = app.querySelector('#cqMsg');
      app.querySelector('#cqLesson').onclick = () => { ta.value = lessonWords.join('、'); };
      if (going) app.querySelector('#cqResume').onclick = practice;
      const selfMsg = app.querySelector('#cqSelfMsg');
      app.querySelector('#cqCopy').onclick = async () => {
        const words = parseWords(ta.value); st.text = ta.value; if (!words.length) { selfMsg.textContent = '先在上面輸入至少一個詞。'; return; }
        const txt = buildPrompt(words);
        try { await navigator.clipboard.writeText(txt); selfMsg.textContent = '已複製！到你的 AI 貼上。'; }
        catch (e) { const t = document.createElement('textarea'); t.value = txt; t.className = 'cq-ta'; selfMsg.textContent = '瀏覽器不讓我自動複製，請長按下面的文字全選後複製：'; selfMsg.after(t); t.select(); }
      };
      app.querySelector('#cqCheck').onclick = () => {
        const words = parseWords(ta.value); st.text = ta.value; if (!words.length) { selfMsg.textContent = '先在上面輸入圈詞，再貼 AI 的回答。'; return; }
        const r = validateItems(words, app.querySelector('#cqPaste').value);
        if (r.parseError) { selfMsg.textContent = r.parseError; return; }
        if (!r.items.length) { selfMsg.textContent = '沒有任何題目可用：' + r.problems.map(x => `「${x.w}」${x.why}`).join('；'); return; }
        st.items = words.map(w => r.items.find(i => i.w === w)).filter(Boolean); st.session = newSession(st.items); save();
        if (r.problems.length) toast('這幾個詞不能用，已略過：' + r.problems.map(x => `${x.w}（${x.why}）`).join('、'));
        practice();
      };
      app.querySelector('#cqGo').onclick = async e => {
        const words = parseWords(ta.value); st.text = ta.value;
        if (!words.length) { msg.textContent = '先輸入至少一個詞。'; return; }
        const items = [], need = [], bank = await loadBank();
        for (const w of words) { const c = (L.ci || []).find(x => plain(x.w) === w), old = item(w), b = bank[w]; if (c) items.push(fromLesson(c)); else if (b) items.push({ w, sent: b.sent, mean: b.mean, h2: b.h2, src: 'bank' }); else if (old && (old.src === 'ai' || old.src === 'self')) items.push(old); else need.push(w); }
        e.target.disabled = true; msg.textContent = need.length ? 'AI 正在出題，約 5～15 秒…' : '';
        let miss = [];
        if (need.length) { try { const got = await generate(need); items.push(...got); miss = need.filter(w => !got.some(g => g.w === w)); } catch (err) { msg.textContent = err.message; e.target.disabled = false; save(); return; } }
        e.target.disabled = false;
        st.items = words.map(w => items.find(i => i.w === w)).filter(Boolean);
        if (!st.items.length) { msg.textContent = '這些詞 AI 沒有出成題，換個詞或稍後再試。'; save(); return; }
        st.session = newSession(st.items); save();
        if (miss.length) toast('這幾個詞沒出成題，已略過：' + miss.join('、'));
        practice();
      };
    }

    function practice() {
      const s = st.session; if (!s) return setup();
      if (finished(s)) return done();
      setHead('圈詞練習');
      const it = item(s.queue[0]); if (!it) { s.queue.shift(); save(); return practice(); }
      const hs = hintsOf(it), shown = s.hint;
      app.innerHTML = `<div class="card"><div class="cq-bar"><span>已打勾 ${s.done.length} / ${st.items.length}</span><span>連續得分 ${s.streak}</span><span>最高 ${s.best}</span></div>
      <div class="cq-chips" aria-label="進度">${st.items.map((x, i) => `<span class="cq-chip ${s.done.includes(x.w) ? 'on' : ''}">${s.done.includes(x.w) ? '✓' : i + 1}</span>`).join('')}</div></div>
      ${s.last && !s.shown ? `<div class="cq-hint" role="status">${esc(feedback(s.last))}</div>` : ''}
      <div class="card"><p class="muted">請把答案寫在紙上，不用打字。</p><p class="cq-sent zy">${s.shown ? fill(it) : blank(it)}</p>
      ${s.shown ? `<p class="cq-hint zy">${zy('意思：' + it.mean)}</p>` : hs.slice(0, shown).map(h => `<p class="cq-hint zy">${zy(h)}</p>`).join('')}
      ${!s.shown && shown >= 2 ? '<div class="cq-row"><button class="btn ghost" id="cqSay">🔊 聽這個詞怎麼唸</button></div>' : ''}
      <div class="cq-row">${s.shown ? '<button class="btn" id="cqOk">✔ 我寫對了</button><button class="btn ghost" id="cqNo">✘ 寫錯了，等一下再出</button>' : `<button class="btn ghost" id="cqHint" ${shown >= 3 ? 'disabled' : ''}>💡 給我提示（${shown}/3）</button><button class="btn" id="cqShow">我寫好了，看答案</button>`}</div></div>
      <div class="cq-row"><button class="btn ghost" id="cqExit">先離開（進度會保留）</button></div>`;
      const $ = q => app.querySelector(q);
      if (s.shown) { $('#cqOk').onclick = () => { answer(s, true); st.bestEver = Math.max(st.bestEver, s.best); save(); practice(); }; $('#cqNo').onclick = () => { answer(s, false); save(); practice(); }; }
      else { if ($('#cqSay')) $('#cqSay').onclick = () => { if (TTS && TTS.say) TTS.say(it.w, { rate: .8 }); else toast('這台裝置沒有語音。'); };
        $('#cqHint').onclick = () => { s.last = null; s.hint = Math.min(3, s.hint + 1); save(); practice(); }; $('#cqShow').onclick = () => { s.last = null; s.shown = true; save(); practice(); }; }
      $('#cqExit').onclick = () => { save(); setup(); };
    }

    function done() {
      const s = st.session; setHead('圈詞練習');
      app.innerHTML = `<div class="hero"><h2>🎉 全部打勾了！</h2><p>${st.items.length} 個圈詞都答對</p></div><div class="card"><p class="cq-hint" role="status">${esc(feedback(s.last))}</p><p>得分 <b>${s.score}</b> / ${st.items.length}（一次就寫對、沒看提示才計分）。最高連續得分 <b>${s.best}</b> 個，共練習 ${s.tries} 題次。</p><p class="muted">歷史最高連續得分：${st.bestEver} 個</p><div class="cq-row"><button class="btn" id="cqAgain">再練一次</button><button class="btn ghost" id="cqSet">換一批詞</button><button class="btn ghost" id="cqBack">回本課</button></div></div>`;
      app.querySelector('#cqAgain').onclick = () => { st.session = newSession(st.items); save(); practice(); };
      app.querySelector('#cqSet').onclick = () => { st.session = null; save(); setup(); };
      app.querySelector('#cqBack').onclick = back;
    }
    setup();
  }
  return { parseWords, buildPrompt, validateItems, fromLesson, hintsOf, hint3, newSession, answer, feedback, finished, mount };
});
