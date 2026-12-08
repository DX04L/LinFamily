/* 圈詞練習的鼓勵動畫：折紙小鳥（快樂小學堂配色）飛進來、說一句短話，大獎勵時加紙花。
 * 不擋操作（pointer-events:none）、約 2 秒自己消失；系統開了「減少動態效果」時只淡入淡出。
 * html(last, zy) 回傳一段 HTML（沒有要顯示就回空字串）；kind(last) 決定規模：small｜big｜win｜soft。 */
(function (factory) { const api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; else window.CiquanFx = api; })(function () {
  'use strict';
  const PRAISE = ['答對囉！', '寫得好！', '沒錯！', '太棒了！', '漂亮！', '你記住了！'];
  function kind(r) {
    if (!r) return '';
    if (!r.ok) return 'soft';
    if (r.used) return 'soft';
    if (r.win) return 'win';
    if (r.best || r.mile || r.comeback || r.mastered) return 'big';
    return 'small';
  }
  function say(r) {
    if (!r.ok) return '沒關係，等一下再來一次！';
    if (r.used) return '答對囉！等一下再考你一次';
    if (r.win) return '全部都連勝了！🏆';
    if (r.best) return `新紀錄！連勝 ${r.streak} 🆕`;
    if (r.comeback) return '這題你以前會卡住，這次自己寫對了！💪';
    if (r.mastered) return '這個詞穩固了！⭐';
    if (r.mile) return `${r.streak} 連勝！🔥`;
    return `${PRAISE[((r.streak || 0) + (r.turn || 0)) % PRAISE.length]}連勝 ${r.streak}`;
  }
  const BIRD = '<svg class="cqfx-bird" viewBox="0 0 130 96" aria-hidden="true"><g class="cqfx-tail"><polygon points="24,62 4,48 30,54" fill="#E8836B"/></g><polygon points="22,62 62,52 104,64 62,76" fill="#4E8B7E"/><polygon points="62,52 104,64 62,76" fill="#376D62"/><g class="cqfx-wb"><polygon points="56,54 28,16 80,50" fill="#73ADA0"/></g><polygon points="102,64 112,38 119,41 108,68" fill="#4E8B7E"/><polygon points="118,40 129,46 116,48" fill="#E8836B"/><circle cx="114" cy="41" r="1.8" fill="#fff"/><g class="cqfx-wf"><polygon points="60,56 94,12 88,60" fill="#DCEBE6" stroke="#4E8B7E" stroke-width="1.5" stroke-linejoin="round"/><polygon points="60,56 94,12 76,50" fill="#fff" opacity=".7"/></g></svg>';
  const COLORS = ['#4E8B7E', '#E8836B', '#F8D88B', '#73ADA0', '#F0A08B'];
  function confetti(n) {
    let o = '';
    for (let i = 0; i < n; i++) {
      const x = Math.round(Math.random() * 100), d = (Math.random() * 0.6).toFixed(2), dur = (1.4 + Math.random() * 0.9).toFixed(2), rot = Math.round(Math.random() * 360), sz = 8 + Math.round(Math.random() * 8), c = COLORS[i % COLORS.length], shape = i % 3;
      o += `<i class="cqfx-p s${shape}" style="left:${x}%;width:${sz}px;height:${sz}px;background:${shape === 2 ? 'transparent' : c};border-bottom-color:${c};animation-delay:${d}s;animation-duration:${dur}s;--r:${rot}deg"></i>`;
    }
    return o;
  }
  function html(r, zy) {
    const k = kind(r); if (!k) return '';
    const text = say(r), z = zy || (x => x);
    return `<div class="cqfx cqfx-${k}" role="status" aria-label="${text.replace(/"/g, '')}"><div class="cqfx-stage" aria-hidden="true">${k === 'big' ? confetti(14) : k === 'win' ? confetti(34) : ''}<div class="cqfx-fly">${BIRD}<div class="cqfx-say zy">${z(text)}</div></div>${k === 'win' ? '<div class="cqfx-fly cqfx-b2">' + BIRD + '</div><div class="cqfx-fly cqfx-b3">' + BIRD + '</div>' : ''}</div></div>`;
  }
  const css = `.cqfx{position:relative;height:0;pointer-events:none;z-index:30}.cqfx-stage{position:fixed;left:0;right:0;top:92px;height:210px;overflow:hidden;pointer-events:none}
.cqfx-fly{position:absolute;left:50%;top:40px;width:min(92vw,420px);margin-left:calc(min(92vw,420px)/-2);display:flex;align-items:center;justify-content:center;gap:6px;animation:cqfxIn 2.1s cubic-bezier(.3,1.3,.5,1) both}
.cqfx-bird{width:92px;height:auto;flex:none;transform-origin:60% 60%;animation:cqfxBob .5s ease-in-out 4 alternate}
.cqfx-big .cqfx-bird,.cqfx-win .cqfx-bird{width:112px}
.cqfx-wf,.cqfx-wb{transform-origin:62px 56px;animation:cqfxFlap .28s ease-in-out 7 alternate}.cqfx-wb{animation-name:cqfxFlapB}
.cqfx-say{position:relative;background:#fff;color:#1C1C1C;border:3px solid #4E8B7E;border-radius:18px;padding:8px 14px;font-size:22px;font-weight:700;line-height:1.7;box-shadow:0 4px 0 rgba(0,0,0,.12);max-width:240px}
.cqfx-say:before{content:"";position:absolute;left:-12px;top:50%;margin-top:-8px;border:8px solid transparent;border-right-color:#4E8B7E;border-left:0}
.cqfx-soft .cqfx-say{border-color:#E8836B}.cqfx-soft .cqfx-say:before{border-right-color:#E8836B}.cqfx-soft .cqfx-bird{animation:cqfxTilt 1s ease-in-out 2 alternate}
.cqfx-b2{top:110px;margin-left:calc(min(92vw,420px)/-2 - 90px);animation-delay:.25s;opacity:.95;transform:scale(.7)}.cqfx-b3{top:130px;margin-left:calc(min(92vw,420px)/-2 + 130px);animation-delay:.45s;transform:scale(.6)}
.cqfx-p{position:absolute;top:-14px;display:block;border-radius:2px;animation:cqfxFall 2s ease-in both}.cqfx-p.s1{border-radius:50%}.cqfx-p.s2{width:0!important;height:0!important;border-left:7px solid transparent;border-right:7px solid transparent;border-bottom:12px solid}
@keyframes cqfxIn{0%{transform:translateX(120%) rotate(8deg);opacity:0}22%{transform:translateX(0) rotate(0);opacity:1}82%{transform:translateX(0);opacity:1}100%{transform:translateX(-30%) translateY(-30px);opacity:0}}
@keyframes cqfxBob{from{transform:translateY(0)}to{transform:translateY(-8px)}}@keyframes cqfxTilt{from{transform:rotate(-6deg)}to{transform:rotate(7deg)}}
@keyframes cqfxFlap{from{transform:rotate(-14deg)}to{transform:rotate(16deg)}}@keyframes cqfxFlapB{from{transform:rotate(10deg)}to{transform:rotate(-12deg)}}
@keyframes cqfxFall{0%{transform:translateY(0) rotate(0);opacity:0}15%{opacity:1}100%{transform:translateY(190px) rotate(var(--r,200deg));opacity:0}}
@media(prefers-reduced-motion:reduce){.cqfx-fly{animation:cqfxFade 2.1s both}.cqfx-bird,.cqfx-wf,.cqfx-wb,.cqfx-p{animation:none}.cqfx-p{display:none}.cqfx-b2,.cqfx-b3{display:none}}@keyframes cqfxFade{0%,100%{opacity:0}15%,80%{opacity:1}}
@media(max-width:480px){.cqfx-stage{top:76px}.cqfx-bird{width:76px}.cqfx-say{font-size:19px;max-width:190px}}`;
  function install() { if (typeof document === 'undefined' || document.getElementById('cqfx-css')) return; const st = document.createElement('style'); st.id = 'cqfx-css'; st.textContent = css; document.head.appendChild(st); }
  return { kind, say, html, install, css };
});
