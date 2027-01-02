import {setMeasurementValues, timeNow} from './measurements.js?v=1';
import {coachTurn,emergency,safety} from './coach.js?v=3';
import {examples,estimate} from './food.js?v=3';
import {activityPaused,pauseForReading,totals,today,history,fmt,parseProfile,caution} from './model.js?v=4';
import {icon} from './icons.js?v=3';
import {$,esc,action,tip} from './dashboard.js?v=5';
import {mini,notice,primary,mealDetails,fieldList} from './details.js?v=5';
import {listen,coachAI} from './input.js?v=3';
import {CONSENT,aiContext} from './workspace.js?v=3';

const suggestions={
  meal:examples,ask:['超商晚餐怎麼選？','今天還剩多少？','雞排加披薩可以嗎？','幫我排運動課表'],
  values:['體重 86.2，目標 80','身高 175，年齡 38','LDL 110，空腹血糖 95','熱量 2000，飽和脂肪 15，添加糖 25，碳水 250'],
  coach:['只想散步','只做伏地挺身，沒有器材','有一對啞鈴']
};
const intro={
  meal:'這餐吃了什麼？拍照最快，也可以直接說或打字描述份量，先看估算再決定是否記錄。',
  ask:'今天想聊什麼？我會看你的飲食、運動和健檢紀錄來回答，也可以幫你記餐點或排今天的運動。',
  values:'想更新哪項數值？每次可以只記一項，照平常說話的方式輸入就好。請填自己的資料，範例數字不代表建議值。'
};
const titles={meal:'記錄飲食',ask:'AI 健康顧問',coach:'運動教練',values:'更新健康檔案'};
const hints={meal:'例如：排骨便當，飯吃一半',ask:'問問外食或運動…',coach:'告訴教練你的想法…',values:'例如：體重 86.2，目標 80'};
function localAdvice(text,day,p) {
  const t=totals(day);
  if (/超商|便利商店|7-?11|全家|晚餐|午餐|早餐|下一餐|外食/.test(text))
    return '可以選烤地瓜、茶葉蛋和一盒生菜，再搭無糖茶。想吃熱食也可以選清湯麵，配燙青菜和豆腐。'+tip(day,p);
  if (/披薩|雞排|油炸|炸雞|比薩/.test(text))return '炸雞排和起司披薩的飽和脂肪通常較多。可先挑最想吃的一樣，配蔬菜和無糖飲品，另一樣留到下次。這次詢問沒有入帳。';
  if (/剩|還有|熱量|吃了|攝取|額度|進度|回顧|今天|統計/.test(text))
    return `這天記了 ${day.meals?.length||0} 餐，約 ${fmt(t.kcal)} kcal。${p.kcal?(t.kcal>p.kcal?'已超出參考量 '+fmt(t.kcal-p.kcal):'距離參考量還有 '+fmt(p.kcal-t.kcal))+' kcal。':''}${tip(day,p)}`;
  if (/豆漿|植物蛋白|膽固醇|纖維|組合飲食/.test(text))return '可以從容易買到的食物開始，例如用無糖豆漿沖燕麥。記下不同食物種類就好，沒有哪一餐能保證改變檢驗結果。';
  if (/糖|飲料|珍奶/.test(text))return '可以從小杯或無糖飲品開始。包裝上的「糖」可能包含天然糖分，不能直接當成添加糖。';
  return '';
}
export function conversation(ctx) {
  const {app,show,commit,close,toast}=ctx;
  let kind,pending,editing,state,abort,stop,active=false,talk=[];
  const clean=()=>{active=false;abort?.abort();stop?.();stop=null;abort=null;pending=null;editing=null;state=null;talk=[];};
  function endScroll(){const el=$('flow'); if(el)el.scrollTop=el.scrollHeight;}
  function say(text='',extra='',mine=false){
    $('messages').insertAdjacentHTML('beforeend',`<div class="${mine?'mine':'answer'}">${text?`<p>${esc(text)}</p>`:''}${extra}</div>`);
    endScroll();
  }
  function promptOptions(items) {
    return `<div class="choices">${items.map(s=>`<button class="choice" data-act="example">${esc(s)}</button>`).join('')}</div>`;
  }
  function clearPending() {
    pending=null;
    $('messages')?.querySelectorAll('.decision').forEach(item=>item.remove());
  }
  function decide(label,draft,body,button) {
    clearPending();pending=draft;
    say(label,`<div class="decision">${body}<div class="inline">${button}${action('retry','修改')}</div></div>`);
  }
  function begin(mode,id) {
    clean();active=true;kind=mode;
    const day=app.data.days[app.date]||{};
    editing=day.meals?.find(m=>m.id===id);
    state={...app.data.coach};
    const attach=mode==='meal'&&!editing;
    const description=mode==='values'?'血糖與血脂用 mg/dL，糖化血色素用 %。':mode==='coach'?'使用本機規則排課。':'AI 使用 Google Gemini，記錄前都會先給你確認。';
    show(editing?'修改飲食':titles[mode],`<p class="meta">${app.date} · ${app.mode==='demo'?'示範模式 · ':''}${description}</p><div id="messages" aria-live="polite"></div>`,
      `<div class="composer"><div id="micInfo"></div><div class="entry">
      ${attach?mini('pl-camera','camera','拍照')+mini('pl-album','image','從相簿選照片'):''}
      <textarea id="text" rows="2" maxlength="500" aria-label="輸入訊息" placeholder="${hints[mode]}"></textarea>
      ${mini('mic','mic','語音輸入')}${mini('send','arrow-right','送出')}</div></div>`,true);
    const adjust=state.cleared&&kind==='coach';
    const items=adjust?['今天太累了，幫我減量','我買了一對 5 公斤啞鈴','重來']:suggestions[mode];
    const extra=mode==='meal'?'<details><summary>找不到餐點？用營養標示輸入</summary><p>輸入整份合計，例如「雞肉飯 500 kcal 飽和脂肪 3 g 添加糖 2 g 碳水 60 g」。不知道添加糖可略去。</p></details>':
      mode==='values'?'<details><summary>可更新的欄位與單位</summary><p>體重、目標體重（kg）、身高、腰圍（cm）、年齡、性別、LDL、HDL、總膽固醇、三酸甘油脂、空腹血糖、餐後兩小時血糖（mg/dL）、HbA1c（%）。每日參考量可寫熱量（kcal）、飽和脂肪、添加糖、碳水（g）。</p></details>':'';
    say(kind==='coach'?coachTurn(state,'').message:intro[mode],promptOptions(items)+extra);
    if(editing) $('text').value=editing.query||editing.name;
    $('text').oninput=()=>{if(pending)clearPending();};
    $('text').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('sheet').querySelector('[data-act="send"]').click();}};
    if(matchMedia('(pointer:fine)').matches)$('text').focus();
    $('flow').scrollTop=0;
  }
  function mealDraft(m,text) {
    const partial=m.warning||'估算有誤差，請核對品項與份量。';
    decide(m.name,{meal:m,text},`<p>${esc(m.items?.join('、')||'')}</p>${mealDetails(m)}<small>${esc(m.source)} · ${esc(partial)}</small>`,primary('accept',editing?'確認修改':'確認記錄'));
  }
  async function send(text) {
    if (!text) return toast('請輸入內容。');
    clearPending();stopVoice();$('text').value='';
    say(text,'',true);
    if (kind==='values') {
      const {error,choices,patch}=parseProfile(text);
      // Plain sentences are read locally. Anything else goes to the AI, and the user still confirms.
      if(error) {
        const alert=safety(text);
        if(alert===emergency)return say(alert);
        if(choices)return say(error,promptOptions(choices));
        return toAI(text,alert||error);
      }
      decide('請確認數值與單位',{patch,text},fieldList(patch)+notice(caution(patch)||'只更新列出的項目；體重會新增量測紀錄，其他同欄位取代舊值。'),primary('accept','確認更新'));
      return;
    }
    if (kind==='coach') {
      if(pauseForReading(app.data.days[app.date]?.values))return say(caution(app.data.days[app.date].values));
      const turn=coachTurn(state,text);
      state=turn.state;
      if(state.paused) await commit(data=>{data.coach=state;});
      if(!active)return;
      if(turn.plan) {
        const list=turn.plan.map(m=>`<p>${esc(m.name)} · ${esc(m.detail)}</p>`).join('');
        decide(turn.message,{plan:turn.plan,text},list+'<small>套用後取代未完成項目，已完成的打卡會保留。</small>',primary('accept','套用課表'));
      } else say(turn.message);
      return;
    }
    const warning=safety(text);
    if(warning&&kind==='ask'&&app.date===today()&&coachTurn(app.data.coach,text).state.paused){
      await commit(data=>{data.coach={...data.coach,paused:true,cleared:false};});
      if(!active)return;
    }
    if(warning===emergency||warning&&!app.data.consent)return say(warning);
    if (kind==='meal') {
      const m=estimate(text);
      if (m) return mealDraft(m,text);
      const advice=localAdvice(text,app.data.days[app.date]||{},history(app.data,app.date).profile);
      const asking=/[？?嗎]|可以|打算|等一下|想吃/.test(text);
      return toAI(text,warning||(asking?advice||'我先不記帳。':'內建食物資料估不出這句話。也可以改用常見品名，或輸入整份營養標示。'));
    }
    if(app.data.consent)return toAI(text,warning||localAdvice(text,app.data.days[app.date]||{},history(app.data,app.date).profile));
    if(/課表|運動|減量|伏地|啞鈴|散步|教練/.test(text)) {
      if(app.date!==today())return say('請先回到今天再調整課表。',action('home','回到今天'));
      if(pauseForReading(app.data.days[app.date]?.values))return say(caution(app.data.days[app.date].values));
      begin('coach');if(!/排.*課表|找.*教練/.test(text))await send(text);
      return;
    }
    const result=localAdvice(text,app.data.days[app.date]||{},history(app.data,app.date).profile);
    return toAI(text,result||'這題需要 AI 判斷。');
  }
  // `offline` is the local answer: shown beside the one-time consent, or when the AI cannot be reached.
  async function toAI(text,offline) {
    if(!app.data.consent)return decide(offline,{text,remote:true},notice(CONSENT),primary('remote','同意並詢問 AI'));
    const job=abort=new AbortController(),timer=setTimeout(()=>job.abort(),65000),mode=kind;
    say('','<p class="wait" role="status">AI 正在看你的紀錄…</p>');
    const wait=$('messages').lastElementChild,date=app.date;
    try {
      const {board,...context}=aiContext(app.data,date,'diet');
      context.goals={飲食:context.goals,運動:aiContext(app.data,date,'move').goals};
      const r=await coachAI({kind:'assist',mode,text,history:talk.slice(-8),context},job.signal);
      if(!active||abort!==job)return;
      wait.remove();
      talk.push({from:'user',text},{from:'ai',text:r.message});
      say(r.message);
      draftFrom(r,text);
    } catch(e) {
      if(!active||abort!==job)return;
      wait.remove();
      if(offline)say(offline);
      $('text').value=text;
      toast(e.name==='AbortError'?'AI 等候過久，請稍後再試。':e.message);
    } finally {clearTimeout(timer);}
  }
  function draftFrom({meal,values,plan},text) {
    const move=!editing&&plan&&app.date===today()&&!activityPaused(app.data,app.date)&&!pauseForReading(values||{});
    const draft={text,...(meal&&{meal:{...meal,tags:[],items:[],source:'AI 粗估'}}),...(!editing&&values&&{patch:values}),
      ...(move&&{plan:plan.map(p=>({id:'ai-'+crypto.randomUUID().slice(0,8),name:p.name,detail:p.detail,done:false}))})};
    if(!draft.meal&&!draft.patch&&!draft.plan)return;
    decide('確認後才會記錄',draft,(draft.meal?`<b>${esc(meal.name)}</b>${mealDetails(meal)}<small>AI 粗估，請核對品項與份量。</small>`:'')+
      (draft.patch?fieldList(values)+notice(caution(values)||'只更新列出的項目；體重會新增量測紀錄，其他同欄位取代舊值。'):'')+
      (draft.plan?draft.plan.map(p=>`<p>${esc(p.name)} · ${esc(p.detail)}</p>`).join('')+'<small>套用後取代未完成項目，已完成的打卡會保留。</small>':''),
      primary('accept',editing?'確認修改':'確認記錄'));
  }
  async function accept(){
    const draft=pending;
    if(!draft||draft.remote||!draft.meal&&!draft.plan&&!draft.patch)return;
    const {meal,plan,patch,text}=draft;
    if(plan&&pauseForReading(app.data.days[app.date]?.values))return toast(caution(app.data.days[app.date].values));
    const id=editing?.id||crypto.randomUUID();
    const time=editing?.time||new Date().toLocaleTimeString('zh-TW',{timeZone:'Asia/Taipei',hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
    await commit((data,day)=>{
      if(meal){
        const item={...meal,id,time,query:text,...(editing?.thumb?{thumb:editing.thumb}:{})};
        day.meals=editing?day.meals.map(m=>m.id===id?item:m):[...(day.meals||[]),item];
      }
      if(plan) {
        const done=(day.plan||[]).filter(m=>m.done);
        day.plan=[...done,...plan.filter(m=>!done.some(d=>d.id===m.id))];
        if(kind==='coach')data.coach=state;
      }
      if(patch) setMeasurementValues(day, patch, data.measurements, app.date === today() ? timeNow() : null, id);
    });
    if(!active)return;
    close();
    const day=app.data.days[app.date];
    toast(meal?'已記錄 '+fmt(meal.kcal)+' kcal · '+tip(day,history(app.data,app.date).profile):plan?'已更新今日課表':caution(patch)||'已更新健康檔案');
  }
  function stopVoice(){
    stop?.();stop=null;
    if($('micInfo'))$('micInfo').innerHTML='';
  }
  async function run(key,el) {
    switch(key) {
      case 'example':clearPending();$('text').value=el.textContent;$('text').focus();break;
      case 'mic':
        if(stop){stopVoice();break;}
        $('micInfo').innerHTML=`瀏覽器可能將語音送至其服務商辨識。可改用鍵盤。 ${action('listen','開始說話')}${action('stop','取消')}`;break;
      case 'listen':
        $('micInfo').innerHTML='聆聽中… '+action('stop','停止');
        stop=listen($('text'),()=>{stopVoice();if($('text').value.trim())$('micInfo').textContent='已轉成文字，請核對後按送出。';},t=>{stopVoice();toast(t);});break;
      case 'stop':stopVoice();break;
      case 'send':await send($('text').value.trim());break;
      case 'retry':$('text').value=pending?.text||'';clearPending();$('text').focus();break;
      case 'remote': {
        const text=pending?.remote&&pending.text;if(!text)return;
        await commit(data=>{data.consent=today();});
        if(!active)return;
        clearPending();await toAI(text,'');break;
      }
      case 'accept':await accept();break;
    }
  }
  return {begin,run,clean};
}
