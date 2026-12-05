/* EDU-ENGINE-001 | Chinese adapter v1: deterministic assessment + bounded AI guidance */
(function(factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else window.LearnChineseAdaptive=api;})(function factory(){
  'use strict';
  const LEVEL=['','簡單','中級','高級'], LIMIT=50, SKILLS={sec:'課文理解',idea:'歸納大意',chars:'生字字形',ci:'圈詞詞義',poly:'一字多音',pun:'諧音',split:'拆詞',doctor:'句子醫生',make:'句型造句'};
  const clean=s=>String(s??'').replace(/\{\d\}/g,'');
  const uniq=a=>[...new Set(a)];
  const mix=(a,r=Math.random)=>{a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  const newStage=()=>({n:0,hearts:3,earned:false,current:null,pending:null,seen:{},recent:[],bias:null});
  const initial=()=>({version:1,stages:{1:newStage(),2:newStage(),3:newStage()},stats:{},presentations:{},drafts:{},writing:{},reports:[],aiDaily:{date:'',n:0},coach:''});
  const choice=(id,skill,level,q,a,opts,extra={})=>({id,skill,level,t:'choice',q,opts:uniq([a,...opts.filter(x=>x!==a)]).slice(0,4),a:0,...extra});
  function pool(L){
    let out=[];
    for(const [skill,levels] of Object.entries(L.bank||{}))for(const [lv,qs] of Object.entries(levels))qs.forEach((q,i)=>{
      if(!['choice','order','match','circle','fix','zhuyin'].includes(q.t))return;
      let a={...q,id:`${skill}-${lv}-${i}`,skill,level:+lv};
      if(a.t==='fix'&&a.write){
        let c=L.chars.find(c=>c.c===a.write);a.opts=uniq([a.write,...a.a,...(c?.look||[])]).slice(0,4);a.fa=0;delete a.write;a.q=a.q.replace('寫出','選出');
      }
      out.push(a);
    });
    for(const c of L.chars){
      let words=c.words.map(clean), wrong=c.look.filter(x=>x!==c.c);
      out.push(choice('char-word-'+c.c,'chars',1,`選出正確的字：${words[0].replace(c.c,'＿')}（${c.zy}）`,c.c,wrong,{plain:true,big:true,hint:`想想這個字的部首：${c.rad}`,ex:`${words[0]}：${c.c}（${c.zy}）`}));
      out.push(choice('char-rad-'+c.c,'chars',1,`「${c.c}」的部首是什麼？`,c.rad,uniq(L.chars.map(x=>x.rad)).filter(x=>x!==c.rad).slice(0,3),{plain:true,ex:`部首：${c.rad}，部首外 ${c.rs} 畫。`}));
      out.push(choice('char-context-'+c.c,'chars',2,c.blank,c.c,wrong,{optsPlain:true,big:true,hint:`這個字的部首是「${c.rad}」。`,ex:`${words.join('、')}。`}));
      out.push({id:'char-strokes-'+c.c,skill:'chars',level:2,t:'typed',q:`「${c.c}」總共有幾畫？`,a:String(c.total),numeric:true,plain:true,hint:'試著在空中寫一次，一邊數筆畫。',ex:`${c.c}：${c.total} 畫。`});
      out.push({id:'char-zy-'+c.c,skill:'chars',level:3,t:'zhuyin',plain:true,q:`組出「${c.c}」的注音。`,a:c.zy,hint:`想想「${words[0]}」怎麼唸。`});
      out.push({id:'char-recall-'+c.c,skill:'chars',level:3,t:'typed',plain:true,q:`填入正確國字（${c.zy}）：${words[0].replace(c.c,'＿')}`,a:c.c,hint:`部首是「${c.rad}」。`,ex:words.join('、')});
    }
    for(let i=0;i<(L.ci||[]).length;i++){
      const w=L.ci[i], other=L.ci.filter(x=>x.w!==w.w).map(x=>x.w);
      out.push(choice('ci-mean-'+i,'ci',1,`哪一個詞符合這個意思？${w.mean}`,w.w,other.slice(i%8,i%8+3),{ex:`${w.w}：${w.mean}`}));
      out.push(choice('ci-fill-'+i,'ci',2,`選出適合的圈詞：${w.sent.replace('[]','＿＿')}`,w.w,other.slice(i%8,i%8+3),{ex:w.sent.replace('[]',w.w)}));
      out.push({id:'ci-dict-'+i,skill:'ci',level:3,t:'typed',q:'聽一聽，輸入這個圈詞（請先確認輸入的字）。',audio:w.w,a:w.w,hint:w.mean,ex:w.sent.replace('[]',w.w)});
      if(w.wrong&&w.wrong.i>=0&&w.wrong.i<w.w.length){
        const bad=w.w.slice(0,w.wrong.i)+w.wrong.c+w.w.slice(w.wrong.i+1);
        out.push({id:'ci-fix-'+i,skill:'ci',level:3,t:'typed',q:`改正這個圈詞的錯字：${bad}。請輸入完整詞語。`,a:w.w,hint:w.mean,ex:w.sent.replace('[]',w.w)});
      }
    }
    return out.filter(q=>q.t!=='choice'||(q.opts.length>=2&&Number.isInteger(q.a)&&q.a>=0&&q.a<q.opts.length));
  }
  function eligible(all,lv){return all.filter(q=>lv===1?q.level===1:lv===2?q.level<=2:q.level>=2||!all.some(x=>x.skill===q.skill&&x.level>=2));}
  function choose(all,s,stats,lv,r=Math.random){
    const candidates=eligible(all,lv);
    const skills=uniq(candidates.map(q=>q.skill));
    const unseen=skills.filter(k=>!s.seen[k]);
    let p=candidates.filter(q=>!s.recent.includes(q.id));
    if(!p.length)p=candidates;
    if(unseen.length&&p.some(q=>unseen.includes(q.skill)))p=p.filter(q=>unseen.includes(q.skill));
    let min=Math.min(...skills.map(k=>s.seen[k]||0));
    const score=q=>{
      const a=stats[q.id]||{n:0,ok:0,wrong:0}, count=s.seen[q.skill]||0;
      const weak=a.n?(a.wrong||0)/a.n:0;
      const bias=s.bias?.remaining>0&&s.bias.skill===q.skill?2.1:0;
      return (a.n===0?2.5:0)+weak*3+(a.wrong||0>0?0.2:0)+(q.level===lv?1.5:0)-Math.min(7,count-min)*1.8+bias+r()*.65;
    };
    return p.map(q=>({q,score:score(q)})).sort((a,b)=>b.score-a.score)[0]?.q||null;
  }
  function next(all,state,lv,r=Math.random){
    const s=state.stages[lv];
    if(s.pending||s.earned)return null;
    if(s.current){const q=all.find(q=>q.id===s.current.id);if(q)return {...q,_presentation:s.current.order};}
    const q=choose(all,s,state.stats,lv,r);if(!q)return null;
    const size=q.t==='choice'||q.t==='fix'&&q.opts?q.opts.length:q.t==='order'?q.items.length:q.t==='match'?q.right.length:0;
    let order=null;
    if(size>1){
      order=mix(Array.from({length:size},(_,i)=>i),r);
      const prev=state.presentations[q.id];
      if(prev&&prev.join()===order.join()||!prev&&q.t==='order'&&order.every((v,i)=>v===i))order.push(order.shift());
      state.presentations[q.id]=order.slice();
    }
    s.current={id:q.id,order};if(s.bias?.remaining>0)s.bias.remaining--;
    return {...q,_presentation:order};
  }
  function answer(state,lv,q,ok){
    const s=state.stages[lv];if(!s.current||s.current.id!==q.id||s.pending||s.earned)return false;
    const a=state.stats[q.id]||(state.stats[q.id]={n:0,ok:0,wrong:0});a.n++;if(ok)a.ok++;else a.wrong++;
    s.seen[q.skill]=(s.seen[q.skill]||0)+1;s.recent=[...s.recent,q.id].slice(-5);
    s.current=null;
    if(ok){s.n=Math.min(LIMIT,s.n+1);if(s.n===LIMIT)s.earned=true;}
    s.pending={id:q.id,ok,forced:!ok&&s.hearts===0};return true;
  }
  function resolve(state,lv,action){
    const s=state.stages[lv];if(!s.pending)return false;
    if(s.pending.ok){if(action!=='next')return false;s.pending=null;return true;}
    if(action==='heart'&&s.hearts>0){s.hearts--;s.pending=null;return true;}
    if(action==='reset'||s.pending.forced){state.stages[lv]={...newStage(),earned:s.earned};return true;}
    return false;
  }
  function skillSummary(all,state){
    return Object.keys(SKILLS).map(skill=>{const qs=all.filter(q=>q.skill===skill), total=qs.reduce((t,q)=>{let a=state.stats[q.id]||{};return {n:t.n+(a.n||0),wrong:t.wrong+(a.wrong||0)};},{n:0,wrong:0});return {skill,...total};});
  }
  function expressions(L){return Object.entries(L.bank||{}).flatMap(([skill,levels])=>Object.entries(levels).flatMap(([lv,qs])=>qs.flatMap((q,i)=>q.t==='open'?[{...q,id:`${skill}-${lv}-${i}`,skill}]:[]))).concat((L.extend||[]).map((q,i)=>({id:'extend-'+i,skill:'make',q}))); }
  const normalize=s=>String(s??'').normalize('NFKC').trim().replace(/\s+/g,'');
  function mount(ctx){
    const {L,app,head,zy,esc,renderQ,celebrate,TTS,toast,readDone,oldProgress}=ctx;
    const key='linfamily_learn_3gd_adaptive_v1_'+L.id, all=pool(L);
    let state=initial();
    try{const raw=JSON.parse(localStorage.getItem(key));if(raw?.version===1)state=raw;}catch{}
    const $=s=>app.querySelector(s), save=()=>{try{localStorage.setItem(key,JSON.stringify(state));}catch{toast('本機儲存失敗，請先不要關閉頁面。');}};
    const href=(page='')=>`#/${L.id}${page?'/'+page:''}`, go=p=>{location.hash=href(p);}, stars=()=>[1,2,3].map(n=>state.stages[n].earned?'⭐':'☆').join(' ');
    const setHead=t=>{head(t,true);document.querySelector('#setBtn').hidden=true;};
    const header=(lv)=>`<div class="qhead"><strong>${LEVEL[lv]}｜${stars()}</strong><span aria-label="剩餘愛心 ${state.stages[lv].hearts} 顆">${'❤️'.repeat(state.stages[lv].hearts)}${'♡'.repeat(3-state.stages[lv].hearts)}</span></div><div class="progress" role="progressbar" aria-valuenow="${state.stages[lv].n}" aria-valuemax="50"><i style="width:${state.stages[lv].n*2}%"></i></div><div class="row"><small>答對 ${state.stages[lv].n}/50</small><span class="spacer"></span><a href="${href()}">切換難度</a></div>`;
    const coachBlock=()=>`<div id="eduCoach" class="fb hint" style="margin-top:12px">${state.coach?`<p>${esc(state.coach)}</p>`:'<p>我會根據你的練習情形，幫你找下一個適合的學習方向。</p>'}<small>AI 建議不改變分數或愛心。</small></div>`;
    async function ai(kind,extra={},target=null,manual=false){
      const date=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'});
      if(state.aiDaily.date!==date)state.aiDaily={date,n:0};
      if(state.aiDaily.n>=12){if(target)target.textContent='今天 AI 指引額度已用完，可以繼續練習。';return;}
      const user=window.firebase?.auth().currentUser;
      if(!user){if(target)target.textContent='AI 指引需要登入。';return;}
      state.aiDaily.n++;save();
      if(target)target.textContent='Pinky 正在想適合你的提示…';
      try{
        const token=await user.getIdToken(), prefix=/^\/lf(\/|$)/.test(location.pathname)?'/lf':'';
        const r=await fetch(prefix+'/api/learn-coach',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({kind,skills:skillSummary(all,state),...extra}),signal:AbortSignal.timeout(15000)});
        const j=await r.json();if(!r.ok||!j.ok||typeof j.message!=='string')throw Error('unavailable');
        if(!app.contains(target)&&target)return; // stale view must not overwrite another view
        if(kind==='coach'){
          const latest=JSON.parse(localStorage.getItem(key)||'null');
          if(latest?.version===1)state=latest;
          state.coach=j.message.slice(0,350);
          if(extra.stage&&Object.hasOwn(SKILLS,j.skill)&&!state.stages[extra.stage].earned)state.stages[extra.stage].bias={skill:j.skill,remaining:3};
          save();
        }
        if(target)target.textContent=j.message;
      }catch{if(target)target.textContent='AI 暫時無法連線，仍可正常練習。先看題目提示，再試一次。';}
    }
    function home(){
      setHead(`第${L.no}課`);
      const earned=[1,2,3].filter(n=>state.stages[n].earned).length;
      app.innerHTML=`<div class="hero"><p>第${L.no}課</p><h2 class="zy">${zy(L.title)}</h2><p>${esc(L.author)}</p><div style="font-size:32px;letter-spacing:.25em" aria-label="${earned} 顆星">${stars()}</div><p>${earned===3?'知識闖關完成！仍可練習書寫與語文表達。':'知識闖關・三個難度自由選擇'}</p></div>
      <div class="units"><a class="unit" href="${href('read')}"><span class="ic">📖</span><span><b>課文朗讀</b><small>${readDone?'已讀完，可重讀':'先讀課文，可自由跳過'}</small></span></a>
      ${[1,2,3].map(n=>{let s=state.stages[n];return `<a class="unit ${s.earned?'done':''}" href="${href('challenge/'+n)}"><span class="ic">${s.earned?'⭐':['','🌱','🚀','🏆'][n]}</span><span><b>${LEVEL[n]}闖關</b><small>${s.n}/50・${'❤️'.repeat(s.hearts)}${'♡'.repeat(3-s.hearts)}</small></span></a>`;}).join('')}
      <a class="unit" href="${href('handwriting')}"><span class="ic">✍️</span><span><b>生字書寫</b><small>描字、默寫、自我對照；不扣愛心</small></span></a>
      <a class="unit" href="${href('expression')}"><span class="ic">💬</span><span><b>語文表達</b><small>造句、課文大意、延伸討論；AI 引導不計分</small></span></a></div>
      ${oldProgress?'<p class="muted">舊版紀錄保留；新版 50 題星星制另起進度。</p>':''}
      <div class="card"><b>我的學習方向</b>${skillSummary(all,state).map(x=>`<p style="margin:6px 0">${SKILLS[x.skill]}：${x.n?`${x.n-x.wrong}/${x.n} 次答對`:'尚未練習'}</p>`).join('')}${coachBlock()}<button class="btn ghost" id="coachAsk">請 Pinky 幫我分析</button></div>`;
      $('#coachAsk').onclick=()=>ai('coach',{},$('#eduCoach'),true);
    }
    function report(q,lv){
      let record={version:'20261205a',lesson:L.id,stage:lv,question:{...q},time:new Date().toISOString()};
      state.reports.push(record);save();toast('題目回報已儲存在本機。');
    }
    function challenge(lv){
      if(![1,2,3].includes(lv))return home();
      setHead(`${LEVEL[lv]}闖關`);
      let s=state.stages[lv], pending=s.pending;
      if(s.earned&&!pending){
        app.innerHTML=`<div class="card celebrate"><div class="big">🌟</div><h2>${LEVEL[lv]}完成</h2><p>答對 50 題，拿到一顆大星星！</p><p>${stars()}</p><a class="btn" href="${href()}">回到第八課</a></div>`;return;
      }
      let q=pending?all.find(x=>x.id===pending.id):next(all,state,lv);
      if(!q){app.innerHTML='<p>暫時找不到題目，請回課程。</p>';return;}
      save();
      app.innerHTML=`<div class="card">${header(lv)}<p class="muted">${esc(SKILLS[q.skill])}</p><div id="qbox"></div><div id="fb"></div><div class="row end" style="margin-top:10px"><button class="btn ghost" id="report">題目有問題</button></div></div>`;
      $('#report').onclick=()=>{report(q,lv);$('#report').disabled=true;};
      if(pending)return feedback(lv,q);
      const done=r=>{if(!answer(state,lv,q,!!r.ok))return;save();if(r.ok&&state.stages[lv].n%5===0)celebrate(state.stages[lv].earned);feedback(lv,q);};
      if(q.t==='typed'){
        $('#qbox').innerHTML=`<p class="q ${q.plain?'plain':'zy'}">${zy(q.q)}</p>${q.audio?'<button class="btn ghost" id="listen">🔊 聽圈詞</button>':''}<input class="ans plain" id="typed" ${q.numeric?'inputmode="numeric"':''} autocomplete="off" autocorrect="off" placeholder="確認文字後再送出"><div class="row end"><button class="btn" id="check">確認答案</button></div>`;
        if(q.audio)$('#listen').onclick=()=>TTS.say(q.audio,{rate:.8});
        $('#check').onclick=()=>{const input=$('#typed');if(!normalize(input.value))return toast('請先輸入答案。');input.readOnly=true;$('#check').disabled=true;done({ok:normalize(input.value)===normalize(q.a)});};
      }else renderQ(L,{...q,_singleAttempt:true},$('#qbox'),done);
    }
    function solution(q){
      if(q.ex)return q.ex;
      if(q.t==='choice')return q.opts[q.a];
      if(q.t==='order')return q.items.join(' → ');
      if(q.t==='match')return q.left.map((x,i)=>x+' → '+q.right[i]).join('；');
      if(q.t==='fix')return (q.a||[]).join('、')+(q.opts?' → '+q.opts[q.fa]:'');
      return Array.isArray(q.a)?q.a.join('、'):q.a||'';
    }
    function feedback(lv,q){
      const s=state.stages[lv], p=s.pending, fb=$('#fb');if(!p)return;
      const controls=p.ok?`<button class="btn" id="advance">${s.earned?'領取大星星':'下一題 ›'}</button>`:p.forced?'<button class="btn" id="reset">重新開始本關</button>':`<button class="btn" id="heart">使用一顆愛心，保留進度</button><button class="btn ghost" id="reset">不使用，重新開始</button>`;
      fb.innerHTML=`<div class="fb ${p.ok?'ok':'bad'}"><b>${p.ok?'答對了！':'我們一起看看'}</b><p class="zy">${zy(q.q)}</p><p class="zy">${zy(solution(q))}</p>${!p.ok&&q.hint?`<p class="zy">${zy(q.hint)}</p>`:''}${!p.ok?`<p>${p.forced?'愛心已用完，這一關需要重新開始。':'你可以用愛心保留目前的答對題數。'}</p>`:''}</div><div class="row" style="flex-wrap:wrap;margin-top:12px">${controls}</div><p id="aiHint" class="muted" role="status"></p><button class="btn ghost" id="askHint">AI 學習指引</button>`;
      const act=a=>{if(resolve(state,lv,a)){save();challenge(lv);}};
      if($('#advance'))$('#advance').onclick=()=>act('next');if($('#heart'))$('#heart').onclick=()=>act('heart');if($('#reset'))$('#reset').onclick=()=>act('reset');
      const ask=()=>{ $('#askHint').disabled=true;ai('coach',{stage:lv,topic:q.skill,correct:p.ok},$('#aiHint'),true);};
      $('#askHint').onclick=ask;
      if(p.ok&&s.n>0&&s.n%10===0&&!s.earned&&s.lastAi!==s.n){s.lastAi=s.n;save();ask();}
      fb.scrollIntoView({block:'nearest',behavior:'smooth'});
    }
    function handwriting(){
      setHead('生字書寫');
      let idx=0, show=false, strokes=[], stroke=null, canvas;
      function draw(){
        const c=L.chars[idx], count=Object.keys(state.writing).length;
        app.innerHTML=`<div class="card"><div class="qhead"><b>生字 ${idx+1}/${L.chars.length}</b><small>已練習 ${count}/${L.chars.length}</small></div><p>請寫出「${esc(c.zy)}」，${zy(c.words[0].replace(c.c,'＿'))}。</p><canvas id="paper" width="320" height="320" aria-label="手寫練習格" style="width:min(100%,320px);aspect-ratio:1;display:block;margin:auto;border:1px solid #8888;border-radius:8px;touch-action:none;background:#fff"></canvas><div class="row" style="flex-wrap:wrap;margin-top:12px"><button class="btn ghost" id="undo">復原</button><button class="btn ghost" id="clear">清除</button><button class="btn ghost" id="reveal">${show?'隱藏範字':'顯示範字'}</button></div><p id="model" class="plain">${show?`範字：${esc(c.c)}　部首：${esc(c.rad)}　${c.total} 畫`:'完成後自行對照範字，或請家長看看。'}</p><div class="row"><button class="btn ghost" id="prev" ${idx===0?'disabled':''}>上一字</button><button class="btn" id="mark">我練習好了</button><button class="btn ghost" id="next" ${idx===L.chars.length-1?'disabled':''}>下一字</button></div><p class="muted">不使用自動手寫辨識，不評分、不扣愛心。</p></div>`;
        canvas=$('#paper');const pen=canvas.getContext('2d');
        const redraw=()=>{pen.clearRect(0,0,320,320);pen.strokeStyle='#ddd';pen.lineWidth=1;pen.setLineDash([5,5]);pen.beginPath();pen.moveTo(160,0);pen.lineTo(160,320);pen.moveTo(0,160);pen.lineTo(320,160);pen.stroke();pen.setLineDash([]);if(show){pen.font='240px serif';pen.fillStyle='#ddd';pen.textAlign='center';pen.textBaseline='middle';pen.fillText(c.c,160,168);}pen.strokeStyle='#202020';pen.fillStyle='#202020';pen.lineWidth=5;pen.lineCap='round';pen.lineJoin='round';for(const s of strokes){if(!s.length)continue;pen.beginPath();pen.moveTo(...s[0]);for(const p of s.slice(1))pen.lineTo(...p);pen.stroke();if(s.length===1){pen.beginPath();pen.arc(...s[0],2.5,0,Math.PI*2);pen.fill();}}};
        const pos=e=>{const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*320/r.width,(e.clientY-r.top)*320/r.height];};
        canvas.onpointerdown=e=>{if(stroke)return;canvas.setPointerCapture(e.pointerId);stroke=[pos(e)];strokes.push(stroke);redraw();};canvas.onpointermove=e=>{if(stroke&&canvas.hasPointerCapture(e.pointerId)){stroke.push(pos(e));redraw();}};canvas.onpointerup=canvas.onpointercancel=()=>{stroke=null;};
        $('#undo').onclick=()=>{strokes.pop();redraw();};$('#clear').onclick=()=>{strokes=[];redraw();};
        $('#reveal').onclick=()=>{show=!show;draw();};
        $('#mark').onclick=()=>{if(!strokes.length)return toast('先練習寫字，再記錄喔。');state.writing[c.c]=true;save();toast('練習已記錄，不代表系統判定正確。');draw();};
        const move=n=>{idx+=n;show=false;strokes=[];draw();};$('#prev').onclick=()=>move(-1);$('#next').onclick=()=>move(1);redraw();
      }
      draw();
    }
    function expression(){
      setHead('語文表達');
      const qs=expressions(L);
      app.innerHTML=`<p class="muted">用平板內建手寫輸入法或鍵盤輸入。先確認文字，再請 AI 給建議；不影響闖關。</p>${qs.map((q,i)=>`<div class="card"><p class="q zy">${zy(q.q)}</p><textarea class="ans" data-draft="${i}" placeholder="寫下你的想法…">${esc(state.drafts[q.id]||'')}</textarea>${q.hint?`<p class="muted zy">${zy(q.hint)}</p>`:''}<div class="row" style="flex-wrap:wrap"><button class="btn" data-ai="${i}">請 AI 給建議</button>${q.sample?`<button class="btn ghost" data-sample="${i}">參考句子</button>`:''}</div><p data-result="${i}" role="status"></p><small>只在點 AI 時傳送本題與已確認文字；請勿輸入姓名、地址或其他私人資料。</small></div>`).join('')}`;
      app.querySelectorAll('[data-draft]').forEach(t=>t.oninput=()=>{state.drafts[qs[+t.dataset.draft].id]=t.value;save();});
      app.querySelectorAll('[data-sample]').forEach(b=>b.onclick=()=>{const i=+b.dataset.sample;app.querySelector(`[data-result="${i}"]`).textContent=qs[i].sample;});
      app.querySelectorAll('[data-ai]').forEach(b=>b.onclick=async()=>{const i=+b.dataset.ai,q=qs[i],v=state.drafts[q.id]?.trim();if(!v)return toast('先輸入自己的答案。');if(v.length>500)return toast('請先把答案縮短到 500 字內。');if(!confirm('將本題與你確認的文字送給 AI 取得建議？請不要包含私人資料。'))return;b.disabled=true;await ai('expression',{question:q.q,reference:q.sample||'',answer:v},app.querySelector(`[data-result="${i}"]`),true);b.disabled=false;});
    }
    const parts=ctx.parts;
    if(parts[1]==='challenge')return challenge(+parts[2]);
    if(parts[1]==='handwriting')return handwriting();
    if(parts[1]==='expression')return expression();
    return home();
  }
  return {pool,eligible,initial,next,answer,resolve,skillSummary,expressions,normalize,mount};
});
