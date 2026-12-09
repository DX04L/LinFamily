/* Reusable paper-first Chinese input. Recognition only transcribes; child confirms before review. */
(function(factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else window.LearnChineseInput=api;})(function(){
'use strict';
const orderOf=(n,order,r=Math.random)=>{if(Array.isArray(order)&&order.length===n&&new Set(order).size===n&&order.every(i=>Number.isInteger(i)&&i>=0&&i<n))return order.slice();let x=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>0;i--){const j=Math.floor(r()*(i+1));[x[i],x[j]]=[x[j],x[i]];}return x;};
function node(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;}
function button(label,fn,cls='btn ghost'){const b=node('button',label,cls);b.type='button';b.onclick=fn;return b;}
function paperChoice(root,opt){
  root.replaceChildren();
  if(!Array.isArray(opt.opts)||opt.opts.length<2||!Number.isInteger(opt.a)||opt.a<0||opt.a>=opt.opts.length){root.append(node('p','這題暫時沒有足夠的選項，請回報題目。','muted'));return;}
  const p=node('p',opt.prompt||'先把答案寫在紙上，不用在平板輸入。','q');
  root.append(p,button('我寫好了，下一步',()=>{
    root.replaceChildren(node('p','選出與你紙上答案相同的正確答案。','q'));
    const grid=node('div',null,'edu-paper-options');root.append(grid);
    let locked=false;
    for(const i of orderOf(opt.opts.length,opt.order)){
      const b=button(opt.opts[i],()=>{if(locked)return;locked=true;const ok=i===opt.a;b.classList.add(ok?'ok':'bad');grid.querySelectorAll('button').forEach(x=>x.disabled=true);const again=opt.onAnswer(ok,opt.opts[i]);if(!ok&&again===true){locked=false;grid.querySelectorAll('button').forEach(x=>x.disabled=x.classList.contains('bad'));}},'opt plain');
      b.dataset.i=String(i);grid.append(b);
    }
  },'btn'));
}
async function photoData(file){
 if(!file||file.size>18000000)throw Error('請選擇18MB以下的照片。');
 const bmp=await createImageBitmap(file);try{const scale=Math.min(1,1600/Math.max(bmp.width,bmp.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(bmp.width*scale));c.height=Math.max(1,Math.round(bmp.height*scale));const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(bmp,0,0,c.width,c.height);let url=c.toDataURL('image/jpeg',.75);if(url.length>1600000)url=c.toDataURL('image/jpeg',.5);if(url.length>1600000)throw Error('請裁剪成較小的照片。');return url;}finally{bmp.close();}
}
async function transcribe(lesson,url,kind='transcribe',mime='image/jpeg'){const user=window.firebase?.auth().currentUser;if(!user)throw Error('請先登入學堂。');const token=await user.getIdToken();const prefix=/^\/lf(\/|$)/.test(location.pathname)?'/lf':'';const r=await fetch(prefix+'/api/learn-coach',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({kind,lesson,[kind==='transcribe'?'image':'audio']:{mime,data:url.split(',')[1]}}),signal:AbortSignal.timeout(30000)});const j=await r.json().catch(()=>({}));if(!r.ok||!j.ok||typeof j.text!=='string')throw Error(kind==='transcribe'?'照片辨識暫時無法使用，仍可用手寫或語音輸入。':'語音辨識暫時無法使用，請使用鍵盤麥克風或手寫。');return j.text;}
function expression(root,opt){
 root.classList.add('edu-expression');const row=node('div',null,'row'),ta=node('textarea',null,'ans plain'),status=node('p',null,'muted');status.setAttribute('role','status');
 ta.value=opt.value||'';ta.maxLength=500;ta.placeholder='確認你的句子（也可以用鍵盤修正辨識結果）';if(opt.draftIndex!=null)ta.dataset.draft=String(opt.draftIndex);ta.oninput=()=>opt.onChange(ta.value);
 const set=v=>{ta.value=String(v).slice(0,500);opt.onChange(ta.value);status.textContent='請確認這是你想表達的句子，再送出。';};
 const upload=node('input');upload.type='file';upload.accept='image/*';upload.setAttribute('capture','environment');upload.hidden=true;
 const preview=node('img');preview.alt='待辨識的造句照片';preview.hidden=true;
 let photo=null,gen=0,busy=false;
 const read=button('辨識照片',async()=>{if(!photo||busy)return;if(!confirm('只傳送這張造句照片辨識文字，請先確認沒有姓名、臉部或其他私人資料。'))return;const g=gen,d=photo;busy=true;read.disabled=true;status.textContent='正在辨識照片…';try{const t=await transcribe(opt.lesson,d);if(gen===g&&root.isConnected)set(t);}catch(e){if(gen===g)status.textContent=e.message;}finally{busy=false;read.disabled=!photo;}},'btn');
 read.hidden=true;
 const clear=button('移除照片',()=>{gen++;photo=null;upload.value='';preview.removeAttribute('src');preview.hidden=true;read.hidden=true;clear.hidden=true;status.textContent='';});clear.hidden=true;
 upload.onchange=async()=>{const g=++gen;photo=null;read.hidden=true;preview.hidden=true;preview.removeAttribute('src');clear.hidden=false;try{if(!upload.files[0])return;const d=await photoData(upload.files[0]);if(gen!==g||!root.isConnected)return;photo=d;preview.src=d;preview.hidden=false;read.hidden=false;read.disabled=busy;status.textContent='請確認照片只有你的句子，再按辨識。';}catch(e){if(gen===g)status.textContent=e.message;}};
 let rec=null,voiceBusy=false,voiceTimer=null;
 const voice=button('🎙 語音輸入',async()=>{
   if(rec&&rec.state==='recording'){rec.stop();return;}
   if(voiceBusy)return;
   if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){ta.focus();status.textContent='請點鍵盤上的麥克風，使用裝置內建語音輸入。';return;}
   if(!confirm('錄下最多25秒的造句，按停止後將錄音傳送給 AI 轉成文字；請勿說出私人資料。'))return;
   voiceBusy=true;voice.disabled=true;let stream=null,cancelled=false;
   const cleanup=()=>{clearTimeout(voiceTimer);stream?.getTracks().forEach(t=>t.stop());window.removeEventListener('hashchange',cancel);window.removeEventListener('pagehide',cancel);};
   const cancel=()=>{cancelled=true;if(rec?.state==='recording')rec.stop();cleanup();};
   window.addEventListener('hashchange',cancel);window.addEventListener('pagehide',cancel);
   try{
     stream=await navigator.mediaDevices.getUserMedia({audio:true});if(cancelled||!root.isConnected){cleanup();voiceBusy=false;voice.disabled=false;return;}
     const chunks=[],types=['audio/webm;codecs=opus','audio/mp4','audio/webm','audio/ogg;codecs=opus'];
     const format=types.find(x=>MediaRecorder.isTypeSupported(x));rec=format?new MediaRecorder(stream,{mimeType:format}):new MediaRecorder(stream);
     rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
     rec.onerror=()=>{cancelled=true;if(rec?.state==='recording')rec.stop();cleanup();voiceBusy=false;voice.disabled=false;voice.textContent='🎙 語音輸入';status.textContent='錄音失敗，請使用鍵盤的麥克風。';};
     rec.onstop=async()=>{const mime=(rec.mimeType||chunks[0]?.type||'').split(';')[0];rec=null;cleanup();voice.textContent='🎙 語音輸入';voice.disabled=true;
       try{if(cancelled||!root.isConnected)return;const blob=new Blob(chunks,{type:mime});if(!blob.size||blob.size>1100000)throw Error('錄音太長或無聲音，請再試一次。');
         status.textContent='正在把錄音轉成文字…';const data=await new Promise((resolve,reject)=>{const f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=reject;f.readAsDataURL(blob);});const text=await transcribe(opt.lesson,data,'transcribe-audio',mime);if(root.isConnected)set((ta.value||'')+text);
       }catch(e){if(root.isConnected)status.textContent=e.message||'語音辨識未完成。';}finally{voiceBusy=false;voice.disabled=false;}
     };
     rec.start();voice.textContent='■ 停止並辨識';voice.disabled=false;status.textContent='正在錄音，說完請按停止（最長25秒）。';voiceTimer=setTimeout(()=>{if(rec?.state==='recording')rec.stop();},25000);
   }catch(e){cleanup();voiceBusy=false;voice.disabled=false;voice.textContent='🎙 語音輸入';ta.focus();status.textContent='無法使用麥克風，可使用鍵盤的麥克風語音輸入。';}
 });
 row.append(button('📷 紙上寫・拍照',()=>{upload.click();}),button('✍️ 平板手寫',()=>{if(!window.LearnHW?.sheet){ta.focus();status.textContent='請使用平板鍵盤的手寫輸入法。';return;}LearnHW.sheet({titleHtml:'請寫出你的句子',onDone:t=>{if(t&&root.isConnected)set((ta.value||'')+t);}});}),voice);
 root.append(row,upload,preview,read,clear,ta,status,node('small','照片與錄音僅供辨識，不在本程式儲存原始媒體；確認後的句子才送出取得建議。請勿包含私人資料。','muted'));
 if(opt.onReview){const out=node('p');out.setAttribute('role','status');const b=button('請 AI 給造句建議',async()=>{const v=ta.value.trim();if(!v)return opt.toast('先寫出自己的句子。');if(!confirm('把確認後的句子送給 AI 取得建議？'))return;b.disabled=true;try{await opt.onReview(v,out);}finally{b.disabled=false;}},'btn');root.append(b,out);}
}
return {orderOf,paperChoice,expression};
});
