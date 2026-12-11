/* Disabled-by-default pilot. Explicit recording, local preview, authenticated upload/download. */
(function(g){
'use strict';
function create({db,feature,getUser,getSession,send,toast}){
  const endpoint=(/^\/lf(\/|$)/.test(location.pathname)?'/lf':'')+'/api/messenger-attachments';
  async function request(op,id='',options={},user=getUser()){
    if(!user)throw Error('請先登入');
    const token=await user.getIdToken();
    return fetch(endpoint+'?op='+op+(id?'&id='+encodeURIComponent(id):''),{...options,headers:{...options.headers,Authorization:'Bearer '+token},cache:'no-store'});
  }
  // XHR supplies actual transmitted bytes, not simulated progress.
  async function upload(id,blob,user,signal,onProgress){
    const token=await user.getIdToken();
    if(signal.aborted)throw Error('已取消');
    return new Promise((resolve,reject)=>{
      const xhr=new XMLHttpRequest(),abort=()=>xhr.abort();
      const finish=(fn,v)=>{signal.removeEventListener('abort',abort);fn(v);};
      xhr.open('POST',endpoint+'?op=upload&id='+encodeURIComponent(id));
      xhr.timeout=120000;
      xhr.setRequestHeader('Authorization','Bearer '+token);
      xhr.setRequestHeader('Content-Type',blob.type||'application/octet-stream');
      xhr.setRequestHeader('X-Attachment-Name',encodeURIComponent(blob.name));
      xhr.setRequestHeader('X-Attachment-Size',String(blob.size));
      xhr.upload.onprogress=e=>{if(e.lengthComputable&&e.total>0)onProgress(Math.min(100,Math.round(e.loaded/e.total*100)));};
      xhr.onload=()=>{try{const d=JSON.parse(xhr.responseText);if(xhr.status<200||xhr.status>=300||!d.ok)throw Error(d.error||'上傳失敗');finish(resolve,d);}catch(e){finish(reject,e);}};
      xhr.onerror=()=>finish(reject,Error('連線失敗'));
      xhr.ontimeout=()=>finish(reject,Error('上傳逾時'));
      xhr.onabort=()=>finish(reject,Error('已取消'));
      signal.addEventListener('abort',abort,{once:true});
      xhr.send(blob);
    });
  }
  async function open(voice=false){
    const user=getUser(),session=getSession();if(!user||feature.open)return;
    const current=()=>getUser()?.uid===user.uid&&getSession()===session&&feature.open;
    feature.removeAttribute('data-photo');feature.setAttribute('closedby','closerequest');
    feature.innerHTML='<div><h3 id="lfFamilyFeatureTitle">'+(voice?'語音訊息':'傳送檔案／影片')+'</h3><p data-status role="status">檢查附件服務…</p><div data-controls hidden><input type="file" data-file><button type="button" data-record hidden>開始錄音</button><button type="button" data-stop hidden>停止錄音</button><div data-preview></div><progress data-progress max="100" value="0" hidden aria-label="上傳進度"></progress><p data-quota role="status"></p><button type="button" data-send disabled>傳送</button><button type="button" class="lfc-gbtn" data-discard hidden>捨棄未送出附件</button><button type="button" data-maintain class="lfc-gbtn">清理已收回附件</button></div><button type="button" data-close>關閉</button></div>';
    const q=s=>feature.querySelector(s),status=q('[data-status]'),controls=q('[data-controls]'),file=q('[data-file]'),record=q('[data-record]'),stop=q('[data-stop]'),preview=q('[data-preview]'),submit=q('[data-send]'),progress=q('[data-progress]'),quota=q('[data-quota]'),maintain=q('[data-maintain]'),discard=q('[data-discard]');
    let selected=null,id='',stream=null,rec=null,timer=null,url='',busy=false,closed=false,attempted=false,abandoned=false,controller=new AbortController();
    const cleanup=()=>{closed=true;controller.abort();clearTimeout(timer);if(rec?.state==='recording')rec.stop();stream?.getTracks().forEach(t=>t.stop());if(url)URL.revokeObjectURL(url);};
    feature.addEventListener('close',cleanup,{once:true});q('[data-close]').onclick=()=>feature.close();feature.showModal();
    const alive=()=>!closed&&current();
    const fmt=n=>(n/1048576).toFixed(1)+' MiB';
    async function quotaStatus(){
      try{const r=await request('quota','',{signal:controller.signal},user);const d=await r.json();if(alive()&&d.ok)quota.textContent='附件容量：'+fmt(d.used)+' / '+fmt(d.limit);}
      catch(_){}
    }
    maintain.onclick=async()=>{
      if(busy||!alive())return;
      maintain.disabled=true;status.textContent='核對已收回或已刪除的附件…';
      try{const r=await request('cleanup','',{method:'POST',signal:controller.signal},user);const d=await r.json();if(!r.ok||!d.ok)throw Error('清理失敗');if(alive()){status.textContent='本批核對 '+d.checked+' 筆，清理 '+d.removed+' 筆，保留 '+d.retained+' 筆，失敗 '+d.failed+' 筆。';await quotaStatus();}}
      catch(e){if(alive())status.textContent=e.message;}
      finally{if(alive())maintain.disabled=false;}
    };
    function choose(blob){
      if(!alive()||busy||attempted)return;const max=(blob.type.startsWith('audio/')?8:20)*1024*1024;
      if(!blob.size||blob.size>max){status.textContent='檔案超出試點容量限制';return;}
      selected=blob;id=db.collection('lf_chat_messages').doc().id;submit.disabled=false;
      if(url)URL.revokeObjectURL(url);url='';preview.replaceChildren();
      const label=document.createElement('p');label.textContent=blob.name+' · '+Math.ceil(blob.size/1024)+' KB';preview.append(label);
      if(/^(audio|video)\//.test(blob.type)){url=URL.createObjectURL(blob);const player=document.createElement(blob.type.startsWith('audio/')?'audio':'video');player.controls=true;player.src=url;player.style.maxWidth='100%';preview.append(player);}
      status.textContent='確認後才上傳。';
    }
    file.onchange=()=>{if(file.files[0])choose(file.files[0]);};
    record.onclick=async()=>{
      if(busy||!alive())return;record.disabled=true;try{
        if(!navigator.mediaDevices?.getUserMedia||!g.MediaRecorder)throw Error('此瀏覽器不支援錄音');
        stream=await navigator.mediaDevices.getUserMedia({audio:true});if(!alive()){stream.getTracks().forEach(t=>t.stop());return;}
        const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t));rec=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);const chunks=[];
        rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
        rec.onstop=()=>{clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());if(!alive())return;const type=(rec.mimeType||'audio/webm').split(';')[0];choose(new File(chunks,'voice-'+Date.now()+'.'+(type.includes('mp4')?'m4a':type.includes('ogg')?'ogg':'webm'),{type}));record.disabled=false;stop.hidden=true;};
        rec.start();stop.hidden=false;status.textContent='錄音中（最多 2 分鐘）';timer=setTimeout(()=>{if(rec.state==='recording')rec.stop();},120000);
      }catch(e){stream?.getTracks().forEach(t=>t.stop());if(alive()){status.textContent=e.message;record.disabled=false;}}
    };
    stop.onclick=()=>{if(rec?.state==='recording')rec.stop();};
    discard.onclick=async()=>{
      if(!alive()||busy||!attempted||!id)return;
      busy=true;discard.disabled=true;submit.disabled=true;
      try{
        const message=db.collection('lf_chat_messages').doc(id);
        const mark=db.collection('lf_attachment_abandoned').doc(user.uid).collection('items').doc(id);
        if(!abandoned){
          await db.runTransaction(async tx=>{
            const m=await tx.get(message),existing=await tx.get(mark);
            if(m.exists)throw Error('訊息已存在，不能捨棄；請在聊天室查看');
            if(!existing.exists)tx.set(mark,{owner:user.uid,createdAt:firebase.firestore.FieldValue.serverTimestamp()});
          });
          abandoned=true;
        }
        if(!alive())return;
        const r=await request('discard',id,{method:'POST',signal:controller.signal},user),d=await r.json();
        if(!r.ok||!d.ok)throw Error('尚未清理完成，可再次按捨棄');
        if(alive()){selected=null;id='';attempted=false;abandoned=false;discard.hidden=true;file.value='';file.disabled=false;record.disabled=false;preview.replaceChildren();if(url)URL.revokeObjectURL(url);url='';status.textContent='未送出附件已捨棄。';await quotaStatus();}
      }catch(e){if(alive())status.textContent=e.message;}
      finally{busy=false;if(alive()){discard.disabled=false;submit.disabled=abandoned||!selected;}}
    };
    submit.onclick=async()=>{
      if(!alive()||busy||!selected||abandoned)return;attempted=true;busy=true;discard.disabled=true;submit.disabled=true;file.disabled=true;record.disabled=true;maintain.disabled=true;progress.hidden=false;progress.value=0;status.textContent='上傳中…';
      try{
        const result=await upload(id,selected,user,controller.signal,p=>{if(alive()){progress.value=p;status.textContent=p===100?'等待伺服器確認…':'上傳 '+p+'%';}});
        if(!alive())return;
        status.textContent='儲存訊息…';const ok=await send({text:voice?'語音訊息':selected.name,attachment:result.attachment},id);
        if(!alive())return;if(!ok)throw Error('訊息尚未送出，可重試');
        // Confirmation is best effort; download also confirms published records.
        try{await request('confirm',id,{method:'POST',signal:controller.signal},user);}catch(_){}
        if(alive())feature.close();
      }catch(e){if(alive()){status.textContent='未完成：'+e.message+'。可用同一檔案重試或捨棄。';discard.hidden=false;}}
      finally{busy=false;if(alive()){submit.disabled=abandoned;file.disabled=attempted;record.disabled=attempted;maintain.disabled=false;discard.disabled=false;}}
    };
    try{const res=await request('status','',{signal:controller.signal},user);if(!alive())return;if(!res.ok)throw Error('附件試點尚未啟用');controls.hidden=false;file.hidden=voice;record.hidden=!voice;status.textContent=voice?'按下開始錄音':'選擇檔案（最多 20 MiB）';quotaStatus();}catch(e){if(alive())status.textContent=e.message;}
  }
  async function download(id){
    const user=getUser(),session=getSession();if(!user)return;
    try{const r=await request('download',id,{},user);if(!r.ok)throw Error('附件不可用');const blob=await r.blob();if(getUser()?.uid!==user.uid||getSession()!==session)return;
      const name=r.headers.get('Content-Disposition')?.split("filename*=UTF-8''")[1];const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name?decodeURIComponent(name):'attachment';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    }catch(e){if(getUser()?.uid===user.uid&&getSession()===session)toast(e.message);}
  }
  let mediaSession=null;
  function stopMedia(){
    if(!mediaSession)return;
    const m=mediaSession;mediaSession=null;m.controller.abort();m.player?.pause();
    if(m.url)URL.revokeObjectURL(m.url);m.panel.remove();
  }
  async function play(id,mime,anchor){
    if(!/^(audio|video)\/(webm|ogg|mp4|mpeg|wav|aac|quicktime)$/.test(mime||''))return download(id);
    if(mediaSession?.id===id){stopMedia();return;}
    stopMedia();const user=getUser(),session=getSession();if(!user||!anchor?.isConnected)return;
    const panel=document.createElement('div');panel.className='lfc-att-media';
    const status=document.createElement('p');status.setAttribute('role','status');status.textContent='載入媒體…';
    const close=document.createElement('button');close.type='button';close.className='lfc-gbtn';close.textContent='關閉播放';close.onclick=stopMedia;
    panel.append(status,close);anchor.after(panel);
    const m={id,mime,panel,controller:new AbortController(),url:'',player:null};mediaSession=m;
    const active=()=>mediaSession===m&&panel.isConnected&&getUser()?.uid===user.uid&&getSession()===session;
    try{
      const r=await request('download',id,{signal:m.controller.signal},user);
      if(!r.ok)throw Error('附件不可用或已收回');
      const blob=await r.blob();if(!active())return;
      if(blob.size>20*1048576||blob.type.split(';')[0]!==mime)throw Error('媒體格式不符');
      const player=document.createElement(mime.startsWith('audio/')?'audio':'video');m.player=player;
      player.controls=true;player.preload='metadata';player.playsInline=true;
      m.url=URL.createObjectURL(blob);player.src=m.url;
      const clock=t=>Number.isFinite(t)?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'—';
      const update=()=>{status.textContent=clock(player.currentTime)+' / '+clock(player.duration);};
      player.addEventListener('loadedmetadata',update);player.addEventListener('timeupdate',update);
      player.addEventListener('error',()=>{if(active())status.textContent='此裝置無法播放，可下載原檔。';});
      panel.insertBefore(player,close);update();
      // Native media control starts playback on the user's next click, avoiding autoplay restrictions.
    }catch(e){if(active())status.textContent=e.message;}
    finally{if(mediaSession===m&&!active())stopMedia();}
  }
  function reconcileMedia(root){
    if(!mediaSession)return;
    const m=mediaSession,anchor=[...root.querySelectorAll('[data-play-attachment]')].find(b=>b.dataset.playAttachment===m.id&&b.dataset.mime===m.mime);
    if(!anchor){stopMedia();return;}
    // Preserve playback position across ordinary message-list refreshes.
    if(anchor.nextElementSibling!==m.panel)anchor.after(m.panel);
  }
  return {open,download,play,stopMedia,reconcileMedia};
}
g.LFMessengerAttachments={create};
})(window);
