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
  async function open(voice=false){
    const user=getUser(),session=getSession();if(!user||feature.open)return;
    const current=()=>getUser()?.uid===user.uid&&getSession()===session&&feature.open;
    feature.removeAttribute('data-photo');feature.setAttribute('closedby','closerequest');
    feature.innerHTML='<div><h3 id="lfFamilyFeatureTitle">'+(voice?'語音訊息':'傳送檔案／影片')+'</h3><p data-status role="status">檢查附件服務…</p><div data-controls hidden><input type="file" data-file><button type="button" data-record hidden>開始錄音</button><button type="button" data-stop hidden>停止錄音</button><div data-preview></div><button type="button" data-send disabled>傳送</button></div><button type="button" data-close>關閉</button></div>';
    const q=s=>feature.querySelector(s),status=q('[data-status]'),controls=q('[data-controls]'),file=q('[data-file]'),record=q('[data-record]'),stop=q('[data-stop]'),preview=q('[data-preview]'),submit=q('[data-send]');
    let selected=null,id='',stream=null,rec=null,timer=null,url='',busy=false,closed=false,controller=new AbortController();
    const cleanup=()=>{closed=true;controller.abort();clearTimeout(timer);if(rec?.state==='recording')rec.stop();stream?.getTracks().forEach(t=>t.stop());if(url)URL.revokeObjectURL(url);};
    feature.addEventListener('close',cleanup,{once:true});q('[data-close]').onclick=()=>feature.close();feature.showModal();
    const alive=()=>!closed&&current();
    function choose(blob){
      if(!alive()||busy)return;const max=(blob.type.startsWith('audio/')?8:20)*1024*1024;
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
    submit.onclick=async()=>{
      if(!alive()||busy||!selected)return;busy=true;submit.disabled=true;file.disabled=true;record.disabled=true;status.textContent='上傳中…';
      try{
        const res=await request('upload',id,{method:'POST',headers:{'Content-Type':selected.type||'application/octet-stream','X-Attachment-Name':encodeURIComponent(selected.name),'X-Attachment-Size':String(selected.size)},body:selected,signal:controller.signal},user);
        const result=await res.json();if(!res.ok||!result.ok)throw Error(result.error||'上傳失敗');if(!alive())return;
        status.textContent='儲存訊息…';const ok=await send({text:voice?'語音訊息':selected.name,attachment:result.attachment},id);
        if(!alive())return;if(!ok)throw Error('訊息尚未送出，可重試');feature.close();
      }catch(e){if(alive())status.textContent='未完成：'+e.message+'。可用同一檔案重試。';}
      finally{busy=false;if(alive()){submit.disabled=false;file.disabled=false;record.disabled=false;}}
    };
    try{const res=await request('status','',{signal:controller.signal},user);if(!alive())return;if(!res.ok)throw Error('附件試點尚未啟用');controls.hidden=false;file.hidden=voice;record.hidden=!voice;status.textContent=voice?'按下開始錄音':'選擇檔案（最多 20 MiB）';}catch(e){if(alive())status.textContent=e.message;}
  }
  async function download(id){
    const user=getUser(),session=getSession();if(!user)return;
    try{const r=await request('download',id,{},user);if(!r.ok)throw Error('附件不可用');const blob=await r.blob();if(getUser()?.uid!==user.uid||getSession()!==session)return;
      const name=r.headers.get('Content-Disposition')?.split("filename*=UTF-8''")[1];const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name?decodeURIComponent(name):'attachment';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    }catch(e){if(getUser()?.uid===user.uid&&getSession()===session)toast(e.message);}
  }
  return {open,download};
}
g.LFMessengerAttachments={create};
})(window);
