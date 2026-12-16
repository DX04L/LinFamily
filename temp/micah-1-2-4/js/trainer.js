(function(){
'use strict';
const M=window.MicahMemory, $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='linfamily_temp_micah_124_v1', THEME='linfamily_temp_micah_124_theme';
let store={stats:M.blankStats(),turn:0,review:{},bestTyped:null,bestOral:null,attempts:0};
try{const saved=JSON.parse(localStorage.getItem(KEY)||'null');if(saved&&Array.isArray(saved.stats)&&saved.stats.length===M.chunks.length)store={...store,...saved};}catch{}
function save(){try{localStorage.setItem(KEY,JSON.stringify(store));}catch{}}
function formatTime(ms){let s=Math.max(0,Math.floor(ms/1000));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
function verseHTML(){return M.verses.map(v=>'<div class="verse"><span class="verse-num">'+v.n+'</span><p>'+v.chunks.map(c=>esc(c[0])).join('')+'</p></div>').join('');}
$('fullVerse').innerHTML=verseHTML();
const sysDark=matchMedia('(prefers-color-scheme: dark)');
let theme;try{theme=localStorage.getItem(THEME);}catch{}
function applyTheme(dark){document.documentElement.classList.toggle('dark',dark);$('theme').setAttribute('aria-pressed',String(dark));}
applyTheme(theme?theme==='dark':sysDark.matches);
$('theme').addEventListener('click',()=>{const dark=!document.documentElement.classList.contains('dark');theme=dark?'dark':'light';applyTheme(dark);try{localStorage.setItem(THEME,theme);}catch{}});
sysDark.addEventListener?.('change',e=>{if(!theme)applyTheme(e.matches);});
let speaking=false;
const speech=$('readAloud');
if(!('speechSynthesis'in window)||!('SpeechSynthesisUtterance'in window)){speech.hidden=true;}
else speech.addEventListener('click',()=>{
  if(speaking){speechSynthesis.cancel();speaking=false;speech.textContent='🔊 朗讀經文';return;}
  const u=new SpeechSynthesisUtterance(M.full);u.lang='zh-TW';u.rate=.86;
  const voice=speechSynthesis.getVoices().find(v=>v.lang==='zh-TW'&&v.localService);
  if(voice)u.voice=voice;
  u.onend=u.onerror=()=>{speaking=false;speech.textContent='🔊 朗讀經文';};
  speaking=true;speech.textContent='■ 停止朗讀';speechSynthesis.speak(u);
});
$('palace').innerHTML=M.verses.map(v=>'<article class="route-card"><div class="route-symbol" aria-hidden="true">'+v.symbol+'</div><div><h3>'+v.n+' · '+v.title+'</h3><p>'+v.story+'</p><strong>'+v.anchor+'</strong></div></article>').join('');
const stage={};
M.verses.forEach((v,i)=>{
  const page=$('page-'+(i+2));stage[v.n]={mode:0,revealed:new Set()};
  page.innerHTML='<div class="eyebrow">分段記憶 · 第 '+v.n+' 節</div><h2 id="title-'+(i+2)+'">'+v.title+'</h2><div class="cue-block"><span class="small">'+v.symbol+' 在心中看見畫面</span><div class="big">'+v.anchor+'</div></div><p class="lead" id="verse-instruction-'+v.n+'">出聲讀每一小句。再把第 1、2 句連起來，逐句累加。</p><div class="verse-training" id="verse-chunks-'+v.n+'"></div><div class="actions"><button class="secondary" id="cycle-'+v.n+'">只看首字提示</button><button class="primary" data-go="'+(i===2?'contrast':i+3)+'">下一張 →</button></div><div class="tip"><strong>易混淆：</strong> '+v.contrast+'</div><p class="small">練法：遮住文字 → 說出整節 → 點句子核對 → 再遮住，連續兩次順暢再前進。</p>';
  function render(){
    const s=stage[v.n];
    $('verse-chunks-'+v.n).innerHTML=v.chunks.map((c,j)=>{
      const show=s.mode===0||s.revealed.has(j);
      const text=show?esc(c[0]):s.mode===1?'<span class="masked">'+esc(c[1])+'</span>':'<span class="placeholder">點一下核對答案</span>';
      return '<button class="chunk" data-c="'+j+'" aria-expanded="'+show+'"><span class="no">'+(j+1)+'</span><span>'+text+'</span><span class="toggle">'+(show?'−':'+')+'</span></button>';
    }).join('');
    $('cycle-'+v.n).textContent=['只看首字提示','完全遮住','顯示原文'][s.mode];
    $('verse-instruction-'+v.n).textContent=['出聲讀每一小句。再把第 1、2 句連起來，逐句累加。','用首字提示背誦整節，忘記才點句子核對。','閉眼說出完整經文，說完按句對照。'][s.mode];
  }
  $('cycle-'+v.n).addEventListener('click',()=>{const s=stage[v.n];s.mode=(s.mode+1)%3;s.revealed.clear();render();});
  $('verse-chunks-'+v.n).addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(!b)return;const s=stage[v.n],j=Number(b.dataset.c);if(s.mode===0){s.mode=2;s.revealed=new Set(v.chunks.map((_,k)=>k).filter(k=>k!==j));}else if(s.revealed.has(j))s.revealed.delete(j);else s.revealed.add(j);render();});
  render();
});
// Transition quiz: every transition is tested; incorrect transitions are queued again after others.
let linkQueue=[],linkCorrect=0,linkTotal=0,linkTarget=0,linkAnswered=false,linkRetried=new Set();
function startLinks(){linkQueue=M.shuffle(M.chunks.slice(0,-1).map(c=>c.id));linkCorrect=0;linkTotal=0;linkRetried.clear();renderLink();}
function renderLink(){
  const dom=$('linkExercise');
  if(!linkQueue.length){dom.innerHTML='<div class="metrics"><div class="metric"><b>'+linkCorrect+' / '+linkTotal+'</b><span>答對次數</span></div><div class="metric"><b>✓</b><span>串聯練習一輪</span></div></div><div class="actions"><button class="secondary" id="linkAgain">再練一次</button><button class="primary" data-go="6">主動回想 →</button></div>';$('linkAgain').onclick=startLinks;return;}
  linkAnswered=false;linkTarget=linkQueue.shift();
  const current=M.chunks[linkTarget],answer=M.chunks[linkTarget+1];
  const choices=M.shuffle([answer,...M.shuffle(M.chunks.filter(c=>c.id!==answer.id&&c.id!==current.id)).slice(0,3)]);
  dom.innerHTML='<div class="exercise-head"><span>尚有 '+(linkQueue.length+1)+' 題</span><span class="tag">已答對 '+linkCorrect+'</span></div><div class="cue-block"><span class="small">上一句</span><div class="question">'+esc(current.text)+'</div></div><h3>接著是哪一句？</h3><div class="options">'+choices.map(c=>'<button class="option" data-link="'+c.id+'">'+esc(c.text)+'</button>').join('')+'</div><div id="linkFeedback" aria-live="polite"></div>';
}
$('linkExercise').addEventListener('click',e=>{
  const b=e.target.closest('[data-link]');if(!b||linkAnswered)return;linkAnswered=true;
  const id=Number(b.dataset.link),correct=id===linkTarget+1;linkTotal++;if(correct)linkCorrect++;
  else if(!linkRetried.has(linkTarget)){linkRetried.add(linkTarget);linkQueue.splice(Math.min(2,linkQueue.length),0,linkTarget);}
  $('linkExercise').querySelectorAll('[data-link]').forEach(btn=>{btn.disabled=true;if(Number(btn.dataset.link)===linkTarget+1)btn.classList.add('correct');else if(btn===b)btn.classList.add('wrong');});
  $('linkFeedback').innerHTML='<div class="feedback '+(correct?'':'bad')+'"><strong>'+(correct?'正確！':'再把這兩句連起來')+'</strong>'+esc(M.chunks[linkTarget].text)+' '+esc(M.chunks[linkTarget+1].text)+'</div><button class="primary wide" style="margin-top:10px" id="linkNext">下一題 →</button>';
  $('linkNext').onclick=renderLink;
});
startLinks();
// Adaptive typing practice. Only first-character context is visible by default, full reveal counts as a hint.
let currentCard=null,lastCard=null,drillHint=false,drillDone=false,drillCount=0;
function nextDrill(){
  store.turn++;currentCard=M.pickCard(store.stats,lastCard,store.turn);lastCard=currentCard.id;
  drillHint=false;drillDone=false;
  const stable=store.stats.filter(s=>s.streak>0).length;
  $('drillExercise').innerHTML='<div class="exercise-head"><span>本輪 '+drillCount+' 題</span><span class="tag">無額外提示答對 '+stable+' / '+M.chunks.length+' 句</span></div><div class="cue-block"><span class="small">第 '+currentCard.verse+' 節 · 聯想提示</span><div class="question">'+esc(currentCard.image)+'</div></div><label for="drillAnswer">背出這一小句（可用手機鍵盤語音輸入）</label><textarea id="drillAnswer" rows="2" maxlength="300" lang="zh-Hant-TW" placeholder="在這裡輸入經文…"></textarea><div class="actions"><button class="secondary" id="drillHint">需要首字提示</button><button class="primary" id="drillCheck">核對答案</button></div><div id="drillFeedback" aria-live="polite"></div>';
  $('drillHint').onclick=()=>{if(drillDone)return;drillHint=true;$('drillFeedback').innerHTML='<div class="tip">'+esc(currentCard.cue)+'</div>';$('drillHint').disabled=true;};
  $('drillCheck').onclick=()=>{
    if(drillDone)return;
    if(!M.normalize($('drillAnswer').value)){$('drillFeedback').textContent='先試著說出或輸入答案。';return;}
    const exact=M.equal(currentCard.text,$('drillAnswer').value);drillDone=true;drillCount++;
    M.scoreCard(store.stats,currentCard.id,{correct:exact,hint:drillHint},store.turn);save();
    $('drillAnswer').readOnly=true;$('drillCheck').disabled=true;$('drillHint').disabled=true;
    $('drillFeedback').innerHTML='<div class="feedback '+(exact?'':'bad')+'"><strong>'+(exact?(drillHint?'答對了；稍後再無額外提示練習':'正確！'):'請再讀一次正確句子')+'</strong><div class="question">'+esc(currentCard.text)+'</div>'+(!exact?'遮住答案，再說一遍。':'')+'</div><div class="actions" style="margin-top:10px"><button class="secondary" data-go="7">最終挑戰</button><button class="primary" id="drillNext">抽下一句 →</button></div>';
    $('drillNext').onclick=nextDrill;
  };
}
nextDrill();
// Final challenge: separate timed oral self-assessment and text scoring. No original shown until stop/submit.
let mode='typed',started=null,timerInterval=null,elapsed=0,finalDone=false;
const final=$('finalExercise');
function stopTimer(){clearInterval(timerInterval);timerInterval=null;elapsed=started===null?0:Date.now()-started;started=null;return elapsed;}
function showFinal(){
  clearInterval(timerInterval);started=null;elapsed=0;finalDone=false;
  final.innerHTML='<div class="actions"><button class="'+(mode==='typed'?'primary':'secondary')+'" id="modeTyped" aria-pressed="'+(mode==='typed')+'">逐字驗證</button><button class="'+(mode==='oral'?'primary':'secondary')+'" id="modeOral" aria-pressed="'+(mode==='oral')+'">口述計時</button></div><div class="timer" id="clock">00:00</div><div class="timer-label">'+(mode==='typed'?'輸入或使用手機鍵盤的語音輸入':'按開始後，不看提示，出聲背誦')+'</div><button class="primary wide" id="startFinal">開始挑戰</button><div id="activeFinal" hidden></div><div id="finalFeedback" aria-live="polite"></div>';
  $('modeTyped').onclick=()=>{mode='typed';showFinal();};$('modeOral').onclick=()=>{mode='oral';showFinal();};
  $('startFinal').onclick=()=>{
    started=Date.now();$('startFinal').hidden=true;$('modeTyped').disabled=true;$('modeOral').disabled=true;
    $('activeFinal').hidden=false;
    $('activeFinal').innerHTML=(mode==='typed'?'<label for="finalAnswer">從頭背到尾</label><textarea class="final-input" id="finalAnswer" maxlength="1000" placeholder="在這裡背誦完整經文…" autocomplete="off" autocorrect="off" spellcheck="false"></textarea>':'<div class="cue-block" style="text-align:center;min-height:120px;display:grid;place-items:center">請出聲背誦。<br>完成後再核對原文。</div>')+'<div class="actions" style="margin-top:12px"><button class="secondary" id="cancelFinal">取消</button><button class="primary" id="submitFinal">'+(mode==='typed'?'完成並核對':'背完了')+'</button></div>';
    timerInterval=setInterval(()=>{$('clock').textContent=formatTime(Date.now()-started);},200);
    $('cancelFinal').onclick=()=>{stopTimer();showFinal();};
    $('submitFinal').onclick=()=>{
      if(finalDone)return;
      if(mode==='typed'&&!M.normalize($('finalAnswer').value))return $('finalAnswer').focus();
      finalDone=true;stopTimer();$('clock').textContent=formatTime(elapsed);
      const actual=mode==='typed'?$('finalAnswer').value:'';
      $('activeFinal').hidden=true;
      mode==='typed'?typedResult(actual):oralResult();
    };
    if(mode==='typed')$('finalAnswer').focus({preventScroll:true});
  };
}
function recordResult(passed,type){
  store.attempts++;
  if(passed){const k=type==='typed'?'bestTyped':'bestOral';store[k]=store[k]==null?elapsed:Math.min(store[k],elapsed);}
  store.review=M.updateReview(store.review,passed);save();renderReview();
}
function restartButtons(){return '<div class="actions"><button class="secondary" data-go="6">回到錯句練習</button><button class="primary" id="retryFinal">再挑戰一次</button></div>';}
function typedResult(actual){
  const r=M.compare(M.full,actual);if(!r.exact){for(const id of M.weakCards(r))M.scoreCard(store.stats,id,{correct:false,hint:false},store.turn);nextDrill();}recordResult(r.exact,'typed');
  const diff=r.parts.map(p=>p.type==='same'?esc(p.expected):p.type==='extra'?'<del>'+esc(p.actual)+'</del>':'<mark title="'+(p.type==='missing'?'漏字':'錯字')+'">'+esc(p.expected)+'</mark>').join('');
  $('finalFeedback').innerHTML='<div class="metrics"><div class="metric"><b>'+r.percent+'%</b><span>逐字正確率</span></div><div class="metric"><b>'+formatTime(elapsed)+'</b><span>用時</span></div></div><div class="feedback '+(r.exact?'':'bad')+'" style="margin:12px 0"><strong>'+(r.exact?'完全正確！':'還有 '+r.errors+' 個字需要修正')+'</strong>'+(r.exact?'恭喜！再隔一段時間無提示背一次。':'底色字為漏字或錯字；刪除線為多出的字。<div class="diff">'+diff+'</div>')+'</div><div class="verse-card hero">'+verseHTML()+'</div><div style="margin-top:12px">'+restartButtons()+'</div>';
  $('retryFinal').onclick=showFinal;
}
function oralResult(){
  $('finalFeedback').innerHTML='<div class="feedback"><strong>已完成口述計時 · '+formatTime(elapsed)+'</strong>逐句對照原文。請誠實確認有沒有漏字、錯字或換序。</div><div class="verse-card hero" style="margin:12px 0">'+verseHTML()+'</div><div class="actions"><button class="secondary" id="oralFail">有錯／不確定</button><button class="primary" id="oralPass">完全正確（自評）</button></div>';
  const finish=pass=>{recordResult(pass,'oral');$('finalFeedback').innerHTML='<div class="feedback '+(pass?'':'bad')+'"><strong>'+(pass?'口述自評通過！':'請再練習薄弱的句子')+'</strong>口述為自我核對，並非自動語音辨識。'+(pass?'':'')+'</div><div style="margin-top:12px">'+restartButtons()+'</div>';$('retryFinal').onclick=showFinal;};
  $('oralFail').onclick=()=>finish(false);$('oralPass').onclick=()=>finish(true);
}
function renderReview(){
  const review=store.review||{},has=store.attempts>0;
  const due=review.due?new Date(review.due).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}):'尚未安排';
  const dueText=review.due&&Date.now()>=review.due?'現在可以複習':due;
  $('reviewSummary').innerHTML=has?'<strong>上次練習紀錄</strong><br>逐字最佳：'+(store.bestTyped==null?'—':formatTime(store.bestTyped))+' · 口述自評最佳：'+(store.bestOral==null?'—':formatTime(store.bestOral))+'<br>下次複習：'+dueText+' <button class="secondary" data-go="7" style="margin-top:10px;width:100%">直接無提示挑戰</button>':'';
  $('reviewPlan').innerHTML='<div class="review-plan"><strong>下一次複習：'+dueText+'</strong><br>通過後依 10 分鐘、1 天、3 天、7 天、14 天、30 天逐步拉長間隔；未通過，2 分鐘後再背。<br>練習紀錄僅保留在目前瀏覽器。</div>';
}
showFinal();renderReview();
// V2 horizontal card navigation. Native scroll snap follows the finger, while preserving
// vertical reading and input inside each card. Far jumps are immediate, adjacent cards glide.
const catalog=window.MicahModes.setup(M),deck=$('pages');
const pages=[...deck.querySelectorAll('.page')],groups=pages.map(p=>p.dataset.mode);
let active=-1,raf=0;
pages.forEach(p=>{
  const wrap=document.createElement('div');wrap.className='card-content';
  while(p.firstChild)wrap.appendChild(p.firstChild);p.appendChild(wrap);
  if(!p.hasAttribute('aria-labelledby'))p.setAttribute('aria-labelledby','title-'+p.id);
});
function updateActive(){
  const index=Math.max(0,Math.min(pages.length-1,Math.round(deck.scrollLeft/Math.max(1,deck.clientWidth))));
  const changed=index!==active;active=index;
  const page=pages[active];
  $('pageLabel').textContent=catalog.titles[page.id]||page.id;
  $('progressLabel').textContent=(active+1)+' / '+pages.length;
  $('progressFill').style.width=((active+1)/pages.length*100)+'%';
  $('prev').disabled=active===0;$('next').textContent=active===pages.length-1?'回到模式':'下一張 →';
  $('skip').disabled=active===pages.length-1;
  // Inactive cards stay laid out for the swipe transition but cannot steal keyboard focus.
  pages.forEach((p,i)=>{p.inert=i!==active;});
  $('menuList').querySelectorAll('[data-go]').forEach(b=>{if(b.dataset.go===page.id)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});
  if(changed){
    if(page.id!=='page-0'&&speaking){speechSynthesis.cancel();speaking=false;speech.textContent='🔊 朗讀經文';}
    if(page.id!=='page-7'&&started!==null){stopTimer();showFinal();}
    if(page.id==='page-7')renderReview();
    document.dispatchEvent(new CustomEvent('micah:cardchange',{detail:page.id}));
  }
}
function goIndex(i){
  if(!pages[i])return;
  const preferReduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const behavior=preferReduced||Math.abs(i-active)>1?'instant':'smooth';
  deck.scrollTo({left:i*deck.clientWidth,behavior});
  if(behavior==='instant')updateActive();
}
function go(target){
  const id=/^\d+$/.test(String(target))?'page-'+target:String(target);
  const i=pages.findIndex(p=>p.id===id);if(i>=0)goIndex(i);
}
$('menuList').innerHTML=pages.map(p=>'<button data-go="'+p.id+'">'+esc(catalog.titles[p.id]||p.id)+'</button>').join('');
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b){if($('menu').open)$('menu').close();go(b.dataset.go);}});
$('next').onclick=()=>goIndex(active===pages.length-1?0:active+1);
$('prev').onclick=()=>goIndex(active-1);
$('skip').onclick=()=>goIndex(window.MicahModes.skipIndex(groups,active));
$('stepMenu').onclick=()=>$('menu').showModal();$('closeMenu').onclick=()=>$('menu').close();
deck.addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;updateActive();});},{passive:true});
deck.addEventListener('scrollend',updateActive);
window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||$('menu').open||e.target.closest('input,textarea,select,[contenteditable],button'))return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();goIndex(active+(e.key==='ArrowRight'?1:-1));}
});
let lastWidth=deck.clientWidth;
window.addEventListener('resize',()=>{
  if(deck.clientWidth!==lastWidth){lastWidth=deck.clientWidth;deck.scrollTo({left:Math.max(0,active)*lastWidth,behavior:'instant'});}
  updateActive();
});
deck.scrollTo({left:0,behavior:'instant'});updateActive();
})();
