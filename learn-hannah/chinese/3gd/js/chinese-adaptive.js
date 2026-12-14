/* EDU-ENGINE-001 | Chinese adapter v1: deterministic assessment + bounded AI guidance */
(function(factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else window.LearnChineseAdaptive=api;})(function factory(){
  'use strict';
  const WHY={quota:'原因：AI 額度暫時用完。',key:'原因：AI 金鑰有問題（請爸爸檢查）。',not_configured:'原因：站上還沒設定 AI 金鑰。',timeout:'原因：AI 回應太慢。',model:'原因：AI 模型名稱失效。',service:'原因：AI 服務忙線中。',bad_output:'原因：AI 回的格式不對。',forbidden:'原因：這個帳號不在學堂名單裡（請爸爸確認）。',http401:'原因：登入過期了，請重新登入。',http403:'原因：這個帳號沒有使用權限（請爸爸確認）。',http429:'原因：按太快了，稍等一下。'};
  const aiWhy=w=>WHY[w]||'';
  const LEVEL=['','簡單','中級','高級'], LIMIT=50, SKILLS={sec:'課文理解',idea:'歸納大意',chars:'生字字形',ci:'圈詞詞義',poly:'一字多音',pun:'諧音',split:'拆詞',doctor:'句子醫生',make:'句型造句'};
  const clean=s=>String(s??'').replace(/\{\d\}/g,'');
  const uniq=a=>[...new Set(a)];
  const mix=(a,r=Math.random)=>{a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  const newStage=()=>({n:0,hearts:3,earned:false,current:null,pending:null,seen:{},recent:[],bias:null,examSeen:{},familySeen:{},familyRecent:[]});
  const initial=()=>({version:1,stages:{1:newStage(),2:newStage(),3:newStage()},stats:{},presentations:{},drafts:{},writing:{},reports:[],aiDaily:{date:'',n:0},coach:''});
  const choice=(id,skill,level,q,a,opts,extra={})=>({id,skill,level,t:'choice',q,opts:uniq([a,...opts.filter(x=>x!==a)]).slice(0,4),a:0,...extra});
  function pool(L){
    let out=[];
    for(const [skill,levels] of Object.entries(L.bank||{}))for(const [lv,qs] of Object.entries(levels))qs.forEach((q,i)=>{
      if(!['choice','order','match','circle','fix','zhuyin','typed'].includes(q.t))return;
      let a={...q,id:`${skill}-${lv}-${i}`,skill,level:+lv};
      if(L.term==='b'||L.researchPilot){const item=L.practiceBank?.items?.find(x=>x.id===a.id);if(item){a.practiceSource=true;const es=(item.pairedEvidence||[]).filter(x=>x.sourceId&&Number.isFinite(x.year)&&x.locator&&x.check==='paired-marked-key; original variant semantically reviewed');if(es.length&&item.parentPatternId){const seen=new Map();for(const x of es)seen.set(x.sourceId,Math.max(seen.get(x.sourceId)||0,x.year));a.pairedSource=true;a.parentPatternId=item.parentPatternId;a.familyId=item.parentPatternId;a.patternPriority=Math.min(2,[...seen.values()].reduce((n,y)=>n+.5*Math.pow(.5,Math.max(0,114-y)/4),0));a.pairedSources=es;}}}
      if(a.t==='fix'&&a.write){a.q=a.q.replace('寫出','先在紙上寫出');}
      out.push(a);
    });
    for(const c of L.chars){
      let words=c.words.map(clean), wrong=c.look.filter(x=>x!==c.c);
      out.push(choice('char-word-'+c.c,'chars',1,`選出正確的字：${words[0].replace(c.c,'＿')}（${c.zy}）`,c.c,wrong,{plain:true,big:true,hint:`想想這個字的部首：${c.rad}`,ex:`${words[0]}：${c.c}（${c.zy}）`}));
      out.push(choice('char-rad-'+c.c,'chars',1,`「${c.c}」的部首是什麼？`,c.rad,uniq(L.chars.map(x=>x.rad)).filter(x=>x!==c.rad).slice(0,3),{plain:true,ex:`部首：${c.rad}，部首外 ${c.rs} 畫。`}));
      out.push(choice('char-context-'+c.c,'chars',2,c.blank,c.c,wrong,{optsPlain:true,big:true,hint:`這個字的部首是「${c.rad}」。`,ex:`${words.join('、')}。`}));
      out.push({id:'char-strokes-'+c.c,skill:'chars',level:2,t:'typed',q:`「${c.c}」總共有幾畫？`,a:String(c.total),numeric:true,plain:true,hint:'試著在空中寫一次，一邊數筆畫。',ex:`${c.c}：${c.total} 畫。`});
      out.push({id:'char-zy-'+c.c,skill:'chars',level:3,t:'zhuyin',plain:true,q:(L.term==='b'||L.researchPilot)?`組出「${words[0]}」中「${c.c}」的注音。`:`組出「${c.c}」的注音。`,a:c.zy,hint:`想想「${words[0]}」怎麼唸。`});
      out.push({id:'char-recall-'+c.c,skill:'chars',level:3,t:'typed',plain:true,q:`填入正確國字（${c.zy}）：${words[0].replace(c.c,'＿')}`,a:c.c,hint:`部首是「${c.rad}」。`,ex:words.join('、')});
    }
    for(let i=0;i<(L.ci||[]).length;i++){
      const w=L.ci[i], other=L.ci.filter(x=>x.w!==w.w).map(x=>x.w);
      out.push(choice('ci-mean-'+i,'ci',1,`哪一個詞符合這個意思？${w.mean}`,w.w,((L.term==='b'||L.researchPilot)?other.slice(0,3):other.slice(i%8,i%8+3)),{ex:`${w.w}：${w.mean}`}));
      out.push(choice('ci-fill-'+i,'ci',2,`${w.contextOriginal?'依句意選出適合的語詞：':'依課文選出缺少的圈詞：'}${w.sent.replace('[]','＿＿')}`,w.w,((L.term==='b'||L.researchPilot)?other.slice(0,3):other.slice(i%8,i%8+3)),{ex:w.sent.replace('[]',w.w)}));
      out.push({id:'ci-dict-'+i,skill:'ci',level:3,t:'typed',q:'聽一聽，先把這個圈詞寫在紙上。',audio:w.w,a:w.w,hint:w.mean,ex:w.sent.replace('[]',w.w)});
      if(w.wrong&&w.wrong.i>=0&&w.wrong.i<w.w.length){
        out.push(recallFix(w,i));
      }
    }
    if(L.id==='l08'){
      const high=[
        ['sec','哥哥說球有近視眼，真正的用意是什麼？','用玩笑安慰小飛，讓他重新有信心',['批評小飛沒有努力','真的認為球需要眼鏡','不讓小飛再打籃球']],
        ['sec','哥哥說要把不愉快剪掉，這句話的意思是什麼？','希望小飛放下不開心的心情',['要把小飛的球衣剪掉','希望小飛把垃圾拿走','真的能用剪刀剪掉心情']],
        ['sec','哪一項最能說明小飛最後心情變好了？','他在鏡子裡看見微笑的自己',['他進理髮店時說打球輸了','哥哥圍上剪髮圍巾','哥哥拿起剪刀']],
        ['idea','哪一個選項最完整地說出課文大意？','小飛打球失敗，哥哥用幽默和自身經驗鼓勵他，讓他找回好心情',['理髮師在教小飛怎麼打籃球','小飛去理髮店學習剪頭髮','小飛打球失敗，以後就不打球了']],
        ['idea','如果好朋友比賽失敗，哪個做法最像魔髮哥哥？','聽他說心情，鼓勵他下次再努力',['責怪他讓大家輸了','要求他立刻忘掉所有事情','告訴他永遠不要再比賽']],
        ['pun','標題使用「魔髮」而不是「魔法」，主要有什麼效果？','用相近讀音連結理髮工作與讓人開心的魔法',['表示理髮師真的會施法','表示「髮」和「法」意思完全相同','表示理髮師不會寫國字']],
        ['make','哪個句子最適合使用「果然」？','我聽說這本書很有趣，讀了以後果然很好看。',['我還不知道明天會不會下雨，果然。','我果然昨天買了一本鉛筆。','我果然和桌子一起變得很大。']],
        ['make','哪個句子最能表達「機會」的意思？','這次沒有成功，下次還有機會再試一次。',['我把機會拿去削尖。','機會是我書包的顏色。','我用機會量桌子的長度。']],
        ['make','哪個句子中的「曾經」用得最適當？','我曾經跟家人一起去海邊玩。',['我曾經明年才要去海邊。','我曾經現在正在寫字。','請把曾經放進鉛筆盒。']],
        ['make','哪個句子中的「整齊」用得最適當？','大家把書本排得很整齊。',['大家把笑聲排得很整齊。','這杯水喝起來很整齊。','我肚子餓得很整齊。']]
      ];
      high.forEach(([skill,q,a,opts],i)=>out.push(choice('l08-reason-'+i,skill,3,q,a,opts,{ex:a})));
    }
    // Original curriculum items are supplementary, never relabelled as past exams.
    out=out.map(q=>({...q,origin:q.pairedSource?'source-informed-practice':'supplementary',bankKind:q.pairedSource?'source-verified-variant':'legacy'}));
    for(const pattern of L.patternBank?.patterns||[]){
      const f=pattern.frequency||{}, priority=f.denominator>0?Math.min(2.5,2.5*f.observedPapers/f.denominator):0;
      for(const sample of pattern.samples||[]){
        if(!['representative','derived'].includes(sample.kind)||sample.parentPatternId!==pattern.patternId)continue;
        out.push({...sample,id:'pattern-'+sample.sampleId,skill:pattern.skill,bankKind:sample.kind,patternPriority:priority,origin:sample.kind==='representative'?'pattern-representative':'pattern-derived'});
      }
    }

    const bank=L.examBank;
    if(bank){
      if(bank.schema!=='edu-exam-bank-v1'||bank.lesson!==L.id||!Array.isArray(bank.items)||!bank.items.length)throw Error('Invalid exam bank');
      for(const e of bank.items){
        if(!e.sources?.length||e.sources.some(s=>!bank.sources[s.source]||!s.locator)||!SKILLS[e.skill])throw Error('Invalid source mapping '+e.id);
        const meta={skill:e.skill,familyId:e.id,sources:e.sources.map(s=>({...s,school:bank.sources[s.source].school,year:bank.sources[s.source].year,url:bank.sources[s.source].url}))};
        out.push({...e.question,...meta,id:e.id,level:e.level,origin:'past-exam-adapted'});
        for(const v of e.derived||[]){
          if(v.parentId!==e.id)throw Error('Invalid derived parent '+v.id);
          out.push({...v.question,...meta,id:v.id,parentId:e.id,level:v.level,origin:'exam-derived'});
        }
      }
    }
    return out.map(q=>{
      if(q.t==='fix'&&q.write){const opts=paperOptions(L,{a:q.write,wrong:q.a});return opts.length>=2?{...q,opts,fa:0,write:undefined,big:true,plain:true}:q;}
      if(q.t==='fix')return {...q,plain:true,big:true};
      if(q.t==='choice'&&(q.skill==='chars'||q.skill==='doctor'||q.opts.every(x=>normalize(x).length===1)))return {...q,big:true,optsPlain:true};
      if(q.t==='typed'&&!q.numeric)return {...q,paperOpts:paperOptions(L,q)};
      return q;
    }).filter(q=>(q.t!=='choice'||(q.opts.length>=2&&Number.isInteger(q.a)&&q.a>=0&&q.a<q.opts.length))&&(q.t!=='typed'||q.numeric||q.paperOpts.length>=2)&&(q.t!=='fix'||!q.write));
  }
  function eligible(all,lv){return all.filter(q=>lv===1?q.level===1:lv===2?q.level<=2:q.level>=2||!all.some(x=>x.skill===q.skill&&x.level>=2));}
  function choose(all,s,stats,lv,r=Math.random){
    const candidates=eligible(all,lv);
    const skills=uniq(candidates.map(q=>q.skill));
    const unseen=skills.filter(k=>!s.seen[k]);
    let p=candidates.filter(q=>!s.recent.includes(q.id));
    if(!p.length)p=candidates;
    if(unseen.length&&p.some(q=>unseen.includes(q.skill)))p=p.filter(q=>unseen.includes(q.skill));
    else if(!unseen.length&&p.some(q=>q.parentPatternId&&!s.patternSeen?.[q.parentPatternId]))p=p.filter(q=>q.parentPatternId&&!s.patternSeen?.[q.parentPatternId]);
    // Avoid immediate repetition of equivalent exam family, while keeping required skill coverage.
    const freshFamily=p.filter(q=>!q.familyId||!(s.familyRecent||[]).includes(q.familyId));if(freshFamily.length)p=freshFamily;
    let min=Math.min(...skills.map(k=>s.seen[k]||0));
    // Prefer unread source families before supplemental items, while keeping skills balanced.
    const priority=p.filter(q=>q.familyId&&!s.examSeen?.[q.id]&&(s.seen[q.skill]||0)<=min+2);
    if(priority.length)p=priority;
    const floor=lv===3?2:1, base=Math.max(floor,Math.min(lv,s.inner||lv));
    const target=Math.max(floor,Math.min(lv,base+(s.bias?.remaining>0?(s.bias.direction==='ease'?-1:s.bias.direction==='challenge'?1:0):0)));
    const score=q=>{
      const a=stats[q.id]||{n:0,ok:0,wrong:0}, count=s.seen[q.skill]||0;
      const weak=a.n?(a.wrong||0)/a.n:0;
      const bias=s.bias?.remaining>0&&s.bias.skill===q.skill?3.5:0;
      const exam=q.familyId?(s.examSeen?.[q.id]?0.4:(s.familySeen?.[q.familyId]?4.0:6.0)):0;
      return exam+(q.patternPriority||0)*(a.n===0?1:0.35)+(a.n===0?2.5:0)+weak*3+((a.wrong||0)>0?0.2:0)+(q.level===target?2.2:0)-Math.min(7,count-min)*1.8+bias+r()*.65;
    };
    return p.map(q=>({q,score:score(q)})).sort((a,b)=>b.score-a.score)[0]?.q||null;
  }
  function next(all,state,lv,r=Math.random){
    const s=state.stages[lv];
    if(s.pending||s.earned)return null;
    if(s.current){const q=all.find(q=>q.id===s.current.id);if(q){const count=q.opts?.length||q.paperOpts?.length||q.items?.length||q.right?.length||0;const old=s.current.order;if(count>1&&(!Array.isArray(old)||old.length!==count||new Set(old).size!==count||old.some(x=>!Number.isInteger(x)||x<0||x>=count)))s.current.order=mix(Array.from({length:count},(_,i)=>i),r);return {...q,_presentation:s.current.order};}}
    const q=choose(all,s,state.stats,lv,r);if(!q)return null;
    const size=q.t==='choice'||q.t==='fix'&&q.opts?q.opts.length:q.t==='typed'&&q.paperOpts?q.paperOpts.length:q.t==='order'?q.items.length:q.t==='match'?q.right.length:0;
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
    if(q.familyId){s.examSeen ||= {};s.examSeen[q.id]=(s.examSeen[q.id]||0)+1;s.familySeen ||= {};s.familySeen[q.familyId]=(s.familySeen[q.familyId]||0)+1;s.familyRecent=[...(s.familyRecent||[]),q.familyId].slice(-2);}
    else s.familyRecent=[...(s.familyRecent||[]),null].slice(-2);
    if(q.parentPatternId){s.patternSeen ||= {};s.patternSeen[q.parentPatternId]=(s.patternSeen[q.parentPatternId]||0)+1;}
    s.current=null;s.reportStreak=0;
    const floor=lv===3?2:1;
    s.inner=s.inner||lv;
    s.correctRun=ok?(s.correctRun||0)+1:0;s.wrongRun=ok?0:(s.wrongRun||0)+1;
    if(s.wrongRun>=2){s.inner=Math.max(floor,s.inner-1);s.wrongRun=0;}
    if(s.correctRun>=3){s.inner=Math.min(lv,s.inner+1);s.correctRun=0;}
    if(ok){s.n=Math.min(LIMIT,s.n+1);if(s.n===LIMIT)s.earned=true;}
    s.pending={id:q.id,ok,forced:!ok&&s.hearts===0};return true;
  }
  function resolve(state,lv,action){
    const s=state.stages[lv];if(!s.pending)return false;
    if(s.pending.ok){if(action!=='next')return false;s.pending=null;return true;}
    if(action==='heart'&&s.hearts>0){s.hearts--;s.pending=null;return true;}
    if(action==='reset'||s.pending.forced){state.stages[lv]={...newStage(),earned:s.earned,inner:Math.max(lv===3?2:1,(s.inner||lv)-1)};return true;}
    return false;
  }
  function skillSummary(all,state){
    return Object.keys(SKILLS).map(skill=>{const qs=all.filter(q=>q.skill===skill), total=qs.reduce((t,q)=>{let a=state.stats[q.id]||{};return {n:t.n+(a.n||0),wrong:t.wrong+(a.wrong||0)};},{n:0,wrong:0});return {skill,...total};});
  }
  function expressions(L){return Object.entries(L.bank||{}).flatMap(([skill,levels])=>Object.entries(levels).flatMap(([lv,qs])=>qs.flatMap((q,i)=>q.t==='open'?[{...q,id:`${skill}-${lv}-${i}`,skill}]:[]))).concat((L.extend||[]).map((q,i)=>({id:'extend-'+i,skill:'make',q}))); }
  const normalize=s=>String(s??'').normalize('NFKC').replace(/[\u200B-\u200D\uFEFF\uFE00-\uFE0F]|[\u{E0100}-\u{E01EF}]/gu,'').trim().replace(/\s+/g,'');
  // Paper-first answer options: only source-backed lesson characters/words, no guessed answer.
  function paperOptions(L,q){
    const a=normalize(q.a);if(!a)return [];
    const chars=L.chars||[],ci=L.ci||[], c=chars.find(x=>x.c===a);
    const similar=c?.look||[];
    const wrong=Array.isArray(q.wrong)?q.wrong:[];
    const words=ci.map(x=>normalize(x.w)).filter(Boolean);
    const known=ci.find(x=>normalize(x.w)===a),variants=[];
    if(known?.wrong&&Number.isInteger(known.wrong.i)&&known.wrong.i>=0&&known.wrong.i<a.length)variants.push(a.slice(0,known.wrong.i)+known.wrong.c+a.slice(known.wrong.i+1));
    if(a.length>1)for(let j=0;j<a.length;j++){const c=chars.find(x=>x.c===a[j]);for(const x of (c?.look||[]).slice(0,2))variants.push(a.slice(0,j)+x+a.slice(j+1));}
    const distractors=a.length===1?[...wrong,...similar,...chars.map(x=>x.c)]:[...variants,...words.filter(x=>x.length===a.length),...words];
    return uniq([a,...distractors.map(normalize).filter(x=>x&&x!==a&&(a.length!==1||x.length===1))]).slice(0,4);
  }
  function recallFix(w,i){
    const at=w.wrong.i, bad=w.w.slice(0,at)+w.wrong.c+w.w.slice(at+1);
    return {id:'ci-fix-'+i,skill:'ci',level:3,t:'fix',plain:true,big:true,q:'找出這個圈詞的錯字，先在紙上改正。',tokens:[...bad].join('/'),a:[w.wrong.c],write:w.w[at],ex:w.sent.replace('[]',w.w),hint:w.mean};
  }
  const liveStates=new Map();
  function mount(ctx){
    const {L,app,head,zy,esc,renderQ,celebrate,TTS,toast,readDone,oldProgress}=ctx;
    const key='linfamily_learn_3gd_adaptive_v1_'+L.id, all=pool(L), labels={...SKILLS,...L.skillLabels};
    let state=liveStates.get(key);
    if(!state){state=initial();try{const raw=JSON.parse(localStorage.getItem(key));if(raw?.version===1)state=raw;}catch{}liveStates.set(key,state);}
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
        const r=await fetch(prefix+'/api/learn-coach',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({kind,lesson:L.id,skills:skillSummary(all,state),...extra}),signal:AbortSignal.timeout(15000)});
        const j=await r.json().catch(()=>({}));if(!r.ok||!j.ok||typeof j.message!=='string'){const e=Error('unavailable');e.why=j.why||j.error||('http'+r.status);throw e;}
        if(kind==='coach'){
          state.coach=j.message.slice(0,350);
          if(extra.stage&&eligible(all,extra.stage).some(q=>q.skill===j.skill)&&!state.stages[extra.stage].earned)state.stages[extra.stage].bias={skill:j.skill,direction:['ease','steady','challenge'].includes(j.direction)?j.direction:'steady',remaining:3};
          save();
        }
        if(target&&app.contains(target))target.textContent=j.message;
      }catch(e){if(target&&app.contains(target))target.textContent='AI 暫時無法連線，仍可正常練習。'+aiWhy(e&&e.why)+'先看題目提示，再試一次。';}
    }
    function home(){
      setHead(`三年級國語｜第${L.no}課`);
      const earned=[1,2,3].filter(n=>state.stages[n].earned).length;
      const hh=h=>'💖'.repeat(h)+'🤍'.repeat(3-h);   // 版型與數學單元首頁一致（math/js/unit-runtime.js homeView）
      app.innerHTML=`<div class="hero"><p>國小國語 ${L.term==='b'?'3 下・研究試行':L.researchPilot?'3 上・研究試行':'3 上'}</p><h2 class="zy">${zy(L.title)}</h2><p>${esc(L.author)}・三大星星・三個階段各 50 題・共 150 題</p></div>
      <div class="card"><b style="color:var(--main)">📖 先學習・${L.readingMode?'課文導讀':'課文朗讀'}</b><p style="margin:8px 0 12px">${readDone?'已讀完，可重讀。':L.readingMode?'摘要朗讀，可搭配課本。':'先讀課文，可自由跳過。'}</p><a class="btn" href="${href('read')}" style="width:100%">閱讀課文</a><p class="muted" style="margin:10px 0 0;font-size:15px">已經熟悉了？也可以直接選下方關卡。</p></div>
      <div class="card" style="text-align:center">
        <div style="font-size:40px;letter-spacing:8px;color:#e4a522" aria-label="已獲得 ${earned} 顆大星星">${stars()}</div>
        <h3 style="margin:4px 0">${earned===3?'🏆 課文全部完成！':'已獲得 '+earned+' / 3 顆大星星'}</h3>
        <p class="muted" style="margin:4px 0">三關自由選擇，不限順序；各關進度獨立保存。</p>
      </div>
      <div class="units" style="grid-template-columns:1fr">
      ${[1,2,3].map(n=>{let s=state.stages[n];return `<a class="unit ${s.earned?'done':''}" href="${href('challenge/'+n)}" aria-label="${LEVEL[n]}，${s.earned?'已完成':s.n+' / 50 題'}"><span class="ic" style="font-size:28px">${s.earned?'⭐':'☆'}</span><span class="ut"><b>${LEVEL[n]}</b><small>${s.earned?'已過關・大星星已保留':['','認讀字詞與課文內容','詞語運用與理解','句子、表達與推理'][n]+'・'+hh(s.hearts)}</small></span><span class="muted">${s.earned?'50/50':s.n+'/50'}</span></a>`;}).join('')}
      <a class="unit" href="${href('handwriting')}"><span class="ic">✍️</span><span class="ut"><b>生字書寫</b><small>描字、默寫、手寫辨識；不扣愛心</small></span></a>
      <a class="unit" href="${href('expression')}"><span class="ic">💬</span><span class="ut"><b>語文表達</b><small>造句、課文大意、延伸討論；拍照、手寫、語音；不計分</small></span></a>
      <a class="unit" href="${href('sentence')}"><span class="ic">📝</span><span class="ut"><b>造句練習</b><small>指定詞語或自選詞語・紙上拍照、手寫、語音</small></span></a>
      <a class="unit" href="${href('ciquan')}"><span class="ic">⭕</span><span class="ut"><b>圈詞練習</b><small>輸入圈詞、AI 出題、紙上寫；不計星星愛心</small></span></a></div>
      ${oldProgress?'<p class="muted">舊版紀錄保留；新版 50 題星星制另起進度。</p>':''}
      <div class="card"><b>我的學習方向</b>${skillSummary(all,state).map(x=>`<p style="margin:6px 0">${labels[x.skill]}：${x.n?`${x.n-x.wrong}/${x.n} 次答對`:'尚未練習'}</p>`).join('')}${coachBlock()}<button class="btn ghost" id="coachAsk">請 Pinky 幫我分析</button></div>`;
      $('#coachAsk').onclick=()=>ai('coach',{},$('#eduCoach'),true);
      if(state.attempts?.length){const details=document.createElement('details');details.className='card';const summary=document.createElement('summary');summary.textContent='最近客觀題作答紀錄（本機）';details.append(summary);const list=document.createElement('div');details.append(list);details.addEventListener('toggle',()=>{if(!details.open)return;list.replaceChildren();for(const x of state.attempts.slice(-12).reverse()){const p=document.createElement('p');p.textContent=new Date(x.at).toLocaleString('zh-TW')+'｜'+x.id+'｜選：'+x.selected+'｜正解：'+x.expected+'｜'+(x.ok?'答對':'需複習');list.append(p);}});app.append(details);}
      if(state.reports.length){const btn=document.createElement('button');btn.className='btn ghost';btn.textContent='匯出題目回報 ('+state.reports.length+')';btn.onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(state.reports,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=L.id+'-question-reports.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};app.append(btn);}
    }
    function report(q,lv){
      let record={version:'20261205f',lesson:L.id,stage:lv,question:{...q},time:new Date().toISOString()};
      state.reports.push(record);save();toast('題目回報已儲存在本機。');
    }
    function challenge(lv){
      if(![1,2,3].includes(lv))return home();
      setHead(`${LEVEL[lv]}闖關`);
      let s=state.stages[lv], pending=s.pending;
      if(s.earned&&!pending){
        app.innerHTML=`<div class="card celebrate"><div class="big">🌟</div><h2>${LEVEL[lv]}完成</h2><p>答對 50 題，拿到一顆大星星！</p><p>${stars()}</p><a class="btn" href="${href()}">回到第${L.no}課</a></div>`;return;
      }
      let q=pending?all.find(x=>x.id===pending.id):next(all,state,lv);
      if(!q){app.innerHTML='<p>暫時找不到題目，請回課程。</p>';return;}
      save();
      app.innerHTML=`<div class="card">${header(lv)}<p class="muted" data-question-origin="${q.origin}">${esc(labels[q.skill])}${q.familyId?`・${q.pairedSource?'原卷配對延伸練習':q.origin==='past-exam-adapted'?'考古題改編':'考古題衍生'}`:''}</p><div id="qbox"></div><div id="fb"></div><div class="row end" style="margin-top:10px"><button class="btn ghost" id="report">題目有問題</button></div></div>`;
      $('#report').onclick=()=>{if(!confirm('回報這題有問題？'))return;report(q,lv);$('#report').disabled=true;if(!s.pending&&(s.reportStreak||0)<2){s.reportStreak=(s.reportStreak||0)+1;s.recent=[...s.recent,q.id].slice(-5);s.current=null;save();challenge(lv);} };
      if(pending)return feedback(lv,q);
      const done=r=>{if(!answer(state,lv,q,!!r.ok))return;
        if(r.selected!==undefined){state.attempts ||= [];state.attempts.push({at:new Date().toISOString(),lesson:L.id,id:q.id,stage:lv,selected:String(r.selected).slice(0,100),expected:q.t==='choice'?q.opts[q.a]:q.t==='fix'?q.opts?.[q.fa]||q.a:q.a,ok:!!r.ok});state.attempts=state.attempts.slice(-60);}
        save();if(r.ok&&state.stages[lv].n%5===0)celebrate(state.stages[lv].earned);feedback(lv,q);};
      if(q.t==='typed'&&!q.numeric){
        const box=$('#qbox');box.innerHTML='<p class="q plain edu-char-question">'+esc(clean(q.q))+'</p><div id="paper-answer"></div>';
        if(q.audio){const b=document.createElement('button');b.type='button';b.className='btn ghost';b.textContent='🔊 聽圈詞';b.onclick=()=>TTS.say(q.audio,{rate:.8});box.insertBefore(b,box.lastChild);}
        LearnChineseInput.paperChoice(box.querySelector('#paper-answer'),{opts:q.paperOpts,a:0,order:q._presentation,onAnswer:(ok,selected)=>{try{window.SchoolStats?.log({k:q.familyId||q.id,ok});}catch{}done({ok,selected});}});
      }else if(q.t==='typed'){
        $('#qbox').innerHTML=`<p class="q ${q.plain?'plain':'zy'}">${zy(q.q)}</p>${q.audio?'<button class="btn ghost" id="listen">🔊 聽圈詞</button>':''}<input class="ans plain" style="width:100%;min-height:48px;font:inherit;padding:10px;border:1px solid var(--line);background:var(--card);color:var(--text);border-radius:10px" id="typed" ${q.numeric?'inputmode="numeric"':''} autocomplete="off" autocorrect="off" placeholder="確認文字後再送出"><div class="row end"><button class="btn" id="check">確認答案</button></div>`;
        if(q.audio)$('#listen').onclick=()=>TTS.say(q.audio,{rate:.8});
        $('#check').onclick=()=>{const input=$('#typed');if(!normalize(input.value))return toast('請先輸入答案。');input.readOnly=true;$('#check').disabled=true;const ok=normalize(input.value)===normalize(q.a);try{window.SchoolStats?.log({k:q.familyId||q.id,ok});}catch{}done({ok,selected:input.value});};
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
      const order=mix(L.chars.map((_,i)=>i));
      const requested=ctx.parts[2]==null?NaN:Number(ctx.parts[2]);
      const first=Number.isInteger(requested)&&requested>=0&&requested<L.chars.length?requested:null;
      if(first!==null){order.splice(order.indexOf(first),1);order.unshift(first);}
      else if(order.length>1&&L.chars[order[0]].c===state.writingLastStart){order.push(order.shift());}
      state.writingRecognition=state.writingRecognition||{};
      if(order.length){state.writingLastStart=L.chars[order[0]].c;save();}
      let idx=0,show=false,strokes=[],stroke=null,canvas,submitted=false,busy=false,result='',revision=0,controller=null;
      function draw(){
        const c=L.chars[order[idx]],total=order.length;
        const gridStyle='width:100%;max-width:320px;aspect-ratio:1;display:block;box-sizing:border-box;margin:6px auto 0;border:1px solid #8888;border-radius:6px;background:#fff';
        app.innerHTML=`<div class="card"><div class="qhead"><b>生字 ${idx+1}/${total}</b><small id="writingCount"></small></div><div id="writingProgress" role="group" aria-label="各生字練習進度" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(34px,1fr));gap:6px;margin:12px 0"></div><p class="muted" style="font-size:13px;margin:0 0 12px">🟢 辨識正確　🟠 待加強　○ 尚未確認</p><p>請寫出「${esc(c.zy)}」，${zy(c.words[0].replace(c.c,'＿'))}。</p><div id="writingGrids" style="display:grid;grid-template-columns:minmax(0,1fr);gap:12px;max-width:652px;margin:auto;align-items:start"><div style="min-width:0;text-align:center"><b>我的書寫</b><canvas id="paper" width="320" height="320" aria-label="九宮格手寫練習" style="${gridStyle};touch-action:none"></canvas></div><div id="answerPanel" hidden style="min-width:0;text-align:center"><b>正確的字</b><canvas id="answerPaper" width="320" height="320" style="${gridStyle}"></canvas><div id="answerZhuyin" class="plain" style="font-size:clamp(18px,4vw,26px);font-weight:600;margin-top:6px"></div></div></div><div class="row" style="flex-wrap:wrap;margin-top:12px"><button class="btn ghost" id="undo">復原</button><button class="btn ghost" id="clear">清除</button><button class="btn ghost" id="reveal">${show?'隱藏範字':'顯示範字'}</button></div><p id="model" class="plain"></p><p id="writingResult" role="status" class="plain" ${submitted?'':'hidden'}>${esc(result)}</p><div class="row"><button class="btn ghost" id="prev" ${idx===0?'disabled':''}>上一字</button><button class="btn" id="mark">我練習好了</button><button class="btn ghost" id="next" ${idx===total-1?'disabled':''}>下一字</button></div><p class="muted">按下完成會將筆畫送往 Google 手寫辨識；結果僅供練習參考，不評分、不扣愛心。</p></div>`;
        canvas=$('#paper');const pen=canvas.getContext('2d');
        const grid=g=>{g.clearRect(0,0,320,320);g.strokeStyle='#c5c5c5';g.lineWidth=1.2;g.setLineDash([5,5]);g.beginPath();for(const t of [320/3,640/3]){g.moveTo(t,0);g.lineTo(t,320);g.moveTo(0,t);g.lineTo(320,t);}g.stroke();g.setLineDash([]);};
        const glyph=(g,color)=>{g.font='240px "DFKai-SB","BiauKai","Kaiti TC","Noto Serif TC",serif';g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';g.fillText(c.c,160,168);};
        const redraw=()=>{grid(pen);if(show)glyph(pen,'#ddd');pen.strokeStyle='#202020';pen.fillStyle='#202020';pen.lineWidth=5;pen.lineCap='round';pen.lineJoin='round';for(const s of strokes){if(!s.length)continue;pen.beginPath();pen.moveTo(s[0][0],s[0][1]);for(const p of s.slice(1))pen.lineTo(p[0],p[1]);pen.stroke();if(s.length===1){pen.beginPath();pen.arc(s[0][0],s[0][1],2.5,0,Math.PI*2);pen.fill();}}};
        const updateAnswer=()=>{
          const visible=show||submitted, answer=$('#answerPaper');
          $('#answerPanel').hidden=!visible;
          $('#writingGrids').style.gridTemplateColumns=visible?'repeat(2,minmax(0,1fr))':'minmax(0,1fr)';
          $('#model').textContent=visible?`部首：${c.rad}　${c.total} 畫`:'寫好後，按「我練習好了」辨識並對照。';
          $('#answerZhuyin').textContent=visible?c.zy:'';
          const g=answer.getContext('2d');grid(g);
          if(visible){glyph(g,'#202020');answer.setAttribute('aria-label','正確的字：'+c.c+'，注音：'+c.zy);}
          else answer.removeAttribute('aria-label');
        };
        const updateProgress=()=>{
          const status=i=>state.writingRecognition[L.chars[i].c];
          const correct=order.filter(i=>status(i)==='ok').length;
          $('#writingCount').textContent=`已辨識正確 ${correct}/${total}・待確認 ${total-correct} 字`;
          const progress=$('#writingProgress');progress.innerHTML=order.map((i,n)=>{
            const s=status(i), color=s==='ok'?'#22824a':s==='bad'?'#c16b16':'var(--sub,#777)', bg=s==='ok'?'#22824a':s==='bad'?'#c16b16':'transparent';
            const label=s==='ok'?'辨識正確':s==='bad'?'待加強':'尚未確認';
            return `<button type="button" data-writing-index="${n}" aria-label="第 ${n+1} 字，${label}" ${n===idx?'aria-current="step"':''} style="border:1.5px solid ${color};background:${bg};color:${s?'#fff':'var(--text,#555)'};border-radius:50%;width:34px;height:34px;padding:0;font:inherit;font-size:13px;font-weight:600;justify-self:center;cursor:pointer;${n===idx?'outline:2px solid var(--main,#4678b5);outline-offset:2px':''}">${n+1}</button>`;
          }).join('');
          progress.querySelectorAll('[data-writing-index]').forEach(b=>b.onclick=()=>moveTo(+b.dataset.writingIndex));
        };
        const pos=e=>{const r=canvas.getBoundingClientRect();return [(e.clientX-r.left-canvas.clientLeft)*320/(canvas.clientWidth||r.width),(e.clientY-r.top-canvas.clientTop)*320/(canvas.clientHeight||r.height)];};
        const resetResult=(keepAnswer=false)=>{revision++;controller?.abort();controller=null;submitted=false;busy=false;result='';$('#writingResult').hidden=true;$('#writingResult').textContent='';if(!keepAnswer)updateAnswer();$('#mark').disabled=false;};
        const moveTo=n=>{if(stroke||n===idx||n<0||n>=total)return;resetResult();idx=n;show=false;strokes=[];draw();};
        canvas.onpointerdown=e=>{if(stroke||busy)return;resetResult(true);canvas.setPointerCapture(e.pointerId);stroke=[[...pos(e),Date.now()]];strokes.push(stroke);redraw();};canvas.onpointermove=e=>{if(stroke&&canvas.hasPointerCapture(e.pointerId)){stroke.push([...pos(e),Date.now()]);redraw();}};canvas.onpointerup=canvas.onpointercancel=()=>{stroke=null;};
        $('#undo').onclick=()=>{if(busy||stroke)return;resetResult();strokes.pop();redraw();};$('#clear').onclick=()=>{if(stroke)return;resetResult();strokes=[];redraw();};
        $('#reveal').onclick=()=>{if(busy||stroke)return;show=!show;draw();};
        $('#mark').disabled=busy;
        $('#mark').onclick=async()=>{
          if(busy||stroke)return;
          if(!strokes.length)return toast('先練習寫字，再記錄喔。');
          submitted=true;busy=true;result='正在辨識你的字…';
          state.writing[c.c]=true;save();
          updateAnswer();
          const target=$('#writingResult');target.hidden=false;target.textContent=result;
          $('#mark').disabled=true;
          const ticket=++revision,aborter=new AbortController();controller=aborter;
          const ink=strokes.map(s=>[s.map(p=>Math.round(p[0])),s.map(p=>Math.round(p[1])),s.map(p=>p[2])]);
          const timer=setTimeout(()=>aborter.abort(),12000);
          let candidates=null;
          try{candidates=await window.LearnHW.recognizeInk(ink,320,320,aborter.signal);}catch{}
          finally{clearTimeout(timer);}
          if(ticket!==revision||!app.contains(target))return;
          busy=false;controller=null;$('#mark').disabled=false;
          const top=Array.isArray(candidates)?candidates[0]:null;
          if(top){state.writingRecognition[c.c]=top===c.c?'ok':'bad';save();updateProgress();}
          result=candidates===null?'辨識服務暫時無法連線，請對照正確的字，或再按一次辨識。':!top?'沒有辨識出字，請再試一次。':top===c.c?`辨識結果：${top} ✓　辨識一致！`:`辨識結果：${top}　和正確的字不同，請對照後再練習。`;
          target.textContent=result;
        };
        $('#prev').onclick=()=>moveTo(idx-1);$('#next').onclick=()=>moveTo(idx+1);redraw();updateAnswer();updateProgress();
      }
      if(order.length)draw();else app.textContent='本課尚無生字資料。';
    }
    function expression(sentenceOnly=false){
      setHead(sentenceOnly?'造句練習':'語文表達');
      const qs=expressions(L).filter(q=>!sentenceOnly||q.skill==='make');
      app.innerHTML=`<p class="muted">造句時，重點是意思、用詞和句子完整。可以先在紙上寫再拍照、平板手寫或說出來。先確認辨識的文字，再請 Pinky 給建議。不扣星星或愛心。</p><div class="card"><b>自選詞語造句</b><input class="ans plain" id="sentenceWord" placeholder="輸入想練習的詞語或句型"><div id="sentenceCustom"></div></div>${qs.map((q,i)=>`<div class="card"><p class="q zy">${zy(q.q)}</p><div data-expression="${i}"></div>${q.hint?`<p class="muted zy">${zy(q.hint)}</p>`:''}<div class="row" style="flex-wrap:wrap"><button class="btn" data-ai="${i}">請 AI 給建議</button>${q.sample?`<button class="btn ghost" data-sample="${i}">參考句子</button>`:''}</div><p data-result="${i}" role="status"></p></div>`).join('')}`;
      const custom=$('#sentenceWord');custom.value=state.drafts['custom-word']||'';
      custom.oninput=()=>{state.drafts['custom-word']=custom.value;save();};
      LearnChineseInput.expression($('#sentenceCustom'),{value:state.drafts['custom-sentence']||'',onChange:v=>{state.drafts['custom-sentence']=v;save();},question:()=>('請用「'+custom.value.trim()+'」造句'),lesson:L.id,toast,onReview:async(v,target)=>{if(!custom.value.trim()){target.textContent='請先輸入想練習的詞語。';return;}await ai('expression',{question:'請用「'+custom.value.trim()+'」造句',answer:v},target,true);}});
      qs.forEach((q,i)=>LearnChineseInput.expression(app.querySelector(`[data-expression="${i}"]`),{value:state.drafts[q.id]||'',draftIndex:i,onChange:v=>{state.drafts[q.id]=v;save();},question:()=>q.q,lesson:L.id,toast}));
      app.querySelectorAll('[data-sample]').forEach(b=>b.onclick=()=>{const i=+b.dataset.sample;app.querySelector(`[data-result="${i}"]`).textContent=qs[i].sample;});
      app.querySelectorAll('[data-ai]').forEach(b=>b.onclick=async()=>{const i=+b.dataset.ai,q=qs[i],v=state.drafts[q.id]?.trim();if(!v)return toast('先輸入自己的答案。');if(v.length>500)return toast('請先把答案縮短到 500 字內。');if(!confirm('將本題與你確認的文字送給 AI 取得建議？請不要包含私人資料。'))return;b.disabled=true;try{await ai('expression',{question:q.q,reference:q.sample||'',answer:v},app.querySelector(`[data-result="${i}"]`),true);}finally{b.disabled=false;}});
    }
    const parts=ctx.parts;
    if(parts[1]==='challenge')return challenge(+parts[2]);
    if(parts[1]==='handwriting')return handwriting();
    if(parts[1]==='expression')return expression();
    if(parts[1]==='sentence')return expression(true);
    if(parts[1]==='ciquan'&&window.LearnCiquan)return window.LearnCiquan.mount(ctx);
    return home();
  }
  return {pool,eligible,initial,next,answer,resolve,skillSummary,expressions,normalize,paperOptions,recallFix,mount};
});
