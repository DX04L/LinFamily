import {coachTurn,safety} from './coach.js?v=1';
import {examples,estimate} from './food.js?v=1';
import {pauseForReading,totals,today,history,fmt,parseProfile,caution} from './model.js?v=1';
import {icon} from './icons.js?v=1';
import {$,esc,action,tip} from './dashboard.js?v=1';
import {mini,notice,primary,mealDetails,fieldList} from './details.js?v=1';
import {photo,crop,listen,consult} from './input.js?v=1';

const suggestions={
  meal:examples,ask:['超商晚餐怎麼選？','今天還剩多少？','雞排加披薩可以嗎？','幫我排運動課表'],
  values:['體重 86.2，目標 80','身高 175，年齡 38','LDL 110，空腹血糖 95','熱量 2000，飽和脂肪 15，添加糖 25，碳水 250'],
  coach:['只想散步','只做伏地挺身，沒有器材','有一對啞鈴']
};
const intro={
  meal:'這餐吃了什麼？可以傳餐點照片、直接說，或打字描述份量。先看估算再決定是否記錄。',
  ask:'今天想聊什麼？我可以幫你看飲食紀錄、挑外食，或請運動教練一起排課表。',
  values:'想更新哪項數值？每次可以只記一項。請填自己的資料，範例數字不代表建議值。'
};
const titles={meal:'記錄飲食',ask:'AI 健康顧問',coach:'運動教練',values:'更新健康檔案'};
const hints={meal:'例如：排骨便當，飯吃一半',ask:'問問外食或運動…',coach:'告訴教練你的想法…',values:'例如：體重 86.2，目標 80'};
const askAI=action('consent','詢問雲端 AI '+icon('sparkles'),'choice');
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
  let kind, image='',pending,editing,state,abort,stop,active=false;
  const clean=()=>{active=false;abort?.abort();stop?.();stop=null;pending=null;image='';editing=null;state=null;};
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
    const attach=mode==='meal';
    const description=attach?'照片先留在這頁，送 AI 前會再確認。':mode==='values'?'血糖與血脂用 mg/dL，糖化血色素用 %。':'本機規則優先，雲端 AI 需另外確認。';
    show(editing?'修改飲食':titles[mode],`<p class="meta">${app.date} · ${app.mode==='demo'?'示範模式 · ':''}${description}</p><div id="messages" aria-live="polite"></div>`,
      `<div class="composer"><div id="attachment"></div><div id="micInfo"></div><div class="entry">
      ${attach?mini('photo','camera','拍照或選擇照片')+'<input type="file" id="file" accept="image/*" hidden>':''}
      <textarea id="text" rows="2" maxlength="500" aria-label="輸入訊息" placeholder="${hints[mode]}"></textarea>
      ${mini('mic','mic','語音輸入')}${mini('send','arrow-right','送出')}</div></div>`,true);
    const adjust=state.cleared&&kind==='coach';
    const items=adjust?['今天太累了，幫我減量','我買了一對 5 公斤啞鈴','重來']:suggestions[mode];
    const extra=mode==='meal'?'<details><summary>找不到餐點？用營養標示輸入</summary><p>輸入整份合計，例如「雞肉飯 500 kcal 飽和脂肪 3 g 添加糖 2 g 碳水 60 g」。不知道添加糖可略去。</p></details>':
      mode==='values'?'<details><summary>可更新的欄位與單位</summary><p>體重、目標體重（kg）、身高、腰圍（cm）、年齡、性別、LDL、HDL、總膽固醇、三酸甘油脂、空腹血糖、餐後兩小時血糖（mg/dL）、HbA1c（%）。每日參考量可寫熱量（kcal）、飽和脂肪、添加糖、碳水（g）。</p></details>':'';
    say(kind==='coach'?coachTurn(state,'').message:intro[mode],promptOptions(items)+extra);
    if(editing) $('text').value=editing.query||editing.name;
    if(attach) $('file').onchange=async e=>{
      const file=e.target.files[0]; if(!file)return;
      e.target.value='';
      const input=$('text');
      try{const src=await photo(file);if(input===$('text'))attachPhoto(src);}catch(e){toast(e.message);}
    };
    $('text').oninput=()=>{if(pending)clearPending();};
    $('text').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('sheet').querySelector('[data-act="send"]').click();}};
    if(matchMedia('(pointer:fine)').matches)$('text').focus();
    $('flow').scrollTop=0;
  }
  function attachPhoto(src){
    clearPending();image=src;
    $('attachment').innerHTML=src?`<img src="${src}" alt="待確認餐點預覽">${action('crop','裁切')}${action('detach','移除照片')}`:'';
  }
  function mealDraft(m,text) {
    const partial=m.warning||'估算有誤差，請核對品項與份量。';
    decide(m.name,{meal:m,text},`<p>${esc(m.items?.join('、')||'')}</p>${mealDetails(m)}<small>${esc(m.source)} · ${esc(partial)}</small>`,primary('accept',editing?'確認修改':'確認記錄'));
  }
  function consent(text){
    if(!text&&!image)return toast('請先輸入內容。');
    decide('送出前確認',{text,remote:true},notice('僅將上方這次訊息'+(image?'和預覽照片':'')+'經 LinFamily 傳至 Google Gemini 處理。請勿傳送人臉、個資或病歷。服務商可能依其條款處理或保留資料。不同意仍可用本機文字功能。'),primary('remote','同意並送出'));
  }
  async function send(text) {
    if (!text&&!image) return toast('請輸入內容或選擇照片。');
    clearPending();stopVoice();$('text').value='';
    say(text||'辨識這張餐照','',true);
    if (kind==='values') {
      const {error,patch}=parseProfile(text);
      if(error) {say(safety(text)||error);$('text').value=text;return;}
      decide('請確認數值與單位',{patch,text},fieldList(patch)+notice(caution(patch)||'只更新列出的項目，當日同欄位將取代舊值。'),primary('accept','確認更新'));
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
    if(warning) return say(warning);
    if (kind==='meal') {
      if(image)return consent(text);
      const m=estimate(text);
      if (m) return mealDraft(m,text);
      const advice=localAdvice(text,app.data.days[app.date]||{},history(app.data,app.date).profile);
      if (/[？?嗎]|可以|打算|等一下|想吃/.test(text)) return say(advice||'我先不記帳。想討論怎麼搭配，可以問健康顧問。',action('ask','找健康顧問'));
      return decide('本機無法完整估算這句話。可以改用常見品名、輸入整份營養標示，或請 AI 協助。',{text},'',askAI);
    }
    if(/課表|運動|減量|伏地|啞鈴|散步|教練/.test(text)) {
      if(app.date!==today())return say('請先回到今天再調整課表。',action('home','回到今天'));
      if(pauseForReading(app.data.days[app.date]?.values))return say(caution(app.data.days[app.date].values));
      begin('coach');if(!/排.*課表|找.*教練/.test(text))await send(text);
      return;
    }
    const result=localAdvice(text,app.data.days[app.date]||{},history(app.data,app.date).profile);
    if(result) say(result);
    else decide('這題需要更多判斷。你可以選擇將這則問題交給雲端 AI。',{text},'',askAI);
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
        const item={...meal,id,time,query:text};
        day.meals=editing?day.meals.map(m=>m.id===id?item:m):[...(day.meals||[]),item];
      }
      if(plan) {
        const done=(day.plan||[]).filter(m=>m.done);
        day.plan=[...done,...plan.filter(m=>!done.some(d=>d.id===m.id))];
        data.coach=state;
      }
      if(patch) day.values={...day.values,...patch};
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
      case 'photo':$('file').click();break;
      case 'crop':{const input=$('text');const src=await crop(image);if(src&&input===$('text'))attachPhoto(src);break;}
      case 'detach':attachPhoto('');break;
      case 'mic':
        if(stop){stopVoice();break;}
        $('micInfo').innerHTML=`瀏覽器可能將語音送至其服務商辨識。可改用鍵盤。 ${action('listen','開始說話')}${action('stop','取消')}`;break;
      case 'listen':
        $('micInfo').innerHTML='聆聽中… '+action('stop','停止');
        stop=listen($('text'),stopVoice,t=>{stopVoice();toast(t);});break;
      case 'stop':stopVoice();break;
      case 'send':await send($('text').value.trim());break;
      case 'retry':$('text').value=pending?.text||'';clearPending();$('text').focus();break;
      case 'consent':consent(pending.text);break;
      case 'remote': {
        const draft=pending;if(!draft?.remote||!['meal','ask'].includes(kind))return;
        abort=new AbortController();el.disabled=true;el.textContent='處理中…';
        const timer=setTimeout(()=>abort.abort(),26000);
        try {
          const payload=image?{mime:image.slice(5,image.indexOf(';')),data:image.split(',')[1]}:null;
          const reply=await consult(kind,draft.text,payload,abort.signal);
          if(!active||draft!==pending)return;
          clearPending();say(reply.message);
          if(reply.meal)mealDraft({...reply.meal,tags:[],source:'AI 粗估',items:[]},draft.text);
          else $('text').value=draft.text;
        }catch(e){
          if(active&&pending===draft) {el.textContent='重新送出';el.disabled=false;toast(e.name==='AbortError'?'等候過久，請稍後再試。':e.message);}
        }finally{clearTimeout(timer);}
        break;
      }
      case 'accept':await accept();break;
    }
  }
  return {begin,run,clean};
}
