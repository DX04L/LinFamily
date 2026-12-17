/* Family collaboration UI. Uses existing dialog, Firestore member authorization and chat send path. */
(function (global) {
  'use strict';
  const LABEL = {yes:'會參加',maybe:'待確認',no:'不參加'};
  const stamp = t => t?.toMillis?.() || 0;
  const date = t => stamp(t) ? new Date(stamp(t)).toLocaleString('zh-TW',{dateStyle:'medium',timeStyle:'short'}) : '';
  const localInput = ms => { const d=new Date(ms);return new Date(ms-d.getTimezoneOffset()*60000).toISOString().slice(0,16); };
  const choicesFrom = raw => raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const isOpen = (item,now=Date.now()) => !item.closed && !item.archived && stamp(item.kind==='poll'?item.endsAt:item.eventAt)>now;
  function tally(options, responses) {
    return options.map(value=>({value,count:responses.filter(r=>Array.isArray(r.choices)&&r.choices.includes(value)).length}));
  }
  const LEADS=[0,10,30,60];
  function icsText(item,id,now=Date.now(),lead=30) {
    const escape = s=>String(s||'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
    const utc = ms=>new Date(ms).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
    return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//LinFamily//Family Events//ZH-TW','CALSCALE:GREGORIAN','BEGIN:VEVENT',
      'UID:'+id+'@linfamily.pages.dev','DTSTAMP:'+utc(now),'DTSTART:'+utc(stamp(item.eventAt)),
      'SUMMARY:'+escape(item.title),'DESCRIPTION:'+escape(item.description),'LOCATION:'+escape(item.location),
      ...(LEADS.includes(lead)&&lead>0?['BEGIN:VALARM','TRIGGER:-PT'+lead+'M','ACTION:DISPLAY','DESCRIPTION:'+escape(item.title),'END:VALARM']:[]),'END:VEVENT','END:VCALENDAR',''].join('\r\n');
  }
  // A foreground-only reminder: no private event data is persisted, no background
  // push, no server credentials, and no extra service worker.
  function dueEvents(items,now,lead,seen){
    return items.filter(x=>x.kind==='event'&&!x.archived&&stamp(x.eventAt)>now&&stamp(x.eventAt)<=now+lead*60000&&!seen.has(x.id+'@'+stamp(x.eventAt))).sort((a,b)=>stamp(a.eventAt)-stamp(b.eventAt));
  }
  function createReminder({getUser,getSession,getVisible,read,notify,storage,clock=Date.now,schedule=setInterval,cancel=clearInterval}){
    let timer=null,seen=new Set(),activeUser='',generation=0,running=false;
    const key=uid=>'lf.family.reminder.'+uid;
    const preference=()=>{try{return storage?.getItem(key(getUser()?.uid))==='1';}catch{return false;}};
    const stop=()=>{if(timer!==null)cancel(timer);timer=null;generation++;running=false;};
    async function check(){
      const uid=getUser()?.uid,session=getSession(),g=generation;
      if(!uid||!getVisible()||!preference()||running)return;
      running=true;
      try{
        const now=clock(),items=await read(now,now+30*60000);
        if(g!==generation||getUser()?.uid!==uid||getSession()!==session||!getVisible()||!preference())return;
        for(const item of dueEvents(items,clock(),30,seen)){
          seen.add(item.id+'@'+stamp(item.eventAt));
          notify('家庭活動提醒：'+String(item.title||'活動')+'（即將開始）');
        }
      }catch(_){/* No stale/offline reminder; next foreground check can retry. */}
      finally{if(g===generation)running=false;}
    }
    function sync(){
      const uid=getUser()?.uid||'';
      if(uid!==activeUser){stop();seen.clear();activeUser=uid;}
      if(!uid||!getVisible()||!preference()){stop();return;}
      if(timer===null){timer=schedule(check,60000);check();}
    }
    function setEnabled(on){
      const uid=getUser()?.uid;if(!uid)return false;
      try{storage?.setItem(key(uid),on?'1':'0');}catch{return false;}
      sync();return preference()===on;
    }
    return {sync,stop,setEnabled,preference,check};
  }
  function create(opt) {
    const {db,feature,h,now,ts,getUser,getSession,profile,send,toast}=opt;
    const col=()=>db.collection('lf_family_items');
    const reminder=createReminder({getUser,getSession,getVisible:()=>!!opt.getVisible?.()&&!document.hidden,
      storage:global.localStorage,notify:opt.reminderToast||toast,
      read:async(from,to)=>{const s=await col().where('eventAt','>',ts(from)).where('eventAt','<=',ts(to)).orderBy('eventAt').limit(50).get({source:'server'});return s.docs.map(d=>({...d.data(),id:d.id}));}});
    document.addEventListener('visibilitychange',()=>reminder.sync());
    function open(kind, initialId) {
      const user=getUser(); if(!user||feature.open)return;
      const uid=user.uid,session=getSession();
      feature.removeAttribute('data-photo');feature.setAttribute('closedby','closerequest');
      const shell=h('<div class="lf-collab-shell"><h3 id="lfFamilyFeatureTitle"></h3><p class="lf-note-status" role="status"></p><div class="lf-collab-content"></div><div class="lf-family-actions"><button class="lfc-gbtn" type="button" data-close>關閉</button></div></div>');
      feature.replaceChildren(shell);feature.showModal();
      const heading=shell.querySelector('h3'),status=shell.querySelector('[role=status]'),body=shell.querySelector('.lf-collab-content');
      const current=()=>feature.open&&feature.contains(shell)&&getUser()?.uid===uid&&getSession()===session;
      let generation=0,stops=[];
      const stop=()=>{for(const fn of stops.splice(0))try{fn()}catch(_){};};
      const reset=()=>{stop();++generation;body.replaceChildren();status.textContent='';return generation};
      const active=g=>current()&&generation===g;
      const error=e=>e?.code==='permission-denied'?'此功能尚未開放或沒有權限，請確認 Firebase 規則已發布。':'操作失敗，請重新載入後重試。';
      const btn=(label,action,cls='lfc-gbtn')=>{const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.onclick=action;return b};
      shell.querySelector('[data-close]').onclick=()=>feature.close();
      const close=()=>{if(!feature.open||!feature.contains(shell)){stop();++generation;feature.removeEventListener('close',close)}};
      feature.addEventListener('close',close);
      function showList(k) {
        kind=k;const g=reset();heading.textContent=k==='poll'?'家庭投票':'家庭活動';
        const tools=h('<div class="lf-family-actions"></div>');
        tools.append(btn('＋ 新增',()=>showCreate(k),'lfc-pbtn'),btn('重新整理',()=>showList(k)));body.append(tools);
        if(k==='event'){
          const label=h('<label class="lf-note-pin"><input type="checkbox">家庭活動提醒（Family 頁面開啟時，提前 30 分鐘）</label>');
          const input=label.querySelector('input');input.checked=reminder.preference();
          input.onchange=()=>{if(!reminder.setEnabled(input.checked)){input.checked=reminder.preference();status.textContent='無法儲存此裝置的提醒設定。';}};
          body.append(label);
        }
        const rows=h('<div class="lf-note-list"></div>');body.append(rows);status.textContent='載入中…';
        col().where('kind','==',k).get().then(s=>{
          if(!active(g))return;status.textContent='';
          const items=s.docs.map(d=>({...d.data(),id:d.id})).filter(x=>!x.archived)
            .sort((a,b)=>Number(b.pinned)-Number(a.pinned)||(k==='event'?stamp(a.eventAt)-stamp(b.eventAt):stamp(b.createdAt)-stamp(a.createdAt)));
          for(const item of items){
            const row=h('<button type="button" class="lf-note-row"><strong></strong><span></span><small></small></button>');
            row.querySelector('strong').textContent=(item.pinned?'📌 ':'')+item.title;
            row.querySelector('span').textContent=(k==='poll'?'截止 ':'時間 ')+date(k==='poll'?item.endsAt:item.eventAt);
            row.querySelector('small').textContent=isOpen(item)?'開放回覆':'已結束';
            row.onclick=()=>showDetail(item.id);rows.append(row);
          }
          if(!items.length)rows.textContent='目前沒有'+(k==='poll'?'投票。':'活動。');
        }).catch(e=>{if(active(g))status.textContent=error(e)});
      }
      function showCreate(k) {
        const g=reset();heading.textContent=k==='poll'?'新增投票':'新增活動';
        const form=h('<form class="lf-note-editor"><label>標題<input name="title" required maxlength="120"></label><label>說明<textarea name="description" maxlength="2000" rows="3"></textarea></label><label class="lf-collab-date"><span></span><input name="when" required type="datetime-local"></label><label class="lf-note-pin"><input name="pinned" type="checkbox">置頂</label><label class="lf-note-pin"><input name="share" type="checkbox" checked>分享至聊天室</label><div class="lf-family-actions"><button type="button" class="lfc-gbtn" data-back>返回</button><button type="submit" class="lfc-pbtn">建立</button></div></form>');
        const fields=form.elements,when=fields.namedItem('when'),save=form.querySelector('[type=submit]');
        form.querySelector('.lf-collab-date span').textContent=k==='poll'?'截止時間':'活動時間';when.value=localInput(Date.now()+86400000);
        const extra=k==='poll'?h('<div class="lf-note-editor"><label>選項（每行一個，2–6 個）<textarea name="options" required rows="4" placeholder="選項一&#10;選項二"></textarea></label><label class="lf-note-pin"><input name="multi" type="checkbox">允許多選</label></div>'):h('<label>地點<input name="location" maxlength="200"></label>');
        form.insertBefore(extra,form.querySelector('.lf-collab-date'));body.append(form);
        form.querySelector('[data-back]').onclick=()=>showList(k);
        let busy=false;
        form.onsubmit=async e=>{
          e.preventDefault();if(!active(g)||busy)return;
          const title=fields.namedItem('title').value.trim(),description=fields.namedItem('description').value.trim(),dateMs=new Date(when.value).getTime();
          const options=k==='poll'?choicesFrom(fields.namedItem('options').value):[];
          if(!title||!Number.isFinite(dateMs)||dateMs<=Date.now())return void(status.textContent='請輸入標題及未來時間。');
          if(k==='poll'&&(options.length<2||options.length>6||new Set(options).size!==options.length||options.some(x=>x.length>100)))return void(status.textContent='請輸入 2–6 個不同選項，每項最多 100 字。');
          const share=fields.namedItem('share').checked;
          const data={owner:uid,kind:k,title,description,location:k==='event'?fields.namedItem('location').value.trim():'',options,
            multi:k==='poll'&&fields.namedItem('multi').checked,endsAt:k==='poll'?ts(dateMs):null,eventAt:k==='event'?ts(dateMs):null,
            pinned:fields.namedItem('pinned').checked,closed:false,archived:false,createdAt:now(),updatedAt:now()};
          busy=true;save.disabled=true;form.querySelector('[data-back]').disabled=true;status.textContent='建立中…';
          try{
            const ref=await col().add(data);
            if(!active(g))return;
            let shared=true;
            if(share) shared=await send({text:(k==='poll'?'投票：':'活動：')+title,itemId:ref.id});
            if(!active(g))return;
            showDetail(ref.id);
            if(!shared)toast('已建立，可在內容頁重新分享至聊天室。');
          }catch(e){if(active(g)){status.textContent=error(e);busy=false;save.disabled=false;form.querySelector('[data-back]').disabled=false;}}
        };
      }
      function showDetail(id) {
        const g=reset();heading.textContent='載入中…';let calendarLead=30;
        if(!/^[A-Za-z0-9]{20}$/.test(id)){status.textContent='無效的活動或投票連結。';return;}
        const ref=col().doc(id);let item=null,responses=[],selected=new Set(),dirty=false,busy=false,haveResponses=false;
        const top=h('<div class="lf-collab-detail"><p class="lf-collab-meta"></p><p class="lf-collab-desc"></p><div class="lf-collab-options"></div><p class="lf-note-status" data-summary></p><div class="lf-family-actions" data-actions></div><div class="lf-family-actions" data-owner></div></div>');
        body.append(top);
        const field=top.querySelector('.lf-collab-options'),summary=top.querySelector('[data-summary]'),actions=top.querySelector('[data-actions]'),ownerActions=top.querySelector('[data-owner]');
        const back=btn('返回清單',()=>showList(item?.kind||kind||'poll'));body.prepend(back);
        function paint() {
          if(!active(g)||!item)return;
          heading.textContent=item.title;kind=item.kind;
          const open=isOpen(item),mine=opt.isMine?opt.isMine(item.owner):item.owner===uid,opts=item.kind==='poll'?item.options:['yes','maybe','no'];
          top.querySelector('.lf-collab-meta').textContent=(item.pinned?'📌 ':'')+profile(item.owner).name+'｜'+(item.kind==='poll'?'截止 ':'活動 ')+date(item.kind==='poll'?item.endsAt:item.eventAt)+(open?'':'｜已結束');
          top.querySelector('.lf-collab-desc').textContent=[item.location,item.description].filter(Boolean).join('\n');
          if(!dirty){selected=new Set(responses.find(x=>x.id===uid)?.choices||[])}
          field.replaceChildren();
          const totals=tally(opts,responses);
          for(const t of totals){
            const row=h('<label class="lf-collab-choice"><input><span></span><small></small></label>'),input=row.querySelector('input');
            input.type=item.multi?'checkbox':'radio';input.name='lf-collab-response';input.checked=selected.has(t.value);input.disabled=!open||busy||!haveResponses;
            row.querySelector('span').textContent=item.kind==='poll'?t.value:LABEL[t.value];
            row.querySelector('small').textContent=haveResponses?t.count+' 人':'—';
            input.onchange=()=>{dirty=true;if(item.multi){if(input.checked)selected.add(t.value);else selected.delete(t.value);}else selected=new Set([t.value]);};
            field.append(row);
          }
          summary.textContent=haveResponses?responses.length+' 人已回覆。家庭成員可查看回覆資料。':'載入回覆中…';
          actions.replaceChildren();ownerActions.replaceChildren();
          const doWrite=async fn=>{
            if(busy||!active(g))return;busy=true;paint();status.textContent='';
            try{await fn();dirty=false;}catch(e){if(active(g))status.textContent=error(e);}
            finally{if(active(g)){busy=false;paint();}}
          };
          if(open){
            const save=btn('確認回覆',()=>{if(!selected.size)return void(status.textContent='請選擇回覆。');doWrite(()=>ref.collection('responses').doc(uid).set({choices:[...selected],updatedAt:now()}))},'lfc-pbtn');
            save.disabled=busy||!haveResponses;actions.append(save);
            const clear=btn('取消回覆',()=>doWrite(()=>ref.collection('responses').doc(uid).delete()));clear.disabled=busy||!haveResponses;actions.append(clear);
          }
          const share=btn('分享至聊天',async()=>{if(busy)return;busy=true;paint();const ok=await send({text:(item.kind==='poll'?'投票：':'活動：')+item.title,itemId:id});if(active(g)){busy=false;paint();status.textContent=ok?'已分享':'分享失敗，可重試。';}});
          share.disabled=busy||item.archived;actions.append(share);
          if(item.kind==='event'){
            const select=h('<label>行事曆提醒 <select aria-label="行事曆提醒時間"><option value="0">不提醒</option><option value="10">提前 10 分鐘</option><option value="30">提前 30 分鐘</option><option value="60">提前 60 分鐘</option></select></label>');const lead=select.querySelector('select');lead.value=String(calendarLead);lead.onchange=()=>{calendarLead=Number(lead.value);};actions.append(select);
            const download=btn('加入行事曆',()=>{const blob=new Blob([icsText(item,id,Date.now(),calendarLead)],{type:'text/calendar;charset=utf-8'}),url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='LinFamily-event.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);});
            download.disabled=item.archived;actions.append(download);
          }
          if(mine&&!item.archived){
            const pin=btn(item.pinned?'取消置頂':'置頂',()=>doWrite(()=>ref.update({pinned:!item.pinned,updatedAt:now()})));pin.disabled=busy;ownerActions.append(pin);
            if(!item.closed){let armed=false;const end=btn('結束回覆',()=>{if(!armed){armed=true;end.textContent='再次確認結束';return;}doWrite(()=>ref.update({closed:true,updatedAt:now()}));});end.disabled=busy;ownerActions.append(end)}
            let armed=false;const archive=btn('封存',()=>{if(!armed){armed=true;archive.textContent='再次確認封存';return;}doWrite(()=>ref.update({archived:true,closed:true,updatedAt:now()}));});archive.disabled=busy;ownerActions.append(archive);
          }
        }
        stops.push(ref.onSnapshot(s=>{if(!active(g))return;if(!s.exists){status.textContent='找不到此項目。';return;}item={...s.data(),id};paint()},e=>{if(active(g))status.textContent=error(e)}));
        stops.push(ref.collection('responses').onSnapshot(s=>{if(!active(g))return;responses=s.docs.map(d=>({...d.data(),id:d.id}));haveResponses=true;paint()},e=>{if(active(g))status.textContent=error(e)}));
      }
      if(initialId)showDetail(initialId);else showList(kind);
    }
    return {open,syncReminder:reminder.sync,stopReminder:reminder.stop};
  }
  global.LFFamilyCollab={create,isOpen,tally,choicesFrom,icsText,dueEvents,createReminder};
})(window);
