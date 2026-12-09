/** 六、面積：精熟學習；50 題、三顆自選保命愛心、自適應補強。 */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const app = $('#app');
  const APP_VER = '20261205v6';
  const GOAL = 50;
  const MAX_HEARTS = 3;
  const STORE_KEY = 'linfamily_learn_math_3a_u6_v1';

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
  const SKILL_NAMES={unit:'平方公分與面積量感',count:'點數及計算',half:'半格切割拼湊',compare:'比較與面積保留',estimate:'面積估測',operation:'方格操作'};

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
  const REQUIRED_TOPICS = ["unit","symbol","count","irregular","meaning","rows","compare","equal","half","tile","cut","triangle","missing","conserve","estimate","bounds","l-shape","split","draw","estimate-image","same-area","two-step","est-compare","reason","design"];
  const REQUIRED_SKILLS = Object.keys(SKILL_NAMES);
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
    {name:'簡單',desc:'認識平方公分、點數與比較',min:1,max:2,steps:[[0,1],[12,2]]},
    {name:'中級',desc:'半格拼湊、估測與方格操作',min:2,max:4,steps:[[0,2],[10,3],[30,4]]},
    {name:'高級',desc:'切割重組、估測、綜合推理',min:3,max:5,steps:[[0,3],[8,4],[20,5]]}
  ];
  const ADVANCED_KEYS=["curr-bounds","curr-l-shape","curr-split","curr-draw","curr-estimate-image","curr-same-area","curr-two-step","curr-est-compare","curr-reason","curr-design"];
  function stageInfo(p){return STAGES[p.stage-1]||STAGES[0];}
  function stageLevel(p){const st=stageInfo(p);return st.steps.reduce((lv,[at,v])=>p.diffScore>=at?v:lv,st.min);}
  function requiredStage(p){const s=stageInfo(p);return [1,2,3,4,5].filter(l=>l>=s.min&&l<=s.max).flatMap(collectBuilders).map(b=>b.key);}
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
    if(diffScore<5)return {lv:1,name:'Lv.1 基礎認識',desc:'認識面積與單位'};
    if(diffScore<15)return {lv:2,name:'Lv.2 理解比較',desc:'方格點數與比較'};
    if(diffScore<25)return {lv:3,name:'Lv.3 圖形應用',desc:'半格與切割'};
    if(diffScore<35)return {lv:4,name:'Lv.4 操作挑戰',desc:'估測與方格操作'};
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
      advice: stat.lastMisconception || '先點數完整格，再把兩個半格拼成一格。'
    };
  }

  // ---------- 過關／鼓勵小動畫（Pinky 與 Blues 輪流跳出） ----------
  const STK = '../../../assets/chat-stickers/';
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
function areaBank(level){
 const R=(a,b)=>Math.floor(Math.random()*(b-a+1))+a,B=[],rect=(w,h)=>Array(h).fill('1'.repeat(w));
 const count=rs=>[...rs.join('')].reduce((a,v)=>a+(v==='1'?1:v==='h'||v==='j'?0.5:0),0);
 const grid=(rs,label='每格 1 cm²')=>{const s=25,p=5,w=Math.max(...rs.map(r=>r.length))*s+2*p,h=rs.length*s+2*p;let g='';rs.forEach((r,y)=>[...r].forEach((v,x)=>{let X=p+x*s,Y=p+y*s;g+=`<rect x="${X}" y="${Y}" width="${s}" height="${s}" fill="${v==='1'?'#77b9a2':'none'}" stroke="var(--sub)" />`;if(v==='h'||v==='j')g+=`<path d="M${X} ${Y}${v==='h'?'h'+s+'v'+s:'v'+s+'h'+s}Z" fill="#77b9a2" stroke="var(--sub)"/>`;}));return `<svg role="img" aria-label="平方公分方格圖" width="${Math.max(w,150)}" height="${h+20}" viewBox="0 0 ${Math.max(w,150)} ${h+20}" style="max-width:100%;height:auto">${g}<text x="5" y="${h+14}" font-size="12" fill="var(--text)">${label}</text></svg>`;};
 const num=(q,ans,media,hint,ex)=>({type:'number',q,ans,media,hint1:hint,hint2:ex,ex,diagnose:()=>hint,fieldLabels:['平方公分']});
 const ch=(q,yes,no,media,hint,ex)=>({type:'choice',q,opts:[yes,...no],a:0,media,hint1:hint,hint2:ex,ex,diagnose:()=>hint});
 const mu=(q,yes,no,hint,ex)=>({type:'multi',q,opts:[...yes,...no],correct:yes.map((_,i)=>i),hint1:hint,hint2:ex,ex,diagnose:()=>hint});
 const cmp=(a,b,media)=>{let yes=a>b?'圖一較大':a<b?'圖二較大':'一樣大';return ch('比較兩圖的面積。',yes,['圖一較大','圖二較大','一樣大'].filter(x=>x!==yes),media,'分別數兩圖的塗色格，別只看邊長。',`圖一 ${a}、圖二 ${b} 平方公分。`);};
 const ngrid=(q,rs)=>num(q,count(rs),grid(rs),'一整格算一，兩個半格合成一格。',`塗色部分共 ${count(rs)} 平方公分。`);
 const add=(key,skill,l,build)=>{if(l===level)B.push({key:'curr-'+key,topic:key,skill,level:l,build});};
 add('unit','unit',1,()=>ch('哪一個是 1 平方公分？','邊長 1 公分的正方形面積',['長 1 公分的線段','周長 1 公分的圖形','邊長 2 公分的正方形面積'],grid(['1']),'面積是平面占的大小。','邊長 1 公分的正方形，面積是 1 平方公分。'));
 add('symbol','unit',1,()=>{let n=R(2,30);return ch(`${n} 平方公分怎麼記？`,`${n} cm²`,[`${n} cm`,`${n} mm`,`${n} m`],null,'面積單位有平方。',`${n} 平方公分記作 ${n} cm²。`);});
 add('count','count',1,()=>ngrid('數一數，塗色部分有多少平方公分？',rect(R(2,6),R(2,5))));
 add('irregular','count',1,()=>{let w=R(3,6),rs=rect(w,R(2,4));rs[0]='0'+'1'.repeat(w-1);return ngrid('綠色圖形的面積是多少平方公分？',rs);});
 add('meaning','unit',1,()=>ch('要知道紙張占桌面的大小，要量什麼？','面積',['重量','長度','容量'],null,'想想需要多少小格蓋住紙。','面積表示平面圖形占的大小。'));
 add('rows','count',2,()=>{let w=R(3,9),h=R(2,5);return {type:'fill-many',q:'看圖填每排格數、排數和面積。',ans:[w,h,w*h],fieldLabels:['每排格數','排數','平方公分'],media:grid(rect(w,h)),hint1:'先數橫著的一排，再數有幾排。',hint2:`${w} 格有 ${h} 排。`,ex:`${w} × ${h} = ${w*h} 格。`,diagnose:()=> '不要把每排格數和排數相加。'};});
 add('compare','compare',2,()=>{let a=R(3,6),b=R(2,4),c=R(2,6),d=R(2,4);return cmp(a*b,c*d,grid(rect(a,b),'圖一・每格 1 cm²')+grid(rect(c,d),'圖二・每格 1 cm²'));});
 add('equal','compare',2,()=>{let n=R(3,6);return cmp(2*n,2*n,grid(rect(n,2),'圖一・每格 1 cm²')+grid(rect(2,n),'圖二・每格 1 cm²'));});
 add('half','half',2,()=>{let w=R(2,5);return ngrid('兩個半格合成一格。塗色面積是多少？',['1'.repeat(w),'hj'+'0'.repeat(w-2)]);});
 add('tile','operation',2,()=>{let n=R(3,9),ids=Array.from({length:16},(_,i)=>i);return {type:'point-select',q:'點出所有綠色格子的中心，再檢查答案。',points:ids.map(i=>({x:54+i%4*43,y:26+Math.floor(i/4)*43,label:String(i+1)})),paths:ids.map(i=>`<rect x="${34+i%4*43}" y="${6+Math.floor(i/4)*43}" width="40" height="40" rx="3" stroke="var(--sub)" fill="${i<n?'#77b9a2':'none'}"/>`).join(''),correct:ids.slice(0,n),hint1:'只點綠色格。',hint2:`共 ${n} 個綠色方格。`,ex:`面積是 ${n} 平方公分。`,diagnose:()=> '不要點空白格或重複計算。'};});
 add('cut','half',3,()=>{let w=R(2,6),rs=rect(w,R(2,5));rs[0]='hj'+'1'.repeat(w-2);return ngrid('將半格拼成整格，算出綠色面積。',rs);});
 add('triangle','half',3,()=>{let n=R(1,3)*2,rs=Array.from({length:n},(_,i)=>'1'.repeat(i)+'j'+'0'.repeat(n-i-1));return ngrid('點算整格與半格，綠色部分面積是多少？',rs);});
 add('missing','count',3,()=>{let w=R(4,7),h=R(3,5),k=R(1,w-1),rs=rect(w,h);rs[0]='0'.repeat(k)+'1'.repeat(w-k);return num('白色部分不算，綠色面積多少？',w*h-k,grid(rs),'先數全部，再扣空格。',`${w*h} − ${k} = ${w*h-k} 平方公分。`);});
 add('conserve','compare',3,()=>{let n=R(3,12);return ch(`把 ${n} 平方公分的色紙剪成兩塊，再無空隙、不重疊地拼起來，面積如何？`,`${n} 平方公分不變`,[`${n*2} 平方公分`,`${n-1} 平方公分`,'一定變大'],null,'沒有增加或丟掉任何一塊紙。','剪拼改變形狀，但面積不變。');});
 add('estimate','estimate',3,()=>{let f=R(5,12),b=R(2,5)*2;return num(`葉片覆蓋 ${f} 個整格和 ${b} 個接近半格，估計面積多少？`,f+b/2,null,'兩個接近半格約合一格。',`約 ${f}+${b/2} = ${f+b/2} 平方公分。`);});
 add('bounds','estimate',4,()=>{let f=R(5,14),b=R(3,7);return ch(`圖形蓋滿 ${f} 格，另有 ${b} 格只蓋住一部分。面積在哪個範圍？`,`大於 ${f} 且小於 ${f+b} 平方公分`,[`小於 ${f} 平方公分`,`等於 ${f+b} 平方公分`,`大於 ${f+b} 平方公分`],null,'整格給下限，所有碰到的格給上限。',`每個部分格都大於零、小於一格，因此面積介於 ${f} 和 ${f+b}。`);});
 add('l-shape','count',4,()=>{let w=R(4,7),h=R(4,6),k=R(1,w-2),t=R(1,h-2),rs=Array.from({length:h},(_,i)=>i<t?'0'.repeat(k)+'1'.repeat(w-k):'1'.repeat(w));return num('L 形圖案占幾平方公分？',count(rs),grid(rs),'可分兩部分數格，或扣除空白格。',`${w*h} − ${k*t} = ${count(rs)} 平方公分。`);});
 add('split','half',4,()=>{let w=R(4,6),rs=rect(w,R(2,4));rs[0]='h'.repeat(w-w%2)+'1'.repeat(w%2);return ngrid('把半格重新拼成整格，塗色面積多少？',rs);});
 const draw=(n)=>({type:'area-paint',q:`在方格紙塗出 ${n} 平方公分的圖案。形狀不限。`,ans:n,cols:6,rows:5,hint1:'一格代表 1 平方公分。',hint2:`選滿 ${n} 格即可。`,ex:`${n} 格就是 ${n} 平方公分。`,diagnose:()=>`目標是 ${n} 格，請再數一次。`});
 add('draw','operation',4,()=>draw(R(4,12)));
 add('estimate-image','estimate',4,()=>{let w=R(3,5),h=R(2,4),rs=rect(w,h);rs.push('hj'+'0'.repeat(w-2));return ngrid('將邊緣半格合起來，估計綠色面積。',rs);});
 add('same-area','compare',5,()=>{let n=R(3,6);return mu(`哪些圖形都是 ${2*n} 平方公分？（可複選）`,[`${n} 格排成兩排`,`每排 2 格，共 ${n} 排`],[`${n} 個整格`,`${2*n} 個半格`],'換算成完整格數。',`前兩個都是 ${2*n} 格，另兩個只有 ${n} 格。`);});
 add('two-step','half',5,()=>{let a=R(3,9),b=R(2,5)*2,c=R(1,2);return num(`拼圖有 ${a} 個整格及 ${b} 個半格，拿走 ${c} 個整格後剩多少平方公分？`,a+b/2-c,null,'先把半格合一，再減去拿走的格。',`${a} + ${b/2} − ${c} = ${a+b/2-c} 平方公分。`);});
 add('est-compare','estimate',5,()=>{let a=R(5,9),b=R(2,4)*2,c=a+b/2+R(1,3);return ch(`葉片一約占 ${a} 個整格和 ${b} 個半格，葉片二約占 ${c} 個整格。哪片較大？`,'葉片二',['葉片一','一樣大'],null,'先將兩個半格合成一格。',`葉片一約 ${a+b/2}，葉片二約 ${c} 平方公分。`);});
 add('reason','unit',5,()=>mu('哪些量面積的方法正確？（可複選）',['用相同大小的格子鋪滿，不重疊','兩個半格拼成一整格'],['只看圖形最長的邊','重複計算重疊方格'],'數的是覆蓋範圍，不是邊長。','使用相同面積單位、不留空隙、不重疊。'));
 add('design','operation',5,()=>draw(R(13,20)));

 add('unit-value','unit',1,()=>ch('一個邊長 1 公分的小正方形，面積是多少？','1 平方公分',['1 公分','4 平方公分','1 平方公尺'],null,'邊長是長度，面積是小方格占的大小。','一個單位正方形就是 1 平方公分。'));
 add('separate-halves','half',3,()=>{let w=R(3,5),h=R(2,4),rs=Array(h).fill('0'.repeat(w));rs[0]='h'+'1'.repeat(w-2)+'0';rs[h-1]='0'.repeat(w-1)+'j';return ngrid('半格分散在不同位置，塗色面積合計是多少？',rs);});
 add('three-count','count',3,()=>{let a=R(2,4),b=R(2,3),c=R(3,5),d=R(2,4),e=R(2,5),z=R(2,3);return {type:'fill-many',q:'看圖，依序填入圖一、圖二、圖三的面積（平方公分）。',ans:[a*b,c*d,e*z],fieldLabels:['圖一','圖二','圖三'],media:grid(rect(a,b),'圖一・每格 1 cm²')+grid(rect(c,d),'圖二・每格 1 cm²')+grid(rect(e,z),'圖三・每格 1 cm²'),hint1:'每張圖分開點數，不要加在一起。',hint2:'每排格數乘排數可以快速點數。',ex:'三圖面積依序為 '+[a*b,c*d,e*z].join('、')+' 平方公分。',diagnose:()=> '依照圖一到圖三的順序，各別數格。'};});
 add('largest','compare',5,()=>{let n=R(3,5),a=n*2,b=(n+1)*2,c=n*2-1;const rs=rect(n,2);rs[1]='1'.repeat(n-1)+'0';return ch('三個圖形哪一個面積最大？','圖二',['圖一','圖三'],grid(rect(n,2),'圖一・每格 1 cm²')+grid(rect(n+1,2),'圖二・每格 1 cm²')+grid(rs,'圖三・每格 1 cm²'),'先各別數出三個面積，再找最大的。','圖一 '+a+'、圖二 '+b+'、圖三 '+c+' 平方公分，圖二最大。');});
 return B;
}
  const collectBuilders=l=>areaBank(l).concat(window.MATH_AUDIT_BUILDERS(6,l)).concat(window.MATH_PATTERN_BUILDERS(6,l));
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
    const weighted=pool.flatMap(b=>Array(((p.weakStats[b.skill]?.streakWrong||0)>0?3:1)*window.MATH_PATTERN_WEIGHT(6,b.key)).fill(b));
    const chosen=pick(weighted),q=chosen.build();q.key=chosen.key;q.skill=chosen.skill;q.level=chosen.level;q.topic=chosen.topic;const patterns=window.MATH_PATTERN_MATCH(6,chosen.key);q.patternIds=patterns.map(x=>x.patternId);q.bankType=q.parentPatternId?'derived':patterns.length?'pattern-aligned-legacy':'curriculum-or-legacy';return diversifyQuestion(q,p);
  }

  // ---------- 畫面：首頁 ----------
  function homeView() {
    TTS.stop();
    head('三年級數學｜六、面積',false);
    const p=getProg(),st=stageInfo(p),weak=analyzeWeakness(p);
    const n=starCount(p),pct=Math.min(100,Math.round(p.streak/GOAL*100));
    app.innerHTML=`
      <div class="hero"><p>國小數學 3 上單元卷</p><h2>▦ 六、面積</h2><p>三大星星・三個階段各 50 題・共 150 題</p></div>
      ${window.MATH_REVIEW?.home(6)||'<div class="card"><button class="btn" id="conceptBtn" style="width:100%">📖 本課重點</button></div>'}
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
        ${weak?`<div class="ai-coach" style="margin-bottom:14px"><div class="ai-coach-hd">🤖 適性學習小老師 <span class="weak-badge">重點加強：${esc(weak.skillName)}</span></div><div>${esc(weak.advice)}</div></div>`:''}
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
  function conceptView(){if(window.MATH_REVIEW){TTS.stop();head('本課重點',true);app.innerHTML=window.MATH_REVIEW.page(6);return;}TTS.stop();head('單元概念｜六、面積',true);app.innerHTML='<div class="hero"><h2>📖 六、面積</h2></div><div class="concept-grid"><div class="concept-item"><h4>1️⃣ 認識平方公分</h4><p>邊長 1 公分的正方形面積是 1 平方公分，記成 1 cm²。數出覆蓋的方格就知道面積。</p><svg width="170" viewBox="0 0 170 100"><rect x="30" y="10" width="60" height="60" fill="#77b9a2" stroke="currentColor"/><text x="60" y="88" text-anchor="middle" fill="currentColor">1 公分</text><text x="96" y="44" fill="currentColor">1 公分</text></svg></div><div class="concept-item"><h4>2️⃣ 切割拼湊</h4><p>兩個半格合成一個整格。剪開再拼起來，只要沒有重疊或丟掉一塊，面積不變。</p></div><div class="concept-item"><h4>3️⃣ 估測面積</h4><p>先數完整格，接近半格的部分兩兩配對。完整格與所有碰到的格也能提供面積的大致範圍。</p></div></div><div class="row" style="justify-content:center;margin-top:18px"><a class="btn" href="#/play">▶ 開始挑戰</a></div>';}
  function playView(replacementLevel) {
    TTS.stop();
    const p = getProg();
    head('六、面積｜第 '+p.stage+' 關・'+stageInfo(p).name,true);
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
            <div class="ai-coach-hd">🤖 錯因診斷與專屬教導</div>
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
        <p>已獲得 ${n} / 3 顆大星星。${done?'恭喜完成「六、面積」！':'可以休息，下次自由選擇其他關卡。'}</p>
        <p class="muted">本關首次答對的必考題型：${a.covered}/${a.required}・剩餘愛心 ${a.hearts} 顆${a.mastered?'・全對精熟！':''}</p>
        <div class="row" style="justify-content:center;margin-top:16px">
          ${!done?'<a class="btn" href="#/">▶ 選擇其他關卡</a>':''}
          <a class="btn ghost" href="#/">回首頁・下次繼續</a>
        </div>
      </div>`;

  }

  // ---------- 題型渲染引擎（自主選擇保命愛心） ----------

  // Local-only bug reports: exact generated data and a self-contained visual snapshot.
  const BUG_KEY='linfamily_math_area_bug_reports_v1';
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
    const html='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>六、面積 題目回報</title><style>body{font:16px/1.6 sans-serif;margin:20px;color:#222}section{border:1px solid #ccc;padding:16px;margin:16px 0;overflow:auto}pre{white-space:pre-wrap;overflow-wrap:anywhere}img{max-width:100%;height:auto}</style><h1>六、面積｜題目回報 '+list.length+' 筆</h1>'+list.map(r=>'<section><h2>'+esc(r.question.q)+'</h2><p>'+esc(r.time)+' ｜ '+esc(r.version)+' ｜ Lv.'+esc(r.level)+' ｜ '+esc(r.template)+'</p>'+(r.png?'<img src="'+r.png+'" alt="題目截圖">':r.snapshot.html)+'<details><summary>原始產題資料（供修正）</summary><pre>'+esc(JSON.stringify({...r,snapshot:undefined,png:undefined},null,2))+'</pre></details></section>').join('')+'</html>';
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


    if(q.type==='area-paint'){const chosen=new Set();let locked=false;qa.innerHTML='<p class="muted">每格 1 平方公分</p><div id="areaGrid" style="display:grid;grid-template-columns:repeat('+q.cols+',1fr);max-width:340px;margin:auto;gap:3px"></div><p id="areaCount" aria-live="polite"></p><div class="row end"><button class="btn ghost" id="clearArea">清除</button><button class="btn" id="checkArea">檢查答案</button></div>';const g=$('#areaGrid'),clear=$('#clearArea'),check=$('#checkArea');const update=()=>{$('#areaCount').textContent='已選 '+chosen.size+' 格';};for(let i=0;i<q.cols*q.rows;i++){const b=document.createElement('button');b.type='button';b.style.cssText='aspect-ratio:1;border:1px solid var(--sub);border-radius:4px;background:var(--card);min-height:36px';b.setAttribute('aria-label','方格 '+(i+1));b.setAttribute('aria-pressed','false');b.onclick=()=>{if(locked)return;if(chosen.has(i))chosen.delete(i);else chosen.add(i);b.style.background=chosen.has(i)?'#77b9a2':'var(--card)';b.setAttribute('aria-pressed',String(chosen.has(i)));update();};g.appendChild(b);}clear.onclick=()=>{if(!locked){chosen.clear();g.querySelectorAll('button').forEach(b=>{b.style.background='var(--card)';b.setAttribute('aria-pressed','false');});update();}};check.onclick=()=>{if(locked)return;if(!handleAttempt(chosen.size===q.ans,chosen.size)){locked=true;clear.disabled=check.disabled=true;g.querySelectorAll('button').forEach(b=>b.disabled=true);}};update();}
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
        <h3 style="margin:0">⚙ 設定｜六、面積</h3>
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
    head('六、面積｜繼續挑戰',true);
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
        const u=new URL('index.html',location.href);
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
