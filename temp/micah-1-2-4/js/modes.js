/* V2 memory modes: all original text comes from memory.js; mnemonics are explicitly separate. */
(function(root){
'use strict';
const MODES=[
  {id:'read',target:'page-0',icon:'📖',name:'讀與聽',desc:'原文、朗讀'},
  {id:'palace',target:'page-1',icon:'🏛',name:'記憶宮殿',desc:'三個地點'},
  {id:'image',target:'img2',icon:'🖼',name:'圖像閃卡',desc:'看圖背經文'},
  {id:'chain',target:'story',icon:'🔗',name:'故事串聯',desc:'十個畫面接龍'},
  {id:'sound',target:'sound',icon:'🎧',name:'諧音聯想',desc:'音與字的掛鉤'},
  {id:'body',target:'body',icon:'✋',name:'動作記憶',desc:'用身體背句子'},
  {id:'rhythm',target:'rhythm',icon:'🥁',name:'節奏朗讀',desc:'分拍與停頓'},
  {id:'mask',target:'page-2',icon:'◐',name:'首字遮蔽',desc:'原文 → 首字 → 空白'},
  {id:'contrast',target:'contrast',icon:'⚡',name:'易混字測驗',desc:'相近句精準辨別'},
  {id:'order',target:'order',icon:'🧩',name:'句序重組',desc:'把打亂的句子排好'},
  {id:'reverse',target:'reverse',icon:'↶',name:'倒序接龍',desc:'從最後一句往前背'},
  {id:'link',target:'page-5',icon:'➜',name:'下一句測驗',desc:'跨節銜接'},
  {id:'drill',target:'page-6',icon:'🎯',name:'隨機錯句練習',desc:'難句反覆抽考'},
  {id:'final',target:'page-7',icon:'⏱',name:'無提示挑戰',desc:'完整背誦＆計時'}
];
const TITLES={overview:'選擇模式','page-0':'讀與聽','page-1':'記憶宮殿',img2:'圖像 · 第 2 節',img3:'圖像 · 第 3 節',img4:'圖像 · 第 4 節',story:'故事串聯',sound:'諧音聯想',body:'動作記憶',rhythm:'節奏朗讀','page-2':'首字 · 第 2 節','page-3':'首字 · 第 3 節','page-4':'首字 · 第 4 節',contrast:'易混字測驗',order:'句序重組',reverse:'倒序接龍','page-5':'下一句測驗','page-6':'隨機錯句練習','page-7':'無提示挑戰'};
const PHONETIC=[
  {pair:'不行 ↔ 步行',sound:'bù xíng',image:'🚶 想像有人說「不行！」，你卻踏出一步繼續步行。',id:5,word:'步行'},
  {pair:'豬鼓 ↔ 諸谷',sound:'zhū gǔ',image:'🐷🥁 一隻豬打大鼓，鼓聲讓所有山谷都裂開。',id:7,word:'諸谷'},
  {pair:'辣 ↔ 蠟',sound:'là',image:'🌶️🕯️ 想像火辣的辣椒變成蠟燭，在火中融化。',id:8,word:'蠟'}
];
const GESTURES=[
  ['👂','手放耳旁，環顧四周所有人。'],['🌍','手指地面，再把手掌貼耳。'],
  ['🏛','雙手在頭頂搭成屋頂。'],['⚖','把一隻手伸出，像在作證。'],
  ['🚪','雙手向外推開門。'],['🚶','手指由高處向下，再用兩根手指走路。'],
  ['⛰','雙手擺成山形，再慢慢往下融化。'],['💥','兩手從中央往兩邊分開。'],
  ['🕯','豎起一根手指當蠟燭，再彎曲。'],['🌊','手掌往下滑，模擬水沖下坡。']
];
const ICONS=['👂','🌍','🏛','⚖','🚪','🚶','⛰','💥','🕯','🌊'];
const CONTRAST=[
  {before:'萬民哪，你們',correct:'都要聽',after:'！',wrong:['也都要聽','都要側耳而聽']},
  {before:'地和其上所有的，',correct:'也都要側耳而聽',after:'！',wrong:['你們都要聽','也要側耳聽']},
  {before:'主耶和華從他的',correct:'聖殿',after:'',wrong:['居所','高處']},
  {before:'要見證你們的',correct:'不是',after:'。',wrong:['不義','罪惡']},
  {before:'看哪，耶和華出了他的',correct:'居所',after:'，',wrong:['聖殿','高處']},
  {before:'降臨',correct:'步行',after:'地的高處。',wrong:['行走','站立']},
  {before:'眾山在他以下必',correct:'消化',after:'，',wrong:['崩裂','融化']},
  {before:'諸谷必',correct:'崩裂',after:'，',wrong:['消化','崩塌']},
  {before:'如蠟化在',correct:'火中',after:'，',wrong:['火裡','山坡']},
  {before:'如水沖下',correct:'山坡',after:'。',wrong:['山谷','高處']}
];
function skipIndex(modes,i){for(let k=i+1;k<modes.length;k++)if(modes[k]!==modes[i])return k;return 0;}
function shuffledOrder(items,shuffle){const result=shuffle(items);if(result.length>1&&result.every((v,i)=>v===items[i]))result.push(result.shift());return result;}
function setup(M){
  const $=id=>document.getElementById(id);
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const action=(id,label,cls='secondary')=>'<button class="'+cls+'" id="'+id+'">'+label+'</button>';
  const title=(id,big,small)=>'<div class="eyebrow">'+esc(small)+'</div><h2 id="title-'+id+'">'+esc(big)+'</h2>';
  const header=(id,big,mode,lead)=>title(id,big,mode)+'<p class="lead">'+esc(lead)+'</p>';
  const modeTile=m=>'<button class="mode-tile '+(m.id==='final'?'important':'')+'" data-go="'+m.target+'"><span class="mode-symbol" aria-hidden="true">'+m.icon+'</span><span><b>'+m.name+'</b><small>'+m.desc+'</small></span></button>';
  $('overview').innerHTML='<div class="eyebrow">彌迦書 1:2–4 · CUNP-神</div><h1 id="title-overview">快速記憶</h1><p class="lead">左右滑動翻卡，或直接選你想用的記憶方法。任何一關皆可跳過。</p><div class="mode-grid">'+MODES.map(modeTile).join('')+'</div><button class="primary wide" data-go="page-7">直接無提示背誦 →</button><p class="deck-status">建議：圖像 → 首字遮蔽 → 下一句測驗 → 無提示挑戰</p>';
  // Three image cards: no verse words shown until deliberate reveal.
  M.verses.forEach(v=>{
    const id='img'+v.n;
    $(id).innerHTML=header(id,'第 '+v.n+' 節 · 看圖背誦','圖像閃卡','看圖 5 秒，閉眼想像。試著背出整節，再翻看答案。')+'<div class="flash-image scene-'+v.n+'" role="img" aria-label="'+esc(v.title+'的聯想圖像')+'"></div><div class="actions">'+action('cue-'+id,'顯示關鍵詞')+action('reveal-'+id,'核對原文','primary')+'</div><div class="tip" id="cue-box-'+id+'" hidden>'+esc(v.anchor)+'</div><div class="flash-answer" id="answer-'+id+'" hidden>'+v.chunks.map(c=>esc(c[0])).join('')+'</div>';
    $('cue-'+id).onclick=()=>toggle('cue-box-'+id,'cue-'+id,'顯示關鍵詞','隱藏關鍵詞');
    $('reveal-'+id).onclick=()=>toggle('answer-'+id,'reveal-'+id,'核對原文','遮住原文');
  });
  function toggle(box,btn,show,hide){const el=$(box);el.hidden=!el.hidden;$(btn).textContent=el.hidden?show:hide;$(btn).setAttribute('aria-expanded',String(!el.hidden));}
  // Story-chain flashcard: ten meaningful anchors in scripture order.
  let chain=0,chainShow=false;
  $('story').innerHTML=header('story','十個畫面，一條故事','故事串聯 · Link method','從耳朵一路走到山坡。看目前的圖示，說出這句，再點核對。')+'<div class="recall-strip" id="chainStrip"></div><div class="exercise" id="chainBox"></div>';
  function renderChain(){
    const c=M.chunks[chain];
    $('chainStrip').innerHTML=ICONS.map((icon,i)=>'<span '+(i===chain?'style="outline:2px solid var(--green)"':'')+'>'+icon+'</span>').join('<i class="chain-arrow" aria-hidden="true">›</i>');
    $('chainBox').innerHTML='<div class="exercise-head"><span>畫面 '+(chain+1)+' / 10</span><span class="tag">第 '+c.verse+' 節</span></div><div class="cue-block"><div class="question">'+ICONS[chain]+' '+esc(c.image)+'</div></div><div class="flash-answer" id="chainAnswer" '+(chainShow?'':'hidden')+'>'+esc(c.text)+'</div><div class="actions">'+action('chainBack','上一句')+action('chainReveal',chainShow?'遮住答案':'核對答案')+action('chainNext',chain===9?'從頭串一次':'下一個畫面','primary')+'</div>';
    $('chainBack').disabled=chain===0;$('chainBack').onclick=()=>{chain--;chainShow=false;renderChain();};
    $('chainReveal').onclick=()=>{chainShow=!chainShow;renderChain();};
    $('chainNext').onclick=()=>{chain=(chain+1)%10;chainShow=false;renderChain();};
  }
  renderChain();
  $('sound').innerHTML=header('sound','把聲音變成畫面','諧音聯想','諧音只是掛鉤，不是經文。看聯想，背出正確原句。')+PHONETIC.map((p,i)=>'<article class="mini-card"><div class="phonetic-pair">'+esc(p.pair)+' <span>'+p.sound+'</span></div><p>'+esc(p.image)+'</p>'+action('sound-btn-'+i,'翻面核對正確字句')+'<div class="flash-answer" id="sound-a-'+i+'" hidden><strong>正字：'+p.word+'</strong><div>'+esc(M.chunks[p.id].text)+'</div></div></article>').join('');
  PHONETIC.forEach((p,i)=>{$('sound-btn-'+i).onclick=()=>toggle('sound-a-'+i,'sound-btn-'+i,'翻面核對正確字句','遮住答案');});
  // Body cues work without reading and reinforce order.
  let gesture=0,gestureShow=false;
  $('body').innerHTML=header('body','用身體背經文','動作記憶 · Body scaffold','做出動作，試著說經文；每個動作連到一小句。')+'<div class="exercise" id="gestureBox"></div>';
  function renderGesture(){
    const g=GESTURES[gesture],c=M.chunks[gesture];
    $('gestureBox').innerHTML='<div class="exercise-head"><span>動作 '+(gesture+1)+' / 10</span><span class="tag">第 '+c.verse+' 節</span></div><div class="rhythm-box"><div style="font-size:52px" aria-hidden="true">'+g[0]+'</div><p>'+esc(g[1])+'</p></div><div class="flash-answer" '+(gestureShow?'':'hidden')+'>'+esc(c.text)+'</div><div class="actions">'+action('gesturePrev','上一動作')+action('gestureReveal',gestureShow?'遮住答案':'核對經文')+action('gestureNext','下一動作','primary')+'</div>';
    $('gesturePrev').disabled=gesture===0;$('gesturePrev').onclick=()=>{gesture--;gestureShow=false;renderGesture();};
    $('gestureReveal').onclick=()=>{gestureShow=!gestureShow;renderGesture();};
    $('gestureNext').onclick=()=>{gesture=(gesture+1)%10;gestureShow=false;renderGesture();};
  }
  renderGesture();
  // Rhythm: one phrase per four beats; no audio/media dependency.
  let beat=0,pos=0,rhythmHidden=false,rhythmTimer=null;
  $('rhythm').innerHTML=header('rhythm','跟著節奏說','節奏朗讀 · Chunking','每句四拍，句與句之間停一下。可以開啟節拍，也能自己按下一句。')+'<div class="exercise" id="rhythmBox"></div>';
  function renderRhythm(){
    const c=M.chunks[pos];
    $('rhythmBox').innerHTML='<div class="exercise-head"><span>第 '+c.verse+' 節</span><span class="tag">句 '+(pos+1)+' / 10</span></div><div class="rhythm-box"><div class="rhythm-beat">'+[0,1,2,3].map(i=>'<span class="'+(i===beat?'on':'')+'"></span>').join('')+'</div><div class="rhythm-line">'+(rhythmHidden?'（自己背出這句）':esc(c.text))+'</div></div><div class="actions">'+action('rhythmRun',rhythmTimer?'暫停節拍':'開始節拍','primary')+action('rhythmHide',rhythmHidden?'顯示文字':'遮住文字')+'</div><div class="actions">'+action('rhythmPrev','上一句')+action('rhythmNext','下一句')+'</div>';
    $('rhythmRun').onclick=()=>{if(rhythmTimer)stopRhythm();else{rhythmTimer=setInterval(tick,800);renderRhythm();}};
    $('rhythmHide').onclick=()=>{rhythmHidden=!rhythmHidden;renderRhythm();};
    $('rhythmPrev').onclick=()=>{pos=(pos+9)%10;beat=0;renderRhythm();};
    $('rhythmNext').onclick=()=>{pos=(pos+1)%10;beat=0;renderRhythm();};
  }
  function tick(){beat=(beat+1)%4;if(beat===0)pos=(pos+1)%10;renderRhythm();}
  function stopRhythm(){if(rhythmTimer){clearInterval(rhythmTimer);rhythmTimer=null;renderRhythm();}}
  document.addEventListener('micah:cardchange',e=>{if(e.detail!=='rhythm')stopRhythm();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopRhythm();});window.addEventListener('pagehide',stopRhythm);
  renderRhythm();
  // Exact-word contrasts: distractors are intentionally NOT scripture.
  let qBank=[],qPos=0,qScore=0,qDone=false;
  $('contrast').innerHTML=header('contrast','分辨容易混淆的字','精準辨識','選出原文。選項中的其他說法是干擾答案，不要記成經文。')+'<div class="exercise" id="contrastBox"></div>';
  function newContrasts(){qBank=M.shuffle(CONTRAST);qPos=0;qScore=0;renderContrast();}
  function renderContrast(){
    qDone=false;
    if(qPos>=qBank.length){$('contrastBox').innerHTML='<div class="metric"><b>'+qScore+' / '+qBank.length+'</b><span>本輪答對</span></div>'+action('contrastAgain','再練一次','primary');$('contrastAgain').onclick=newContrasts;return;}
    const q=qBank[qPos],options=M.shuffle([q.correct,...q.wrong]);
    $('contrastBox').innerHTML='<div class="exercise-head"><span>'+ (qPos+1)+' / '+qBank.length+'</span><span class="tag">答對 '+qScore+'</span></div><div class="question">'+esc(q.before)+'＿＿＿'+esc(q.after)+'</div><div class="options">'+options.map((x,i)=>'<button class="option" data-contrast="'+i+'">'+esc(x)+'</button>').join('')+'</div><div id="contrastFeedback" aria-live="polite"></div>';
    $('contrastBox').querySelectorAll('[data-contrast]').forEach((b,i)=>b.onclick=()=>{if(qDone)return;qDone=true;const correct=options[i]===q.correct;if(correct)qScore++;$('contrastBox').querySelectorAll('[data-contrast]').forEach((el,k)=>{el.disabled=true;if(options[k]===q.correct)el.classList.add('correct');else if(k===i)el.classList.add('wrong');});$('contrastFeedback').innerHTML='<div class="feedback '+(correct?'':'bad')+'"><strong>'+(correct?'正確！':'正確原句')+'</strong>'+esc(q.before+q.correct+q.after)+'</div><button class="primary wide" id="contrastNext" style="margin-top:8px">下一題</button>';$('contrastNext').onclick=()=>{qPos++;renderContrast();};});
  }
  newContrasts();
  // Reconstruct all clauses, with replay and independent verse selection.
  let orderVerse=0,ordered=[],choices=[],orderFeedback='';
  $('order').innerHTML=header('order','將句子排回正確順序','句序重組 · Serial recall','先默背這一節，再從打亂的句子中依序選擇。')+'<div class="exercise" id="orderBox"></div>';
  function startOrder(v){orderVerse=v;ordered=[];choices=shuffledOrder(M.chunks.filter(c=>c.verse===M.verses[v].n).map(c=>c.id),M.shuffle);orderFeedback='';renderOrder();}
  function renderOrder(){
    const ids=M.chunks.filter(c=>c.verse===M.verses[orderVerse].n).map(c=>c.id),finished=ordered.length===ids.length;
    $('orderBox').innerHTML='<div class="actions">'+M.verses.map((v,i)=>'<button class="'+(i===orderVerse?'primary':'secondary')+'" data-ov="'+i+'">第 '+v.n+' 節</button>').join('')+'</div><div class="order-picked">'+ids.map((_,i)=>'<div class="order-slot"><i>'+ (i+1)+'</i>'+ (ordered[i]===undefined?'＿＿＿＿':esc(M.chunks[ordered[i]].text))+'</div>').join('')+'</div><div class="options">'+choices.filter(id=>!ordered.includes(id)).map(id=>'<button class="option" data-order="'+id+'">'+esc(M.chunks[id].text)+'</button>').join('')+'</div><div id="orderFeedback" class="'+(finished?'feedback':'small')+'" aria-live="polite">'+(finished?'✓ 正確完成整節！':esc(orderFeedback))+'</div><div class="actions">'+action('orderReset','重新洗牌')+action('orderNext','換下一節','primary')+'</div>';
    $('orderBox').querySelectorAll('[data-ov]').forEach(b=>b.onclick=()=>startOrder(Number(b.dataset.ov)));
    $('orderBox').querySelectorAll('[data-order]').forEach(b=>b.onclick=()=>{const id=Number(b.dataset.order);if(id===ids[ordered.length]){ordered.push(id);orderFeedback='正確，繼續下一句。';}else orderFeedback='順序還不對，再想想上一句的連結。';renderOrder();});
    $('orderReset').onclick=()=>startOrder(orderVerse);$('orderNext').onclick=()=>startOrder((orderVerse+1)%3);
  }
  startOrder(0);
  // Reverse chaining: begin at the final clause then prepend each previous clause.
  let rev=9,revShow=false;
  $('reverse').innerHTML=header('reverse','從最後一句往前接','倒序接龍 · Backward chaining','背出目前這一句，接著把已學會的後面句子一口氣連起來。按下一張往前推。')+'<div class="exercise" id="reverseBox"></div>';
  function renderReverse(){
    const c=M.chunks[rev],tail=M.chunks[rev+1];
    $('reverseBox').innerHTML='<div class="exercise-head"><span>倒數練習 '+(10-rev)+' / 10</span><span class="tag">第 '+c.verse+' 節</span></div><div class="cue-block"><span class="small">'+(tail?'已會的後一句':'全段的最後一句')+'</span><div class="question">'+(tail?esc(tail.text):'請回想經文結尾')+'</div></div><h3>'+ (tail?'它前面接什麼？':'最後一句是什麼？')+'</h3><div class="flash-answer" '+(revShow?'':'hidden')+'>'+esc(c.text)+'</div><div class="actions">'+action('reverseReveal',revShow?'遮住原文':'核對原文')+action('reverseNext',rev===0?'重練倒序':'往前接一句','primary')+'</div><p class="small">揭曉後遮起來，從本句開始往後背至結尾。</p>';
    $('reverseReveal').onclick=()=>{revShow=!revShow;renderReverse();};$('reverseNext').onclick=()=>{rev=rev===0?9:rev-1;revShow=false;renderReverse();};
  }
  renderReverse();
  return {titles:TITLES,modes:MODES};
}
const api={MODES,TITLES,PHONETIC,CONTRAST,GESTURES,skipIndex,shuffledOrder,setup};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MicahModes=api;
})(typeof globalThis!=='undefined'?globalThis:this);
