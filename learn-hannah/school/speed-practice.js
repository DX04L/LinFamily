/* Education speed practice site adapter; original examples, not exam frequency evidence. */
(function app(bank){
 'use strict';
 const E=window.EduSpeedPractice,mode=new URLSearchParams(location.search).get('mode')||'punctuation';
 const names={punctuation:'標點符號挑戰',multiply:'十十乘法挑戰',divide:'整除反推挑戰',mixed:'終極乘除大挑戰'};
 const root=document.getElementById('speedApp');
 if(!Object.hasOwn(names,mode)){root.textContent='找不到此練習。';return;}
 const punct=mode==='punctuation',goal=E.target[mode];
 document.getElementById('back').href=punct?'../chinese/3gd/':'../math/';
 const questions=punct?bank:E.facts(mode);
 const seconds=ms=>(ms/1000).toFixed(1)+' 秒';
 const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
 SchoolAuth.ready.then(async user=>{
  const email=user.email,key='lf_edu_speed_v1:'+encodeURIComponent(email)+':'+mode,doc=SchoolAuth.db.collection('school_stats').doc(email);
  let local=null,cloud=null,cloudStatus='雲端尚未確認';
  try{local=JSON.parse(localStorage.getItem(key)||'null');}catch(e){}
  try{const d=await doc.get({source:'server'});cloud=d.data()?.speedPractice?.[mode]||null;cloudStatus='已讀取帳號紀錄';}catch(e){cloudStatus='離線或同步未確認，本機紀錄仍保留';}
  const saved=(cloud?.at||0)>(local?.at||0)?cloud:local,state=Object.assign(E.fresh(),saved?.state||{});
  let dirty=!!local&&(!cloud||local.at>cloud.at),stamp=saved?.at||0,flushTimer=null,syncing=false,clock=null,current=null,input='',previousOptions=null;
  const game=E.create(mode,questions,state,()=>performance.now());
  const owns=()=>window.firebase?.auth().currentUser?.email?.toLowerCase()===email;
  function save(){if(!owns())return;stamp=Date.now();dirty=true;try{localStorage.setItem(key,JSON.stringify({at:stamp,state}));}catch(e){cloudStatus='本機儲存失敗';}if(!flushTimer)flushTimer=setTimeout(flush,30000);}
  async function flush(){clearTimeout(flushTimer);flushTimer=null;if(!dirty||syncing||!owns())return;syncing=true;const at=stamp;try{await doc.set({speedPractice:{[mode]:{at,state:JSON.parse(JSON.stringify(state))}}},{merge:true});if(stamp===at)dirty=false;cloudStatus='帳號紀錄已同步';}catch(e){cloudStatus='尚未同步，保留本機紀錄';}finally{syncing=false;if(dirty&&stamp!==at&&!flushTimer)flushTimer=setTimeout(flush,30000);const e=document.getElementById('syncStatus');if(e)e.textContent=cloudStatus;}}
  function best(){return (state.best?state.best.count+' 題 · '+seconds(state.best.ms):'尚無紀錄')+'｜最快達標 '+(state.bestTargetMs==null?'—':seconds(state.bestTargetMs))+(punct?'｜60 秒最佳 '+state.best60+' 題':'');}
  root.innerHTML='<h2>'+names[mode]+'</h2><p class="muted">'+(punct?'連續答對 20 題，達標後繼續挑戰；答錯即結束。另記錄前 60 秒的答對題數。':'每題限時。答錯或逾時不會結束，這題會過幾題後再出現一次。連續答對 '+goal+' 題完成挑戰；累計答對另外記錄。題目越難，時間越長。'+(mode==='mixed'?' 乘法、整除各 50 題，隨機混合。':''))+'</p><section class="panel"><strong>個人最高紀錄</strong><p id="best"></p><small id="syncStatus"></small></section><section class="panel"><div class="metrics"><div><small>連續答對</small><strong id="count">0 / '+goal+'</strong></div><div><small>累計答對</small><strong id="cum">0</strong></div><div><small>總時間</small><strong id="elapsed">0.0</strong></div><div><small>每題剩餘</small><strong id="remain">—</strong></div></div><progress id="progress" value="0" max="'+goal+'" aria-label="連續答對進度"></progress><progress id="cum-progress" value="0" max="'+goal+'" aria-label="累計答對進度"></progress><p id="feedback" role="status"></p><div id="prompt">準備好就開始！</div><div id="answerArea"></div><div class="actions"><button class="btn" id="start">開始挑戰</button><button class="btn ghost" id="quit" hidden>結束本輪</button></div></section><p class="muted">錯題之後會較常出現，熟悉的題目仍會複習。每五題會獲得鼓勵；不影響原課程星星與愛心。'+(punct?'':' 乘法限時 4–8 秒；整除多給 1 秒。')+'</p>';
  const el=id=>document.getElementById(id);
  function updateBest(){el('best').textContent=best();el('syncStatus').textContent=cloudStatus;}
  function paint(p){el('count').textContent=p.count+' / '+goal;el('elapsed').textContent=(p.elapsed/1000).toFixed(1);el('remain').textContent=p.remaining==null?'—':(p.remaining/1000).toFixed(1);el('progress').value=Math.min(goal,p.count);el('cum').textContent=p.cum;el('cum-progress').value=Math.min(goal,p.cum);el('remain').classList.toggle('danger',p.remaining!==null&&p.remaining<1500);}
  function feedback(msg,good){el('feedback').textContent=msg;el('feedback').className=good?'success celebrate-speed':'danger';}
  function render(p){current=p;paint(p);input='';el('prompt').textContent=p.q.prompt;const a=el('answerArea');a.replaceChildren();const grid=document.createElement('div');grid.className='answers'+(punct?'':' pad');
   if(!punct){const out=document.createElement('output');out.id='number';out.setAttribute('aria-label','輸入答案');out.textContent='＿';a.appendChild(out);}
   let opts=punct?shuffle(p.q.opts):['1','2','3','4','5','6','7','8','9','','0'];
   if(punct){if(previousOptions!==null&&opts.indexOf(p.q.answer)===previousOptions)opts.push(opts.shift());previousOptions=opts.indexOf(p.q.answer);}
   opts.forEach(v=>{if(v===''){grid.appendChild(document.createElement('span'));return;}const b=document.createElement('button');b.type='button';b.className='btn ghost';b.textContent=v;b.onclick=()=>punct?answer(v):keyPress(v);grid.appendChild(b);});a.appendChild(grid);
  }
  function end(p){current=p;clearInterval(clock);clock=null;paint(p);el('answerArea').replaceChildren();el('quit').hidden=true;el('start').hidden=false;el('start').textContent='再挑戰一次';const success=p.reason==='goal'||p.count>=goal;el('prompt').textContent=p.reason==='goal'?'挑戰成功！':p.reason==='quit'?'本輪已結束':(p.reason==='timeout'?'時間到了！':'本輪結束，再試一次！');feedback((p.reason==='wrong'||p.reason==='timeout'?'正確答案：'+p.q.answer+'。':'')+' 本輪 '+p.count+' 題，'+seconds(p.elapsed)+(success?'，達成目標！':''),success);save();updateBest();flush();}
  function answer(v){if(!current||current.done||!owns())return;const previous=current,p=game.answer(v);save();if(p.done){end(p);return;}if(p.lastResult&&!p.lastResult.ok)feedback((p.lastResult.expired?'時間到了，':'答錯了，')+'正確答案：'+p.lastResult.answer+'。這題過幾題會再出現一次。',false);else if(p.count===goal)feedback('達成 '+goal+' 連勝！繼續挑戰！',true);else if(p.count%5===0)feedback(['太棒了！','繼續保持！','越來越熟練了！'][Math.floor(p.count/5)%3]+' '+p.count+' 連勝！',true);else if(state.stats[previous.q.id]?.w)feedback('這題進步了！',true);else feedback('答對了！',true);render(p);updateBest();}
  function keyPress(v){if(!current||current.done||punct||!/^\d$/.test(v)||input.length>=3)return;input+=v;const out=el('number');if(out)out.textContent=input;if(input.length>=String(current.q.answer).length){const val=input;input='';answer(val);}}
  el('start').onclick=()=>{if(!owns())return;el('start').hidden=true;el('quit').hidden=false;feedback('',true);render(game.start());clearInterval(clock);clock=setInterval(()=>{if(!owns()){clearInterval(clock);location.reload();return;}const p=game.tick();if(p.done)end(p);else paint(p);},80);};
  el('quit').onclick=()=>{if(current&&!current.done)end(game.quit());};
  window.addEventListener('keydown',e=>{if(punct||!current||current.done||e.altKey||e.ctrlKey||e.metaKey||e.target?.matches('input,textarea,select'))return;if(/^\d$/.test(e.key)){e.preventDefault();keyPress(e.key);}});
  window.addEventListener('pagehide',()=>{if(current&&!current.done){game.quit();save();}flush();});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush();else if(current&&!current.done){const p=game.tick();if(p.done)end(p);}});
  updateBest();if(dirty)flush();
 }).catch(()=>{root.textContent='目前無法載入練習，請重新整理。';});
})([
  {
    "id": "p1-1",
    "skill": "句號",
    "prompt": "一般敘述句結束時使用哪一個符號？",
    "answer": "。",
    "opts": [
      "。",
      "、",
      "：",
      "；"
    ],
    "limit": 0
  },
  {
    "id": "p1-2",
    "skill": "句號",
    "prompt": "妹妹正在客廳看書□",
    "answer": "。",
    "opts": [
      "。",
      "、",
      "：",
      "；"
    ],
    "limit": 0
  },
  {
    "id": "p1-3",
    "skill": "句號",
    "prompt": "今天是星期三□",
    "answer": "。",
    "opts": [
      "。",
      "、",
      "：",
      "；"
    ],
    "limit": 0
  },
  {
    "id": "p1-4",
    "skill": "句號",
    "prompt": "小鳥在樹枝上休息□",
    "answer": "。",
    "opts": [
      "。",
      "、",
      "：",
      "；"
    ],
    "limit": 0
  },
  {
    "id": "p1-5",
    "skill": "句號",
    "prompt": "我把鉛筆收進書包裡□",
    "answer": "。",
    "opts": [
      "。",
      "、",
      "：",
      "；"
    ],
    "limit": 0
  },
  {
    "id": "p2-1",
    "skill": "問號",
    "prompt": "直接提出疑問的句子，結尾使用哪一個符號？",
    "answer": "？",
    "opts": [
      "？",
      "、",
      "；",
      "，"
    ],
    "limit": 0
  },
  {
    "id": "p2-2",
    "skill": "問號",
    "prompt": "你今天要去哪裡□",
    "answer": "？",
    "opts": [
      "？",
      "、",
      "；",
      "，"
    ],
    "limit": 0
  },
  {
    "id": "p2-3",
    "skill": "問號",
    "prompt": "這一本書是誰的□",
    "answer": "？",
    "opts": [
      "？",
      "、",
      "；",
      "，"
    ],
    "limit": 0
  },
  {
    "id": "p2-4",
    "skill": "問號",
    "prompt": "你知道蝴蝶如何長大嗎□",
    "answer": "？",
    "opts": [
      "？",
      "、",
      "；",
      "，"
    ],
    "limit": 0
  },
  {
    "id": "p2-5",
    "skill": "問號",
    "prompt": "我們什麼時候出發□",
    "answer": "？",
    "opts": [
      "？",
      "、",
      "；",
      "，"
    ],
    "limit": 0
  },
  {
    "id": "p3-1",
    "skill": "驚嘆號",
    "prompt": "強烈表達驚訝的感嘆句，句末使用哪個符號？",
    "answer": "！",
    "opts": [
      "！",
      "、",
      "：",
      "；"
    ],
    "limit": 0
  },
  {
    "id": "p3-2",
    "skill": "驚嘆號",
    "prompt": "哇，好漂亮的彩虹啊□（表達驚喜）",
    "answer": "！",
    "opts": [
      "！",
      "、",
      "：",
      "；"
    ],
    "limit": 0
  },
  {
    "id": "p3-3",
    "skill": "驚嘆號",
    "prompt": "太棒了□（表達強烈喜悅）",
    "answer": "！",
    "opts": [
      "！",
      "、",
      "：",
      "；"
    ],
    "limit": 0
  },
  {
    "id": "p3-4",
    "skill": "驚嘆號",
    "prompt": "哎呀，真危險啊□（表達驚恐）",
    "answer": "！",
    "opts": [
      "！",
      "、",
      "：",
      "；"
    ],
    "limit": 0
  },
  {
    "id": "p3-5",
    "skill": "驚嘆號",
    "prompt": "好壯觀的瀑布啊□（表達讚嘆）",
    "answer": "！",
    "opts": [
      "！",
      "、",
      "：",
      "；"
    ],
    "limit": 0
  },
  {
    "id": "p4-1",
    "skill": "頓號",
    "prompt": "列舉幾個並列的短詞時，詞與詞之間用什麼符號？",
    "answer": "、",
    "opts": [
      "、",
      "。",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p4-2",
    "skill": "頓號",
    "prompt": "我喜歡蘋果□香蕉和葡萄。",
    "answer": "、",
    "opts": [
      "、",
      "。",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p4-3",
    "skill": "頓號",
    "prompt": "桌上放著鉛筆□橡皮擦和尺。",
    "answer": "、",
    "opts": [
      "、",
      "。",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p4-4",
    "skill": "頓號",
    "prompt": "公園裡有松樹□榕樹和樟樹。",
    "answer": "、",
    "opts": [
      "、",
      "。",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p4-5",
    "skill": "頓號",
    "prompt": "紅色□黃色和藍色是三種顏色。",
    "answer": "、",
    "opts": [
      "、",
      "。",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p5-1",
    "skill": "逗號",
    "prompt": "句中一般的短暫停頓用哪個標點？",
    "answer": "，",
    "opts": [
      "，",
      "、",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p5-2",
    "skill": "逗號",
    "prompt": "雨停了□我們就出門去玩。",
    "answer": "，",
    "opts": [
      "，",
      "、",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p5-3",
    "skill": "逗號",
    "prompt": "寫完功課後□我去整理書包。",
    "answer": "，",
    "opts": [
      "，",
      "、",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p5-4",
    "skill": "逗號",
    "prompt": "雖然天氣很冷□大家還是來上課。",
    "answer": "，",
    "opts": [
      "，",
      "、",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p5-5",
    "skill": "逗號",
    "prompt": "如果明天放晴□我們就去野餐。",
    "answer": "，",
    "opts": [
      "，",
      "、",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p6-1",
    "skill": "冒號",
    "prompt": "要引出接下來的解釋或列舉，使用哪個標點？",
    "answer": "：",
    "opts": [
      "：",
      "、",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p6-2",
    "skill": "冒號",
    "prompt": "今天要帶的物品如下□水壺、帽子和毛巾。",
    "answer": "：",
    "opts": [
      "：",
      "、",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p6-3",
    "skill": "冒號",
    "prompt": "老師宣布□「明天請帶彩色筆。」",
    "answer": "：",
    "opts": [
      "：",
      "、",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p6-4",
    "skill": "冒號",
    "prompt": "活動共有三項□唱歌、跳舞和畫畫。",
    "answer": "：",
    "opts": [
      "：",
      "、",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p6-5",
    "skill": "冒號",
    "prompt": "媽媽提醒□「過馬路要小心。」",
    "answer": "：",
    "opts": [
      "：",
      "、",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p7-1",
    "skill": "分號",
    "prompt": "並列且各自含有逗號的分句之間，通常使用哪個標點？",
    "answer": "；",
    "opts": [
      "；",
      "、",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p7-2",
    "skill": "分號",
    "prompt": "哥哥喜歡看書、畫畫□妹妹喜歡唱歌、跳舞。（分隔並列分句）",
    "answer": "；",
    "opts": [
      "；",
      "、",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p7-3",
    "skill": "分號",
    "prompt": "春天有花、有鳥□夏天有陽光、有蟬鳴。（分隔並列分句）",
    "answer": "；",
    "opts": [
      "；",
      "、",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p8-1",
    "skill": "引號",
    "prompt": "直接引用別人說的話，應用哪一組符號框住？",
    "answer": "「」",
    "opts": [
      "「」",
      "《》",
      "（）",
      "……"
    ],
    "limit": 0
  },
  {
    "id": "p8-2",
    "skill": "引號",
    "prompt": "小明說：□我準備好了。□（選成對符號）",
    "answer": "「」",
    "opts": [
      "「」",
      "《》",
      "（）",
      "……"
    ],
    "limit": 0
  },
  {
    "id": "p8-3",
    "skill": "引號",
    "prompt": "老師說：□請翻開課本。□（選成對符號）",
    "answer": "「」",
    "opts": [
      "「」",
      "《》",
      "（）",
      "……"
    ],
    "limit": 0
  },
  {
    "id": "p9-1",
    "skill": "書名號",
    "prompt": "標示一本書的完整書名，應使用哪一組符號？",
    "answer": "《》",
    "opts": [
      "《》",
      "（）",
      "「」",
      "……"
    ],
    "limit": 0
  },
  {
    "id": "p9-2",
    "skill": "書名號",
    "prompt": "我讀完了□小王子□這本書。（選成對符號）",
    "answer": "《》",
    "opts": [
      "《》",
      "（）",
      "「」",
      "……"
    ],
    "limit": 0
  },
  {
    "id": "p9-3",
    "skill": "書名號",
    "prompt": "圖書館有一本書叫□西遊記□。（選成對符號）",
    "answer": "《》",
    "opts": [
      "《》",
      "（）",
      "「」",
      "……"
    ],
    "limit": 0
  },
  {
    "id": "p10-1",
    "skill": "括號",
    "prompt": "在正文中附加補充說明，常用哪組符號？",
    "answer": "（）",
    "opts": [
      "（）",
      "《》",
      "「」",
      "……"
    ],
    "limit": 0
  },
  {
    "id": "p10-2",
    "skill": "括號",
    "prompt": "小美今年九歲□國小三年級□。（附加說明，選成對符號）",
    "answer": "（）",
    "opts": [
      "（）",
      "《》",
      "「」",
      "……"
    ],
    "limit": 0
  },
  {
    "id": "p10-3",
    "skill": "括號",
    "prompt": "明天是校慶□星期六□。（附加說明，選成對符號）",
    "answer": "（）",
    "opts": [
      "（）",
      "《》",
      "「」",
      "……"
    ],
    "limit": 0
  },
  {
    "id": "p11-1",
    "skill": "刪節號",
    "prompt": "表示說話未完、語意省略，應使用哪個標點？",
    "answer": "……",
    "opts": [
      "……",
      "。",
      "；",
      "、"
    ],
    "limit": 0
  },
  {
    "id": "p11-2",
    "skill": "刪節號",
    "prompt": "我想說的還有很多□（表示話還沒說完）",
    "answer": "……",
    "opts": [
      "……",
      "。",
      "；",
      "、"
    ],
    "limit": 0
  },
  {
    "id": "p11-3",
    "skill": "刪節號",
    "prompt": "我、我不知道□（語意未完）",
    "answer": "……",
    "opts": [
      "……",
      "。",
      "；",
      "、"
    ],
    "limit": 0
  },
  {
    "id": "p11-4",
    "skill": "刪節號",
    "prompt": "他想了好久，還是說不出口□（語意未完）",
    "answer": "……",
    "opts": [
      "……",
      "。",
      "；",
      "、"
    ],
    "limit": 0
  },
  {
    "id": "p12-1",
    "skill": "破折號",
    "prompt": "表示語意突然轉折或補充解釋時，可使用哪個符號？",
    "answer": "──",
    "opts": [
      "──",
      "、",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p12-2",
    "skill": "破折號",
    "prompt": "這就是我最喜歡的地方□圖書館。（後面補充解釋）",
    "answer": "──",
    "opts": [
      "──",
      "、",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p12-3",
    "skill": "破折號",
    "prompt": "她終於看見了夢寐以求的東西□大海。（後面補充解釋）",
    "answer": "──",
    "opts": [
      "──",
      "、",
      "？",
      "！"
    ],
    "limit": 0
  },
  {
    "id": "p12-4",
    "skill": "破折號",
    "prompt": "他們要去的目的地是這裡□動物園。（後面補充解釋）",
    "answer": "──",
    "opts": [
      "──",
      "、",
      "？",
      "！"
    ],
    "limit": 0
  }
]);
