/* 圈詞練習（獨立於星星／愛心之外的 bonus）。
 * 流程：輸入圈詞 → 出題（課文內建的詞用課文資料；其他詞請 AI 一次出好）→ 孩子把答案寫在紙上 →
 * 按「看答案」自己對照 → 沒看提示一次寫對＝連勝 +1；看提示或寫錯＝連勝歸零，繼續下一題。沒有「完成」，持續出題；目標連勝＝詞數。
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
  function fromLesson(c) { return { w: plain(c.w), sent: c.sent, mean: c.mean, h2: '注音：' + (c.zy || []).join(' '), zy: (c.zy || []).join(' '), src: 'lesson' }; }
  // 家長用自己的 AI：產生提示詞、檢查貼回的結果（外部文字一律當不可信：只收固定欄位、限制長度、擋洩漏答案）
  function buildPrompt(words) {
    return `你是台灣國小三年級的國語老師，請幫小朋友出「圈詞」填空練習。小朋友會把答案寫在紙上，所以題目要讓他能想出那個詞。\n\n請為下面每個詞各出一題，只輸出 JSON 陣列，不要加任何說明，也不要用 Markdown 程式碼框。格式：\n[{"w":"詞語（照原樣）","sent":"一個適合三年級、生活化的短句，詞語的位置換成 [] （恰好一個 []，句中不可再出現該詞）","mean":"用小朋友聽得懂的話解釋詞義，不可含該詞本身","h2":"第二層線索：近義詞、情境，或這個詞某個字的部首或結構，但不可直接說出整個詞","zy":"這個詞每個字的注音符號，字與字之間空一格，輕聲用 ˙ 放在前面，例如 ㄧ ㄕㄥ"}]\n\n規則：繁體中文（台灣用語）；每個詞一題、順序照清單；不要有個資或不適合兒童的內容。\n\n詞語清單：${words.join('、')}`;
  }
  // 注音只收注音符號、聲調與空格（外部文字不可信）
  const cleanZy = z => { const t = String(z ?? '').trim().replace(/\s+/g, ' ').slice(0, 60); return /^[ㄅ-ㄩ˙ˊˇˋˉ ]+$/.test(t) ? t : ''; };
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
      const zy = cleanZy(it.zy), sent = String(it.sent ?? '').trim().slice(0, 80), mean = String(it.mean ?? '').trim().slice(0, 80), h2 = String(it.h2 ?? '').trim().slice(0, 80);
      if ((sent.match(/\[\]/g) || []).length !== 1) { problems.push({ w, why: '句子要剛好有一個 []' }); continue; }
      if (sent.replace('[]', '').includes(w)) { problems.push({ w, why: '句子裡直接寫出了答案' }); continue; }
      if (!mean || !h2) { problems.push({ w, why: '缺少解釋或線索' }); continue; }
      const mask = t => t.split(w).join('○'.repeat(w.length));
      items.push({ w, sent, mean: mask(mean), h2: mask(h2), ...(zy ? { zy } : {}), src: 'self' });
    }
    return { items, problems, parseError: '' };
  }
  // 「某個字不會寫」的三層提示：①唸法 ②部首與筆畫 ③別的詞／容易混淆的字。絕不直接寫出那個字。
  function charHints(L, it, i) {
    const w = it.w, ch = w[i], n = w.length, zs = (it.zy || '').split(' ').filter(Boolean), z = zs.length === n ? zs[i] : '';
    const ent = ((L && L.chars) || []).find(c => c.c === ch), rad = (ent && ent.rad) || ((L && L.rads) || {})[ch], total = (ent && ent.total) || ((L && L.strokes) || {})[ch];
    const no = n === 1 ? '這個字' : `第 ${i + 1} 個字`;
    const h1 = z ? `${no}唸「${z}」。` : `${no}：這個詞一共 ${n} 個字，它在第 ${i + 1} 個。`;
    const bits = [rad ? `部首是「${rad}」` : '', total ? `一共 ${total} 畫` : ''].filter(Boolean);
    const h2 = bits.length ? `${no}${bits.join('，')}。` : `${no}：想想它左邊、右邊（或上面、下面）各是哪個部件，一塊一塊拼起來。`;
    const other = ((ent && ent.words) || []).filter(x => x !== w && x.includes(ch)).map(x => x.split(ch).join('＿'))[0]
      || ((L && L.ci) || []).map(c => plain(c.w)).filter(x => x !== w && x.includes(ch)).map(x => x.split(ch).join('＿'))[0] || '';
    const look = ((ent && ent.look) || []).filter(x => x !== ch);
    const h3 = [other ? `另一個有這個字的詞：「${other}」` : '', look.length ? `它不是「${look.join('」「')}」` : ''].filter(Boolean).join('；') || `${no}：先寫你覺得最像的，再對照答案。`;
    return [h1, h2, h3];
  }
  // 作答記錄：每個詞的答對／看提示才對／答錯次數與錯誤率；錯得多的排上面。紅＝錯誤率 ≥40%，黃＝錯過或用過提示，綠＝都沒錯，灰＝還沒出過
  function logRows(s, items) {
    const rows = items.map(x => {
      const t = (s && s.words && s.words[x.w]) || { seen: 0, wrong: 0, hints: 0 }, seen = t.seen || 0, wrong = t.wrong || 0, helped = Math.min(t.hc || 0, seen - wrong), right = Math.max(0, seen - wrong - helped);
      const rate = seen ? wrong / seen : 0, level = !seen ? 'new' : (wrong > 0 && rate >= 0.4) ? 'red' : (wrong > 0 || (t.hints || 0) > 0) ? 'yellow' : 'green';
      return { w: x.w, seen, right, helped, wrong, rate, hrate: seen ? (t.hints || 0) / seen : 0, level, chars: Object.entries(t.cf || {}).sort((a, b) => b[1] - a[1]) };
    });
    return rows.sort((a, b) => (b.seen > 0) - (a.seen > 0) || b.rate - a.rate || b.hrate - a.hrate || b.wrong - a.wrong || a.right - b.right);
  }
  function hint3(w) { return `一共 ${w.length} 個字，第一個字是「${w[0]}」。`; }
  function hintsOf(it) { return [`意思：${it.mean}`, it.h2, hint3(it.w)]; }
  // 一輪的狀態：queue 是待答順序；錯的稍後再出（隔 3 題），全部 done 才結束
  // 規則（Darren 2026-12-07）：沒有「完成」，只有練習和連勝紀錄；目標是連勝＝詞數（全部都會）。
  //  連勝＝連續「沒看提示、一次寫對」的題數；看提示（含聽語音）或寫錯就歸零，但繼續出下一題。
  //  排題：每個詞有「最早可再出現的回合」due。剛答完的詞往後排：
  //    沒看提示寫對 → 約隔一輪（詞數題）再出，越穩隔越久；看 1／2／3 個提示 → 隔 5／4／3 題；寫錯 → 隔 2 題，連錯 2 次以上 → 隔 1 題。
  //  到期的詞用「錯誤率＋提示用量」加權隨機抽：常錯、常要提示的更常出；沒出過的詞優先。不會連續出同一個詞。
  const GAP_HINT = { 1: 5, 2: 4, 3: 3, 4: 3 };
  function pick(s, rnd = Math.random) {
    const names = Object.keys(s.words); if (!names.length) return '';
    const others = names.length > 1 ? names.filter(w => w !== s.prev) : names;
    let c = others.filter(w => s.words[w].due <= s.turn);
    if (!c.length) c = [others.reduce((a, b) => (s.words[b].due < s.words[a].due ? b : a))];
    const wt = c.map(w => { const t = s.words[w], e = t.seen ? t.wrong / t.seen : 0, h = t.seen ? t.hints / (3 * t.seen) : 0; return 1 + 4 * e + 2 * h + Math.max(0, s.turn - t.due) * 0.2 + (t.seen ? 0 : 3); });
    let r = rnd() * wt.reduce((a, b) => a + b, 0);
    for (let k = 0; k < c.length; k++) { r -= wt[k]; if (r <= 0) return c[k]; }
    return c[c.length - 1];
  }
  function newSession(items, rnd = Math.random) {
    const words = {}; items.forEach(i => { words[i.w] = { seen: 0, wrong: 0, hints: 0, fails: 0, clean: 0, due: 0, last: '' }; });
    const s = { turn: 0, words, prev: '', cur: '', streak: 0, best: 0, tries: 0, hint: 0, hl: [], pick: false, shown: false, last: null };
    s.cur = pick(s, rnd); return s;
  }
  // 重新出題／加詞：保留原本的詞和作答紀錄，把新的加進來（改來改去、漏掉都不會洗掉紀錄）。移除的詞紀錄收進 hist，之後加回來還在。
  const blankStat = () => ({ seen: 0, wrong: 0, hints: 0, fails: 0, clean: 0, due: 0, last: '' });
  function mergeItems(st, newItems, rnd = Math.random) {
    const all = st.items.map(o => newItems.find(n => n.w === o.w) || o);
    for (const n of newItems) if (!all.some(a => a.w === n.w)) all.push(n);
    const s = st.session && st.session.words ? st.session : newSession(all, rnd); st.hist = st.hist || {};
    for (const it of all) if (!s.words[it.w]) s.words[it.w] = { ...(st.hist[it.w] || blankStat()), due: s.turn };
    st.items = all; st.session = s; if (!s.words[s.cur]) { s.cur = pick(s, rnd); s.hint = 0; s.hl = []; s.pick = false; s.shown = false; }
    return st;
  }
  function removeItem(st, w, rnd = Math.random) {
    st.hist = st.hist || {}; const s = st.session;
    if (s && s.words && s.words[w]) { st.hist[w] = s.words[w]; delete s.words[w]; }
    st.items = st.items.filter(i => i.w !== w);
    if (!st.items.length) st.session = null;
    else if (s && (s.cur === w || !s.words[s.cur])) { if (s.prev === w) s.prev = ''; s.cur = pick(s, rnd); s.hint = 0; s.hl = []; s.pick = false; s.shown = false; s.last = null; }
    return st;
  }
  function answer(s, ok, rnd = Math.random) {
    const w = s.cur, t = s.words[w], n = Object.keys(s.words).length, used = s.hint, clean = ok && used === 0;
    const prevBest = s.best, wasWeak = t.wrong > 0 || t.hints > 0;
    t.seen++; t.hints += used; t.last = clean ? 'clean' : 'help'; if (ok && used) t.hc = (t.hc || 0) + 1;
    for (const h of s.hl || []) { if (h.k === 'w') t.hw = (t.hw || 0) + 1; else { const c = w[+h.k.slice(1)]; if (c) { t.cf = t.cf || {}; t.cf[c] = (t.cf[c] || 0) + 1; } } }
    if (!ok) { t.wrong++; t.fails++; t.clean = 0; } else { t.fails = 0; t.clean = clean ? t.clean + 1 : 0; }
    const minGap = n >= 3 ? 2 : 1, maxGap = Math.max(1, n - 1);
    let gap;
    if (!ok) gap = t.fails >= 2 ? 1 : 2;
    else if (used) gap = GAP_HINT[used];
    else gap = n + Math.min(t.clean - 1, 3);
    if (!clean) gap = Math.min(gap, maxGap);
    gap = Math.max(clean ? minGap : 1, gap);
    t.due = s.turn + 1 + gap; s.turn++; s.tries++; s.prev = w; s.hint = 0; s.hl = []; s.pick = false; s.shown = false;
    if (clean) { s.streak++; s.best = Math.max(s.best, s.streak); } else s.streak = 0;
    s.last = { ok, clean, used, gap, streak: s.streak, win: clean && s.streak % n === 0, w, turn: s.turn,
      mile: clean && s.streak % 5 === 0 && s.streak % n !== 0, best: clean && s.streak >= 3 && s.streak > prevBest && prevBest > 0,
      mastered: clean && t.clean === 3, comeback: clean && wasWeak && t.clean === 1 };
    s.cur = pick(s, rnd);
    return s;
  }
  const PRAISE = ['答對囉！', '寫得好！', '沒錯！', '太棒了！', '漂亮！', '你記住了！'];
  const cheer = (n, k) => PRAISE[(n + k) % PRAISE.length];
  function feedback(r) {
    if (!r) return '';
    if (!r.ok) return '這題先放一邊，很快會再出現，下次一定可以。';
    if (r.used) return `答對囉！因為有看提示，連勝歸零；這題大約 ${r.gap} 題後會再出現，下次試試不要看提示。`;
    let m = `${cheer(r.streak, r.turn || 0)}連勝 ${r.streak} 🎉`;
    if (r.comeback) m += '　💪 這題以前會卡住，這次自己寫對了！';
    else if (r.mastered) m += '　⭐ 這個詞穩固了！';
    if (r.best) m += '　🆕 新紀錄！';
    if (r.win) m += '　🏆 全部圈詞都連勝了！';
    else if (r.mile) m += `　🔥 ${r.streak} 連勝！`;
    return m;
  }

  function mount(ctx) {
    const { L, app, head, zy, esc, toast, TTS } = ctx, key = 'linfamily_learn_3gd_ciquan_v1_' + L.id;
    let st = { text: '', items: [], session: null, bestEver: 0, ai: { date: '', n: 0 } };
    try { const r = JSON.parse(localStorage.getItem(key)); if (r && Array.isArray(r.items)) { st = { ...st, ...r }; if (st.session && !st.session.words) st.session = null; } } catch (e) {}
    const Fx = (typeof window !== 'undefined' && window.CiquanFx) || null; if (Fx) Fx.install();
    const Sync = (typeof window !== 'undefined' && window.CiquanSync) || null, sync = Sync ? Sync.create({ lessonId: L.id }) : null, at0 = st.at || 0;
    const save = () => { st.at = Date.now(); if (sync) sync.push(st); try { localStorage.setItem(key, JSON.stringify(st)); } catch (e) { toast('本機儲存失敗，請先不要關閉頁面。'); } };
    const back = () => { location.hash = '#/' + L.id; };
    // 圈詞複習：獨立的純複習單元，只在有啟用的課（目前僅 l11）顯示入口；不寫入作答紀錄
    const LR = (typeof window !== 'undefined' && window.LearnCiquanReview) || null;
    const reviewOn = !!(LR && LR.enabledFor(L.id));
    const setHead = t => { head(t, true); const b = document.querySelector('#setBtn'); if (b) b.hidden = true; };
    const item = w => st.items.find(i => i.w === w);
    const blank = it => zy(it.sent).replace('[]', '<span class="ci-blank cq-blank">' + '＿'.repeat(Math.max(2, it.w.length)) + '</span>');
    // 看答案：每個字一格九宮格，大字＋注音（有課文／題庫的讀音就照它排，多音字才不會錯；沒有就交給注音字體）
    const answerBig = it => { const zs = (it.zy || '').split(' ').filter(Boolean), own = zs.length === it.w.length;
      const cells = [...it.w].map((ch, i) => `<span class="cq-col">${own ? `<span class="cq-cz zy">${zy(zs[i])}</span>` : ''}<span class="cq-cell"><b class="${own ? '' : 'zy'}">${own ? esc(ch) : zy(ch)}</b></span></span>`).join('');
      return `<div class="cq-ans" aria-label="正確答案">${cells}</div><p class="muted">拿紙上寫的字對照，每一個字都一樣才算寫對。</p>`; };
    const logHTML = s => { const rows = logRows(s, st.items), weak = rows.filter(r => r.level === 'red' || r.level === 'yellow').map(r => r.w);
      return `<details class="card cq-log" ${s.logOpen ? 'open' : ''}><summary>📒 作答記錄　<span class="muted">${weak.length ? '要加強 ' + weak.length + ' 個' : '目前沒有要加強的詞'}</span></summary>
      ${weak.length ? `<p class="muted">最後要複習：${weak.map(esc).join('、')}</p>` : ''}
      <div class="cq-logrows">${rows.map(r => `<div class="cq-logrow ${r.level}"><b class="cq-lw zy">${zy(r.w)}</b><span class="cq-ls">${r.seen ? `沒看提示答對 ${r.right}｜看提示才對 ${r.helped}｜答錯 ${r.wrong}｜錯誤率 ${Math.round(r.rate * 100)}%` : '還沒出過'}</span>${r.chars.length ? `<span class="cq-lc">✏️ 寫不出：${r.chars.map(([c, n]) => esc(c) + '×' + n).join('、')}</span>` : ''}<i class="cq-lbar"><u style="width:${Math.round(r.rate * 100)}%"></u></i></div>`).join('')}</div>
      <p class="muted">紅＝錯誤率 40% 以上；黃＝錯過或用過提示；綠＝都沒錯。錯得多的排在上面。</p></details>`; };
    const hintHTML = t => /^注音：/.test(t) ? '注音：' + t.slice(3).split(' ').filter(Boolean).map(x => `<span class="cq-syl">${zy(x)}</span>`).join('') : zy(t);
    const fill = it => zy(it.sent).replace('[]', '<b class="cq-fill">' + esc(it.w) + '</b>');
    const css = '.cq-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.cq-chip{min-width:34px;height:34px;border-radius:17px;display:inline-flex;align-items:center;justify-content:center;border:2px solid var(--main);font-weight:700;font-size:14px}.cq-chip.on{background:var(--main);color:#fff}.cq-log summary{cursor:pointer;font-weight:700}.cq-logrows{display:flex;flex-direction:column;gap:6px;margin:8px 0}.cq-logrow{display:flex;flex-wrap:wrap;align-items:center;gap:2px 10px;padding:8px 10px 10px;border-radius:10px;border-left:6px solid #bbb;background:rgba(127,127,127,.08);position:relative}.cq-logrow.red{border-left-color:#E5484D;background:rgba(229,72,77,.12)}.cq-logrow.yellow{border-left-color:#F5B800;background:rgba(245,184,0,.14)}.cq-logrow.green{border-left-color:#30A46C}.cq-lw{font-size:24px}.cq-ls,.cq-lc{font-size:13px}.cq-lbar{position:absolute;left:0;right:0;bottom:0;height:3px;background:transparent}.cq-lbar u{display:block;height:3px;background:#E5484D}.cq-w{display:inline-flex;align-items:center;gap:4px;padding:2px 4px 2px 12px;border:2px solid var(--main);border-radius:20px;font-size:20px;line-height:1.9}.cq-x{border:0;background:transparent;min-width:36px;min-height:36px;font-size:16px;border-radius:18px}.cq-pick{display:flex;flex-direction:column;gap:6px;margin:8px 0}.cq-pick .muted{margin:0}.cq-col{display:inline-flex;flex-direction:column;align-items:center;gap:4px}.cq-cz{font-size:30px;line-height:1.5;font-weight:700}.cq-cell{width:112px;height:112px;border:2px solid var(--main);border-radius:6px;display:flex;align-items:center;justify-content:center;background:linear-gradient(to right,transparent calc(33.3% - 1px),rgba(127,127,127,.4) calc(33.3% - 1px),rgba(127,127,127,.4) calc(33.3% + 1px),transparent calc(33.3% + 1px),transparent calc(66.6% - 1px),rgba(127,127,127,.4) calc(66.6% - 1px),rgba(127,127,127,.4) calc(66.6% + 1px),transparent calc(66.6% + 1px)),linear-gradient(to bottom,transparent calc(33.3% - 1px),rgba(127,127,127,.4) calc(33.3% - 1px),rgba(127,127,127,.4) calc(33.3% + 1px),transparent calc(33.3% + 1px),transparent calc(66.6% - 1px),rgba(127,127,127,.4) calc(66.6% - 1px),rgba(127,127,127,.4) calc(66.6% + 1px),transparent calc(66.6% + 1px))}.cq-cell b{font-size:84px;line-height:1;font-weight:900;font-family:var(--plain)}.cq-cell b.zy{font-size:60px;line-height:1.7;font-family:var(--zy)}@media(max-width:420px){.cq-cell{width:84px;height:84px}.cq-cell b{font-size:62px}.cq-cell b.zy{font-size:44px}.cq-cz{font-size:24px}}.cq-syl{display:inline-block;margin:0 10px;font-size:28px;line-height:1.6}.cq-pick .btn.zy{line-height:1.9;font-size:18px}.cq-lw{line-height:1.9}.cq-ans{display:flex;flex-wrap:wrap;justify-content:center;gap:10px 14px;margin:12px 0 4px;padding:14px 8px;border:2px dashed var(--main);border-radius:14px}.cq-chip.star{background:#FFE08A;border-color:#E3B100;color:#222}.cq-cele{animation:cqIn .35s ease-out;border-color:#E3B100}.cq-cele.big{background:#FFF4C9;font-weight:700}.cq-pop{font-size:26px;letter-spacing:6px;animation:cqPop 1.2s ease-out}@keyframes cqIn{from{transform:scale(.92);opacity:0}to{transform:none;opacity:1}}@keyframes cqPop{0%{transform:translateY(8px) scale(.6);opacity:0}40%{transform:translateY(-4px) scale(1.15);opacity:1}100%{transform:none;opacity:1}}@media(prefers-reduced-motion:reduce){.cq-cele,.cq-pop{animation:none}}.cq-chip.warn{background:#F9C74F;border-color:#D9A21E;color:#222}.cq-chip.warn{background:#F9C74F;border-color:#D9A21E;color:#222}html.dark .cq-chip.on{color:#111}.cq-sent{font-size:26px;line-height:2.2;margin:6px 0}.cq-fill{color:var(--ok,#2e7d32);border-bottom:3px solid currentColor}.cq-bar{display:flex;gap:14px;flex-wrap:wrap;font-weight:700}.cq-row{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}.cq-row .btn{flex:1;min-width:140px}.cq-ta{width:100%;min-height:120px;font-size:18px;padding:10px;border-radius:12px;border:2px solid var(--main);box-sizing:border-box;background:transparent;color:inherit}.cq-hint{margin:8px 0;padding:10px 12px;border-radius:12px;background:rgba(244,180,0,.18);font-size:21px;line-height:2.1}';
    if (!document.getElementById('cqStyle')) { const s = document.createElement('style'); s.id = 'cqStyle'; s.textContent = css; document.head.appendChild(s); }

    async function generate(words) {
      const date = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });
      if (st.ai.date !== date) st.ai = { date, n: 0 };
      if (st.ai.n >= 10) throw new Error('今天 AI 出題次數用完了，明天再試，或只用課文內建的詞。');
      const user = window.firebase && window.firebase.auth().currentUser;
      if (!user) throw new Error('AI 出題需要登入。');
      const prefix = /^\/lf(\/|$)/.test(location.pathname) ? '/lf' : '';
      const send = async force => {
        const token = await user.getIdToken(force);
        if (window.firebase.auth().currentUser?.uid !== user.uid) throw new Error('登入帳號已變更，請重新出題。');
        const r = await fetch(prefix + '/api/learn-ciquan', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ lesson: L.id, words, idToken: token }), signal: AbortSignal.timeout ? AbortSignal.timeout(30000) : undefined });
        return { r, j: await r.json().catch(() => ({})) };
      };
      let { r, j } = await send(false);
      if (r.status === 401) ({ r, j } = await send(true));
      // Failed authentication does not spend the daily AI allowance.
      if (r.status !== 401 && r.status !== 403 && j.error !== 'auth_unavailable') { st.ai.n++; save(); }
      if (!r.ok || !j.ok) {
        const why = { quota: 'AI 的用量額度用完了（Gemini 回 429）。', key: 'AI 金鑰有問題或沒有權限（Gemini 回 400/401/403）。', model: 'AI 模型名稱不存在（Gemini 回 404）。', timeout: 'AI 回應太久，逾時了，少放幾個詞再試。', bad_output: 'AI 回的題目格式不對或洩漏答案，被擋掉了，再按一次出題。', service: 'AI 服務暫時出錯，稍後再試。' }[j.why];
        throw new Error(j.error === 'auth_unavailable' || j.error === 'auth_lookup_denied' || j.error === 'member_lookup_denied' ? '登入驗證服務暫時無法確認權限（' + j.error + '），請稍後再試。' : r.status === 503 ? 'AI 還沒設定好（Cloudflare 缺 GEMINI_API_KEY）。' : r.status === 401 ? '登入憑證無效或過期，請重新登入。' : r.status === 403 ? '帳號未通過使用權限驗證（' + (j.error || 'forbidden') + '）。' : r.status === 429 ? '操作太頻繁，請稍後再試。' : why || 'AI 暫時無法出題，稍後再試。');
      }
      return j.items.map(i => ({ ...i, src: 'ai' }));
    }

    let bankP = null;
    const loadBank = () => bankP || (bankP = fetch('lessons/ciquan-bank.json?v=20261207p').then(r => r.ok ? r.json() : {}).then(j => j.words || {}).catch(() => ({})));

    function setup() {
      setHead('圈詞練習');
      const lessonWords = (L.ci || []).map(c => plain(c.w)), s = st.session, going = !!(s && st.items.length && st.items.every(i => s.words[i.w]));
      app.innerHTML = `<div class="hero"><p>第${L.no}課・bonus</p><h2>⭕ 圈詞練習</h2><p>不計星星、不扣愛心，只是練習</p><a class="btn ghost" href="#/${L.id}/sentence">📝 去練習造句</a>${reviewOn ? '<button class="btn ghost" id="cqReview">🔁 圈詞複習（純複習，不計分）</button>' : ''}</div>
      <div class="card"><b>1. 輸入要練習的圈詞</b><p class="muted" style="margin:6px 0">${st.items.length ? '輸入的詞會<b>加進</b>下面的清單，原本的詞和作答紀錄都保留。' : ''}用頓號、逗號、空白或換行分開；可以打字，也可以用鍵盤的語音輸入。最多 ${MAX} 個。</p>
      <textarea id="cqText" class="cq-ta" placeholder="例如：理髮店、圍巾、近視眼"></textarea>
      <div class="cq-row"><button class="btn ghost" id="cqLesson">📚 帶入本課圈詞（${lessonWords.length} 個）</button><button class="btn" id="cqGo">出題</button></div><p id="cqMsg" class="muted" role="status"></p></div>
      ${st.items.length ? `<div class="card"><b>目前的圈詞（${st.items.length}）</b><p class="muted" style="margin:6px 0">按 ✕ 只是移出清單，紀錄會留著，加回來還在。</p><div class="cq-chips">${st.items.map(i => `<span class="cq-w zy">${zy(i.w)}<button class="cq-x" data-rm="${esc(i.w)}" aria-label="移出 ${esc(i.w)}">✕</button></span>`).join('')}</div></div>` : ''}
      <details class="card" id="cqSelf"><summary><b>👨‍👩‍👧 家長：用自己的 AI 出題</b></summary>
        <p class="muted" style="margin:8px 0">站上的 AI 出不了題時，可以用你自己的 AI（ChatGPT、Gemini、Claude 都可以）。題目只存在這台裝置。</p>
        <ol style="margin:0 0 8px;padding-left:22px"><li>先在上面輸入圈詞。</li><li><button class="btn ghost" id="cqCopy" style="min-height:40px;padding:6px 14px">📋 複製提示詞</button></li><li>到你的 AI 貼上提示詞，等它回答。</li><li>把 AI 回的整段貼在下面。</li></ol>
        <textarea id="cqPaste" class="cq-ta" placeholder="貼上 AI 回的內容（以 [ 開頭的清單）"></textarea>
        <div class="cq-row"><button class="btn" id="cqCheck">檢查並開始</button></div><p id="cqSelfMsg" class="muted" role="status"></p></details>
      ${going ? `<div class="card"><b>繼續上次的練習</b><p>${st.items.length} 個詞，目標連勝 ${st.items.length}；本次最高連勝 ${s.best}。</p><div class="cq-row"><button class="btn" id="cqResume">繼續練習</button><button class="btn ghost" id="cqReset">重新開始（紀錄清零）</button></div></div>` : ''}
      ${going ? logHTML(s) : ''}
      ${st.bestEver ? `<p class="muted">歷史最高連勝：${st.bestEver}</p>` : ''}`;
      const ta = app.querySelector('#cqText'), msg = app.querySelector('#cqMsg');
      app.querySelector('#cqLesson').onclick = () => { ta.value = lessonWords.filter(w => !item(w)).join('、'); };
      const rv = app.querySelector('#cqReview'); if (rv && reviewOn) rv.onclick = () => LR.open({ ...ctx, onBack: setup });
      app.querySelectorAll('[data-rm]').forEach(b => { b.onclick = () => { removeItem(st, b.dataset.rm); save(); setup(); }; });
      const lg = app.querySelector('.cq-log'); if (lg) lg.addEventListener('toggle', () => { s.logOpen = lg.open; });
      if (going) { app.querySelector('#cqResume').onclick = practice; const rb = app.querySelector('#cqReset'); rb.onclick = () => { if (!rb.dataset.sure) { rb.dataset.sure = '1'; rb.textContent = '真的要清掉全部紀錄？再按一次'; return; } st.session = newSession(st.items); st.hist = {}; save(); practice(); }; }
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
        const add = words.map(w => r.items.find(i => i.w === w)).filter(Boolean); if (st.items.length + add.filter(a => !item(a.w)).length > MAX) { selfMsg.textContent = `最多 ${MAX} 個詞，請先把不用的詞移出清單。`; return; }
        mergeItems(st, add); save();
        if (r.problems.length) toast('這幾個詞不能用，已略過：' + r.problems.map(x => `${x.w}（${x.why}）`).join('、'));
        practice();
      };
      app.querySelector('#cqGo').onclick = async e => {
        const words = parseWords(ta.value); st.text = ta.value;
        if (!words.length) { msg.textContent = '先輸入至少一個詞。'; return; }
        const fresh = words.filter(w => !item(w) || item(w).src === 'lesson' || item(w).src === 'bank'); if (st.items.length + words.filter(w => !item(w)).length > MAX) { msg.textContent = `最多 ${MAX} 個詞，請先把不用的詞移出清單。`; return; }
        if (!words.some(w => !item(w))) { msg.textContent = '這些詞已經在清單裡了，直接按「繼續練習」。'; return; }
        const items = [], need = [], bank = await loadBank();
        for (const w of words) { if (item(w)) continue; const c = (L.ci || []).find(x => plain(x.w) === w), b = bank[w]; if (c) items.push(fromLesson(c)); else if (b) items.push({ w, sent: b.sent, mean: b.mean, h2: b.h2, ...(b.zy ? { zy: b.zy } : {}), src: 'bank' }); else need.push(w); }
        e.target.disabled = true; msg.textContent = need.length ? 'AI 正在出題，約 5～15 秒…' : '';
        let miss = [];
        if (need.length) { try { const got = await generate(need); items.push(...got); miss = need.filter(w => !got.some(g => g.w === w)); } catch (err) { msg.textContent = err.message; e.target.disabled = false; save(); return; } }
        e.target.disabled = false;
        if (!items.length) { msg.textContent = '這些詞 AI 沒有出成題，換個詞或稍後再試。'; save(); return; }
        mergeItems(st, items); save();
        if (miss.length) toast('這幾個詞沒出成題，已略過：' + miss.join('、'));
        practice();
      };
    }

    function practice() {
      const s = st.session; if (!s) return setup();
      setHead('圈詞練習');
      const it = item(s.cur); if (!it) { st.session = null; save(); return setup(); }
      const hs = hintsOf(it), hl = s.hl || (s.hl = []), shown = hl.length, n = st.items.length;
      const hText = h => h.k === 'w' ? hs[h.lvl] : charHints(L, it, +h.k.slice(1))[h.lvl], NUM = ['一', '二', '三', '四', '五', '六', '七', '八'];
      const chooser = s.pick ? `<div class="cq-pick"><p class="muted">卡在哪裡？</p><button class="btn ghost zy" data-k="w" ${hl.filter(h => h.k === 'w').length >= 3 ? 'disabled' : ''}>🤔 想不到是哪個詞</button>${[...it.w].map((c, i) => `<button class="btn ghost zy" data-k="c${i}" ${hl.filter(h => h.k === 'c' + i).length >= 3 ? 'disabled' : ''}>✏️ ${it.w.length === 1 ? '這個字' : '第' + (NUM[i] || i + 1) + '個字'}不會寫</button>`).join('')}</div>` : '';
      app.innerHTML = `<div class="card"><div class="cq-bar"><span class="cq-streak">🔥 連勝 ${s.streak} / 目標 ${n}</span><span>⭐ 穩固 ${st.items.filter(x => s.words[x.w].clean >= 3).length}/${n}</span><span>本次最高 ${s.best}</span><span>歷史最高 ${st.bestEver}</span></div>
      <div class="cq-chips" aria-label="每個詞上一次的狀況：✓沒看提示答對，！需要提示或寫錯，數字還沒出過">${st.items.map((x, i) => { const l = s.words[x.w].last; const star = s.words[x.w].clean >= 3; return `<span class="cq-chip ${star ? 'star' : l === 'clean' ? 'on' : l === 'help' ? 'warn' : ''}">${star ? '⭐' : l === 'clean' ? '✓' : l === 'help' ? '！' : i + 1}</span>`; }).join('')}</div></div>
      ${s.last && !s.shown ? (Fx && Fx.kind(s.last) === 'soft' ? `<div class="zy cq-hint" role="status">${zy(feedback(s.last))}</div>` : '') + (Fx ? Fx.html(s.last, zy) : '') : ''}
      <div class="card"><p class="muted">請把答案寫在紙上，不用打字。</p><p class="cq-sent zy">${s.shown ? fill(it) : blank(it)}</p>
      ${s.shown ? answerBig(it) : ''}
      ${s.shown ? `<p class="cq-hint zy">${zy('意思：' + it.mean)}</p>` : hl.map(h => `<p class="cq-hint zy">${hintHTML(hText(h))}</p>`).join('') + chooser}
      ${!s.shown && shown >= 2 ? '<div class="cq-row"><button class="btn ghost" id="cqSay">🔊 聽這個詞怎麼唸</button></div>' : ''}
      <div class="cq-row">${s.shown ? '<button class="btn" id="cqOk">✔ 我寫對了</button><button class="btn ghost" id="cqNo">✘ 寫錯了</button>' : `<button class="btn ghost" id="cqHint" ${shown >= 4 ? 'disabled' : ''}>💡 ${s.pick ? '先不看' : '給我提示'}（${shown}/4）</button><button class="btn" id="cqShow">我寫好了，看答案</button>`}</div></div>
      <div class="cq-row"><button class="btn ghost" id="cqExit">先離開（紀錄會保留）</button></div>`;
      const $ = q => app.querySelector(q);
      if (s.shown) { const next = ok => { const eb = st.bestEver; answer(s, ok); if (s.last.clean && s.streak >= 3 && s.streak > eb && eb > 0) s.last.best = true; st.bestEver = Math.max(st.bestEver, s.best); save(); practice(); }; $('#cqOk').onclick = () => next(true); $('#cqNo').onclick = () => next(false); }
      else { if ($('#cqSay')) $('#cqSay').onclick = () => { if (TTS && TTS.say) TTS.say(it.w, { rate: .8 }); else toast('這台裝置沒有語音。'); };
        $('#cqHint').onclick = () => { s.last = null; s.pick = !s.pick; save(); practice(); };
        app.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => { const k = b.dataset.k; hl.push({ k, lvl: hl.filter(h => h.k === k).length }); s.hint = hl.length; s.pick = false; s.last = null; save(); practice(); }; }); $('#cqShow').onclick = () => { s.last = null; s.shown = true; save(); practice(); }; }
      $('#cqExit').onclick = () => { save(); setup(); };
    }

    setup();
    // 登入後把雲端較新的紀錄接過來（只在這次還沒動過本機資料時，且停在設定頁才換畫面，不打斷練習）
    if (sync) sync.pull().then(rec => {
      if (!rec) { if (st.items.length) { st.at = st.at || Date.now(); sync.push(st); } return; }
      if ((st.at || 0) !== at0) { sync.push(st); return; }
      const w = Sync.choose(st, rec);
      if (w === 'cloud') { st = { text: '', items: [], session: null, bestEver: 0, ai: { date: '', n: 0 }, ...rec.st, at: rec.at }; try { localStorage.setItem(key, JSON.stringify(st)); } catch (e) {} if (app.querySelector('#cqCheck')) setup(); }
      else if (w === 'local') sync.push(st);
    });
  }
  return { mergeItems, removeItem, logRows, charHints, cleanZy, parseWords, buildPrompt, validateItems, fromLesson, hintsOf, hint3, newSession, pick, answer, feedback, mount };
});
