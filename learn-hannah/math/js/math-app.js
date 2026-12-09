/** 五、角：精熟學習；50 題、三顆自選保命愛心、自適應補強。 */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const app = $('#app');
  const APP_VER = '20261205v16';
  const GOAL = 50;
  const MAX_HEARTS = 3;
  const STORE_KEY = 'linfamily_learn_math_3a_u5_v2';

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  // ---------- 小工具 ----------
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = a => a[Math.random() * a.length | 0];
  const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

  function toast(msg) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
  }
  const dlg = $('#dlg'), dlgBody = $('#dlgBody');
  function openDialog(html, bind) { dlgBody.innerHTML = html; bind && bind(dlgBody); dlg.showModal(); }

  // ---------- 朗讀 ----------
  const TTS_API = (/^\/lf(\/|$)/.test(location.pathname) ? '/lf' : '') + '/api/tts';
  const TTS = (() => {
    const ss = window.speechSynthesis;
    let voice = null, keep = null, audio = null, token = 0;
    const find = () => { if (!ss) return null; const v = ss.getVoices(); return v.find(x => /zh[-_]TW/i.test(x.lang)) || v.find(x => /zh[-_](HK|Hant)/i.test(x.lang)) || v.find(x => /^(zh|cmn)/i.test(x.lang)) || null; };
    const ready = new Promise(res => {
      voice = find(); if (voice || !ss) return res();
      const t = setTimeout(res, 1500);
      ss.addEventListener('voiceschanged', () => { voice = find(); if (voice) { clearTimeout(t); res(); } });
    });
    function stop() { token++; if (ss) ss.cancel(); if (audio) { audio.pause(); audio = null; } }
    function online(text, rate, onend, my) {
      const parts = text.match(/[^。！？]{1,140}[。！？]?/g) || [text];
      let i = 0;
      const next = () => {
        if (my !== token) return;
        if (i >= parts.length) return onend && onend();
        audio = new Audio(`${TTS_API}?q=${encodeURIComponent(parts[i++])}${rate < .7 ? '&slow=1' : ''}`);
        audio.onended = next;
        audio.onerror = () => {};
        audio.play().catch(() => {});
      };
      next();
    }
    async function say(text, opt) {
      opt = opt || {}; stop(); const my = token;
      await ready; if (my !== token) return;
      if (!voice) return online(text, opt.rate || .88, opt.onend, my);
      setTimeout(() => {
        if (my !== token) return;
        const u = new SpeechSynthesisUtterance(text); keep = u;
        u.voice = voice; u.lang = voice.lang; u.rate = opt.rate || .88;
        let started = false; u.onstart = () => { started = true; };
        u.onend = () => { if (my === token && opt.onend) opt.onend(); };
        u.onerror = e => { if (my !== token || e.error === 'interrupted' || e.error === 'canceled') return; online(text, opt.rate || .88, opt.onend, my); };
        ss.speak(u);
        if (ss.paused) ss.resume();
        setTimeout(() => { if (my === token && !started && !ss.speaking) { ss.cancel(); online(text, opt.rate || .88, opt.onend, my); } }, 1800);
      }, 60);
    }
    return { say, stop };
  })();

  // ---------- 頁首 ----------
  function setTheme(m) {
    const H = document.documentElement;
    H.classList.toggle('dark', m === 'dark'); H.classList.toggle('paper', m === 'paper');
    try { localStorage.setItem('linfamily_theme', m === 'dark' ? 'dark' : 'light'); localStorage.setItem('linfamily_learn_paper', m === 'paper' ? '1' : '0'); } catch (e) {}
  }
  const curTheme = () => document.documentElement.classList.contains('dark') ? 'dark' : document.documentElement.classList.contains('paper') ? 'paper' : 'light';
  $('#themeBtn').onclick = () => {
    const opts = [['light', '☀️ 淺色'], ['dark', '🌙 深色'], ['paper', '📜 護眼（紙張色）']];
    openDialog(`<h3 style="margin-top:0">畫面顏色</h3><div class="opts">${opts.map(([k, t]) => `<button class="opt ${curTheme() === k ? 'sel' : ''}" data-m="${k}">${t}</button>`).join('')}</div>
      <div class="row end" style="margin-top:14px"><button class="btn ghost" id="cx">關閉</button></div>`, root => {
      root.querySelector('#cx').onclick = () => dlg.close();
      root.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { setTheme(b.dataset.m); dlg.close(); });
    });
  };
  const zyBtn = $('#zyBtn');
  const syncZy = () => zyBtn.setAttribute('aria-pressed', String(!document.documentElement.classList.contains('nozy')));
  zyBtn.onclick = () => {
    const off = document.documentElement.classList.toggle('nozy');
    try { localStorage.setItem('linfamily_learn_zy', off ? 'off' : 'on'); } catch (e) {}
    syncZy();
  };
  syncZy();
  // 單元首頁的返回 → 數學課程清單；單元裡面的畫面 → 單元首頁
  const UP = /\.html$/.test(location.pathname) ? './' : '../';
  $('#backBtn').onclick = () => { if (!location.hash.replace(/^#\/?/, '')) { location.href = UP; return; } location.hash = '#/'; };
  function head(title, back) { $('#title').textContent = title; document.title = title + '｜三年級數學'; $('#backBtn').hidden = false; }
  $('#setBtn').onclick = () => settingsDialog();

  // ---------- 進度與 AI 學習診斷狀態 ----------
  const SKILL_NAMES = {
    'parts': '角的部位（頂點、邊、角）',
    'has-angle': '分辨直線角與曲線圖形',
    'classify': '直角、銳角、鈍角分類',
    'compare': '角的大小比較（不受邊長影響）',
    'order': '時鐘夾角與角度排序（＜ / ＞）',
    'count-right': '圖形中直角的辨識與計數',
    'quad': '正方形與長方形特徵',
    'draw-angle': '方格紙畫直角、銳角、鈍角',
    'draw-rect': '方格紙畫指定長寬長方形',
    'escape': '實境密室綜合分類密碼'
  };

  function getProg() {
    const p = store.get(STORE_KEY, null) || {
      streak: 0,           // 連續答對題數（目標 50 題過關）
      diffScore: 0,        // 動態難度分數（0..50，答對變難、答錯變簡單）
      hearts: MAX_HEARTS,  // 前兩顆保住累積，第三顆用完歸零
      bestStreak: 0,
      totalAnswered: 0,
      totalCorrect: 0,
      blockAttempts: 0,    // 本輪 5 題小循環作答次數
      blockCorrect: 0,     // 本輪 5 題小循環答對次數
      cleared: false,
      lastQKey: '',
      weakStats: {},       // { skillId: { wrong: 0, streakWrong: 0, lastMisconception: '' } }
      misconceptionLog: [] // 記錄最近錯誤原因供 AI 分析
    };
    initMastery(p);
    if(p.streak>=GOAL)awardStage(p);
    return p;
  }
  function saveProg(p) { snapshotStage(p); store.set(STORE_KEY, p); }
  const REQUIRED_TOPICS = ["vertex","sides","notation","curves","corners","trace","opening","direct","indirect","length","rotation","arc","equal","sort","set-square","right","acute","obtuse","right-mark","fold","tool-draw","complex-class","daily","side-properties","right-properties","opposite","rotated-quad","verify-quad","grid-draw","reconstruct"];
  const REQUIRED_SKILLS = ['parts','has-angle','classify','compare','order','count-right','quad','draw-angle','draw-rect','escape'];
  function initMastery(p) {
    if(!p.mastery || p.mastery.version!==1){
      p.mastery={version:1,skills:{},round:{},used:{},errors:0,legacy:Number(p.streak)||0,practice:false};
      if(p.hearts===0&&p.streak===0)p.hearts=MAX_HEARTS;
    }
    if(!p.mastery.topics)p.mastery.topics={};
    if(!Number.isInteger(p.stage)||p.stage<1||p.stage>3)p.stage=1;
    if(!p.stageAwards||typeof p.stageAwards!=='object')p.stageAwards={};
    if(!p.stageSchema){p.stageSchema=1;p.diffScore=Math.max(0,Math.min(GOAL,Number(p.diffScore)||0));}
    if(!p.stageProgress||typeof p.stageProgress!=='object')p.stageProgress={};
    if(!p.mastery.stageKeys)p.mastery.stageKeys={};
    if(!p.weakStats)p.weakStats={};
    return p;
  }
  function recordMastery(p,q,clean) {
    const m=initMastery(p).mastery;
    const t=m.skills[q.skill]||(m.skills[q.skill]={correct:0,firstTry:0});
    t.correct++;if(clean)t.firstTry++;
    const r=m.round[q.skill]||(m.round[q.skill]={correct:0,cleanKeys:[]});
    r.correct++;if(clean&&!r.cleanKeys.includes(q.key))r.cleanKeys.push(q.key);
    m.used[q.key]=(m.used[q.key]||0)+1;
    if(clean&&q.topic)m.topics[q.topic]=(m.topics[q.topic]||0)+1;
    if(clean)m.stageKeys[q.key]=(m.stageKeys[q.key]||0)+1;
  }
  const STAGES=[
    {name:'簡單',desc:'認識角、比較大小、基本操作',min:1,max:2,steps:[[0,1],[12,2]]},
    {name:'中級',desc:'角的分類、圖形應用、三角板與畫圖',min:2,max:4,steps:[[0,2],[10,3],[30,4]]},
    {name:'高級',desc:'複合圖形、剪紙、重疊、綜合推理',min:3,max:5,steps:[[0,3],[8,4],[20,5]]}
  ];
  const ADVANCED_KEYS=['curr-cut-corners','curr-cut-rights','curr-overlap','curr-split-multi','curr-inference','curr-angle-in-rect','curr-missing-side','curr-square-cut'];
  function stageInfo(p){return STAGES[p.stage-1]||STAGES[0];}
  function stageLevel(p){const st=stageInfo(p);return st.steps.reduce((lv,[at,v])=>p.diffScore>=at?v:lv,st.min);}
  function requiredStage(p){
    const st=stageInfo(p),extra=[1,2,3,4,5].filter(l=>l>=st.min&&l<=st.max).flatMap(l=>window.MATH_AUDIT_BUILDERS(5,l)).map(b=>b.key);
    return (p.stage===3?ADVANCED_KEYS:REQUIRED_TOPICS.slice(p.stage===1?0:15,p.stage===1?15:30).map(t=>'curr-'+t)).concat(extra);
  }
  function stageHas(p,key){return !!p.mastery.stageKeys[key]||(p.stage!==3&&key.startsWith('curr-')&&!!p.mastery.topics[key.slice(5)]);}
  function coverage(p){return requiredStage(p).filter(k=>stageHas(p,k)).length;}
  function isMastered(p){
    const m=p.mastery;
    return p.streak>=GOAL&&p.hearts===MAX_HEARTS&&m.errors===0&&m.legacy===0&&!m.practice&&coverage(p)===requiredStage(p).length;
  }
  function awardStage(p){
    if(p.streak<GOAL)return false;
    p.cleared=true;
    if(!p.stageAwards[p.stage])p.stageAwards[p.stage]={at:new Date().toISOString(),correct:GOAL,hearts:p.hearts,covered:coverage(p),required:requiredStage(p).length,mastered:isMastered(p)};
    return true;
  }
  // The selected stage is the active state. Other stages retain independent snapshots.
  const cloneStageData=v=>JSON.parse(JSON.stringify(v));
  function snapshotStage(p){
    initMastery(p);
    const m=p.mastery;
    p.stageProgress[p.stage]=cloneStageData({
      streak:p.streak,hearts:p.hearts,diffScore:p.diffScore,cleared:p.cleared,
      blockAttempts:p.blockAttempts,blockCorrect:p.blockCorrect,lastQKey:p.lastQKey,
      bugSkipStreak:p.bugSkipStreak||0,pendingHeart:p.pendingHeart||null,
      mastery:{round:m.round||{},used:m.used||{},topics:m.topics||{},stageKeys:m.stageKeys||{},errors:m.errors||0,legacy:m.legacy||0,practice:!!m.practice}
    });
  }
  function stageProgressOf(p,n){
    if(n===p.stage)return p;
    const saved=p.stageProgress[n],award=p.stageAwards[n];
    if(saved)return saved;
    return {streak:award?GOAL:0,hearts:award?award.hearts:MAX_HEARTS,diffScore:0,cleared:!!award,blockAttempts:0,blockCorrect:0,lastQKey:'',bugSkipStreak:0,pendingHeart:null,mastery:{round:{},used:{},topics:{},stageKeys:{},errors:0,legacy:0,practice:false}};
  }
  function selectStage(p,n){
    if(!Number.isInteger(n)||n<1||n>3)return false;
    if(n===p.stage)return true;
    snapshotStage(p);
    const saved=cloneStageData(stageProgressOf(p,n));
    p.stage=n;
    ['streak','hearts','diffScore','cleared','blockAttempts','blockCorrect','lastQKey','bugSkipStreak'].forEach(k=>p[k]=saved[k]);
    if(saved.pendingHeart)p.pendingHeart=saved.pendingHeart;else delete p.pendingHeart;
    Object.assign(p.mastery,saved.mastery);
    if(p.stageAwards[n]){p.streak=GOAL;p.cleared=true;}
    return true;
  }
  function starCount(p){return [1,2,3].filter(n=>p.stageAwards[n]).length;}
  function stageStars(p){return [1,2,3].map(n=>p.stageAwards[n]?'⭐':'☆').join(' ');}
  function registerWrong(p,q,diag){
    const m=initMastery(p).mastery, ws=p.weakStats[q.skill]||(p.weakStats[q.skill]={wrong:0,streakWrong:0,lastMisconception:''});
    ws.wrong++;ws.streakWrong++;if(diag)ws.lastMisconception=diag;
    m.errors++;p.diffScore=Math.max(0,p.diffScore-3);
    p.pendingHeart={skill:q.skill,key:q.key};
  }
  function restartRound(p,lower=false){
    if(lower)p.diffScore=Math.max(0,p.diffScore-3);
    p.streak=0;p.hearts=MAX_HEARTS;p.cleared=false;
    p.mastery.round={};p.mastery.used={};p.mastery.topics={};p.mastery.stageKeys={};p.mastery.errors=0;p.mastery.legacy=0;p.mastery.practice=false;p.bugSkipStreak=0;
    delete p.pendingHeart;
  }
  function spendHeart(p){
    if(!p.pendingHeart||p.hearts<=0)return false;
    p.hearts--;delete p.pendingHeart;return true;
  }
  function starIcons(p){const n=Math.max(0,Math.min(MAX_HEARTS,p.hearts));return '💖'.repeat(n)+'🤍'.repeat(MAX_HEARTS-n);}
  function refreshChallengeHUD(p) {
    const stars = $('#challengeStars'), streak = $('#challengeStreak'), level = $('#challengeLevel');
    if (stars) { stars.textContent = starIcons(p); stars.setAttribute('aria-label', '剩餘 '+p.hearts+' 顆愛心'); }
    if (streak) streak.textContent = p.streak;
    if (level) level.textContent = stageInfo(p).name+'｜'+tierForLevel(stageLevel(p)).name;
    document.querySelectorAll('.milestones .ms-dot').forEach((dot,i) => {
      const n=(i+1)*5;
      dot.classList.toggle('on',p.streak>=n && n%10!==0);
      dot.classList.toggle('big',p.streak>=n && n%10===0);
    });
  }

  // 難度分級依據 diffScore（答對往上升、答錯往下降）
  function tierForLevel(lv){return tierOf([0,0,5,15,25,35][lv]||0);}
  function tierOf(diffScore){
    if(diffScore<5)return {lv:1,name:'Lv.1 基礎認識',desc:'頂點、邊、角的分類'};
    if(diffScore<15)return {lv:2,name:'Lv.2 理解比較',desc:'大小、三角板、時鐘'};
    if(diffScore<25)return {lv:3,name:'Lv.3 圖形應用',desc:'直角、複合圖形、四邊形'};
    if(diffScore<35)return {lv:4,name:'Lv.4 操作挑戰',desc:'畫角、畫圖與綜合辨認'};
    return {lv:5,name:'Lv.5 綜合精熟',desc:'陌生情境及多步推理'};
  }

  // AI 弱點診斷引擎：分析哪個單元最常錯、為什麼一直錯，並生成個人化教學建議
  function analyzeWeakness(p) {
    const entries = Object.entries(p.weakStats || {}).filter(([, v]) => v.wrong > 0);
    if (!entries.length) return null;
    entries.sort((a, b) => (b[1].streakWrong * 3 + b[1].wrong) - (a[1].streakWrong * 3 + a[1].wrong));
    const [topSkill, stat] = entries[0];
    return {
      skillId: topSkill,
      skillName: SKILL_NAMES[topSkill] || topSkill,
      wrongCount: stat.wrong,
      streakWrong: stat.streakWrong,
      advice: stat.lastMisconception || '建議先放慢速度，拿三角板的直角比對看看喔！'
    };
  }

  // ---------- 過關／鼓勵小動畫（Pinky 與 Blues 輪流跳出） ----------
  const STK = '../../assets/chat-stickers/';
  const CHEERS = ['Good job!', 'Excellent!', '太棒了！', '好厲害！', 'Great!', '連對 5 題！'];
  const ENCOURAGE = ['😎 再加油哦！', '😎 努力哦！', '😎 繼續挑戰！', '😎 越來越強了！', '😎 你可以的！', '😎 差一點點！'];

  function celebrate(big, cheer, customText) {
    document.querySelectorAll('.cb-ov').forEach(x => x.remove());
    let turn = 0;
    try { turn = +(localStorage.getItem('linfamily_learn_cbturn') || 0); localStorage.setItem('linfamily_learn_cbturn', String(1 - turn)); } catch (e) {}
    const who = turn ? 'blues' : 'pinky';
    const img = who === 'pinky'
      ? (cheer ? pick(['pinky-6', 'pinky-4']) : pick(['pinky-4', 'pinky-6', 'pinky-3']))
      : (cheer ? pick(['blues-6', 'blues-new-3']) : pick(['blues-4', 'blues-6', 'blues-new-3']));
    const label = customText || pick(cheer ? ENCOURAGE : CHEERS);
    const ov = document.createElement('div');
    ov.className = 'cb-ov' + (big ? ' big' : '');
    const stars = Array.from({ length: cheer ? 10 : 18 }, () =>
      `<i style="left:${Math.round(Math.random() * 92)}%;animation-delay:${(Math.random() * .9).toFixed(2)}s">${pick(cheer ? ['💪', '💖', '✨'] : ['✨', '⭐', '🌟', '💖'])}</i>`
    ).join('');
    ov.innerHTML = `<div class="cb-stars">${stars}</div><div class="cb-text">${big ? '🏆 ' : ''}${esc(label)}</div>
      <img class="cb-one" src="${STK}${img}.webp" alt="${who}">`;
    document.body.append(ov);
    const off = () => ov.remove();
    ov.onclick = off;
    setTimeout(off, big ? 4400 : 3400);
  }

  // ---------- SVG 幾何繪圖引擎 ----------
  const deg2rad = d => d * Math.PI / 180;
  function polar(cx, cy, r, deg) {
    return [+(cx + r * Math.cos(deg2rad(deg))).toFixed(1), +(cy + r * Math.sin(deg2rad(deg))).toFixed(1)];
  }

  function svgAngle({ w = 240, h = 180, cx = 120, cy = 110, r1 = 80, r2 = 80, a1 = -140, a2 = -30, rightMark = false, arcMark = false, label = '', stroke = 'var(--text)', sw = 3 }) {
    const [x1, y1] = polar(cx, cy, r1, a1);
    const [x2, y2] = polar(cx, cy, r2, a2);
    let extra = '';
    if (rightMark) {
      const m = 16;
      const [px1, py1] = polar(cx, cy, m, a1);
      const [px2, py2] = polar(cx, cy, m, a2);
      const pxm = +(px1 + px2 - cx).toFixed(1), pym = +(py1 + py2 - cy).toFixed(1);
      extra += `<polyline points="${px1},${py1} ${pxm},${pym} ${px2},${py2}" fill="none" stroke="var(--bad)" stroke-width="2.5"/>`;
    } else if (arcMark) {
      const ar = 24;
      const [ax1, ay1] = polar(cx, cy, ar, a1);
      const [ax2, ay2] = polar(cx, cy, ar, a2);
      const diff = ((a2 - a1) % 360 + 360) % 360;
      const large = diff > 180 ? 1 : 0;
      extra += `<path d="M ${ax1} ${ay1} A ${ar} ${ar} 0 ${large} 1 ${ax2} ${ay2}" fill="none" stroke="var(--accent)" stroke-width="2.5"/>`;
    }
    if (label) {
      const mid = (a1 + a2) / 2;
      const [lx, ly] = polar(cx, cy, 38, mid);
      extra += `<text x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="central" font-size="18" font-weight="700" fill="var(--main)">${esc(label)}</text>`;
    }
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <polyline points="${x1},${y1} ${cx},${cy} ${x2},${y2}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${cx}" cy="${cy}" r="3.5" fill="${stroke}"/>
      ${extra}
    </svg>`;
  }

  function svgClock({ size = 160, hour = 3, min = 0, tag = '' }) {
    const cx = size / 2, cy = size / 2 + (tag ? 10 : 0), r = size * 0.4;
    let ticks = '';
    for (let i = 1; i <= 12; i++) {
      const ang = i * 30 - 90;
      const [tx, ty] = polar(cx, cy, r - 14, ang);
      const [x1, y1] = polar(cx, cy, r - 4, ang);
      const [x2, y2] = polar(cx, cy, r, ang);
      ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--text)" stroke-width="2"/>`;
      ticks += `<text x="${tx}" y="${ty}" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="700" fill="var(--text)">${i}</text>`;
    }
    const minAng = min * 6 - 90;
    const hourAng = ((hour % 12) + min / 60) * 30 - 90;
    const [mx, my] = polar(cx, cy, r - 20, minAng);
    const [hx, hy] = polar(cx, cy, r - 32, hourAng);
    const headTag = tag ? `<text x="${cx}" y="14" text-anchor="middle" font-size="18" font-weight="700" fill="var(--main)">${esc(tag)}</text>` : '';
    return `<svg width="${size}" height="${size + (tag ? 16 : 0)}" viewBox="0 0 ${size} ${size + (tag ? 16 : 0)}">
      ${headTag}
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="var(--card)" stroke="var(--text)" stroke-width="2.5"/>
      ${ticks}
      <line x1="${cx}" y1="${cy}" x2="${hx}" y2="${hy}" stroke="var(--text)" stroke-width="4" stroke-linecap="round"/>
      <line x1="${cx}" y1="${cy}" x2="${mx}" y2="${my}" stroke="var(--accent)" stroke-width="2.8" stroke-linecap="round"/>
      <circle cx="${cx}" cy="${cy}" r="3.5" fill="var(--text)"/>
    </svg>`;
  }

  function svgFrog({ spread = 45, label = '' }) {
    const w = 150, h = 115, cx = 75, cy = 78, len = 22;
    const half = spread / 2;
    const [x1, y1] = polar(cx, cy, len, -90 - half);
    const [x2, y2] = polar(cx, cy, len, -90 + half);
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <ellipse cx="75" cy="64" rx="46" ry="26" fill="#DCEBE6" stroke="var(--text)" stroke-width="2.2"/>
      <circle cx="52" cy="36" r="13" fill="#DCEBE6" stroke="var(--text)" stroke-width="2.2"/>
      <circle cx="98" cy="36" r="13" fill="#DCEBE6" stroke="var(--text)" stroke-width="2.2"/>
      <circle cx="52" cy="36" r="5" fill="var(--text)"/>
      <circle cx="98" cy="36" r="5" fill="var(--text)"/>
      <polyline points="${x1},${y1} ${cx},${cy} ${x2},${y2}" fill="none" stroke="var(--bad)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      ${label ? `<text x="75" y="104" text-anchor="middle" font-size="18" font-weight="700" fill="var(--main)">${esc(label)}</text>` : ''}
    </svg>`;
  }

  // ---------- 題庫生成器（支援兩段式提示 + AI 具體錯因診斷 + 弱點加權抽題） ----------
  // ---------- 原創練習卷題型與動態變化 ----------
  function addPracticeBuilders(builders, level) {
    // Original practice questions aligned to Grade 3, Unit 5; no third-party worksheets copied.
    const add = (lv, key, skill, build) => { if (level === lv) builders.push({key:'practice-'+key, skill, build}); };
    const choice = (q, answer, distractors, hint1, hint2, ex, media='') => {
      const opts = shuffle([answer, ...distractors]);
      return {type:'choice', q, opts, a:opts.indexOf(answer), media, hint1, hint2, ex,
        diagnose(i) { return '你選了「'+opts[i]+'」。'+ex; }};
    };
    const angles = ['銳角','直角','鈍角'];
    const category = d => d<90 ? angles[0] : d===90 ? angles[1] : angles[2];
    const other = (a, list) => list.filter(x=>x!==a);
    const diagram = (d, r1=47, r2=47, label='', rot=randInt(0,359)) =>
      svgAngle({w:126,h:126,cx:63,cy:63,r1,r2,a1:rot,a2:rot+d,arcMark:true,label,sw:2.6});
    const group = items => `<div class="row" style="justify-content:center;flex-wrap:wrap;gap:4px">${items.join('')}</div>`;
    add(1,'parts-count','parts',()=>{
      const vertex=pick([true,false]), a=vertex?'1 個':'2 個';
      return choice(vertex?'一個角有幾個頂點？':'一個角由幾條直直的邊組成？',a,other(a,['1 個','2 個','3 個','4 個']),
        '看看兩條直線相遇的地方。','角只有一個共同的起點，從這裡伸出兩條邊。','一個角有一個頂點和兩條直直的邊。',diagram(pick([40,90,130])));
    });
    add(1,'class-rule','classify',()=>{
      const t=pick(angles), a=t==='銳角'?'比直角小':t==='直角'?'和直角一樣大':'比直角大';
      return choice(`${t}和直角相比，有什麼關係？`,a,other(a,['比直角小','和直角一樣大','比直角大','由邊的長短決定']),
        '拿三角板的直角當標準。','銳角較尖，鈍角張得較開。',`${t}${a}。角的分類與邊長無關。`);
    });
    add(1,'daily-corner','has-angle',()=>{
      const answer=pick(['書本的方形角落','方形磁磚的角落','長方形桌面的角落','三角旗的尖端']);
      return choice('哪個地方可以找到由兩條直邊相接形成的角？',answer,['圓形硬幣的圓周','圓形盤子的圓周','圓形時鐘的外圍'],
        '找兩條直直的邊相遇的位置。','只有彎曲的圓周，不是這裡要找的角。',`${answer}有兩條直邊相遇，可找到角。`);
    });
    add(1,'triangle-parts','parts',()=>{
      const vertex=pick([true,false]);
      const unit=vertex?' 個':' 條';
      return choice(`一個三角形有幾${vertex?'個頂點':'條邊'}？`,'3'+unit,['1'+unit,'2'+unit,'4'+unit],
        '沿著三角形的外框數。','三角形有三個尖端，也有三條邊。','三角形有三個頂點、三條邊。',
        `<svg width="150" height="120" viewBox="0 0 150 120"><polygon points="18,105 132,105 65,15" fill="none" stroke="var(--text)" stroke-width="3"/></svg>`);
    });
    add(2,'equal-rotation','compare',()=>{
      const d=pick([35,50,65,90,115,140]), r=randInt(0,359);
      return choice('甲、乙兩個角的邊長和方向不同，角的大小有什麼關係？','兩角一樣大',['甲比較大','乙比較大','無法比較'],
        '想像把兩個角的頂點和其中一條邊對齊。','只要張開程度相同，邊畫得再長也不會改變角。','兩個角的張開程度相同，因此一樣大。',group([diagram(d,32,40,'甲',r),diagram(d,54,49,'乙',r+randInt(35,145))]));
    });
    add(2,'order-three','order',()=>{
      const ds=shuffle([randInt(30,55),90,randInt(120,150)]), labels=['甲','乙','丙'];
      const desc=pick([true,false]), a=labels.slice().sort((x,y)=>(desc?-1:1)*(ds[labels.indexOf(x)]-ds[labels.indexOf(y)])).join(desc?' ＞ ':' ＜ ');
      const all=['甲乙丙','甲丙乙','乙甲丙','乙丙甲','丙甲乙','丙乙甲'].map(x=>Array.from(x).join(desc?' ＞ ':' ＜ '));
      return choice(`把下面三個角由${desc?'大到小':'小到大'}排列。`,a,shuffle(other(a,all)).slice(0,3),
        '先找直角，再判斷比它小和比它大的角。','銳角最小，直角居中，鈍角最大。',`正確順序是 ${a}。`,group(ds.map((d,i)=>diagram(d,randInt(43,53),randInt(43,53),labels[i]))));
    });
    add(2,'clock-type','order',()=>{
      const h=pick([1,2,3,4,5,7,8,9,10,11]), d=Math.min(h,12-h)*30, a=category(d);
      return choice(`${h} 點整，時針和分針形成的較小的角是哪一種角？`,a,[...other(a,angles),'不是角'],
        '把分針當成角的一條邊、時針當成另一條邊。','將較小的開口和三角板的直角比較。',`${h} 點整的較小夾角是${a}。`,svgClock({hour:h,min:0}));
    });
    add(2,'open-close','compare',()=>{
      const wider=pick([true,false]), a=wider?'角變大':'角變小';
      const object=pick(['剪刀的兩片直刀刃','兩根一端固定的木條','兩根在一端相接的吸管']);
      return choice(`讓${object}的開口${wider?'張得更開':'合得更攏'}，形成的角會怎麼變？`,a,other(a,['角變大','角變小','角不變','只看邊長才能知道']),
        '想像兩條邊在同一個頂點轉動。','開口越大，角越大；開口越小，角越小。',`開口${wider?'變寬':'變窄'}，所以${a}。`);
    });
    add(3,'right-compare','count-right',()=>{
      const ds=shuffle([90,randInt(35,65),randInt(115,145),randInt(40,70)]), labels=['甲','乙','丙','丁'], a=labels[ds.indexOf(90)];
      return choice('下列哪一個角可以和三角板的直角完全重合？',a,other(a,labels),
        '把三角板的頂點和其中一邊對齊。','角的方向不同也可能是直角。',`${a}是直角，與三角板的直角一樣大。`,group(ds.map((d,i)=>diagram(d,47,47,labels[i]))));
    });
    add(3,'polygon-rights','count-right',()=>{
      const shapes=[
        {p:'24,20 126,20 126,98 24,98',n:4},
        {p:'24,20 126,98 24,98',n:1},
        {p:'32,20 125,20 105,98 12,98',n:0},
        {p:'24,20 105,20 135,98 24,98',n:2},
        {p:'24,20 126,20 126,56 78,56 78,98 24,98',n:5}
      ], s=pick(shapes), a=String(s.n)+' 個';
      const vals=['0 個','1 個','2 個','3 個','4 個','5 個','6 個'];
      return choice('數一數，這個圖形內部有幾個直角？',a,shuffle(other(a,vals)).slice(0,3),
        '沿著外框逐個檢查每個頂點的內角。','比直角大或小的內角都不要算進去。',`這個圖形共有 ${s.n} 個直角。`,
        `<svg width="168" height="140" viewBox="0 0 168 140"><g transform="translate(9 9)"><polygon points="${s.p}" fill="var(--main-soft)" stroke="var(--text)" stroke-width="2.8" stroke-linejoin="round"/></g></svg>`);
    });
    add(3,'rectangle-property','quad',()=>{
      const square=pick([true,false]), s=square?randInt(3,8):randInt(4,9), t=square?s:randInt(1,s-1);
      return choice(`一個四邊形有四個直角，四條邊依序長 ${s}、${t}、${s}、${t} 公分。它最適合稱為什麼？`,square?'正方形':'長方形（不是正方形）',
        square?['長方形（不是正方形）','三角形','圓形']:['正方形','三角形','圓形'],
        '先檢查四個角，再比較四條邊。','四個直角且四邊等長是正方形；只有對邊等長的是一般長方形。',square?'四個直角、四條邊等長，因此是正方形。':'四個直角、對邊等長而相鄰邊不同長，因此是長方形。');
    });
    add(3,'quad-common','quad',()=>{
      const a=pick(['都有 4 個直角','都有 4 條邊','都有 4 個頂點','相對的兩條邊一樣長']);
      return choice('下列哪一項是正方形與長方形共同具備的特徵？',a,['都只有 3 條邊','都沒有直角','都必須四條邊一樣長'],
        '想想兩種圖形的角、邊及頂點。','長方形的相鄰邊不一定等長。',`正方形與長方形${a.replace(/^都有/,'都有')}。`);
    });
    add(4,'mixed-count','escape',()=>{
      const ds=shuffle([randInt(32,62),randInt(35,65),90,randInt(115,150),pick([45,90,130]),pick([40,90,140])]);
      const t=pick(angles), n=ds.filter(d=>category(d)===t).length, a=n+' 個';
      return choice(`觀察六個角，只數${t}，一共有幾個？`,a,shuffle(other(a,['0 個','1 個','2 個','3 個','4 個','5 個','6 個'])).slice(0,3),
        '先把每個角和直角比較。',`找出${t}並逐一計數，不要把其他種類算進去。`,`其中${t}共有 ${n} 個。`,group(ds.map((d,i)=>diagram(d,40,45,String(i+1)))));
    });
    add(4,'grid-draw-plan','draw-angle',()=>{
      const target=pick(angles), pts=shuffle([{name:'甲',p:[4,1],t:'銳角'},{name:'乙',p:[2,0],t:'直角'},{name:'丙',p:[0,1],t:'鈍角'},{name:'丁',p:[4,3],t:'銳角'}].slice(0,3).concat([{name:'戊',p:[0,2],t:'平直'}]));
      const x=c=>25+40*c,y=r=>23+40*r; let grid='';
      for(let i=0;i<5;i++){grid+=`<line x1="${x(i)}" y1="${y(0)}" x2="${x(i)}" y2="${y(4)}" stroke="var(--line)"/><line x1="${x(0)}" y1="${y(i)}" x2="${x(4)}" y2="${y(i)}" stroke="var(--line)"/>`;}
      const media=`<svg width="215" height="210" viewBox="0 0 215 210">${grid}<line x1="${x(2)}" y1="${y(2)}" x2="${x(4)}" y2="${y(2)}" stroke="var(--text)" stroke-width="4"/><circle cx="${x(2)}" cy="${y(2)}" r="5" fill="var(--text)"/>${pts.map(v=>`<circle cx="${x(v.p[0])}" cy="${y(v.p[1])}" r="4" fill="var(--main)"/><text x="${x(v.p[0])+8}" y="${y(v.p[1])-7}" fill="var(--text)" font-size="14">${v.name}</text>`).join('')}</svg>`;
      const a=pts.find(v=>v.t===target).name;
      return choice(`從黑點再連一條線到哪個點，可以和原本的黑線形成${target}？`,a,other(a,pts.map(v=>v.name)),
        '黑點是共同的頂點，原本的黑線是其中一條邊。','想像另一條邊和原本黑線形成的較小夾角，再與直角比較。',`連到${a}點會形成${target}。`,media);
    });
    add(4,'draw-square','draw-rect',()=>{
      const n=randInt(2,5);
      return {type:'grid-rect',q:`每格邊長是 1 公分，請點選兩個對角頂點，畫一個邊長 ${n} 公分的正方形。`,
        cols:8,rows:7,longLen:n,shortLen:n,
        hint1:'正方形的四條邊都一樣長。',hint2:`橫向、直向都要數 ${n} 個格子間隔。`,
        diagnose(w,h){return `要畫出橫向與直向都是 ${n} 格的正方形。`;},ex:`正方形的四條邊都是 ${n} 公分，四個角都是直角。`};
    });
  }

  function addWorksheetBasics(builders, level) {
    // Coverage checklist: Boyo Grade 3 non-number workbook pp.89–92; Unit 5 worksheet
    // (KLPS, round 9); SMPS 112 semester 1 p.1. Original diagrams and wording.
    const add=(lv,key,skill,build)=>{if(level===lv) builders.push({key:'worksheet-'+key,skill,build});};
    const choice=(q,answer,wrong,hint1,hint2,ex,media='')=>{
      const opts=shuffle([answer,...wrong]);
      return {type:'choice',q,opts,a:opts.indexOf(answer),hint1,hint2,ex,media,diagnose(i){return '你選了「'+opts[i]+'」。'+ex;}};
    };
    const other=(a,arr)=>arr.filter(x=>x!==a);
    const group=arr=>`<div class="row" style="justify-content:center;flex-wrap:wrap;gap:3px">${arr.join('')}</div>`;
    const draw=(d,label='',rot=-d,r1=43,r2=43)=>svgAngle({w:124,h:124,cx:62,cy:62,r1,r2,a1:rot,a2:rot+d,arcMark:true,label});
    const poly=(points,marks='')=>`<svg width="230" height="175" viewBox="0 0 230 175"><polygon points="${points}" fill="none" stroke="var(--text)" stroke-width="3" stroke-linejoin="round"/>${marks}</svg>`;
    add(1,'polygon-corners','has-angle',()=>{
      const n=pick([3,4,5,6,8]), pts=Array.from({length:n},(_,i)=>polar(115,87,63,-90+i*360/n));
      const marks=pts.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="5" fill="var(--main)"/>`).join('');
      const a=n+' 個';
      return choice('沿著這個圖形的外框，每個藍綠色點都是兩條直邊相接的地方。共有幾個角？',a,other(a,[n-1,n,n+1,n+2].map(x=>x+' 個')),
        '沿著外框數尖端，不要漏掉。','每個兩條直邊相接的頂點對應一個角。',`這個圖形有 ${n} 個角。`,poly(pts.map(p=>p.join(',')).join(' '),marks));
    });
    add(1,'geometry-facts','parts',()=>{
      const facts=[['五邊形共有幾個角？','5 個',['3 個','4 個','6 個']],['等邊三角形共有幾個角？','3 個',['2 個','4 個','5 個']],['直角三角形共有幾個直角？','1 個',['0 個','2 個','3 個']],['正方形共有幾個直角？','4 個',['1 個','2 個','3 個']],['一個直角的大小是多少度？','90 度',['45 度','60 度','120 度']]];
      const [q,a,w]=pick(facts);
      return choice(q,a,w,'想像你手上的三角板或正方形。','可以畫出圖形，再數角或與三角板的直角比較。','正確答案是 '+a+'。');
    });
    add(2,'compare-sign','compare',()=>{
      const ds=pick([[35,65],[45,130],[140,70],[60,30],[125,50],[110,150]]), a=ds[0]>ds[1]?'＞':'＜';
      return choice('左邊的角和右邊的角相比，中間應填哪個符號？',a,other(a,['＞','＜','＝']),
        '先比兩個角張開的程度。','符號開口較寬的一端朝向較大的角。',`應填 ${a}。`,group([draw(ds[0]),draw(ds[1])]));
    });
    add(2,'same-kind-order','order',()=>{
      const ds=shuffle(pick([[25,50,130],[115,50,145],[90,135,40],[25,45,70],[105,130,155]])),labels=['甲','乙','丙'];
      const a=labels.slice().sort((x,y)=>ds[labels.indexOf(y)]-ds[labels.indexOf(x)]).join('、');
      const all=['甲乙丙','甲丙乙','乙甲丙','乙丙甲','丙甲乙','丙乙甲'].map(x=>Array.from(x).join('、'));
      return choice('依照角的大小，把最大、第二大、最小的角依序排出來。',a,shuffle(other(a,all)).slice(0,3),
        '兩個銳角也可能大小不同，鈍角也是。','想像將頂點和一條邊對齊，再看開口。',`從大到小是 ${a}。`,group(ds.map((d,i)=>draw(d,labels[i],pick([-d,15,110])))));
    });
    add(2,'triangle-board-pair','compare',()=>{
      // 45-45-90 and 30-60-90 triangles, each with a right angle at the upper/left corner.
      const left=`<svg width="158" height="155" viewBox="0 0 158 155"><path d="M25 25 L25 125 L125 125 Z" fill="var(--main-soft)" stroke="var(--text)" stroke-width="2.5"/><text x="16" y="19" fill="var(--text)">甲</text><text x="12" y="145" fill="var(--text)">乙</text><text x="131" y="140" fill="var(--text)">丙</text></svg>`;
      const right=`<svg width="158" height="155" viewBox="0 0 158 155"><path d="M22 25 L142 25 L22 94.282 Z" fill="var(--main-soft)" stroke="var(--text)" stroke-width="2.5"/><text x="8" y="18" fill="var(--text)">丁</text><text x="139" y="17" fill="var(--text)">戊</text><text x="8" y="112" fill="var(--text)">己</text></svg>`;
      const tasks=[['左邊三角板中，哪個角與甲一樣大？','丙',['乙','丁','戊']],['兩個三角板的六個角中，哪個最小？','戊',['甲','己','丁']],['右邊三角板中，哪個角與乙一樣大？','丁',['戊','己','甲']]];
      const [q,a,w]=pick(tasks);
      return choice(q,a,w,'觀察三角板的三個角，找出直角及較尖的角。','可以把兩個角的頂點和其中一條邊想像成重疊。',`答案是角${a}。`,group([left,right]));
    });
    add(2,'fan-largest','compare',()=>{
      const ds=shuffle([35,65,115]),labels=['甲','乙','丙'],a=labels[ds.indexOf(115)];
      const fans=ds.map((d,i)=>{
        const [x1,y1]=polar(60,99,65,-90-d/2),[x2,y2]=polar(60,99,65,-90+d/2);
        return `<svg width="120" height="124" viewBox="0 0 120 124"><path d="M60 99 L${x1} ${y1} A65 65 0 0 1 ${x2} ${y2} Z" fill="var(--main-soft)" stroke="var(--text)" stroke-width="2.5"/><text x="60" y="119" text-anchor="middle" fill="var(--text)">${labels[i]}</text></svg>`;
      });
      return choice('三把扇子的開口不同，哪把扇子張開的角最大？',a,other(a,labels),'看看扇子兩條直邊。','開得最寬的扇子，它的角最大。',`${a}的開口最大。`,group(fans));
    });
    add(2,'clock-largest','order',()=>{
      const hs=shuffle([2,3,5]),labels=['甲','乙','丙'],a=labels[hs.indexOf(5)];
      return choice('比較三個鐘面，哪個鐘面時針與分針之間較小的角最大？',a,other(a,labels),'分針都是指向12。','比較各時針離分針的張開程度。',`${a}的較小夾角最大。`,group(hs.map((h,i)=>svgClock({size:105,hour:h,min:0,tag:labels[i]}))));
    });
    add(2,'gray-white-smaller','compare',()=>{
      const ds=pick([[40,75],[80,35]]), a=ds[0]<ds[1]?'灰色角':'白色角',cx=110,cy=145,r=100,base=-150;
      const pts=[base,base+ds[0],base+ds[0]+ds[1]].map(d=>polar(cx,cy,r,d));
      const media=`<svg width="240" height="170" viewBox="0 0 240 170"><polygon points="${cx},${cy} ${pts[0]} ${pts[1]}" fill="#969696" stroke="var(--text)" stroke-width="2"/><polygon points="${cx},${cy} ${pts[1]} ${pts[2]}" fill="#fff" stroke="var(--text)" stroke-width="2"/><text x="18" y="158" fill="var(--text)" font-size="13">灰色與白色各是一個角</text></svg>`;
      return choice('兩個角共用一條邊，哪個角比較小？',a,other(a,['灰色角','白色角','一樣大']),'兩個角的頂點重合。','直接看兩塊區域哪一塊開口較窄。',`${a}的開口較窄。`,media);
    });
    add(3,'pentagon-obtuse','count-right',()=>{
      const pts=[[30,55],[105,35],[195,80],[140,145],[55,145]];
      const n=pts.filter((p,i)=>{const u=pts[(i+4)%5],v=pts[(i+1)%5];return (u[0]-p[0])*(v[0]-p[0])+(u[1]-p[1])*(v[1]-p[1])<0;}).length,a=n+' 個';
      return choice('數一數這個五邊形內部有幾個鈍角。',a,other(a,['2 個','3 個','4 個','5 個']),'沿圖形外框逐個檢查。','只數比直角大的內角。',`此圖有 ${n} 個鈍角。`,poly(pts.map(p=>p.join(',')).join(' ')));
    });
    add(3,'square-recognition','quad',()=>{
      const items=shuffle([{t:'square',p:'40,35 100,35 100,95 40,95',rot:25},{t:'rectangle',p:'25,35 115,35 115,95 25,95',rot:0},{t:'rhombus',p:'35,65 70,25 105,65 70,105',rot:12}]);
      // Use a non-square rhombus (horizontal and vertical diagonals unequal).
      items.find(x=>x.t==='rhombus').p='25,65 70,35 115,65 70,95';
      const labels=['甲','乙','丙'],a=labels[items.findIndex(x=>x.t==='square')];
      const media=group(items.map((x,i)=>`<svg width="140" height="140" viewBox="0 0 140 140"><g transform="rotate(${x.rot} 70 65)"><polygon points="${x.p}" fill="var(--main-soft)" stroke="var(--text)" stroke-width="2.5"/></g><text x="70" y="132" text-anchor="middle" fill="var(--text)">${labels[i]}</text></svg>`));
      return choice('哪個圖形是正方形？注意旋轉方向不影響圖形名稱。',a,other(a,labels),'正方形要同時有四個直角。','四條邊也必須等長。',`${a}符合正方形的兩項條件。`,media);
    });
    add(3,'mark-right-shapes','count-right',()=>{
      const shapes=shuffle([{p:'20,25 95,25 20,90',n:1,t:'triangle'},{p:'15,25 105,25 105,85 15,85',n:4,t:'rectangle'},{p:'30,25 90,25 90,85 30,85',n:4,t:'square'},{p:'35,25 105,25 85,85 15,85',n:0,t:'parallelogram'}]),labs=['甲','乙','丙','丁'];
      const a=labs[shapes.findIndex(x=>x.n===0)],w=other(a,labs);
      const media=group(shapes.map((x,i)=>`<svg width="120" height="120" viewBox="0 0 120 120"><polygon points="${x.p}" fill="none" stroke="var(--text)" stroke-width="2.5"/><text x="60" y="112" text-anchor="middle" fill="var(--text)">${labs[i]}</text></svg>`));
      return choice('哪一個圖形沒有直角？',a,w,'每個頂點都可以用三角板比對。','找出四個圖形中沒有直角的那一個。',`${a}沒有直角，其餘都有。`,media);
    });
    add(4,'directional-drawing','draw-angle',()=>{
      const right=pick([true,false]), targetType=right?'right':'acute',vertex=[2,2],fixedPt=right?[5,2]:[5,4];
      return {type:'grid-angle',q:right?'以黑點為頂點，畫出開口朝上的直角。':'以黑點為頂點，畫出開口朝下的銳角。',
        cols:7,rows:7,vertex,fixedPt,targetType,
        acceptPoint:pt=>right?pt[1]<vertex[1]:pt[1]>vertex[1],
        markRight:right,
        hint1:right?'另一條邊要垂直往上。':'另一條邊要往下，並讓夾角比直角小。',
        hint2:right?'選擇黑點正上方的格點。':'試著選擇黑點的右下方格點，注意不要與原本的線重疊。',
        diagnose(){return '除了角的大小，還要檢查題目要求的開口方向。';},
        ex:right?'黑點正上方的格點可以畫出朝上的直角。':'兩條邊朝下張開，且夾角小於直角。'};
    });
  }

  function addWorksheetMarking(builders,level) {
    const add=(lv,key,skill,build)=>{if(level===lv)builders.push({key:'worksheet-'+key,skill,build});};
    const pointQ=(q,points,correct,paths,markRight=false)=>({type:'point-select',q,points,correct,paths,markRight,
      hint1:'沿著外框檢查每一個標示點，兩條直邊相遇才是角。',
      hint2:markRight?'拿三角板的直角比對，只選內角與直角一樣大的頂點。':'不在兩條直邊相交處的點不要選。',
      diagnose(){return '再檢查是否漏選了正確位置，或選到了不符合條件的位置。';},
      ex:`正確位置共 ${correct.length} 處，分別是 ${correct.map(i=>points[i].label).join('、')}。`});
    const labelPoints=pts=>pts.map(([x,y],i)=>({x,y,label:String.fromCharCode(65+i)}));
    add(1,'tap-corners','has-angle',()=>{
      const n=pick([3,4,5,6,8]),vertices=Array.from({length:n},(_,i)=>polar(120,91,63,-90+i*360/n));
      const pts=[];const correct=[];
      vertices.forEach((v,i)=>{correct.push(pts.length);pts.push(v);const u=vertices[(i+1)%n];pts.push([(v[0]+u[0])/2,(v[1]+u[1])/2]);});
      return pointQ('點選圖形外框上所有形成角的位置，再按檢查。',labelPoints(pts),correct,
        `<polygon points="${vertices.map(v=>v.join(',')).join(' ')}" fill="none" stroke="var(--text)" stroke-width="3" stroke-linejoin="round"/>`);
    });
    add(3,'tap-rights','count-right',()=>{
      const shapes=[[[45,35],[185,35],[185,140],[45,140]],[[45,35],[185,140],[45,140]],[[35,35],[165,35],[200,140],[35,140]],[[35,35],[175,35],[205,130],[65,130]]];
      const pts=pick(shapes);const correct=pts.map((p,i)=>{const a=pts[(i+pts.length-1)%pts.length],b=pts[(i+1)%pts.length];return (a[0]-p[0])*(b[0]-p[0])+(a[1]-p[1])*(b[1]-p[1])===0?i:-1;}).filter(i=>i>=0);
      return pointQ('點選這個圖形的所有直角頂點，再按檢查。如果沒有直角，直接檢查。',labelPoints(pts),correct,
        `<polygon points="${pts.map(p=>p.join(',')).join(' ')}" fill="none" stroke="var(--text)" stroke-width="3" stroke-linejoin="round"/>`,true);
    });
    add(2,'pencil-move','compare',()=>{
      const smaller=pick([true,false]),d=smaller?35:110,opts=shuffle(['變大','變小','不變']),a=smaller?'變小':'變大',cx=110,cy=105,r=72;
      const [ax,ay]=polar(cx,cy,r,-65),[bx,by]=polar(cx,cy,r,-d);
      return {type:'choice',q:'黑色鉛筆不動，另一枝鉛筆從藍色實線轉到虛線位置。兩枝鉛筆夾出的角會如何變化？',opts,a:opts.indexOf(a),
        media:`<svg width="230" height="150" viewBox="0 0 230 150"><line x1="${cx}" y1="${cy}" x2="182" y2="${cy}" stroke="var(--text)" stroke-width="5"/><line x1="${cx}" y1="${cy}" x2="${ax}" y2="${ay}" stroke="var(--main)" stroke-width="5"/><line x1="${cx}" y1="${cy}" x2="${bx}" y2="${by}" stroke="var(--main)" stroke-dasharray="5 4" stroke-width="3"/><circle cx="${cx}" cy="${cy}" r="4" fill="var(--text)"/></svg>`,
        hint1:'黑色鉛筆是固定的那一邊。',hint2:'比較實線與虛線和黑線形成的開口。',diagnose(){return '角的大小只與開口有關。';},ex:`轉動後開口${a}。`};
    });
  }

  function addMasteryBuilders(builders,level){
    const add=(key,skill,build)=>{if(level===5)builders.push({key:'mastery-'+key,skill,build});};
    const choice=(q,a,w,h1,h2,ex,media='')=>{const opts=shuffle([a,...w]);return {type:'choice',q,opts,a:opts.indexOf(a),hint1:h1,hint2:h2,ex,media,diagnose(){return ex;}};};
    const group=a=>`<div class="row" style="justify-content:center;flex-wrap:wrap">${a.join('')}</div>`;
    const pic=(d,r,label='')=>{const a=randInt(0,359);return svgAngle({w:140,h:140,cx:70,cy:70,r1:r,r2:r,a1:a,a2:a+d,arcMark:true,label});};
    const kinds=['銳角','直角','鈍角'],kind=d=>d<90?kinds[0]:d===90?kinds[1]:kinds[2];
    add('equal-reason','compare',()=>{const d=pick([35,50,65,90,120,145]);return choice('甲、乙兩個角一樣大，但邊的長短不同。哪一個理由正確？','兩個角的張開程度相同',['兩個角的邊一樣長','兩個角的方向相同','兩個角必須都是直角'],'想像將頂點與一條邊對齊。','角的大小只看開口。','開口相同，角就相等。',group([pic(d,38,'甲'),pic(d,61,'乙')]));});
    add('clock-change','order',()=>{const [h,n]=pick([[1,2],[2,2],[3,2],[7,2],[8,1],[9,2],[10,1],[1,1],[3,1]]),end=h+n,a=kind(Math.min(end,12-end)*30);return choice(`現在是 ${h} 點整，再過 ${n} 小時，時針與分針形成的較小角是哪一種？`,a,kinds.filter(x=>x!==a),'先算幾點。','分針指向12，想像時針的新位置。',`${end} 點整的較小角是${a}。`,svgClock({hour:h,min:0}));});
    add('split-rights','count-right',()=>{const flip=pick([true,false]),media=`<svg width="240" height="172" viewBox="0 0 240 172"><g transform="${flip?'translate(240 0) scale(-1 1)':''}"><rect x="18" y="18" width="204" height="132" fill="var(--main-soft)" stroke="var(--text)" stroke-width="3"/><path d="M120 18 V150 M18 18 L120 150" fill="none" stroke="var(--text)" stroke-width="3"/></g></svg>`;return choice('長方形分成三個小圖形，各小圖形的直角數量加起來是多少？','6 個',['4 個','5 個','8 個'],'分開數三個小圖形。','兩個三角形各一個直角，小長方形有四個。','1＋1＋4＝6 個。',media);});
    add('square-conditions','quad',()=>{const n=randInt(3,8);return choice(`一個四邊形四條邊都是 ${n} 公分，還需要知道什麼才能確定它是正方形？`,'四個角都是直角',['有四個頂點','對邊等長','有一個銳角'],'四邊等長也可能是斜斜的菱形。','正方形還需要四個直角。','四邊等長而且四角都是直角。');});
    add('mixed-count','escape',()=>{const n=randInt(5,8),ds=Array.from({length:n},()=>pick([randInt(30,65),90,randInt(115,150)])),a=ds.filter(d=>d<90).length,b=ds.filter(d=>d===90).length,c=n-a-b;return {type:'escape-code',q:`圖中共有 ${n} 個角，分別填出銳角、直角、鈍角的個數。`,media:group(ds.map((d,i)=>pic(d,50,String(i+1)))),ans:[a,b,c],hint1:'先找直角，再找比直角小、大的角。',hint2:`三種角加起來是 ${n} 個。`,diagnose(){return '逐一分類，不要重複計算。';},ex:`銳角 ${a} 個、直角 ${b} 個、鈍角 ${c} 個。`};});
    add('rotated-draw','draw-angle',()=>{const v=[3,3],d=pick([[2,1],[1,2],[-2,1],[1,-2],[-1,-2],[2,-1]]),t=pick(['right','acute','obtuse']),name={right:'直角',acute:'銳角',obtuse:'鈍角'}[t];return {type:'grid-angle',q:`以黑點為頂點、斜斜的黑線為一邊，畫出一個${name}。`,cols:7,rows:7,vertex:v,fixedPt:[v[0]+d[0],v[1]+d[1]],targetType:t,hint1:'想像把三角板的一邊沿著黑線放好。',hint2:'看張開的程度，別只看線的方向。',diagnose(){return '轉動方向不會改變角的種類。';},ex:`符合${name}的畫法可能不只一種，與直角比較即可。`};});
    add('card-draw','draw-rect',()=>{const longLen=randInt(4,6),shortLen=randInt(2,3);return {type:'grid-rect',q:`要做一張長 ${longLen} 公分、寬 ${shortLen} 公分的卡片。每格 1 公分，請畫出長方形。`,cols:8,rows:8,longLen,shortLen,hint1:'先數長邊的格子，再數短邊。',hint2:`兩個對角頂點的橫、直距離是 ${longLen} 格與 ${shortLen} 格。`,diagnose(){return '檢查格子間隔與長寬。';},ex:`長 ${longLen} 公分、寬 ${shortLen} 公分，四角都是直角。`};});
    add('near-right','classify',()=>{const d=pick([75,85,90,95,105]),a=kind(d);return choice('這個角接近直角。仔細觀察，它是哪一種角？',a,kinds.filter(x=>x!==a),'不要只看線的方向。','想像三角板的直角與其中一邊重合。',`這是${a}。`,pic(d,62));});
    add('combined-order','order',()=>{const ds=shuffle([randInt(30,50),randInt(60,80),randInt(110,150)]),labels=['甲','乙','丙'],a=labels.slice().sort((x,y)=>ds[labels.indexOf(x)]-ds[labels.indexOf(y)]).join('、'),all=['甲乙丙','甲丙乙','乙甲丙','乙丙甲','丙甲乙','丙乙甲'].map(x=>Array.from(x).join('、'));return choice('有兩個銳角和一個鈍角。忽略邊長，按角的大小從小到大排列。',a,shuffle(all.filter(x=>x!==a)).slice(0,3),'先找出鈍角。','再比較兩個銳角的開口。',`由小到大：${a}。`,group(ds.map((d,i)=>pic(d,pick([39,48,61]),labels[i]))));});
    add('unknown-corner','parts',()=>{const n=pick([4,5,6,7]),pts=Array.from({length:n},(_,i)=>polar(80,80,57,-90+360*i/n)),media=`<svg width="160" height="160" viewBox="0 0 160 160"><polygon points="${pts.map(p=>p.join(',')).join(' ')}" fill="none" stroke="var(--text)" stroke-width="3"/></svg>`;return choice('沿著這個圖形走一圈，每次在兩條直邊相接的頂點轉彎。總共會經過幾個頂點？',n+' 個',[n-1,n+1,n+2].map(x=>x+' 個'),'從任一個頂點開始。','數一圈，不要把起點算兩次。',`共有 ${n} 個頂點。`,media);});
  }

  function addCurriculumBuilders(builders,level){
    const add=(lv,key,skill,build)=>{if(level===lv)builders.push({key:'curr-'+key,topic:key,skill,build});};
    const labels=['甲','乙','丙','丁','戊','己','庚','辛'];
    const kinds=['銳角','直角','鈍角'],kind=d=>d<90?kinds[0]:d===90?kinds[1]:kinds[2];
    const group=a=>`<div class="row" style="justify-content:center;flex-wrap:wrap;gap:8px">${a.join('')}</div>`;
    const angle=(d,label='',r=52,rot=randInt(0,359))=>svgAngle({w:140,h:140,cx:70,cy:70,r1:r,r2:r,a1:rot,a2:rot+d,arcMark:true,label});
    const poly=(pts,extra='',w=240,h=180)=>`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><polygon points="${pts.map(p=>p.join(',')).join(' ')}" stroke="var(--text)" stroke-width="2.8" fill="var(--main-soft)" stroke-linejoin="round"/>${extra}</svg>`;
    const mk=(q,h1,h2,ex,media='')=>({q,hint1:h1,hint2:h2,ex,media,diagnose(){return '再看一次圖形和題目的條件。';}});
    const choice=(q,a,w,h1,h2,ex,media='')=>{const opts=shuffle([a,...w]);return {...mk(q,h1,h2,ex,media),type:'choice',opts,a:opts.indexOf(a)};};
    const num=(q,a,h1,h2,ex,media='')=>({...mk(q,h1,h2,ex,media),type:'number',ans:a});
    const multi=(q,opts,correct,h1,h2,ex,media='')=>({...mk(q,h1,h2,ex,media),type:'multi',opts,correct});
    const seq=(q,opts,correct,h1,h2,ex,media='')=>({...mk(q,h1,h2,ex,media),type:'sequence',opts,correct});
    const mark=(q,pts,correct,paths,h1,h2,ex)=>({...mk(q,h1,h2,ex),type:'point-select',points:pts.map(([x,y],i)=>({x,y,label:labels[i]||String(i+1)})),correct,paths});
    const path=(pts,fill='none')=>`<path d="M${pts.map(p=>p.join(' ')).join(' L')} Z" fill="${fill}" stroke="var(--text)" stroke-width="3" stroke-linejoin="round"/>`;
    const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
    const dot=(p,a,b)=>(a[0]-p[0])*(b[0]-p[0])+(a[1]-p[1])*(b[1]-p[1]);
    const isInnerRight=(pts,i)=>{const p=pts[i],a=pts[(i+pts.length-1)%pts.length],b=pts[(i+1)%pts.length],cross=(p[0]-a[0])*(b[1]-p[1])-(p[1]-a[1])*(b[0]-p[0]),area=pts.reduce((v,x,j)=>v+x[0]*pts[(j+1)%pts.length][1]-x[1]*pts[(j+1)%pts.length][0],0);return dot(p,a,b)===0&&cross*area>0;};
    const nRight=pts=>pts.filter((p,i)=>isInnerRight(pts,i)).length;
    const shapes=[[[35,30],[200,30],[200,75],[130,75],[130,145],[35,145]],[[30,35],[170,35],[210,140],[30,140]],[[45,20],[205,95],[45,150]],[[30,35],[210,35],[175,145],[60,145]]];
    add(1,'vertex','parts',()=>{const pts=[[45,125],[120,35],[200,125]],v=pick([0,1,2]);return mark('選出圖中兩條邊相接、形成指定角的頂點。',pts,[v],path(pts,'var(--main-soft)')+`<circle cx="${pts[v][0]}" cy="${pts[v][1]}" r="22" fill="none" stroke="var(--accent)" stroke-dasharray="4 4" stroke-width="2"/>`,'看虛線圈住的角。','兩條直邊相接的那一點就是頂點。',`指定頂點是${labels[v]}。`);});
    add(1,'sides','parts',()=>{const n=randInt(3,7);return num(`有 ${n} 個互不相連的角，每個角都由兩條直邊組成。全部共有幾條邊？`,2*n,'每個角有兩條邊。','把每個角的邊加起來。',`${n} 個角共有 ${2*n} 條邊。`,group(Array.from({length:n},()=>angle(pick([45,90,125]),'',40))));});
    add(1,'notation','parts',()=>{const i=randInt(0,2),pts=[[42,134],[120,35],[201,134]],a='角'+labels[i];return choice('圖中橙色記號標示的角，可以用哪一個名稱表示？',a,labels.slice(0,3).filter((_,j)=>j!==i).map(x=>'角'+x),'角的名稱要對應頂點。','找橙色記號所在的頂點。',`橙色記號表示${a}。`,poly(pts,pts.map((p,j)=>`<circle cx="${p[0]}" cy="${p[1]}" r="15" fill="${i===j?'var(--accent)':'var(--card)'}"/><text x="${p[0]}" y="${p[1]+5}" text-anchor="middle" fill="var(--text)" font-size="15">${labels[j]}</text>`).join('')));});
    add(1,'curves','has-angle',()=>{const opts=shuffle(['兩根直吸管相交','圓形杯口','彎曲的半圓弧','正方形紙的角落','兩根直木棒的一端相接']);return multi('選出所有能形成角的位置。',opts,opts.map((x,i)=>/直吸管|正方形|直木棒/.test(x)?i:-1).filter(i=>i>=0),'角需要兩條直的邊。','兩條直邊必須相接。','直吸管、正方形角落、直木棒可以形成角。');});
    add(1,'corners','has-angle',()=>{const pts=pick(shapes);return num('沿著圖形外框，數一數有幾個角。',pts.length,'從一個頂點開始沿外框數。','不要把同一頂點算兩次。',`共有 ${pts.length} 個角。`,poly(pts));});
    add(2,'trace','draw-angle',()=>{const d=pick([[2,1],[1,2],[-2,1],[-1,2]]),v=[3,3],u=[d[1],-d[0]];return {...mk('描下三角板的直角：黑線是其中一邊，請點出另一邊經過的指定一側格點。','沿著已知的黑線想像放置三角板。','另一邊必須與黑線垂直，且在橙色提示方向一側。','兩邊垂直就是直角。'),q:'黑線代表三角板直角的一邊，請在格點上畫出另一邊，描出相同大小的直角。',type:'grid-angle',cols:7,rows:7,vertex:v,fixedPt:[v[0]+d[0],v[1]+d[1]],targetType:'right',hint2:'另一條線要與黑線垂直。'};});
    add(2,'opening','compare',()=>{const a=randInt(35,75),b=randInt(105,145),ds=shuffle([a,b]),correct=ds[0]<ds[1]?'變大':'變小';return choice('同一把剪刀由左圖轉到右圖，角的大小如何改變？',correct,['變大','變小','不變'].filter(x=>x!==correct),'只比較開口。','剪刀本身的長度沒有改變。',`角${correct}。`,group([angle(ds[0],'原來'),angle(ds[1],'後來')]));});
    add(2,'direct','compare',()=>{const d=pick([40,55,70,110,130]),e=pick([d,d+15,d-15]),a=d===e?'一樣大':d>e?'甲較大':'乙較大',rot=pick([-150,-100,-30]);const q=choice('將兩角的頂點和一條邊對齊後，哪個角較大？',a,['甲較大','乙較大','一樣大'].filter(x=>x!==a),'先把頂點重合。','再讓一條邊重合，比較另外一條邊。',`比較開口後，${a}。`,group([angle(d,'甲',58,rot),angle(e,'乙',45,rot+60)]));q.tool={angles:[d,e]};return q;});
    add(2,'indirect','compare',()=>{const d=pick([35,50,65,110,130]),e=pick([d,d+15,d-15]),a=d===e?'一樣大':d>e?'甲較大':'乙較大';const q=choice('兩個角不能直接搬動。使用透明紙工具，先描甲角，再移到乙角比一比。',a,['甲較大','乙較大','一樣大'].filter(x=>x!==a),'把甲角的開口保存在透明紙上。','將透明紙移到乙角，頂點及一邊對齊。',`${a}。`,group([angle(d,'甲',45),angle(e,'乙',60)]));q.tool={angles:[d,e],trace:true};return q;});
    add(2,'length','compare',()=>{const a=randInt(35,65),b=randInt(100,135);return choice('甲的邊比較長，乙的邊比較短。哪個角比較大？','乙',['甲','一樣大','不能比較'],'邊長不是角的大小。','比較張開的程度。','乙的開口較大。',group([angle(a,'甲',63),angle(b,'乙',40)]));});
    add(2,'rotation','compare',()=>{const d=pick([40,65,90,120,140]),e=d+15,ds=shuffle([d,d,e]);return multi('三個角轉向不同，選出大小相同的兩個角。',labels.slice(0,3),ds.map((x,i)=>x===d?i:-1).filter(i=>i>=0),'轉動角不會改變開口。','想像讓頂點和一邊重疊。','兩個開口相同的角大小相等。',group(ds.map((x,i)=>angle(x,labels[i],pick([43,58])))));});
    add(2,'arc','compare',()=>{const d=pick([50,70,110,130]);return choice('同樣大小的兩個角，甲的弧線記號畫得比較遠。角的大小有沒有改變？','沒有改變',['甲變大','乙變大','不能判斷'],'弧線只是用來標示角。','看兩條邊的張開程度。','記號大小不影響角的大小。',group([42,19].map((r,i)=>{const a=-150,b=a+d,pt=(rr,t)=>[70+rr*Math.cos(t*Math.PI/180),70+rr*Math.sin(t*Math.PI/180)],p=pt(r,a),z=pt(r,b);return `<svg width="140" height="140" viewBox="0 0 140 140"><path d="M${pt(58,a).join(' ')} L70 70 L${pt(58,b).join(' ')}" stroke="var(--text)" stroke-width="3" fill="none"/><path d="M${p.join(' ')} A${r} ${r} 0 0 1 ${z.join(' ')}" fill="none" stroke="var(--accent)" stroke-width="3"/><text x="70" y="130" text-anchor="middle" fill="var(--text)">${labels[i]}</text></svg>`;})));});
    add(2,'equal','compare',()=>{const d=pick([40,60,90,120]),ds=shuffle([d,d,d+20,d-20]);return multi('找出兩個大小完全相等的角。',labels.slice(0,4),ds.map((x,i)=>x===d?i:-1).filter(i=>i>=0),'把不同長度的邊想像成延長。','只看開口是否相同。','兩個相同開口的角相等。',group(ds.map((x,i)=>angle(x,labels[i],pick([42,57])))));});
    add(2,'sort','order',()=>{const ds=shuffle([30,55,95,135]),correct=ds.map((_,i)=>i).sort((a,b)=>ds[a]-ds[b]);return seq('請依序點選四個角，由最小排到最大。',labels.slice(0,4),correct,'先找最尖的角。','再找比直角大的角。',`從小到大：${correct.map(i=>labels[i]).join('、')}。`,group(ds.map((d,i)=>angle(d,labels[i],pick([40,58])))));});
    add(2,'set-square','compare',()=>{const ds=[45,90,45,90,30,60],a=pick([30,45,60,90]),correct=ds.map((d,i)=>d===a?i:-1).filter(i=>i>=0),pts1=[[20,20],[20,140],[140,140]],pts2=[[20,20],[140,20],[20,89.282]];const svg=(p,off)=>poly(p,p.map((x,i)=>`<text x="${x[0]+(i===0?10:0)}" y="${x[1]+(i===0?12:-5)}" font-size="14" fill="var(--text)">${labels[i+off]}</text>`).join(''),160,155);return multi(`兩塊三角板中，選出所有和參考角一樣大的角。`,labels.slice(0,6),correct,'比對兩種三角板的各個角。','相等的角可能在不同三角板上。','符合參考角：'+correct.map(i=>labels[i]).join('、')+'。',group([svg(pts1,0),svg(pts2,3),angle(a,'參考',55,-90)]));});
    add(3,'right','classify',()=>{const ds=shuffle([90,90,65,115,80]),correct=ds.map((x,i)=>x===90?i:-1).filter(i=>i>=0);return multi('選出所有直角。',labels.slice(0,5),correct,'轉斜的直角仍然是直角。','想像三角板直角疊合。','直角：'+correct.map(i=>labels[i]).join('、')+'。',group(ds.map((d,i)=>angle(d,labels[i]))));});
    add(3,'acute','classify',()=>{const ds=shuffle([40,75,90,110,135]);const correct=ds.map((d,i)=>d<90?i:-1).filter(i=>i>=0);return multi('選出全部銳角。',labels.slice(0,5),correct,'銳角比直角小。','逐一和直角比較。','銳角：'+correct.map(i=>labels[i]).join('、')+'。',group(ds.map((d,i)=>angle(d,labels[i]))));});
    add(3,'obtuse','classify',()=>{const ds=shuffle([35,80,90,115,150]);const correct=ds.map((d,i)=>d>90?i:-1).filter(i=>i>=0);return multi('選出全部鈍角。',labels.slice(0,5),correct,'鈍角比直角大。','別把開口很小的角選進去。','鈍角：'+correct.map(i=>labels[i]).join('、')+'。',group(ds.map((d,i)=>angle(d,labels[i]))));});
    add(3,'right-mark','count-right',()=>{const p=pick(shapes),correct=p.map((v,i)=>isInnerRight(p,i)?i:-1).filter(i=>i>=0);return mark('在圖形內部所有直角的位置做記號，沒有直角就直接檢查。',p,correct,path(p,'var(--main-soft)'),'沿外框逐個比對。','只選真正垂直的兩邊相接處。',`直角共有 ${correct.length} 個。`);});
    add(3,'fold','classify',()=>{const opts=shuffle(['先摺出一條直邊','將直邊的兩端對齊並再次摺疊','檢查兩條摺痕交會的角']);return seq('只有一張不規則紙，依序選出摺出直角的步驟。',opts,['先摺出一條直邊','將直邊的兩端對齊並再次摺疊','檢查兩條摺痕交會的角'].map(x=>opts.indexOf(x)),'先有一條直的摺痕。','把直邊對齊再摺。','兩次正確摺疊可形成互相垂直的摺痕。');});
    add(4,'tool-draw','draw-angle',()=>{const d=pick([[2,1],[1,2],[-2,1],[-1,2]]),v=[3,3];return {...mk('以黑點和斜黑線為基準，畫出三角板能驗證的直角。','把三角板直角的一邊和黑線重疊。','另一邊必須與黑線垂直。','垂直的兩邊形成直角。'),type:'grid-angle',cols:7,rows:7,vertex:v,fixedPt:[v[0]+d[0],v[1]+d[1]],targetType:'right'};});
    add(3,'complex-class','count-right',()=>{const p=pick(shapes),correct=nRight(p);return num('不規則圖形的內部，沿外框一共有幾個直角？',correct,'沿外框逐一檢查。','兩條邊必須垂直。',`有 ${correct} 個直角。`,poly(p));});
    add(3,'daily','order',()=>{const hs=shuffle([1,3,5,8,9]),correct=hs.map((h,i)=>Math.min(h,12-h)===3?i:-1).filter(i=>i>=0);return multi('選出時針與分針形成直角的所有鐘面。',labels.slice(0,5),correct,'分針都指向12。','時針指向3或9時形成直角。','3點和9點整形成直角。',group(hs.map((h,i)=>svgClock({size:130,hour:h,min:0,tag:labels[i]}))));});
    add(3,'side-properties','quad',()=>{const n=randInt(3,8);return num(`正方形的一條邊長 ${n} 公分，另外三條邊的總長是多少公分？`,3*n,'正方形四邊等長。','只加另外三條邊。',`${n}＋${n}＋${n}＝${3*n} 公分。`,poly(rect(55,25,120,120)));});
    add(3,'right-properties','quad',()=>{const opts=shuffle(['四個角都是直角','有四條邊','只有兩個直角','四個角都一樣大','一定有一條邊比其他三條長']);return multi('選出每個正方形和每個長方形都符合的條件。',opts,opts.map((x,i)=>/四個角都是|有四條邊|四個角都一樣/.test(x)?i:-1).filter(i=>i>=0),'兩種圖形都屬於四邊形。','四個角都和直角一樣大。','兩種圖形均有四邊及四個相等的直角。');});
    add(3,'opposite','quad',()=>{const a=randInt(5,9),b=randInt(2,4);return {...mk(`長方形相鄰兩邊分別是 ${a}、${b} 公分。依序填出剩餘兩條對邊，再填四邊總長。`,'對邊等長。','四條邊依序長、短、長、短。',`答案為 ${a}、${b}、${2*(a+b)} 公分。`),type:'fill-many',ans:[a,b,2*(a+b)],fieldLabels:['對邊一','對邊二','四邊總長']};});
    add(3,'rotated-quad','quad',()=>{const a=pick([15,30,45,60]),media=group([`<svg width="140" height="140" viewBox="0 0 140 140"><rect x="40" y="40" width="60" height="60" transform="rotate(${a} 70 70)" fill="var(--main-soft)" stroke="var(--text)" stroke-width="3"/><text x="70" y="132" text-anchor="middle" fill="var(--text)">甲</text></svg>`,`<svg width="140" height="140" viewBox="0 0 140 140"><path d="M70 25 L112 70 L70 115 L28 70 Z" fill="var(--main-soft)" stroke="var(--text)" stroke-width="3"/><text x="70" y="132" text-anchor="middle" fill="var(--text)">乙</text></svg>`,`<svg width="140" height="140" viewBox="0 0 140 140"><rect x="25" y="45" width="90" height="50" transform="rotate(${a} 70 70)" fill="var(--main-soft)" stroke="var(--text)" stroke-width="3"/><text x="70" y="132" text-anchor="middle" fill="var(--text)">丙</text></svg>`]);return multi('選出所有四個角都是直角的圖形。',labels.slice(0,3),[0,2],'旋轉不會改變邊和角。','不能只看四條邊是否相等。','甲及丙的四個角都是直角。',media);});
    add(4,'verify-quad','quad',()=>{const opts=shuffle(['用尺量四條邊是否等長','用三角板檢查四個角是否為直角','只量一條邊','只看圖形是否擺正']);return multi('要確定一張四邊形紙是正方形，必須確認哪些性質？',opts,opts.map((x,i)=>/四條邊是否|四個角是否/.test(x)?i:-1).filter(i=>i>=0),'正方形的邊和角都有條件。','要同時驗證邊長及直角。','四邊等長且四角為直角才能確認。');});
    add(4,'grid-draw','draw-rect',()=>{const a=randInt(4,6),b=randInt(2,3);return {...mk(`每格1公分，畫出長 ${a} 公分、寬 ${b} 公分的長方形。`,'注意格子間隔。','橫向與直向分別數指定的格數。',`長 ${a}、寬 ${b} 公分。`),type:'grid-rect',cols:8,rows:8,longLen:a,shortLen:b};});
    add(4,'reconstruct','draw-rect',()=>{const d=pick([[1,1],[2,1],[1,2],[-1,2]]),a=[3,1],b=[a[0]+d[0],a[1]+d[1]],c=[b[0]-d[1],b[1]+d[0]],four=[a[0]-d[1],a[1]+d[0]],px=p=>[30+p[0]*23,14+p[1]*23];const candidates=shuffle([four,[four[0]+1,four[1]],[four[0],four[1]+1],[four[0]+1,four[1]+1]]);return mark('已有正方形的三個頂點，選出缺少的第四個頂點。',candidates.map(px),[candidates.findIndex(p=>p===four)],`<path d="M${[a,b,c].map(p=>px(p).join(' ')).join(' L')}" stroke="var(--text)" stroke-width="4" fill="none"/>`+[a,b,c].map(p=>`<circle cx="${px(p)[0]}" cy="${px(p)[1]}" r="4" fill="var(--text)"/>`).join(''),'找出與已知邊平行且等長的另一邊。','四條邊等長，四個角為直角。','缺少的頂點要讓對邊平行且等長。');});
    // Exam-style transfer tasks, separate from the thirty required curriculum topics.
    add(5,'cut-corners','escape',()=>{const type=pick(['diagonal','parallel','slant']),a=type==='diagonal'?6:8,cut=type==='diagonal'?'M35 30 L185 150':type==='parallel'?'M105 30 V150':'M35 55 L185 115';return num('沿虛線剪開一張長方形紙，分成兩張。兩張紙的角數相加是多少？',a,'分開想像剪下來的兩張紙。','剪線端點若在邊中間會形成新的頂點。',`兩張紙合計 ${a} 個角。`,poly(rect(35,30,150,120),`<path d="${cut}" stroke="var(--accent)" stroke-width="3" stroke-dasharray="7 4" fill="none"/>`));});
    add(5,'cut-rights','escape',()=>{const t=pick(['diagonal','parallel','slant']),a=t==='parallel'?8:t==='diagonal'?2:4,cut=t==='diagonal'?'M35 30 L185 150':t==='parallel'?'M105 30 V150':'M35 55 L185 115';return num('沿虛線剪開長方形，分成兩張紙。兩張紙各自的直角合計有幾個？',a,'分別數剪開後兩個圖形的直角。','注意新剪出的角不一定是直角。',`合計 ${a} 個直角。`,poly(rect(35,30,150,120),`<path d="${cut}" stroke="var(--accent)" stroke-width="3" stroke-dasharray="7 4" fill="none"/>`));});
    add(5,'overlap','escape',()=>{const d=pick([25,35,50,65]),other=90-d;return choice('兩個正方形在同一頂點重疊，圖中甲和乙哪個角比較大？',d>other?'甲':'乙',[d>other?'乙':'甲','一樣大'],'兩個相鄰角合成一個直角。','把中間的線想像成分割直角。',`${d>other?'甲':'乙'}的開口較大。`,`<svg width="310" height="260" viewBox="0 0 310 260"><g transform="translate(135 220)"><path d="M0 0 H125 V-125 H0 Z" fill="var(--main-soft)" stroke="var(--text)" stroke-width="2"/><path d="M0 0 H100 V-100 H0 Z" transform="rotate(${-d})" fill="none" stroke="var(--accent)" stroke-width="2.5"/><text x="${50*Math.cos(d*Math.PI/360)}" y="${-50*Math.sin(d*Math.PI/360)}" fill="var(--text)">甲</text><text x="${45*Math.cos((90+d)*Math.PI/360)}" y="${-45*Math.sin((90+d)*Math.PI/360)}" fill="var(--text)">乙</text></g></svg>`);});
    add(5,'split-multi','escape',()=>{const w=pick([85,100,115]),a=rect(20,20,200,130);return {...mk('長方形被分成兩個三角形和一個長方形。依圖填出三個小圖形的直角總數和所有小圖形的角數總和。','每一小塊都要分開計算。','兩個三角形各三角，另一個四角。','直角 6 個，全部角 10 個。',poly(a,`<path d="M${20+w} 20 V150 M20 20 L${20+w} 150" stroke="var(--text)" stroke-width="3" fill="none"/>`)),type:'fill-many',ans:[6,10],fieldLabels:['直角合計','所有角合計']};});
    add(5,'inference','compare',()=>{const opts=shuffle(['甲比乙小','乙比丙小','甲比丙小','丙比甲小']);return multi('甲角比乙角小，乙角又比丙角小。哪些敘述一定正確？',opts,opts.map((x,i)=>x==='丙比甲小'?-1:i).filter(i=>i>=0),'可以想成由小到大的隊伍。','甲最小，丙最大。','甲＜乙＜丙。');});
    add(5,'angle-in-rect','escape',()=>{const a=pick([30,40,55,60]),b=90-a;return {...mk('直角被一條斜線分成甲、乙兩個角。填出其中銳角及直角的個數（只算甲、乙與原本的大角）。','先看甲、乙，再看原本的大角。','兩個小角都比直角小。','銳角2個、直角1個。',`<svg width="230" height="180" viewBox="0 0 230 180"><path d="M30 20 V150 H200 M30 150 L${30+120*Math.cos(a*Math.PI/180)} ${150-120*Math.sin(a*Math.PI/180)}" fill="none" stroke="var(--text)" stroke-width="3"/><text x="48" y="95" fill="var(--text)">乙</text><text x="85" y="140" fill="var(--text)">甲</text></svg>`),type:'fill-many',ans:[2,1],fieldLabels:['銳角','直角']};});
    add(5,'missing-side','quad',()=>{const n=randInt(3,6),m=randInt(7,10);return num(`長方形四邊總長 ${2*(n+m)} 公分，短邊 ${n} 公分，長邊是多少公分？`,m,'兩條短邊一樣長。','扣掉兩條短邊，再把剩下的分成兩條長邊。',`長邊為 ${m} 公分。`);});
    add(5,'square-cut','escape',()=>{const n=pick([4,6,8]),a=randInt(1,n-1);return {...mk(`一張邊長 ${n} 格的正方形，從角落剪去 ${a} 格×${a} 格的小正方形。剩下的圖形有幾個頂點？有幾個直角（只數內角為直角的位置）？`,'沿剩下圖形外框走一圈。','凹進去的角不是內部直角。','剩下圖形有6個頂點，5個內直角。',poly([[35,30],[185,30],[185,150-120*a/n],[185-150*a/n,150-120*a/n],[185-150*a/n,150],[35,150]])),type:'fill-many',ans:[6,5],fieldLabels:['頂點','直角']};});
  }

  function collectBuilders(level) {
    const tier = {lv:level};
    const builders = [];

    // ===== Lv.1 基礎概念（diffScore 0..7） =====
    if (tier.lv === 1) {
      builders.push({
        key: 'l1-parts',
        skill: 'parts',
        build() {
          const targets = [
            {
              name: '頂點', arrowTo: [95, 130], labelPos: [60, 155],
              hint1: '提示 1：看看箭頭指的地方，是不是兩條直直的線「相交尖尖的那一點」？',
              hint2: '提示 2：角有 1 個尖尖的點和 2 條直直的線，尖尖的那個點叫做「頂＿」（兩個字）！',
              diagnoseChoice(picked) {
                if (picked === '邊') return '你選到「邊」了！邊是指那兩條長長的直線，箭頭指的紅點是兩條線交會的「頂點」喔。';
                if (picked === '角') return '你選到「角」了！角是指兩條邊中間張開的區域，箭頭指的紅點是尖尖的「頂點」喔。';
                return '圓形才會有圓心，角尖尖的交會處叫做「頂點」。';
              }
            },
            {
              name: '邊', arrowTo: [145, 95], labelPos: [155, 62],
              hint1: '提示 1：箭頭指的不是尖尖的點，而是從頂點延伸出去「直直的線段」喔！',
              hint2: '提示 2：一個角有 1 個頂點，和 2 條直直的「＿」（一個字）。',
              diagnoseChoice(picked) {
                if (picked === '頂點') return '你選到「頂點」了！頂點是左下角那個紅點，箭頭指著斜斜的直線，叫做「邊」。';
                return '從頂點延伸出來的兩條直線叫做「邊」，兩條邊夾起來的地方才叫「角」。';
              }
            },
            {
              name: '角', arrowTo: [120, 118], labelPos: [175, 125],
              hint1: '提示 1：箭頭指著橘色圓弧標示出來、兩條邊中間「張開的地方」喔！',
              hint2: '提示 2：我們這個單元正在學的「五、＿」，就是指兩條邊夾起來張開的這個地方！',
              diagnoseChoice(picked) {
                if (picked === '頂點') return '頂點是左下角的紅點，橘色弧線標示兩條邊張開的空間叫做「角」。';
                return '邊是外圍的直線，兩條直線中間夾出的空間叫做「角」。';
              }
            }
          ];
          const t = pick(targets);
          const svg = `<svg width="260" height="180" viewBox="0 0 260 180">
            <polyline points="55,65 95,130 195,70" fill="none" stroke="var(--text)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M 115 118 A 24 24 0 0 0 83 110" fill="none" stroke="var(--accent)" stroke-width="2.5"/>
            <circle cx="95" cy="130" r="4.5" fill="var(--bad)"/>
            <line x1="${t.labelPos[0]}" y1="${t.labelPos[1]}" x2="${t.arrowTo[0]}" y2="${t.arrowTo[1]}" stroke="var(--main)" stroke-width="2.5" stroke-dasharray="4 3"/>
            <circle cx="${t.arrowTo[0]}" cy="${t.arrowTo[1]}" r="5" fill="var(--main)"/>
            <rect x="${t.labelPos[0] - 28}" y="${t.labelPos[1] - 16}" width="56" height="32" rx="8" fill="var(--main-soft)" stroke="var(--main)" stroke-width="2"/>
            <text x="${t.labelPos[0]}" y="${t.labelPos[1]}" text-anchor="middle" dominant-baseline="central" font-size="18" font-weight="700" fill="var(--main)">（ ？）</text>
          </svg>`;
          const opts = ['頂點', '邊', '角', '圓心'];
          return {
            type: 'choice',
            q: '觀察下圖，箭頭指的部位名稱是什麼？',
            media: svg,
            opts,
            a: opts.indexOf(t.name),
            hint1: t.hint1,
            hint2: t.hint2,
            diagnose(pickedIdx) { return t.diagnoseChoice(opts[pickedIdx]); },
            ex: '角是由「1 個頂點」和「2 條直直的邊」所組成的！'
          };
        }
      });

      builders.push({
        key: 'l1-has-angle',
        skill: 'has-angle',
        build() {
          const items = [
            {
              name: '數字「7」', has: true,
              svg: `<svg width="120" height="110" viewBox="0 0 120 110"><polyline points="30,25 88,25 52,92" fill="none" stroke="var(--text)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
              why: '「7」有 1 個尖尖的頂點和 2 條直直的邊，所以有角！'
            },
            {
              name: '數字「3」', has: false,
              svg: `<svg width="120" height="110" viewBox="0 0 120 110"><path d="M 35 28 C 85 15, 85 52, 52 55 C 88 58, 88 95, 35 85" fill="none" stroke="var(--text)" stroke-width="4" stroke-linecap="round"/></svg>`,
              why: '「3」全部都是彎彎的曲線，沒有直直的邊，所以沒有角！'
            },
            {
              name: '扇形圖案', has: true,
              svg: `<svg width="120" height="110" viewBox="0 0 120 110"><path d="M 28 55 L 90 24 A 65 65 0 0 1 90 86 Z" fill="none" stroke="var(--text)" stroke-width="3.5" stroke-linejoin="round"/></svg>`,
              why: '扇形雖然右邊是弧線，但左邊尖尖的地方是由「兩條直線」交會而成，所以有 1 個角！'
            },
            {
              name: '貓咪頭像（尖耳朵）', has: true,
              svg: `<svg width="120" height="110" viewBox="0 0 120 110"><ellipse cx="60" cy="68" rx="36" ry="26" fill="none" stroke="var(--text)" stroke-width="3.5"/><polyline points="32,48 36,20 52,43" fill="none" stroke="var(--text)" stroke-width="3.5" stroke-linejoin="round"/><polyline points="88,48 84,20 68,43" fill="none" stroke="var(--text)" stroke-width="3.5" stroke-linejoin="round"/></svg>`,
              why: '貓咪的臉雖然是圓的，但兩隻耳朵頂端都是兩條直線交會而成的角！'
            },
            {
              name: '圓形', has: false,
              svg: `<svg width="120" height="110" viewBox="0 0 120 110"><circle cx="60" cy="55" r="36" fill="none" stroke="var(--text)" stroke-width="4"/></svg>`,
              why: '圓形周圍都是彎曲的線，沒有頂點也沒有直邊，所以沒有角。'
            }
          ];
          const askHas = Math.random() < 0.65;
          const rightOne = pick(items.filter(x => x.has === askHas));
          const distractors = shuffle(items.filter(x => x.has !== askHas)).slice(0, 3);
          const pool = shuffle([rightOne, ...distractors]);
          return {
            type: 'choice-card',
            q: askHas ? '下面哪一個圖形裡面「有角」？' : '下面哪一個圖形裡面「沒有角」？',
            opts: pool.map(x => ({ label: x.name, svg: x.svg })),
            a: pool.indexOf(rightOne),
            hint1: '提示 1：角的兩條邊一定要是「直直的線」！只要線條是彎彎的曲線，就算轉彎也不能算角。',
            hint2: askHas
              ? '提示 2：仔細找哪一個圖形有「兩條直線相交出尖尖的頂點」（例如數字 7 的轉折、扇形的左端或貓耳朵）！'
              : '提示 2：找找看哪一個圖形「全部都是彎彎的曲線」，完全沒有任何直線！',
            diagnose(pickedIdx) {
              const chosen = pool[pickedIdx];
              if (askHas) return `你選的「${chosen.name}」全部都是彎曲的線條，沒有直直的邊，所以沒有角；「${rightOne.name}」才有直線組成的角喔！`;
              return `你選的「${chosen.name}」裡面其實藏著直線交會的角喔！「${rightOne.name}」才是完全由曲線組成、沒有角的圖形。`;
            },
            ex: rightOne.why
          };
        }
      });

      builders.push({
        key: 'l1-classify',
        skill: 'classify',
        build() {
          const rot = randInt(0, 330);
          const kind = pick(['直角', '銳角', '鈍角']);
          const spread = kind === '直角' ? 90 : kind === '銳角' ? randInt(32, 60) : randInt(120, 152);
          const svg = svgAngle({ w: 240, h: 180, cx: 120, cy: 100, r1: 72, r2: 72, a1: rot, a2: rot + spread });
          const opts = ['直角', '銳角', '鈍角'];
          return {
            type: 'choice',
            q: '觀察下面這個角，它是哪一種角？（可以拿三角板的直角比比看）',
            media: svg,
            opts,
            a: opts.indexOf(kind),
            hint1: '提示 1：想像把課本或三角板的「直角（L 形轉角）」放上去比對，看看這個角比直角大還是比直角小？',
            hint2: kind === '直角'
              ? '提示 2：這個角的兩條邊剛好跟正方形的角落一模一樣方正，它是「＿角」？'
              : kind === '銳角'
                ? '提示 2：這個角比直角還要「尖、還要小」，比直角小的角叫做「＿角」？'
                : '提示 2：這個角比直角張得「還要開、還要大」，比直角大的角叫做「＿角」？',
            diagnose(pickedIdx) {
              const got = opts[pickedIdx];
              return `你選了「${got}」，但這個角張開的幅度是 ${spread}°（${kind === '直角' ? '剛好等於 90° 直角' : kind === '銳角' ? '小於 90° 直角，比較尖' : '大於 90° 直角，張得比較開'}），所以正確答案是「${kind}」！`;
            },
            ex: kind === '直角' ? '這個角和三角板的直角完全重合，是「直角」。'
              : kind === '銳角' ? '這個角張開的程度比直角小，所以是「銳角」。'
              : '這個角張開的程度比直角大，所以是「鈍角」。'
          };
        }
      });
    }

    // ===== Lv.2 比較與排序（diffScore 8..17） =====
    if (tier.lv === 2) {
      builders.push({
        key: 'l2-compare-2',
        skill: 'compare',
        build() {
          const bigSpread = randInt(78, 118);
          const smallSpread = randInt(28, 52);
          const bigFirst = Math.random() < 0.5;
          const rot1 = randInt(-160, -20);
          const rot2 = randInt(-160, -20);
          const svg1 = svgAngle({ w: 155, h: 140, cx: 78, cy: 105, r1: bigFirst ? 46 : 86, r2: bigFirst ? 46 : 86, a1: rot1, a2: rot1 + (bigFirst ? bigSpread : smallSpread), arcMark: true, label: '甲' });
          const svg2 = svgAngle({ w: 155, h: 140, cx: 78, cy: 105, r1: bigFirst ? 86 : 46, r2: bigFirst ? 86 : 46, a1: rot2, a2: rot2 + (bigFirst ? smallSpread : bigSpread), arcMark: true, label: '乙' });
          const opts = ['角甲比較大', '角乙比較大', '兩個角一樣大'];
          const ansIdx = bigFirst ? 0 : 1;
          return {
            type: 'choice',
            q: '比比看，哪一個角比較大？（小心陷阱：邊畫得長不代表角比較大喔！）',
            media: `<div class="row" style="justify-content:center;gap:12px">${svg1}${svg2}</div>`,
            opts,
            a: ansIdx,
            hint1: '提示 1：別被線條的長短騙了！把兩條邊往外無限延長，角的大小其實「完全不會改變」。',
            hint2: '提示 2：直接看橘色圓弧「張開的嘴巴大小」，哪一個嘴巴張得比較寬？',
            diagnose() {
              const smallName = bigFirst ? '角乙' : '角甲';
              const bigName = bigFirst ? '角甲' : '角乙';
              return `AI 發現你掉進「邊越長、角越大」的視覺陷阱了！雖然${smallName}的邊畫得很長，但它的開口其實很窄；${bigName}雖然邊比較短，但張開的幅度比較寬，所以${bigName}比較大！`;
            },
            ex: `${bigFirst ? '角甲' : '角乙'}的兩條邊張開得比較開，所以${bigFirst ? '角甲' : '角乙'}比較大！`
          };
        }
      });

      builders.push({
        key: 'l2-overlap',
        skill: 'compare',
        build() {
          const grayBigger = Math.random() < 0.5;
          const aBase = -155;
          const aMid = grayBigger ? -88 : -112;
          const aTop = -45;
          const cx = 75, cy = 120, r = 95;
          const [x0, y0] = polar(cx, cy, r, aBase);
          const [xm, ym] = polar(cx, cy, r, aMid);
          const [xt, yt] = polar(cx, cy, r, aTop);
          const svg = `<svg width="240" height="165" viewBox="0 0 240 165">
            <polygon points="${cx},${cy} ${x0},${y0} ${xm},${ym}" fill="var(--main-soft)" stroke="var(--text)" stroke-width="2.5" stroke-linejoin="round"/>
            <polygon points="${cx},${cy} ${xm},${ym} ${xt},${yt}" fill="var(--card)" stroke="var(--text)" stroke-width="2.5" stroke-linejoin="round"/>
            <text x="${polar(cx, cy, 58, (aBase + aMid) / 2)[0]}" y="${polar(cx, cy, 58, (aBase + aMid) / 2)[1]}" text-anchor="middle" font-size="15" font-weight="700" fill="var(--main)">彩色角</text>
            <text x="${polar(cx, cy, 58, (aMid + aTop) / 2)[0]}" y="${polar(cx, cy, 58, (aMid + aTop) / 2)[1]}" text-anchor="middle" font-size="15" font-weight="700" fill="var(--text)">白色角</text>
          </svg>`;
          const opts = ['彩色角比較大', '白色角比較大', '兩個角一樣大'];
          return {
            type: 'choice',
            q: '觀察下圖，彩色角和白色角哪一個比較大？',
            media: svg,
            opts,
            a: grayBigger ? 0 : 1,
            hint1: '提示 1：兩個角頂點疊在一起、還共用中間那一條線，只要比比看哪一塊扇形的開口比較寬！',
            hint2: `提示 2：把中間那條線當成鏡子，${grayBigger ? '左邊彩色那一塊' : '右邊白色那一塊'}張開的幅度明顯更寬喔！`,
            diagnose() {
              return `兩個角頂點對齊且共用一條邊時，直接看另一條邊張開的寬度即可，${grayBigger ? '彩色角' : '白色角'}張得比較開。`;
            },
            ex: `${grayBigger ? '彩色角' : '白色角'}張開的幅度比較大，所以${grayBigger ? '彩色角' : '白色角'}比較大。`
          };
        }
      });

      builders.push({
        key: 'l2-clock',
        skill: 'order',
        build() {
          const presets = [
            { tag: 'ㄅ', h: 1, m: 0, deg: 30 },
            { tag: 'ㄆ', h: 2, m: 0, deg: 60 },
            { tag: 'ㄇ', h: 3, m: 0, deg: 90 },
            { tag: 'ㄈ', h: 4, m: 0, deg: 120 },
            { tag: 'ㄉ', h: 5, m: 0, deg: 150 }
          ];
          const chosen = shuffle(presets).slice(0, 3);
          const labels = ['ㄅ', 'ㄆ', 'ㄇ'];
          chosen.forEach((c, i) => { c.tag = labels[i]; });
          const sorted = chosen.slice().sort((a, b) => b.deg - a.deg);
          const ansStr = `${sorted[0].tag} ＞ ${sorted[1].tag} ＞ ${sorted[2].tag}`;
          const ascStr = `${sorted[2].tag} ＞ ${sorted[1].tag} ＞ ${sorted[0].tag}`;
          const allPerms = [
            `${chosen[0].tag} ＞ ${chosen[1].tag} ＞ ${chosen[2].tag}`,
            `${chosen[0].tag} ＞ ${chosen[2].tag} ＞ ${chosen[1].tag}`,
            `${chosen[1].tag} ＞ ${chosen[0].tag} ＞ ${chosen[2].tag}`,
            `${chosen[1].tag} ＞ ${chosen[2].tag} ＞ ${chosen[0].tag}`,
            `${chosen[2].tag} ＞ ${chosen[0].tag} ＞ ${chosen[1].tag}`,
            `${chosen[2].tag} ＞ ${chosen[1].tag} ＞ ${chosen[0].tag}`
          ];
          const opts = shuffle([ansStr, ...shuffle(allPerms.filter(x => x !== ansStr)).slice(0, 3)]);
          return {
            type: 'choice',
            q: '將下面 ㄅ、ㄆ、ㄇ 三個鐘面中，分針與時針的夾角「從大到小」排出來：',
            media: `<div class="row" style="justify-content:center;gap:8px">${chosen.map(c => svgClock({ size: 112, hour: c.h, min: c.m, tag: c.tag })).join('')}</div>`,
            opts,
            a: opts.indexOf(ansStr),
            hint1: '提示 1：數一數每個時鐘的「時針」和「分針」之間隔了幾個數字大格！隔越多格，夾角就越大。',
            hint2: `提示 2：這三個鐘面分別隔了 ${chosen.map(c => `${c.tag}有${c.deg / 30}格`).join('、')}，題目要「從大到小」排，最大的放最前面！`,
            diagnose(pickedIdx) {
              if (opts[pickedIdx] === ascStr) return 'AI 發現你把順序排反了！你排成了「從小到大」，題目問的是「從大到小」（＞），最大的要放第一個喔！';
              return `數鐘面上的大格最準確：${sorted.map(c => `${c.tag}隔了${c.deg / 30}大格`).join('、')}，所以從大到小是 ${ansStr}。`;
            },
            ex: `分別隔了 ${sorted.map(c => `${c.tag}(${c.deg / 30}格)`).join('、')}，所以從大到小是：${ansStr}。`
          };
        }
      });

      builders.push({
        key: 'l2-frog',
        skill: 'order',
        build() {
          const spreads = shuffle([28, 52, 78, 108]);
          const names = ['甲', '乙', '丙', '丁'];
          const frogs = names.map((n, i) => ({ name: n, sp: spreads[i] }));
          const asc = frogs.slice().sort((a, b) => a.sp - b.sp);
          const desc = frogs.slice().sort((a, b) => b.sp - a.sp);
          const ansStr = asc.map(f => f.name).join(' ＜ ');
          const wrongDesc = desc.map(f => f.name).join(' ＜ ');
          const wrong2 = [asc[1], asc[0], asc[2], asc[3]].map(f => f.name).join(' ＜ ');
          const wrong3 = [asc[0], asc[2], asc[1], asc[3]].map(f => f.name).join(' ＜ ');
          const opts = shuffle([ansStr, wrongDesc, wrong2, wrong3]);
          return {
            type: 'choice',
            q: '仔細看題目！將下面青蛙的微笑角度「從小到大」排出來：',
            media: `<div class="row" style="justify-content:center;gap:6px">${frogs.map(f => svgFrog({ spread: f.sp, label: f.name })).join('')}</div>`,
            opts,
            a: opts.indexOf(ansStr),
            hint1: '提示 1：看清楚題目是「從小到大」，符號是「＜」，所以嘴巴張得「最尖、最窄」的那隻青蛙要排在第一個！',
            hint2: `提示 2：最尖最小的是「${asc[0].name}」，張得最開最大的是「${asc[3].name}」，再比比中間兩隻誰比較窄！`,
            diagnose(pickedIdx) {
              if (opts[pickedIdx] === wrongDesc) return 'AI 發現你把「從小到大」看成「從大到小」了！符號「＜」尖尖朝左邊代表「小於」，最小的「' + asc[0].name + '」要放最左邊喔！';
              return `先挑出最尖的「${asc[0].name}」和最開的「${asc[3].name}」，再比較中間兩隻的開口寬度，正確順序是 ${ansStr}。`;
            },
            ex: `微笑角度從小到大依序是：${ansStr}。`
          };
        }
      });
    }

    // ===== Lv.3 圖形與應用（diffScore 18..29） =====
    if (tier.lv === 3) {
      builders.push({
        key: 'l3-count-right',
        skill: 'count-right',
        build() {
          const shapes = [
            {
              name: '直角三角形', count: 1,
              svg: `<svg width="200" height="160" viewBox="0 0 200 160"><polygon points="45,30 45,130 165,130" fill="var(--main-soft)" stroke="var(--text)" stroke-width="3" stroke-linejoin="round"/></svg>`,
              hint2: '提示 2：上面和右邊兩個角都尖尖的（是銳角），只有左下角方方正正的，共有幾個直角？',
              ex: '只有左下角 1 個角和三角板的直角一樣大，所以有 1 個直角。'
            },
            {
              name: '斜放的長方形', count: 4,
              svg: `<svg width="200" height="160" viewBox="0 0 200 160"><g transform="rotate(-22 100 80)"><rect x="48" y="45" width="104" height="70" fill="var(--main-soft)" stroke="var(--text)" stroke-width="3"/></g></svg>`,
              hint2: '提示 2：把頭歪一邊看，這其實是一個長方形！長方形的 4 個角落全都是直角喔。',
              ex: '長方形不管怎麼旋轉，4 個角全部都是直角，共有 4 個直角！'
            },
            {
              name: '五邊形', count: 2,
              svg: `<svg width="200" height="160" viewBox="0 0 200 160"><polygon points="50,35 120,35 155,80 120,125 50,125" fill="var(--main-soft)" stroke="var(--text)" stroke-width="3" stroke-linejoin="round"/></svg>`,
              hint2: '提示 2：右邊三個角都張得很大（鈍角），只有左邊上、下兩個角落是方正的直角喔！',
              ex: '左上方和左下方這 2 個角是直角，右邊 3 個角都是鈍角，所以有 2 個直角。'
            },
            {
              name: '直角梯形', count: 2,
              svg: `<svg width="200" height="160" viewBox="0 0 200 160"><polygon points="45,40 125,40 165,125 45,125" fill="var(--main-soft)" stroke="var(--text)" stroke-width="3" stroke-linejoin="round"/></svg>`,
              hint2: '提示 2：右邊有一條斜邊，所以右上是鈍角、右下是銳角；只有左邊上、下兩個角是直角！',
              ex: '左邊上、下各有 1 個直角，右邊一個鈍角、一個銳角，所以有 2 個直角。'
            },
            {
              name: '一般銳角三角形', count: 0,
              svg: `<svg width="200" height="160" viewBox="0 0 200 160"><polygon points="100,28 38,130 162,130" fill="var(--main-soft)" stroke="var(--text)" stroke-width="3" stroke-linejoin="round"/></svg>`,
              hint2: '提示 2：三個角全都尖尖的、都比三角板的直角小，一個直角都沒有！',
              ex: '三個角都比直角小（都是銳角），所以有 0 個直角。'
            }
          ];
          const s = pick(shapes);
          const opts = ['0 個', '1 個', '2 個', '4 個'];
          return {
            type: 'choice',
            q: '下面這個圖形裡面，一共有幾個「直角」？',
            media: s.svg,
            opts,
            a: opts.indexOf(`${s.count} 個`),
            hint1: '提示 1：拿手邊三角板或課本的直角，一個角一個角對上去，完全重合的才能算直角（斜放的直角也是直角喔）。',
            hint2: s.hint2,
            diagnose(pickedIdx) {
              return `你在「${s.name}」裡數成了 ${opts[pickedIdx]}，其實把三角板直角對上去檢查，只有 ${s.count} 個角落完全重合（${s.ex}）。`;
            },
            ex: s.ex
          };
        }
      });

      builders.push({
        key: 'l3-quad',
        skill: 'quad',
        build() {
          const askSquare = Math.random() < 0.5;
          if (askSquare) {
            const svg = `<svg width="300" height="150" viewBox="0 0 300 150">
              <g><rect x="20" y="25" width="52" height="86" fill="var(--main-soft)" stroke="var(--text)" stroke-width="2.5"/><text x="46" y="68" text-anchor="middle" dominant-baseline="central" font-size="20" font-weight="700">ㄅ</text></g>
              <g transform="rotate(45 145 75)"><rect x="118" y="48" width="54" height="54" fill="var(--main-soft)" stroke="var(--text)" stroke-width="2.5"/></g>
              <text x="145" y="75" text-anchor="middle" dominant-baseline="central" font-size="20" font-weight="700">ㄆ</text>
              <g><polygon points="245,18 278,75 245,132 212,75" fill="var(--main-soft)" stroke="var(--text)" stroke-width="2.5"/><text x="245" y="75" text-anchor="middle" dominant-baseline="central" font-size="20" font-weight="700">ㄇ</text></g>
            </svg>`;
            const opts = ['ㄅ', 'ㄆ', 'ㄇ'];
            return {
              type: 'choice',
              q: '觀察下面 ㄅ、ㄆ、ㄇ 三個圖形，哪一個是「正方形」？',
              media: svg,
              opts,
              a: 1,
              hint1: '提示 1：正方形一定要同時滿足兩個條件：① 4 條邊一樣長；② 4 個角都是直角！',
              hint2: '提示 2：ㄅ 的上下邊和左右邊不一樣長；ㄇ 的上下角太尖不是直角；斜斜擺著的 ㄆ 才同時符合兩個條件喔！',
              diagnose(pickedIdx) {
                if (opts[pickedIdx] === 'ㄇ') return 'AI 提醒你：ㄇ 雖然 4 條邊看起來一樣長，但上下兩個角是銳角、左右兩個角是鈍角，它沒有直角，所以是「菱形」不是正方形！斜放的 ㄆ 才是正方形。';
                return 'ㄅ 的上下邊短、左右邊長，4 條邊沒有一樣長，所以 ㄅ 是長方形；斜斜擺著的 ㄆ 才是正方形喔！';
              },
              ex: 'ㄆ 雖然斜斜擺著，但 4 條邊一樣長且 4 個角都是直角，所以 ㄆ 是正方形！'
            };
          } else {
            const svg = `<svg width="310" height="145" viewBox="0 0 310 145">
              <g transform="rotate(-24 55 75)"><rect x="33" y="42" width="44" height="72" fill="var(--main-soft)" stroke="var(--text)" stroke-width="2.5"/></g>
              <text x="55" y="78" text-anchor="middle" dominant-baseline="central" font-size="20" font-weight="700">ㄈ</text>
              <g><polygon points="122,55 182,42 182,85 122,98" fill="var(--main-soft)" stroke="var(--text)" stroke-width="2.5"/><text x="152" y="70" text-anchor="middle" dominant-baseline="central" font-size="20" font-weight="700">ㄉ</text></g>
              <g><polygon points="215,42 275,42 292,105 215,105" fill="var(--main-soft)" stroke="var(--text)" stroke-width="2.5"/><text x="250" y="74" text-anchor="middle" dominant-baseline="central" font-size="20" font-weight="700">ㄊ</text></g>
            </svg>`;
            const opts = ['ㄈ', 'ㄉ', 'ㄊ'];
            return {
              type: 'choice',
              q: '觀察下面 ㄈ、ㄉ、ㄊ 三個圖形，哪一個是「長方形」？',
              media: svg,
              opts,
              a: 0,
              hint1: '提示 1：長方形的 4 個角一定要「全部都是直角」，而且兩雙對邊一樣長！',
              hint2: '提示 2：ㄉ 是歪斜的平行四邊形，ㄊ 右邊有一條斜線，它們的角都不是直角；斜放的 ㄈ 四個角都是直角喔！',
              diagnose(pickedIdx) {
                return `你選的「${opts[pickedIdx]}」有斜邊，角落不是直角；長方形就算斜斜擺著（ㄈ），4 個角也必須全都是直角喔！`;
              },
              ex: 'ㄈ 雖然斜斜擺著，但 4 個角都是直角，兩雙對邊一樣長，所以 ㄈ 是長方形！'
            };
          }
        }
      });

      builders.push({
        key: 'l3-concept',
        skill: 'quad',
        build() {
          const bank = [
            {
              q: '關於「正方形」和「長方形」的敘述，哪一個是正確的？',
              opts: [
                '正方形和長方形的 4 個角都是直角',
                '4 條邊一樣長的圖形一定都是正方形',
                '長方形的 4 條邊都一樣長',
                '把正方形轉斜斜的就變成菱形，不再是正方形了'
              ],
              a: 0,
              hint1: '提示 1：想一想正方形和長方形的四個角落，拿三角板去量是不是都是直角？',
              hint2: '提示 2：4 條邊一樣長但沒有直角的叫做菱形；長方形只有對邊一樣長；圖形旋轉不會改變它的名稱！',
              diagnose() { return '記住核心口訣：正方形和長方形的共同點就是「4 個角都是直角」！旋轉角度不會改變圖形的性質。'; },
              ex: '正方形和長方形都有 4 個直角！4 條邊一樣長但沒有直角的叫做菱形。'
            },
            {
              q: '一個長邊 4 公分、短邊 2 公分的長方形，它的四條邊加起來一共幾公分？',
              opts: ['12 公分', '6 公分', '8 公分', '10 公分'],
              a: 0,
              hint1: '提示 1：長方形有幾條邊？有「2 條長邊」和「2 條短邊」，不能只加兩條喔！',
              hint2: '提示 2：把 4 ＋ 2 ＋ 4 ＋ 2 全部加起來算算看是多少？',
              diagnose(pickedIdx, chosenText) {
                if (chosenText === '6 公分') return 'AI 發現你只算了「1 條長邊 ＋ 1 條短邊（4＋2＝6）」！長方形總共有 4 條邊，要再加一次 4＋2，一共 12 公分喔。';
                return '長方形兩雙對邊一樣長，四條邊分別是 4、2、4、2 公分，全部加起來是 12 公分。';
              },
              ex: '4 ＋ 2 ＋ 4 ＋ 2 ＝ 12 公分。'
            }
          ];
          const item = pick(bank);
          const order = shuffle([0, 1, 2, 3]);
          const mappedOpts = order.map(i => item.opts[i]);
          return {
            type: 'choice',
            q: item.q,
            opts: mappedOpts,
            a: order.indexOf(item.a),
            hint1: item.hint1,
            hint2: item.hint2,
            diagnose(pickedIdx) { return item.diagnose(pickedIdx, mappedOpts[pickedIdx]); },
            ex: item.ex
          };
        }
      });
    }

    // ===== Lv.4 繪圖與實境挑戰（diffScore 30..50） =====
    if (tier.lv === 4) {
      builders.push({
        key: 'l4-draw-angle',
        skill: 'draw-angle',
        build() {
          const mode = pick(['right-vertex', 'obtuse-down', 'acute']);
          if (mode === 'right-vertex') {
            return {
              type: 'grid-angle',
              q: '【任務一】以黑點為頂點、黑線為直角的一邊，在方格點上點出另一個點，畫出一個「直角」！',
              cols: 7, rows: 6,
              vertex: [2, 4],
              fixedPt: [5, 4],
              targetType: 'right',
              hint1: '提示 1：黑線是「平平往右」的，要跟水平線夾出 90° 直角，另一條線必須是「直直往上」的垂直線！',
              hint2: '提示 2：從黑點開始，沿著同一條直線「正上方」數格子點下去（不要往左也不要往右偏）！',
              diagnose(info) {
                return `你畫出來的角${info === 'acute' ? '往右偏了，變成了比直角小的「銳角」' : info === 'obtuse' ? '往左偏了，變成了比直角大的「鈍角」' : '跟原本的黑線重疊成直線了'}！要沿著黑點正上方垂直點選才是直角。`;
              },
              ex: '從黑點垂直往上連到正上方的格點，就能形成標準的 90° 直角！'
            };
          } else if (mode === 'obtuse-down') {
            return {
              type: 'grid-angle',
              q: '以頂端黑點為頂點、黑線為一邊，點出另一個點，畫出一個開口向下的「鈍角」！',
              cols: 7, rows: 6,
              vertex: [3, 1],
              fixedPt: [1, 3],
              targetType: 'obtuse',
              hint1: '提示 1：鈍角要比三角板的直角張得「更開」！先把黑點往右下對角線（經過 (4,2)、(5,3)）想像成直角基準線。',
              hint2: '提示 2：要讓開口比直角更寬，請點在對角線「更右邊」的格子點（例如最右邊那幾排）！',
              diagnose(info) {
                return `你畫出來的角是「${info === 'right' ? '剛好 90° 的直角' : '比直角小的銳角'}」，開口還不夠寬！要再往右上方張得更開才是鈍角。`;
              },
              ex: '比直角張得更開的角就是鈍角，例如連到 (6, 2) 或 (6, 3)！'
            };
          } else {
            return {
              type: 'grid-angle',
              q: '以黑點為頂點、黑線為一邊，在方格點上點出另一個點，畫出一個「銳角」！',
              cols: 7, rows: 6,
              vertex: [1, 4],
              fixedPt: [5, 4],
              targetType: 'acute',
              hint1: '提示 1：黑線平平往右，如果直直往上畫會變成「直角」；銳角要比直角「更尖、更小」！',
              hint2: '提示 2：請往黑點的「右上方」點選（讓兩條線靠得比較近，夾出尖尖的角）！',
              diagnose(info) {
                return `你畫出來的角是「${info === 'right' ? '90° 直角' : '張太開的鈍角'}」！銳角要比直角小，要往右邊靠攏一點。`;
              },
              ex: '張開程度比直角小的角都是銳角，例如連到 (3, 1) 或 (4, 2)！'
            };
          }
        }
      });

      builders.push({
        key: 'l4-draw-rect',
        skill: 'draw-rect',
        build() {
          const longLen = pick([4, 5]);
          const shortLen = pick([2, 3]);
          return {
            type: 'grid-rect',
            q: `每一格邊長代表 1 公分，請在方格紙上畫出一個「長邊 ${longLen} 公分、短邊 ${shortLen} 公分」的長方形（點擊兩個對角頂點）！`,
            cols: 8, rows: 6,
            longLen, shortLen,
            hint1: `提示 1：點擊兩個對角頂點時，要數「格子間隔數」而不是數點數！橫向數 ${longLen} 格、直向數 ${shortLen} 格。`,
            hint2: `提示 2：例如先點左上角 (1, 1)，往右數 ${longLen} 格到 ${1 + longLen}，再往下數 ${shortLen} 格到 ${1 + shortLen}，點下 (${1 + longLen}, ${1 + shortLen})！`,
            diagnose(w, h) {
              return `AI 檢查你剛才畫的長方形是「${w} 公分 × ${h} 公分」，題目要求的是「${longLen} 公分 × ${shortLen} 公分」！記得是數中間有幾個小格子喔。`;
            },
            ex: `長邊 ${longLen} 格、短邊 ${shortLen} 格，4 個角都是直角，就是標準的長方形！`
          };
        }
      });

      builders.push({
        key: 'l4-escape-code',
        skill: 'escape',
        build() {
          const types = shuffle(['acute', 'acute', 'acute', 'right', 'right', 'obtuse', 'obtuse', pick(['acute', 'right', 'obtuse'])]);
          const A = types.filter(t => t === 'acute').length;
          const B = types.filter(t => t === 'right').length;
          const C = types.filter(t => t === 'obtuse').length;
          const cells = types.map((t, idx) => {
            const rot = (idx * 47 + randInt(0, 25)) % 360;
            const sp = t === 'right' ? 90 : t === 'acute' ? randInt(32, 58) : randInt(122, 150);
            return `<div style="border:1px solid var(--line);border-radius:10px;padding:4px;background:var(--card);display:flex;justify-content:center;position:relative">
              <span style="position:absolute;top:2px;left:5px;font-size:11px;color:var(--sub)">${idx + 1}</span>
              ${svgAngle({ w: 86, h: 74, cx: 43, cy: 42, r1: 30, r2: 30, a1: rot, a2: rot + sp, sw: 2.5 })}
            </div>`;
          }).join('');
          return {
            type: 'escape-code',
            q: '【任務二・實境密室逃脫】數一數下面 8 個角中，銳角有 A 個、直角有 B 個、鈍角有 C 個，輸入過關密碼 ABC！',
            media: `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;width:100%;max-width:420px">${cells}</div>`,
            ans: [A, B, C],
            hint1: `提示 1：總共有 8 個角，所以「A ＋ B ＋ C 一定要等於 8」！先拿三角板的直角比比看有幾個直角（B）。`,
            hint2: `提示 2：這裡面有「${B} 個直角」，剩下的 ${8 - B} 個角裡，比較尖的是銳角（A）、張比較開的是鈍角（C），再數一次！`,
            diagnose([uA, uB, uC]) {
              const diffs = [];
              if (uA !== A) diffs.push(`銳角 A 你數成 ${uA} 個（實際是 ${A} 個）`);
              if (uB !== B) diffs.push(`直角 B 你數成 ${uB} 個（實際是 ${B} 個，記得旋轉過的直角也是直角）`);
              if (uC !== C) diffs.push(`鈍角 C 你數成 ${uC} 個（實際是 ${C} 個）`);
              return `AI 幫你核對密碼 ${uA}${uB}${uC}：${diffs.join('；')}。三種角加起來總共 8 個喔！`;
            },
            ex: `銳角 A ＝ ${A} 個、直角 B ＝ ${B} 個、鈍角 C ＝ ${C} 個，過關密碼 ABC 是「${A}${B}${C}」！`
          };
        }
      });
    }

    addPracticeBuilders(builders, tier.lv);
    addWorksheetBasics(builders, tier.lv);
    addWorksheetMarking(builders, tier.lv);

    addMasteryBuilders(builders,tier.lv);
    addCurriculumBuilders(builders,tier.lv);
    return builders.concat(window.MATH_AUDIT_BUILDERS(5,level)).concat(window.MATH_PATTERN_BUILDERS(5,level)).map(b=>({...b,level}));
  }


  // Presentation diversity is independent of mathematics, scoring and learning progress.
  // Store the most recent presentation per template, including across reloads and rounds.
  function diversifyQuestion(q,p){
    const history=p.presentationHistory||(p.presentationHistory={});
    const prev=history[q.key]||{};
    const opts=q.opts, single=q.type==='choice'||q.type==='choice-card';
    const indexed=single||q.type==='multi'||q.type==='sequence';
    const diag=q.diagnose;
    let order=Array.isArray(opts)&&indexed?opts.map((_,i)=>i):null;
    let labels=new Map();
    const fields=['q','media','paths','hint1','hint2','ex'];
    const visual=[q.media,q.paths,...(q.points||[]).map(x=>x.label),...(q.type==='choice-card'?(opts||[]).flatMap(x=>[x.svg,x.label]):[])].filter(Boolean).join(' ');
    // Restrict ASCII relabeling to explicit point labels (never SVG path commands or ABC code fields).
    const groups=['甲乙丙丁戊己庚辛壬癸','ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄎ','ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
    const displayed=visual.replace(/<[^>]*>/g,' ');
    const present=groups.map((g,i)=>Array.from(g).filter(c=>i===2?(q.points||[]).some(pt=>pt.label===c):displayed.includes(c)));
    const labelAnswer=()=>{
      if(single&&opts)return typeof opts[q.a]==='string'?opts[q.a]:opts[q.a]?.label||'';
      if((q.type==='multi'||q.type==='sequence')&&opts)return q.correct.map(i=>opts[i]).join('、');
      if(q.type==='point-select')return q.correct.map(i=>q.points[i].label).join('、');
      return '';
    };
    const answer=labelAnswer();
    function translateText(str,map=labels){
      if(typeof str!=='string')return str;
      // A–Z labels occur only in point-selection tasks; don't alter ordinary English words.
      return str.replace(/[甲乙丙丁戊己庚辛壬癸ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄎ]|(?<![A-Za-z])[A-Z](?![A-Za-z])/g,c=>map.get(c)||c);
    }
    function translateMarkup(str){
      if(typeof str!=='string')return str;
      return str.replace(/>([^<]+)</g,(_,t)=>'>'+translateText(t)+'<');
    }
    const labelSig=m=>present.flat().map(c=>m.get(c)||c).join('|');
    function answerSig(m){
      let a=translateText(answer,m);
      if(q.type==='multi'||q.type==='point-select')a=a.split('、').sort().join('、');
      return a;
    }
    // Try alternate label permutations, favor a different correct named answer when possible.
    if(present.some(a=>a.length>1)){
      let best=-1;
      for(let n=0;n<48;n++){
        const candidate=new Map();
        present.forEach(a=>{const next=shuffle(a);a.forEach((c,i)=>candidate.set(c,next[i]));});
        const sig=labelSig(candidate),ans=answerSig(candidate);
        const score=(sig!==prev.labels?4:0)+(ans!==prev.namedAnswer?2:0)+(present.flat().some(c=>candidate.get(c)!==c)?1:0);
        if(score>best){best=score;labels=candidate;}if(score===7)break;
      }
      // Deterministic fallback: even an unlucky random shuffle cannot repeat the prior label map.
      if(labelSig(labels)===prev.labels){
        const group=present.find(a=>a.length>1);
        const [a,b]=group,va=labels.get(a)||a,vb=labels.get(b)||b;
        labels.set(a,vb);labels.set(b,va);
      }
      // Inference statements without a diagram and numbered code fields are deliberately unchanged.
      // Comparison tool has its own labels, synchronized with the question.
      if(q.tool)q.tool={...q.tool,labels:['甲','乙'].map(c=>translateText(c))};
      fields.forEach(k=>{if(typeof q[k]==='string')q[k]=k==='media'||k==='paths'?translateMarkup(q[k]):translateText(q[k]);});
      if(q.points)q.points=q.points.map(pt=>({...pt,label:translateText(pt.label)}));
    }
    if(order&&order.length>1){
      const translated=opts.map(x=>typeof x==='string'?translateText(x):{...x,label:translateText(x.label),svg:translateMarkup(x.svg)});
      const signature=arr=>arr.map(i=>typeof translated[i]==='string'?translated[i]:translated[i].label).join('\u001f');
      let best=-1,bestOrder=order;
      for(let n=0;n<64;n++){
        const candidate=shuffle(order);
        const indexes=single?[candidate.indexOf(q.a)]:q.correct.map(i=>candidate.indexOf(i));
        const positions=(q.type==='multi'?indexes.slice().sort((a,b)=>a-b):indexes).join(',');
        const score=(positions!==prev.positions?8:0)+(signature(candidate)!==prev.options?4:0)+(candidate.some((v,i)=>v!==i)?1:0);
        if(score>best){best=score;bestOrder=candidate;}if(score===13)break;
      }
      order=bestOrder.slice();
      const finalPositions=()=>{const a=single?[order.indexOf(q.a)]:q.correct.map(i=>order.indexOf(i));return (q.type==='multi'?a.slice().sort((x,y)=>x-y):a).join(',');};
      if(finalPositions()===prev.positions){
        let a,b;
        if(single){a=order.indexOf(q.a);b=(a+1)%order.length;}
        else if(q.type==='multi'){a=order.findIndex(i=>q.correct.includes(i));b=order.findIndex(i=>!q.correct.includes(i));}
        else {a=0;b=1;}
        if(a>=0&&b>=0&&a!==b)[order[a],order[b]]=[order[b],order[a]];
      }
      q.opts=order.map(i=>translated[i]);
      if(single)q.a=order.indexOf(q.a);
      else q.correct=q.correct.map(i=>order.indexOf(i));
    }
    if(typeof diag==='function'){
      q.diagnose=function(...args){
        if(order&&single&&Number.isInteger(args[0]))args[0]=order[args[0]];
        if(order&&!single&&Array.isArray(args[0]))args[0]=args[0].map(i=>order[i]);
        return translateText(diag.apply(this,args));
      };
    }
    const indexes=single?[q.a]:(q.type==='multi'||q.type==='sequence'?q.correct:[]);
    history[q.key]={labels:labelSig(labels),namedAnswer:answerSig(labels),
      positions:(q.type==='multi'?indexes.slice().sort((a,b)=>a-b):indexes).join(','),
      options:order?q.opts.map(x=>typeof x==='string'?x:x.label).join('\u001f'):''};
    return q;
  }

  function generateQuestion(p,replacementLevel){
    const m=initMastery(p).mastery,st=stageInfo(p),lv=stageLevel(p);
    const all=[1,2,3,4,5].flatMap(collectBuilders);
    const scoped=all.filter(b=>b.level>=st.min&&b.level<=st.max);
    const eligible=scoped.filter(b=>b.level<=lv);
    const required=requiredStage(p);
    const missing=b=>required.includes(b.key)&&!stageHas(p,b.key);
    const deficits=required.filter(k=>!stageHas(p,k)).length;
    const remaining=GOAL-p.streak;
    let pool=eligible.filter(b=>b.level===lv);
    const local=pool.filter(missing),prior=eligible.filter(missing);
    const weak=eligible.filter(b=>(p.weakStats[b.skill]?.streakWrong||0)>0&&b.level>=lv-1);
    if(deficits>=Math.max(1,remaining-2)&&scoped.some(missing))pool=scoped.filter(missing);
    else if(local.length)pool=local;
    else if(prior.length&&p.streak%3===0)pool=prior;
    else if(weak.length&&p.streak%3===0)pool=weak;
    if(Number.isInteger(replacementLevel)&&replacementLevel>=st.min&&replacementLevel<=st.max){
      pool=scoped.filter(b=>b.level===replacementLevel);
      const need=pool.filter(missing);if(need.length>1)pool=need;
    }
    if(!pool.length)pool=eligible.length?eligible:scoped;
    const different=pool.filter(b=>b.key!==p.lastQKey);if(different.length)pool=different;
    const least=Math.min(...pool.map(b=>m.used[b.key]||0));pool=pool.filter(b=>(m.used[b.key]||0)===least);
    const weighted=pool.flatMap(b=>Array(((p.weakStats[b.skill]?.streakWrong||0)>0?3:1)*window.MATH_PATTERN_WEIGHT(5,b.key)).fill(b));
    const chosen=pick(weighted),q=chosen.build();q.key=chosen.key;q.skill=chosen.skill;q.level=chosen.level;q.topic=chosen.topic;const patterns=window.MATH_PATTERN_MATCH(5,chosen.key);q.patternIds=patterns.map(x=>x.patternId);q.bankType=q.parentPatternId?'derived':patterns.length?'pattern-aligned-legacy':'curriculum-or-legacy';return diversifyQuestion(q,p);
  }

  // ---------- 畫面：首頁 ----------
  function homeView() {
    TTS.stop();
    head('三年級數學｜五、角',false);
    const p=getProg(),st=stageInfo(p),weak=analyzeWeakness(p);
    const n=starCount(p),pct=Math.min(100,Math.round(p.streak/GOAL*100));
    app.innerHTML=`
      <div class="hero"><p>國小數學 3 上單元卷</p><h2>📐 五、角</h2><p>三大星星・三個階段各 50 題・共 150 題</p></div>
      ${window.MATH_REVIEW?.home(5)||'<div class="card"><button class="btn" id="conceptBtn" style="width:100%">📖 本課重點</button></div>'}
      <div class="card" style="text-align:center">
        <div style="font-size:40px;letter-spacing:8px;color:#e4a522" aria-label="已獲得 ${n} 顆大星星">${stageStars(p)}</div>
        <h3 style="margin:4px 0">${n===3?'🏆 單元全部完成！':'已獲得 '+n+' / 3 顆大星星'}</h3>
        <p class="muted" style="margin:4px 0">三關自由選擇，不限順序；各關進度獨立保存。</p>
      </div>
      <div class="units" style="grid-template-columns:1fr">
        ${STAGES.map((x,i)=>{const num=i+1,done=!!p.stageAwards[num],current=num===p.stage,progress=stageProgressOf(p,num);return `<button class="unit ${done?'done':''}" data-stage="${num}" aria-label="${x.name}，${done?'已完成':progress.streak+' / 50 題'}" style="${current?'outline:2px solid var(--main);outline-offset:-2px':''}">
          <span class="ic" style="font-size:28px">${done?'⭐':'☆'}</span>
          <span class="ut"><b>${x.name}${current?'・目前關卡':''}</b><small>${done?'已過關・大星星已保留':x.desc+'・'+starIcons(progress)}</small></span>
          <span class="muted">${done?'50/50':progress.streak+'/50'}</span></button>`;}).join('')}
      </div>
      <div class="card">
        <div class="streak-bar"><span>第 ${p.stage} 關：<span class="streak-num">${p.streak}</span> / 50</span><span class="hearts-pill">${starIcons(p)}</span><span class="lv-pill">${st.name}</span></div>
        <div class="progress"><i style="width:${pct}%"></i></div>
        <p class="muted" style="text-align:left;font-size:15px">每關三顆愛心，每顆可救一次；用完再答錯或選擇不用，只有目前這一關的題數歸零。已取得的大星星不會消失。</p>
        ${weak?`<div class="ai-coach" style="margin-bottom:14px"><div class="ai-coach-hd">🤖 AI 學習診斷小老師 <span class="weak-badge">重點加強：${esc(weak.skillName)}</span></div><div>${esc(weak.advice)}</div></div>`:''}
        <div class="row"><button class="btn" id="startBtn" style="flex:1;font-size:20px">${p.cleared?(n===3?'🏆 查看完成紀錄':'⭐ 查看過關紀錄'):p.streak?'▶ 繼續第 '+p.stage+' 關':'▶ 開始第 '+p.stage+' 關'}</button></div>
      </div>
      <div class="row" style="margin-top:16px"><button class="btn ghost" id="resetHomeBtn" ${p.cleared?'disabled':''}>↺ 本關重新歸零</button><span class="spacer"></span><button class="btn ghost" id="setHomeBtn">⚙ 設定</button></div>
    `;
    $('#startBtn').onclick=()=>{location.hash='#/play';};
    app.querySelectorAll('[data-stage]').forEach(b=>b.onclick=()=>{const next=getProg();if(selectStage(next,Number(b.dataset.stage))){saveProg(next);if(location.hash==='#/play')playView();else location.hash='#/play';}});
    $('#conceptBtn').onclick=()=>{location.hash='#/concept';};
    $('#setHomeBtn').onclick=()=>settingsDialog();
    $('#resetHomeBtn').onclick=()=>{const b=$('#resetHomeBtn');if(p.cleared)return;if(!b.dataset.sure){b.dataset.sure='1';b.textContent='再按一次確定歸零';return;}restartRound(p);saveProg(p);toast('本關歸零，已取得的大星星保留！');homeView();};
  }

  // ---------- 畫面：單元概念整理 ----------
  function conceptView(){if(window.MATH_REVIEW){TTS.stop();head('本課重點',true);app.innerHTML=window.MATH_REVIEW.page(5);return;}
    TTS.stop();
    head('單元概念｜五、角', true);
    app.innerHTML = `
      <div class="hero">
        <h2>📖 「五、角」核心概念</h2>
        <p>掌握這 4 個重點，考卷正反面全都會！</p>
      </div>
      <div class="concept-grid">
        <div class="concept-item">
          <h4>1️⃣ 什麼是「角」？</h4>
          <p>由 <b>1 個頂點</b> 和 <b>2 條直直的邊</b> 所組成的圖形叫做角。如果線條是彎彎的曲線（例如圓形、數字 3），就沒有角。</p>
          <div class="mini-fig">${svgAngle({ w: 220, h: 130, cx: 80, cy: 95, r1: 65, r2: 85, a1: -120, a2: -25, arcMark: true })}</div>
        </div>
        <div class="concept-item">
          <h4>2️⃣ 怎麼比較角的大小？</h4>
          <p>角的大小只跟 <b>「兩條邊張開的程度」</b> 有關，<b>跟邊畫得多長沒有關係</b>！張得越開，角就越大。</p>
        </div>
        <div class="concept-item">
          <h4>3️⃣ 直角、銳角、鈍角</h4>
          <p>• <b>直角</b>：和三角板最大的那個角完全重合，通常會畫上直角記號「∟」。</p>
          <p>• <b>銳角</b>：張開程度 <b>比直角小</b>（看起來比較尖）。</p>
          <p>• <b>鈍角</b>：張開程度 <b>比直角大</b>（張得比較開）。</p>
          <div class="mini-fig" style="gap:10px">
            ${svgAngle({ w: 95, h: 95, cx: 30, cy: 70, r1: 45, r2: 45, a1: -90, a2: -45, label: '銳角' })}
            ${svgAngle({ w: 95, h: 95, cx: 30, cy: 70, r1: 45, r2: 45, a1: -90, a2: 0, rightMark: true, label: '直角' })}
            ${svgAngle({ w: 105, h: 95, cx: 45, cy: 70, r1: 45, r2: 45, a1: -135, a2: 0, label: '鈍角' })}
          </div>
        </div>
        <div class="concept-item">
          <h4>4️⃣ 正方形與長方形</h4>
          <p>• <b>正方形</b>：4 個角都是直角，且 <b>4 條邊一樣長</b>（轉斜斜的也還是正方形）。</p>
          <p>• <b>長方形</b>：4 個角都是直角，且 <b>兩雙對邊一樣長</b>（2 條長邊、2 條短邊）。</p>
        </div>
      </div>
      <div class="row" style="justify-content:center;margin-top:18px">
        <a class="btn" href="#/play">▶ 懂了！開始 50 題連勝挑戰</a>
      </div>
    `;
  }

  // ---------- 畫面：循環闖關 ----------
  function playView(replacementLevel) {
    TTS.stop();
    const p = getProg();
    head('五、角｜第 '+p.stage+' 關・'+stageInfo(p).name,true);
    if(p.streak>=GOAL){awardStage(p);saveProg(p);return victoryView(p);}

    if(p.pendingHeart)return resumeHeartDecision(p);
    const q = generateQuestion(p,replacementLevel);
    const tier = tierForLevel(q.level);
    p.lastQKey = q.key;
    saveProg(p);

    const dots = Array.from({ length: 10 }, (_, i) => {
      const thresh = (i + 1) * 5;
      const on = p.streak >= thresh;
      return `<div class="ms-dot ${on ? (thresh % 10 === 0 ? 'big' : 'on') : ''}" title="${thresh} 題"></div>`;
    }).join('');

    window.scrollTo(0, 0);
    app.innerHTML = `
      <div class="card">
        <div class="qhead">
          <span class="lv-pill" id="challengeLevel">${stageInfo(p).name}｜${tier.name}</span>
          <span><span id="challengeStars" aria-label="剩餘 ${p.hearts} 顆愛心">${starIcons(p)}</span> ｜ 🔥 <b id="challengeStreak">${p.streak}</b>/${GOAL}</span>
        </div>
        <div style="text-align:center;font-size:22px;color:#e4a522" aria-label="已獲得 ${starCount(p)} 顆大星星">${stageStars(p)}</div>
        <div class="milestones">${dots}</div>
        <div id="qbox"></div>
        <div id="fb"></div>
      </div>
    `;

    renderQuestion(q, $('#qbox'), p, (isCorrect, aiDiagText, clean) => handleAnswer(p, q, isCorrect, aiDiagText, clean));
  }

  function handleAnswer(p, q, isCorrect, aiDiagText, clean) {
    try{window.SchoolStats&&SchoolStats.log({k:q.skill||q.key||q.id,ok:!!isCorrect})}catch(_){}
    p.bugSkipStreak=0;
    p.totalAnswered++;
    p.blockAttempts++;
    if (!p.weakStats) p.weakStats = {};
    const ws = p.weakStats[q.skill] || (p.weakStats[q.skill] = { wrong: 0, streakWrong: 0, lastMisconception: '' });

    if (isCorrect) {
      p.totalCorrect++;
      p.blockCorrect++;
      p.streak++;
      recordMastery(p,q,clean);
      // 循序漸進：答對難度 +1（最高 50）
      p.diffScore = Math.min(GOAL, p.diffScore + 1);
      if (p.streak > p.bestStreak) p.bestStreak = p.streak;
      // 該觀念答對了，減輕連續錯誤權重
      if (ws.streakWrong > 0) ws.streakWrong = Math.max(0, ws.streakWrong - 1);
      finalizeStep(p, q, true, '', '');
      return;
    }

    // Every wrong attempt has already spent one star and recorded its diagnosis.
    finalizeStep(p, q, false, q.resetReason || '累積歸零，恢復三顆愛心，下一輪降低難度並補強弱點。', aiDiagText);
  }

  function finalizeStep(p, q, isCorrect, statusNote, aiDiagText) {
    // 每練習滿 5 題（不管成功了還是失敗了，每 5 題必有鼓勵！）
    let triggerCelebrate = false;
    let celebBig = false;
    let celebCheer = false;
    let celebText = '';

    if (p.streak >= GOAL) {
      awardStage(p);
      triggerCelebrate = true;
      celebBig = true;
      celebCheer = false;
      celebText = starCount(p)===3 ? '三顆大星星！單元全部完成！' : stageInfo(p).name+'關卡完成！獲得大星星！';
    } else if (p.blockAttempts >= 5) {
      triggerCelebrate = true;
      if (p.blockCorrect === 5) {
        celebBig = (p.streak % 10 === 0);
        celebCheer = false;
        celebText = `太棒了！連對 ${p.streak} 題！`;
      } else {
        celebBig = false;
        celebCheer = true;
        celebText = `完成 5 題特訓！繼續加油！`;
      }
      p.blockAttempts = 0;
      p.blockCorrect = 0;
    }

    saveProg(p);

    if (triggerCelebrate) {
      celebrate(celebBig, celebCheer, celebText);
    }

    const fb = $('#fb');
    const title = isCorrect
      ? `✔ 答對了！（連勝 ${p.streak} / ${GOAL} 題・難度：${tierForLevel(stageLevel(p)).name}）`
      : '💡 公布正確答案';

    fb.innerHTML = `
      <div class="fb ${isCorrect ? 'ok' : 'bad'}">
        <b>${title}</b>
        ${statusNote ? `<p style="margin:6px 0;font-weight:700">${statusNote}</p>` : ''}
        <p style="margin:6px 0">${esc(q.ex)}</p>
        ${!isCorrect && aiDiagText ? `
          <div class="ai-coach">
            <div class="ai-coach-hd">🤖 AI 錯因診斷與專屬教導</div>
            <div>${esc(aiDiagText)}</div>
          </div>
        ` : ''}
      </div>
      <div class="row end" style="margin-top:12px">
        <button class="btn" id="nextBtn">${p.streak >= GOAL ? '查看大星星 ⭐' : '下一題 ›'}</button>
      </div>
    `;
    fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    refreshChallengeHUD(p);
    $('#nextBtn').onclick = () => nextQuestionSafely();
  }

  // ---------- 畫面：連續答對 50 題過關慶祝頁 ----------
  function victoryView(p){
    awardStage(p);saveProg(p);
    const n=starCount(p),a=p.stageAwards[p.stage],done=n===3;
    head(done?'單元全部完成！':'第 '+p.stage+' 關過關！',true);
    app.innerHTML=`
      <div class="card celebrate">
        <div class="big">${done?'🏆':'⭐'}</div>
        <h2 style="margin:6px 0">${done?'三顆大星星！150 題全部完成！':'第 '+p.stage+' 關｜'+stageInfo(p).name+'・50 題完成！'}</h2>
        <p style="font-size:36px;color:#e4a522">${stageStars(p)}</p>
        <p>已獲得 ${n} / 3 顆大星星。${done?'恭喜完成「五、角」！':'可以休息，下次自由選擇其他關卡。'}</p>
        <p class="muted">本關首次答對的必考題型：${a.covered}/${a.required}・剩餘愛心 ${a.hearts} 顆${a.mastered?'・全對精熟！':''}</p>
        <div class="row" style="justify-content:center;margin-top:16px">
          ${!done?'<a class="btn" href="#/">▶ 選擇其他關卡</a>':''}
          <a class="btn ghost" href="#/">回首頁・下次繼續</a>
        </div>
      </div>`;

  }

  // ---------- 題型渲染引擎（自主選擇保命愛心） ----------

  // Local-only bug reports: exact generated data and a self-contained visual snapshot.
  const BUG_KEY='linfamily_math_bug_reports_v1';
  function bugReports(){const list=store.get(BUG_KEY,[]);return Array.isArray(list)?list:[];}
  function snapshotQuestion(box){
    const clone=box.cloneNode(true), src=[box,...box.querySelectorAll('*')], dst=[clone,...clone.querySelectorAll('*')];
    const props=['display','position','top','left','right','bottom','width','height','max-width','min-width','box-sizing','margin','padding','gap','flex','flex-wrap','align-items','justify-content','grid-template-columns','font-family','font-size','font-weight','line-height','letter-spacing','text-align','white-space','color','background-color','border','border-radius','opacity','overflow','fill','stroke','stroke-width','text-anchor','dominant-baseline'];
    src.forEach((el,i)=>{
      const out=dst[i],cs=getComputedStyle(el);
      props.forEach(k=>{const v=cs.getPropertyValue(k);if(v)out.style.setProperty(k,v);});
      if(el instanceof HTMLInputElement){out.setAttribute('value',el.value);if(el.checked)out.setAttribute('checked','');}
      if(el instanceof HTMLTextAreaElement)out.textContent=el.value;
      if(el instanceof HTMLSelectElement)Array.from(out.options).forEach((o,j)=>o.toggleAttribute('selected',el.options[j].selected));
      Array.from(out.attributes).forEach(a=>{if(/^on/i.test(a.name))out.removeAttribute(a.name);});
    });
    clone.querySelectorAll('script,iframe,object,embed').forEach(el=>el.remove());
    clone.style.width='100%';clone.style.height='auto';clone.style.margin='0';clone.style.overflow='visible';
    const rect=box.getBoundingClientRect(),w=Math.max(320,Math.ceil(rect.width)),h=Math.max(150,Math.ceil(box.scrollHeight+24));
    const wrap=document.createElement('div');wrap.setAttribute('xmlns','http://www.w3.org/1999/xhtml');wrap.style.cssText='box-sizing:border-box;padding:12px;background:'+getComputedStyle(document.body).backgroundColor+';color:'+getComputedStyle(document.body).color+';width:'+w+'px;';wrap.append(clone);
    return {width:w,height:h,html:wrap.outerHTML,svg:'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><foreignObject x="0" y="0" width="100%" height="100%">'+new XMLSerializer().serializeToString(wrap)+'</foreignObject></svg>'};
  }
  function captureReport(q,p,box){
    const snap=snapshotQuestion(box);
    const data=JSON.parse(JSON.stringify(q));
    return {id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9),time:new Date().toISOString(),version:APP_VER,level:q.level,template:q.key,skill:q.skill,question:data,streak:p.streak,snapshot:snap};
  }
  function persistReport(report){
    const list=bugReports();list.push(report);
    try{localStorage.setItem(BUG_KEY,JSON.stringify(list));return true;}catch(_){return false;}
  }
  function addPngIfPossible(report){
    // Browser SVG-to-canvas support varies; keep the visual HTML/SVG even if PNG is blocked.
    const img=new Image(),url=URL.createObjectURL(new Blob([report.snapshot.svg],{type:'image/svg+xml;charset=utf-8'}));
    img.onload=()=>{
      try{
        const c=document.createElement('canvas'),scale=Math.min(2,1600/report.snapshot.width,2200/report.snapshot.height);
        c.width=Math.ceil(report.snapshot.width*scale);c.height=Math.ceil(report.snapshot.height*scale);
        c.getContext('2d').drawImage(img,0,0,c.width,c.height);
        const png=c.toDataURL('image/png');
        if(png.length>100&&png.length<400000){const list=bugReports(),row=list.find(r=>r.id===report.id);if(row){row.png=png;localStorage.setItem(BUG_KEY,JSON.stringify(list));}}
      }catch(_){}finally{URL.revokeObjectURL(url);}
    };img.onerror=()=>URL.revokeObjectURL(url);img.src=url;
  }
  function exportBugReports(){
    const list=bugReports();if(!list.length)return toast('目前沒有題目回報');
    const html='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>五、角 題目回報</title><style>body{font:16px/1.6 sans-serif;margin:20px;color:#222}section{border:1px solid #ccc;padding:16px;margin:16px 0;overflow:auto}pre{white-space:pre-wrap;overflow-wrap:anywhere}img{max-width:100%;height:auto}</style><h1>五、角｜題目回報 '+list.length+' 筆</h1>'+list.map(r=>'<section><h2>'+esc(r.question.q)+'</h2><p>'+esc(r.time)+' ｜ '+esc(r.version)+' ｜ Lv.'+esc(r.level)+' ｜ '+esc(r.template)+'</p>'+(r.png?'<img src="'+r.png+'" alt="題目截圖">':r.snapshot.html)+'<details><summary>原始產題資料（供修正）</summary><pre>'+esc(JSON.stringify({...r,snapshot:undefined,png:undefined},null,2))+'</pre></details></section>').join('')+'</html>';
    const file=new Blob([html],{type:'text/html;charset=utf-8'}),url=URL.createObjectURL(file),a=document.createElement('a');
    a.href=url;a.download='math-bug-reports-'+new Date().toISOString().slice(0,10)+'.html';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
  }
  function restoreReportedQuestion(p,before){
    p.hearts=before.hearts;p.diffScore=before.diffScore;p.mastery.errors=before.errors;
    if(before.weak===undefined)delete p.weakStats[before.skill];else p.weakStats[before.skill]=before.weak;
    delete p.pendingHeart;
  }

  function renderQuestion(q, box, p, onComplete) {
    let wrongTries = 0, completed = false, reported=false, lastAnswer;
    const before={hearts:p.hearts,diffScore:p.diffScore,errors:p.mastery.errors,skill:q.skill,weak:p.weakStats[q.skill]===undefined?undefined:JSON.parse(JSON.stringify(p.weakStats[q.skill]))};
    box.innerHTML = `
      <div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px">
        <p class="q" style="flex:1;margin:0 0 10px">${esc(q.q)}</p>
        <button class="btn ghost" id="readQBtn" style="min-height:40px;padding:6px 12px;font-size:15px" title="唸題目">🔊 聽題目</button>
      </div>
      ${q.media ? `<div class="svg-stage">${q.media}</div>` : ''}
      <div id="qa"></div>
      <div id="hintBox"></div>
      <div class="row end" style="margin-top:10px"><button class="btn ghost" id="bugReportBtn" style="font-size:14px;min-height:40px;padding:6px 12px">⚑ 我要挑戰這題</button></div>
    `;
    $('#readQBtn').onclick = () => TTS.say(q.q.replace(/[【】]/g, ''));

    const qa = $('#qa'), hintBox = $('#hintBox'), reportBtn=$('#bugReportBtn');
    reportBtn.onclick=()=>{
      if(reported||completed)return;
      if(!window.SchoolChallenge){toast('家長核准服務載入中，請再試一次。');return;}
      const oldQa=qa.inert,oldHint=hintBox.inert;
      SchoolChallenge.open(box,()=>{
        if(completed||reported||!box.isConnected)return;
        let report;
        try{report=captureReport(q,p,box);}catch(_){}
        if(report){report.parentApproved=true;if(persistReport(report))addPngIfPossible(report);else toast('回報空間不足，本題仍可跳過。');}
        reported=true;completed=true;
        restoreReportedQuestion(p,before);
        saveProg(p);TTS.stop();playView(q.level);
        toast('家長已核准：本題不計分、不扣愛心。');
      },{answer:lastAnswer,onOpen:()=>{qa.inert=true;hintBox.inert=true;},onClose:()=>{qa.inert=oldQa;hintBox.inert=oldHint;}});
    };

    function handleAttempt(ok, userInputForDiag) {
      if (completed) return false;
      if(p.pendingHeart)return true;
      lastAnswer=q.type==='choice'&&Number.isInteger(userInputForDiag)?q.opts[userInputForDiag]:Array.isArray(userInputForDiag)?userInputForDiag.join('、'):userInputForDiag;
      if (ok) {
        completed = true; hintBox.innerHTML = '';
        onComplete(true, '', wrongTries===0); return false;
      }
      wrongTries++;
      let diagMsg='';
      try{diagMsg=q.diagnose?q.diagnose(userInputForDiag):'';}catch(_){}
      registerWrong(p,q,diagMsg);
      const reset=reason=>{
        completed=true;qa.inert=true;
        restartRound(p,true);q.resetReason=reason;
        saveProg(p);refreshChallengeHUD(p);
        hintBox.innerHTML='';onComplete(false,diagMsg,false);
      };
      if(p.hearts<=0){
        qa.inert=true;saveProg(p);refreshChallengeHUD(p);
        hintBox.innerHTML='<div class="fb hint"><b>愛心已用完</b><p>如果題目有問題，可以先請爸爸媽媽核准挑戰；否則接受判定並重新開始。</p><button class="btn" id="acceptReset">接受判定，重新開始</button></div>';
        hintBox.querySelector('#acceptReset').onclick=()=>{if(!completed)reset('三顆愛心已用完，這次答錯必須歸零。恢復三顆愛心，下一輪降低難度。');};
        return true;
      }
      saveProg(p);refreshChallengeHUD(p);qa.inert=true;
      const hint=wrongTries===1?q.hint1:q.hint2;
      hintBox.innerHTML=`<div class="fb hint">
        <b>💡 答錯了，還有 ${p.hearts} 顆愛心</b>
        <p>${esc(hint)}</p>
        <p>要保住目前累積的 ${p.streak} 題嗎？</p>
        <div class="row"><button class="btn" id="useLife">💖 使用一顆愛心</button><button class="btn ghost" id="restartLife">不用，從零開始</button></div>
      </div>`;
      $('#useLife').onclick=()=>{
        if(completed||!spendHeart(p))return;
        saveProg(p);refreshChallengeHUD(p);qa.inert=false;
        hintBox.innerHTML=`<div class="fb hint"><b>💖 已使用愛心，剩下 ${p.hearts} 顆</b><p>${esc(hint)}</p>${wrongTries>1&&diagMsg?`<div class="ai-coach">${esc(diagMsg)}</div>`:''}<p>${p.hearts===0?'下一次答錯就必須歸零。':'再試一次，加油！'}</p></div>`;
      };
      $('#restartLife').onclick=()=>{if(p.pendingHeart&&!completed)reset('選擇不用愛心，累積歸零，恢復三顆愛心，下一輪降低難度並補強弱點。');};
      return true;
    }


    // Curriculum response modes: actual numeric input, all answers, and ordered selection.
    if(q.type==='number'||q.type==='fill-many'){
      const expected=q.type==='number'?[q.ans]:q.ans;
      qa.innerHTML='<div class="row" style="justify-content:center;gap:12px">'+expected.map((_,i)=>'<label style="display:grid;gap:5px;min-width:0;text-align:center">'+esc(q.fieldLabels?.[i]||'答案')+'<input class="ans-field" type="text" inputmode="numeric" autocomplete="off" aria-label="'+esc(q.fieldLabels?.[i]||'答案')+'" style="width:100%;max-width:110px;padding:10px;font:inherit;font-size:24px;text-align:center;border:2px solid var(--line);border-radius:12px;background:var(--card);color:var(--text)"></label>').join('')+'</div><div class="row end" style="margin-top:12px"><button class="btn" id="checkFill">檢查答案</button></div>';
      const fields=Array.from(qa.querySelectorAll('input')),btn=$('#checkFill');
      const check=()=>{if(fields.some(x=>!/^\d+$/.test(x.value.trim())))return toast('請先填好全部數字');const a=fields.map(x=>Number(x.value));const ok=expected.every((x,i)=>x===a[i]);if(!handleAttempt(ok,a)){btn.disabled=true;fields.forEach(x=>x.disabled=true);}};
      btn.onclick=check;fields.forEach(x=>x.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();check();}});
    }
    if(q.type==='multi'||q.type==='sequence'){
      let selected=[];
      qa.innerHTML='<div class="opts">'+q.opts.map((x,i)=>'<button class="opt" data-ci="'+i+'" aria-pressed="false">'+esc(x)+'</button>').join('')+'</div><p id="selectionInfo" class="muted"></p><div class="row end"><button class="btn ghost" id="clearCurr">清除重選</button><button class="btn" id="checkCurr">檢查答案</button></div>';
      const buttons=Array.from(qa.querySelectorAll('[data-ci]')),check=$('#checkCurr'),clear=$('#clearCurr');
      const paint=()=>{buttons.forEach((b,i)=>{const n=selected.indexOf(i);b.classList.toggle('sel',n>=0);b.setAttribute('aria-pressed',String(n>=0));b.textContent=(q.type==='sequence'&&n>=0?(n+1)+'. ':'')+q.opts[i];});$('#selectionInfo').textContent=q.type==='sequence'?'順序：'+selected.map(i=>q.opts[i]).join(' → '):'已選 '+selected.length+' 個';};
      buttons.forEach((b,i)=>b.onclick=()=>{const n=selected.indexOf(i);if(n>=0)selected.splice(n,1);else selected.push(i);paint();});clear.onclick=()=>{selected=[];paint();};
      check.onclick=()=>{if(q.type==='sequence'&&selected.length!==q.opts.length)return toast('請把所有項目排好');const ok=selected.length===q.correct.length&&(q.type==='sequence'?selected.every((x,i)=>x===q.correct[i]):q.correct.every(x=>selected.includes(x)));if(!handleAttempt(ok,selected.slice())){check.disabled=clear.disabled=true;buttons.forEach(b=>b.disabled=true);}};paint();
    }
    if(q.tool){
      const t=document.createElement('div'),[labelA,labelB]=q.tool.labels||['甲','乙'];t.className='card';t.style.cssText='margin:8px 0;padding:10px';
      t.innerHTML='<p style="margin:0 0 8px;font-size:16px">透明紙比角工具：先描'+labelA+'角，再把工具移到'+labelB+'角並旋轉，使頂點和一條邊重合。</p><svg id="toolCompare" width="340" height="190" viewBox="0 0 340 190" style="width:100%;height:auto;touch-action:none"></svg><div class="row" style="justify-content:center"><button class="btn ghost" id="traceA">描'+labelA+'角</button><button class="btn ghost" id="moveB">移到'+labelB+'角</button></div><label style="display:block;margin-top:8px">旋轉透明紙 <input id="rotateTool" type="range" min="-180" max="180" value="0" style="width:100%"></label>';
      qa.before(t);const svg=t.querySelector('svg'),rot=t.querySelector('#rotateTool');let x=85,y=120,traced=false;
      const p=(cx,cy,r,d)=>[cx+r*Math.cos(d*Math.PI/180),cy+r*Math.sin(d*Math.PI/180)];
      const ray=(cx,cy,d,r=58)=>{const e=p(cx,cy,r,d);return 'M'+cx+' '+cy+' L'+e.join(' ');};
      const paint=()=>{const a=q.tool.angles[0],b=q.tool.angles[1],r=Number(rot.value);svg.innerHTML='<path d="'+ray(85,120,-20)+ray(85,120,-20-a)+ray(255,120,15)+ray(255,120,15-b)+'" fill="none" stroke="var(--text)" stroke-width="3"/><text x="85" y="165" text-anchor="middle" fill="var(--text)">'+labelA+'</text><text x="255" y="165" text-anchor="middle" fill="var(--text)">'+labelB+'</text>'+(traced?'<g style="cursor:grab"><circle cx="'+x+'" cy="'+y+'" r="25" fill="var(--main-soft)" opacity=".75"/><path d="'+ray(x,y,-20+r,64)+ray(x,y,-20-a+r,64)+'" stroke="var(--accent)" stroke-width="4" fill="none"/><circle cx="'+x+'" cy="'+y+'" r="6" fill="var(--accent)"/></g>':'');};
      t.querySelector('#traceA').onclick=()=>{traced=true;x=85;y=120;rot.value=0;paint();};t.querySelector('#moveB').onclick=()=>{if(!traced)return toast('先描'+labelA+'角');x=255;y=120;paint();};rot.oninput=paint;
      let drag=false;svg.onpointerdown=e=>{if(!traced)return;drag=true;svg.setPointerCapture(e.pointerId);};svg.onpointermove=e=>{if(!drag)return;const m=svg.getScreenCTM();if(!m)return;const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());x=Math.max(10,Math.min(330,pt.x));y=Math.max(10,Math.min(180,pt.y));paint();};svg.onpointerup=svg.onpointercancel=()=>{drag=false;};paint();
    }


    // 1. 一般選擇題
    if (q.type === 'choice') {
      qa.innerHTML = `<div class="opts">${q.opts.map((t, i) => `<button class="opt" data-i="${i}">${esc(t)}</button>`).join('')}</div>`;
      qa.querySelectorAll('.opt').forEach(b => b.onclick = () => {
        const idx = +b.dataset.i;
        if (idx === q.a) {
          b.classList.add('ok');
          qa.querySelectorAll('.opt').forEach(x => x.disabled = true);
          handleAttempt(true, idx);
        } else {
          b.classList.add('bad');
          b.disabled = true;
          if (!handleAttempt(false, idx)) {
            qa.querySelectorAll('.opt').forEach(x => { x.disabled = true; if (+x.dataset.i === q.a) x.classList.add('ok'); });
          }
        }
      });
    }

    // 2. 圖卡選擇題
    if (q.type === 'choice-card') {
      qa.innerHTML = `<div class="opts grid2">${q.opts.map((o, i) => `<button class="opt card-opt" data-i="${i}">${o.svg}<b>${esc(o.label)}</b></button>`).join('')}</div>`;
      qa.querySelectorAll('.opt').forEach(b => b.onclick = () => {
        const idx = +b.dataset.i;
        if (idx === q.a) {
          b.classList.add('ok');
          qa.querySelectorAll('.opt').forEach(x => x.disabled = true);
          handleAttempt(true, idx);
        } else {
          b.classList.add('bad');
          b.disabled = true;
          if (!handleAttempt(false, idx)) {
            qa.querySelectorAll('.opt').forEach(x => { x.disabled = true; if (+x.dataset.i === q.a) x.classList.add('ok'); });
          }
        }
      });
    }


    // Worksheet marking: select the actual corners in the diagram.
    if (q.type === 'point-select') {
      const selected = new Set();
      let locked = false;
      qa.innerHTML = '<div class="draw-wrap"><svg id="markSvg" width="240" height="182" viewBox="0 0 240 182"></svg><div class="draw-tools"><button type="button" class="btn ghost" id="clearMarks">清除重選</button><button type="button" class="btn" id="checkMarks">檢查答案</button></div></div>';
      const svg = $('#markSvg'), check = $('#checkMarks'), clear = $('#clearMarks');
      function repaint(reveal) {
        svg.innerHTML = q.paths + q.points.map((pt,i) => {
          const active = selected.has(i), hit = q.correct.includes(i), color = reveal ? (hit ? 'var(--main)' : 'var(--sub)') : active ? 'var(--main)' : 'var(--sub)';
          return '<g role="button" tabindex="'+(locked?'-1':'0')+'" aria-label="點 '+pt.label+'" aria-pressed="'+active+'" data-mark="'+i+'" style="cursor:pointer"><circle cx="'+pt.x+'" cy="'+pt.y+'" r="11" fill="var(--card)" stroke="'+color+'" stroke-width="'+(active||reveal&&hit?3:1.5)+'"/><text x="'+pt.x+'" y="'+pt.y+'" font-size="12" text-anchor="middle" dominant-baseline="central" fill="'+color+'">'+pt.label+'</text></g>';
        }).join('');
        svg.querySelectorAll('[data-mark]').forEach(el => {
          const toggle = () => { if(locked)return; const i=+el.dataset.mark; if(selected.has(i))selected.delete(i);else selected.add(i); repaint(false); };
          el.onclick=toggle;
          el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle();}};
        });
      }
      repaint(false);
      clear.onclick=()=>{if(!locked){selected.clear();repaint(false);}};
      check.onclick=()=>{
        if(locked)return;
        const ok=selected.size===q.correct.length&&q.correct.every(i=>selected.has(i));
        if(ok){locked=true;check.disabled=clear.disabled=true;repaint(true);handleAttempt(true,Array.from(selected));}
        else if(!handleAttempt(false,Array.from(selected))){locked=true;check.disabled=clear.disabled=true;repaint(true);}
      };
    }

    // 3. 方格點畫角
    if (q.type === 'grid-angle') {
      const step = 42, pad = 28;
      const W = (q.cols - 1) * step + pad * 2, H = (q.rows - 1) * step + pad * 2;
      const toPx = ([gx, gy]) => [pad + gx * step, pad + gy * step];
      const [vx, vy] = toPx(q.vertex);
      const [fx, fy] = toPx(q.fixedPt);
      let selPt = null;

      qa.innerHTML = `
        <div class="draw-wrap">
          <svg id="gridSvg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"></svg>
          <div class="draw-tools">
            <button class="btn ghost" id="clearPtBtn" type="button">清除重畫</button>
            <button class="btn" id="chkAngleBtn" type="button" disabled>畫好了，檢查</button>
          </div>
        </div>
      `;
      const svgEl = $('#gridSvg'), chkBtn = $('#chkAngleBtn');

      function drawGrid() {
        let lines = '';
        for (let c = 0; c < q.cols; c++) {
          const x = pad + c * step;
          lines += `<line x1="${x}" y1="${pad}" x2="${x}" y2="${H - pad}" stroke="var(--line)" stroke-width="1.5"/>`;
        }
        for (let r = 0; r < q.rows; r++) {
          const y = pad + r * step;
          lines += `<line x1="${pad}" y1="${y}" x2="${W - pad}" y2="${y}" stroke="var(--line)" stroke-width="1.5"/>`;
        }
        let userLine = '';
        if (selPt) {
          const [sx, sy] = toPx(selPt);
          userLine = `<line x1="${vx}" y1="${vy}" x2="${sx}" y2="${sy}" stroke="var(--accent)" stroke-width="4" stroke-linecap="round"/>
                      <circle cx="${sx}" cy="${sy}" r="7" fill="var(--accent)"/>`;
        }
        let dots = '';
        for (let c = 0; c < q.cols; c++) {
          for (let r = 0; r < q.rows; r++) {
            const [px, py] = toPx([c, r]);
            dots += `<circle cx="${px}" cy="${py}" r="12" fill="transparent" data-c="${c}" data-r="${r}" style="cursor:pointer"/>`;
            dots += `<circle cx="${px}" cy="${py}" r="3.2" fill="var(--sub)" pointer-events="none"/>`;
          }
        }
        svgEl.innerHTML = `
          ${lines}
          <line x1="${vx}" y1="${vy}" x2="${fx}" y2="${fy}" stroke="var(--text)" stroke-width="4" stroke-linecap="round"/>
          ${userLine}
          <circle cx="${vx}" cy="${vy}" r="6.5" fill="var(--text)"/>
          ${dots}
        `;
        svgEl.querySelectorAll('[data-c]').forEach(el => {
          el.onclick = () => {
            const c = +el.dataset.c, r = +el.dataset.r;
            if ((c === q.vertex[0] && r === q.vertex[1]) || (c === q.fixedPt[0] && r === q.fixedPt[1])) return;
            selPt = [c, r];
            chkBtn.disabled = false;
            drawGrid();
          };
        });
      }
      drawGrid();
      $('#clearPtBtn').onclick = () => { selPt = null; chkBtn.disabled = true; drawGrid(); };
      chkBtn.onclick = () => {
        if (!selPt) return;
        const v1 = [q.fixedPt[0] - q.vertex[0], q.fixedPt[1] - q.vertex[1]];
        const v2 = [selPt[0] - q.vertex[0], selPt[1] - q.vertex[1]];
        const dot = v1[0] * v2[0] + v1[1] * v2[1];
        const cross = v1[0] * v2[1] - v1[1] * v2[0];
        let drawnType = 'line';
        if (cross !== 0) drawnType = dot === 0 ? 'right' : dot > 0 ? 'acute' : 'obtuse';
        const ok = drawnType === q.targetType && (!q.acceptPoint || q.acceptPoint(selPt));
        if (ok) {
          chkBtn.disabled = true;
          handleAttempt(true, drawnType);
        } else {
          if (!handleAttempt(false, drawnType)) chkBtn.disabled = true;
        }
      };
    }

    // 4. 方格紙畫長方形
    if (q.type === 'grid-rect') {
      const step = 38, pad = 26;
      const W = (q.cols - 1) * step + pad * 2, H = (q.rows - 1) * step + pad * 2;
      const toPx = ([gx, gy]) => [pad + gx * step, pad + gy * step];
      let p1 = null, p2 = null;

      qa.innerHTML = `
        <div class="draw-wrap">
          <svg id="rectSvg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"></svg>
          <p class="muted" id="rectStatus" style="margin:0;font-size:15px">請先點選長方形的第一個頂點</p>
          <div class="draw-tools">
            <button class="btn ghost" id="clearRectBtn" type="button">清除重畫</button>
            <button class="btn" id="chkRectBtn" type="button" disabled>畫好了，檢查</button>
          </div>
        </div>
      `;
      const svgEl = $('#rectSvg'), chkBtn = $('#chkRectBtn'), stEl = $('#rectStatus');

      function drawRectGrid() {
        let lines = '';
        for (let c = 0; c < q.cols; c++) {
          const x = pad + c * step;
          lines += `<line x1="${x}" y1="${pad}" x2="${x}" y2="${H - pad}" stroke="var(--line)" stroke-width="1.5"/>`;
        }
        for (let r = 0; r < q.rows; r++) {
          const y = pad + r * step;
          lines += `<line x1="${pad}" y1="${y}" x2="${W - pad}" y2="${y}" stroke="var(--line)" stroke-width="1.5"/>`;
        }
        let shape = '';
        if (p1 && p2) {
          const x0 = Math.min(p1[0], p2[0]), x1 = Math.max(p1[0], p2[0]);
          const y0 = Math.min(p1[1], p2[1]), y1 = Math.max(p1[1], p2[1]);
          const [px0, py0] = toPx([x0, y0]);
          const [px1, py1] = toPx([x1, y1]);
          shape = `<rect x="${px0}" y="${py0}" width="${px1 - px0}" height="${py1 - py0}" fill="color-mix(in srgb, var(--main) 22%, transparent)" stroke="var(--main)" stroke-width="3.5"/>`;
        }
        if (p1) {
          const [ax, ay] = toPx(p1);
          shape += `<circle cx="${ax}" cy="${ay}" r="6" fill="var(--accent)"/>`;
        }
        if (p2) {
          const [bx, by] = toPx(p2);
          shape += `<circle cx="${bx}" cy="${by}" r="6" fill="var(--accent)"/>`;
        }
        let dots = '';
        for (let c = 0; c < q.cols; c++) {
          for (let r = 0; r < q.rows; r++) {
            const [px, py] = toPx([c, r]);
            dots += `<circle cx="${px}" cy="${py}" r="12" fill="transparent" data-c="${c}" data-r="${r}" style="cursor:pointer"/>`;
            dots += `<circle cx="${px}" cy="${py}" r="3" fill="var(--sub)" pointer-events="none"/>`;
          }
        }
        svgEl.innerHTML = lines + shape + dots;
        svgEl.querySelectorAll('[data-c]').forEach(el => {
          el.onclick = () => {
            const pt = [+el.dataset.c, +el.dataset.r];
            if (!p1 || (p1 && p2)) {
              p1 = pt; p2 = null; chkBtn.disabled = true;
              stEl.textContent = '請點選對角線的另一個頂點';
            } else {
              if (pt[0] === p1[0] || pt[1] === p1[1]) return toast('兩個頂點不能在同一條線上喔');
              p2 = pt; chkBtn.disabled = false;
              const w = Math.abs(p2[0] - p1[0]), h = Math.abs(p2[1] - p1[1]);
              stEl.textContent = `目前畫出：寬 ${w} 公分、高 ${h} 公分`;
            }
            drawRectGrid();
          };
        });
      }
      drawRectGrid();
      $('#clearRectBtn').onclick = () => { p1 = null; p2 = null; chkBtn.disabled = true; stEl.textContent = '請先點選長方形的第一個頂點'; drawRectGrid(); };
      chkBtn.onclick = () => {
        if (!p1 || !p2) return;
        const w = Math.abs(p2[0] - p1[0]), h = Math.abs(p2[1] - p1[1]);
        const ok = (w === q.longLen && h === q.shortLen) || (w === q.shortLen && h === q.longLen);
        if (ok) {
          chkBtn.disabled = true;
          handleAttempt(true, [w, h]);
        } else {
          // 覆寫 diagnose 參數傳入 w, h
          const origDiag = q.diagnose;
          q.diagnose = () => origDiag(w, h);
          if (!handleAttempt(false, [w, h])) chkBtn.disabled = true;
        }
      };
    }

    // 5. 實境密室逃脫密碼 ABC
    if (q.type === 'escape-code') {
      qa.innerHTML = `
        <div class="code-boxes">
          <div class="code-box"><label for="inA">銳角 A</label><input id="inA" type="number" inputmode="numeric" min="0" max="8"></div>
          <div class="code-box"><label for="inB">直角 B</label><input id="inB" type="number" inputmode="numeric" min="0" max="8"></div>
          <div class="code-box"><label for="inC">鈍角 C</label><input id="inC" type="number" inputmode="numeric" min="0" max="8"></div>
        </div>
        <div class="row" style="justify-content:center">
          <button class="btn" id="chkCodeBtn" type="button">🔓 解開密室密碼</button>
        </div>
      `;
      const inA = $('#inA'), inB = $('#inB'), inC = $('#inC'), chkBtn = $('#chkCodeBtn');
      inA.oninput = () => { if (inA.value.length >= 1) inB.focus(); };
      inB.oninput = () => { if (inB.value.length >= 1) inC.focus(); };
      chkBtn.onclick = () => {
        if (inA.value === '' || inB.value === '' || inC.value === '') return toast('請把 A、B、C 三個數字都填好喔！');
        const userArr = [+inA.value, +inB.value, +inC.value];
        const ok = (userArr[0] === q.ans[0]) && (userArr[1] === q.ans[1]) && (userArr[2] === q.ans[2]);
        if (ok) {
          inA.disabled = inB.disabled = inC.disabled = chkBtn.disabled = true;
          handleAttempt(true, userArr);
        } else {
          if (!handleAttempt(false, userArr)) {
            inA.disabled = inB.disabled = inC.disabled = chkBtn.disabled = true;
          }
        }
      };
    }
  }

  // ---------- 設定視窗 ----------
  function settingsDialog() {
    const p = getProg();
    openDialog(`
      <div class="row" style="margin-bottom:4px">
        <h3 style="margin:0">⚙ 設定｜五、角</h3>
        <span class="spacer"></span>
        <button class="btn" id="cx">完成</button>
      </div>
      <p class="muted" style="text-align:left;font-size:13px;margin:0">版本 ${APP_VER}</p>
      <p class="set-h">本關難度（測試／練習用，不跳關）</p>
      <div class="row">
        ${stageInfo(p).steps.map(([at,lv])=>`<button class="btn ghost" data-jump="${at}" ${p.cleared?'disabled':''}>${tierForLevel(lv).name}</button>`).join('')}
      </div>
      <p class="set-h">愛心（目前 ${p.hearts}/${MAX_HEARTS} 顆）</p>
      <p class="muted" style="text-align:left">每顆可保住一次累積，用完後再答錯就歸零。</p>
      <p class="set-h">題目問題回報（本裝置 ${bugReports().length} 筆）</p>
      <div class="row"><button class="btn ghost" id="exportBugs">匯出回報</button><button class="btn ghost" id="clearBugs">清除本機回報</button></div>
      <p class="muted" style="text-align:left;font-size:13px">請先匯出保存，再清除；回報不會自動上傳。</p>
      <p class="set-h">重設進度</p>
      <div class="row">
        <button class="btn ghost" id="rsAll">清除三關星星、所有進度與診斷紀錄</button>
      </div>
    `, root => {
      root.querySelector('#cx').onclick = () => { dlg.close(); route(); };
      root.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => {
        const np = getProg();
        if(np.pendingHeart||np.cleared){dlg.close();return playView();}
        np.diffScore = +b.dataset.jump;
        np.mastery.practice=true;
        // Difficulty switch must not grant streak credit.
        np.blockAttempts = 0;
        np.blockCorrect = 0;
        np.cleared = false;
        saveProg(np);
        toast(`已切換至 ${tierForLevel(stageLevel(np)).name}`);
        dlg.close();
        location.hash = '#/play';
        route();
      });
      root.querySelector('#exportBugs').onclick=exportBugReports;
      root.querySelector('#clearBugs').onclick=()=>{const b=root.querySelector('#clearBugs');if(!b.dataset.sure){b.dataset.sure='1';b.textContent='再按一次確定清除';return;}localStorage.removeItem(BUG_KEY);dlg.close();toast('已清除本機回報');};
      const rs = root.querySelector('#rsAll');
      rs.onclick = () => {
        if (!rs.dataset.sure) { rs.dataset.sure = '1'; rs.textContent = '再按一次確定清除'; rs.classList.add('accent'); return; }
        localStorage.removeItem(STORE_KEY);
        toast('已清除所有紀錄');
        dlg.close();
        location.hash = '#/';
        route();
      };
    });
  }

  function resumeHeartDecision(p){
    head('五、角｜繼續挑戰',true);
    app.innerHTML=`<div class="card"><p>上一題答錯，尚未選擇是否使用愛心。累積 ${p.streak} 題，剩下 ${p.hearts} 顆。</p><div class="row"><button class="btn" id="resumeLife" ${p.hearts<=0?'disabled':''}>💖 使用一顆愛心</button><button class="btn ghost" id="resumeReset">不用，從零開始</button></div></div>`;
    $('#resumeLife').onclick=()=>{if(spendHeart(p)){saveProg(p);playView();}};
    $('#resumeReset').onclick=()=>{restartRound(p,true);saveProg(p);playView();};
  }
  let updating=false;
  function versionRank(v){const m=/^(\d{8})v(\d+)$/.exec(v);return m?Number(m[1])*1000+Number(m[2]):-1;}
  async function nextQuestionSafely(){
    if(updating)return;
    updating=true;
    const btn=$('#nextBtn');if(btn)btn.disabled=true;
    try{
      const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),900);
      try{
        const u=new URL('angle.html',location.href);
        const res=await fetch(u,{cache:'no-store',signal:ctl.signal});
        if(res.ok){
          const html=await res.text(),m=/math-app\.js\?v=(\d{8}v\d+)/.exec(html);
          if(m&&versionRank(m[1])>versionRank(APP_VER)){
            const dest=new URL(location.href);dest.searchParams.set('mathv',m[1]);location.replace(dest.href);return;
          }
        }
      }finally{clearTimeout(timer);}
    }catch(_){}
    updating=false;playView();
  }

  // ---------- 路由 ----------
  function route() {
    TTS.stop();
    const h = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    if (h[0] === 'play') return playView();
    if (h[0] === 'concept') return conceptView();
    return homeView();
  }

  window.addEventListener('hashchange', route);
  route();
})();
