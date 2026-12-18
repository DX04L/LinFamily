/* 圈詞複習（純複習，不是考試）。Darren 2026-12-18 指定：只在第十一課圈詞練習內出現。
 * 一頁一個圈詞；每個國字各自一格九宮格，直式由上往下排；可左右滑動、上下詞按鈕、上方索引跳轉。
 * 不計分、不計時、不判斷對錯、不寫入 localStorage，也不動原本圈詞練習的資料與作答紀錄。
 * 詞表來源：該課 lessons/*.json 的 ci（與圈詞練習同一份已校對資料），依課文出現順序、去重。
 * 新增其他課程時，只要把課 id 加進 ENABLED 並確認其 ci 詞表。 */
(function (factory) { const api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; else window.LearnCiquanReview = api; })(function () {
  'use strict';
  const ENABLED = ['l11'];
  const SWIPE_MIN = 50;

  const plain = s => String(s ?? '').replace(/\{\d\}/g, '');
  const enabledFor = id => ENABLED.includes(id);

  // 課文圈詞 → 複習清單：{ w, zy }，依原順序、去重、只留非空詞
  function wordsFor(L) {
    const seen = new Set(), out = [];
    for (const c of (L && L.ci) || []) {
      const w = plain(c.w);
      if (w && !seen.has(w)) { seen.add(w); out.push({ w, zy: Array.isArray(c.zy) ? c.zy.slice() : [] }); }
    }
    return out;
  }

  // 目前索引夾在範圍內
  const clampIndex = (i, n) => (n <= 0 ? 0 : Math.min(Math.max(0, i | 0), n - 1));

  // 滑動方向：向左滑＝下一個（回 1），向右滑＝上一個（回 -1），不夠遠或以垂直為主則不動（回 0）
  function swipeDirection(dx, dy) {
    if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy) * 1.2) return 0;
    return dx < 0 ? 1 : -1;
  }

  const CSS = `
.cqr-wrap{max-width:720px;margin:0 auto;padding:0 12px 24px}
.cqr-index{display:flex;flex-wrap:wrap;gap:4px 6px;justify-content:center;font-size:13px;margin:6px 0 2px;max-height:88px;overflow:auto}
.cqr-chip{border:1px solid var(--main);background:transparent;color:inherit;border-radius:12px;padding:2px 8px;min-height:28px;font-size:13px;line-height:1.4;font-family:var(--plain)}
.cqr-chip.on{background:var(--main);color:#fff;border-color:var(--main)}
html.dark .cqr-chip.on{color:#111}
.cqr-prog{text-align:center;margin:4px 0;font-weight:700}
.cqr-stage{--s:min(15vh,34vw,180px);touch-action:pan-y;user-select:none;-webkit-user-select:none;display:flex;justify-content:center;align-items:center;min-height:calc(var(--s) * 4 + 30px);padding:8px 0}
.cqr-word{display:flex;flex-direction:column;align-items:center;gap:8px}
.cqr-row{display:flex;align-items:center;gap:10px}
.cqr-zy{flex:0 0 calc(var(--s) * .5);width:calc(var(--s) * .5);font-size:calc(var(--s) * .22);line-height:1.2;text-align:center;white-space:nowrap}
.cqr-cell{width:var(--s);height:var(--s);min-width:0;min-height:0}
.cqr-cell b{font-size:calc(var(--s) * .74);line-height:1;font-family:var(--plain)}
.cqr-nav{display:flex;gap:10px;margin-top:10px}
.cqr-nav .btn{flex:1;min-height:48px}
.cqr-nav .btn:disabled{opacity:.4}
.cqr-tip{text-align:center;font-size:13px;margin:6px 0}
`;

  function open(ctx) {
    const { L, app, head, zy, esc } = ctx;
    const items = wordsFor(L), n = items.length;
    if (!n) { app.innerHTML = '<p class="muted">這一課沒有圈詞可以複習。</p>'; return; }
    if (typeof head === 'function') { head('圈詞複習', true); const b = document.querySelector('#setBtn'); if (b) b.hidden = true; }
    if (!document.getElementById('cqrStyle')) { const s = document.createElement('style'); s.id = 'cqrStyle'; s.textContent = CSS; document.head.appendChild(s); }

    let i = 0;
    const back = () => { detach(); if (typeof ctx.onBack === 'function') ctx.onBack(); };
    const onKey = e => {
      if (!app.querySelector('.cqr-stage')) return detach();
      if (e.key === 'ArrowLeft') go(1);
      else if (e.key === 'ArrowRight') go(-1);
    };
    const detach = () => { document.removeEventListener('keydown', onKey); };

    function word(it) {
      const zs = it.zy.length === [...it.w].length ? it.zy : [];
      return `<div class="cqr-word" aria-label="圈詞 ${esc(it.w)}">${[...it.w].map((ch, k) =>
        `<div class="cqr-row"><span class="cqr-zy zy">${zs[k] ? zy(zs[k]) : ''}</span><span class="cq-cell cqr-cell"><b>${esc(ch)}</b></span></div>`).join('')}</div>`;
    }

    function draw() {
      const it = items[i];
      app.innerHTML = `<div class="cqr-wrap">
        <div class="cqr-index" role="navigation" aria-label="圈詞索引">${items.map((x, k) =>
          `<button class="cqr-chip${k === i ? ' on' : ''}" data-i="${k}" ${k === i ? 'aria-current="true"' : ''}>${esc(x.w)}</button>`).join('')}</div>
        <p class="cqr-prog">${i + 1} / ${n}</p>
        <div class="cqr-stage" id="cqrStage">${word(it)}</div>
        <div class="cqr-nav">
          <button class="btn ghost" id="cqrPrev" ${i === 0 ? 'disabled' : ''}>‹ 上一詞</button>
          <button class="btn" id="cqrNext" ${i === n - 1 ? 'disabled' : ''}>下一詞 ›</button>
        </div>
        <p class="cqr-tip muted">左右滑動換詞；請在紙上寫完再換下一個。</p>
        <div class="cq-row"><button class="btn ghost" id="cqrBack">← 返回圈詞練習</button></div>
      </div>`;
      bind();
    }

    function go(d) {
      const j = clampIndex(i + d, n);
      if (j === i) return;
      i = j; draw();
    }

    function bind() {
      app.querySelectorAll('.cqr-chip').forEach(b => { b.onclick = () => { i = clampIndex(+b.dataset.i, n); draw(); }; });
      app.querySelector('#cqrPrev').onclick = () => go(-1);
      app.querySelector('#cqrNext').onclick = () => go(1);
      app.querySelector('#cqrBack').onclick = back;
      const st = app.querySelector('#cqrStage');
      let sx = 0, sy = 0, tracking = false;
      st.onpointerdown = e => { sx = e.clientX; sy = e.clientY; tracking = true; };
      st.onpointerup = e => { if (!tracking) return; tracking = false; const d = swipeDirection(e.clientX - sx, e.clientY - sy); if (d) go(d); };
      st.onpointercancel = () => { tracking = false; };
      const cur = app.querySelector('.cqr-chip.on'); if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
    }

    document.addEventListener('keydown', onKey);
    draw();
  }

  return { ENABLED, enabledFor, wordsFor, clampIndex, swipeDirection, open };
});
