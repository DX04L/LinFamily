/* Preview only on user click; no third-party requests while rendering chat. */
(function(g){
'use strict';
function videoId(raw){
  try{
    const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.port)return '';
    let id='';
    if(u.hostname==='youtu.be')id=u.pathname.slice(1);
    else if(['youtube.com','www.youtube.com','m.youtube.com'].includes(u.hostname)){
      if(u.pathname==='/watch')id=u.searchParams.get('v')||'';
      else id=u.pathname.match(/^\/(?:shorts|live|embed)\/([A-Za-z0-9_-]{11})$/)?.[1]||'';
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id)?id:'';
  }catch{return '';}
}
function create({getUser,getSession,feature}){
  const endpoint=(/^\/lf(\/|$)/.test(location.pathname)?'/lf':'')+'/api/messenger-preview';
  async function open(id){
    const user=getUser(),session=getSession();if(!user||feature.open||!/^[A-Za-z0-9_-]{11}$/.test(id))return;
    feature.removeAttribute('data-photo');feature.setAttribute('closedby','closerequest');
    const panel=document.createElement('div');panel.className='lf-preview-panel';
    panel.innerHTML='<h3 id="lfFamilyFeatureTitle">YouTube 預覽</h3><p role="status">載入後會將影片 ID 傳送至 YouTube；不會傳送其他聊天內容。</p><div data-result></div><div class="lf-family-actions"><button type="button" class="lfc-pbtn" data-load>載入預覽</button><button type="button" class="lfc-gbtn" data-close>關閉</button></div>';
    feature.replaceChildren(panel);feature.showModal();
    const status=panel.querySelector('[role=status]'),result=panel.querySelector('[data-result]'),load=panel.querySelector('[data-load]');
    const controller=new AbortController();let imageUrl='';
    const current=()=>feature.open&&feature.contains(panel)&&getUser()?.uid===user.uid&&getSession()===session&&!controller.signal.aborted;
    feature.addEventListener('close',()=>{controller.abort();if(imageUrl)URL.revokeObjectURL(imageUrl)},{once:true});
    panel.querySelector('[data-close]').onclick=()=>feature.close();
    load.onclick=async()=>{
      if(!current()||load.disabled)return;load.disabled=true;status.textContent='載入中…';
      try{
        const token=await user.getIdToken();if(!current())return;
        const request=op=>fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({provider:'youtube',id,op,idToken:token}),cache:'no-store',signal:controller.signal});
        const r=await request('metadata'),d=await r.json();
        if(!r.ok||!d.ok)throw Error('目前無法載入影片資訊');
        if(!current())return;result.replaceChildren();
        const title=document.createElement('strong');title.textContent=d.title;
        const author=document.createElement('p');author.textContent=d.author||'YouTube';
        const link=document.createElement('a');link.href='https://www.youtube.com/watch?v='+id;link.target='_blank';link.rel='noopener noreferrer';link.textContent='開啟影片';
        result.append(title,author,link);status.textContent='';
        try{
          const thumb=await request('thumbnail');if(thumb.ok){const b=await thumb.blob();if(current()&&b.type==='image/jpeg'&&b.size<=512*1024){imageUrl=URL.createObjectURL(b);const img=document.createElement('img');img.src=imageUrl;img.alt='影片縮圖';result.prepend(img);}}
        }catch(_){}
      }catch(e){if(current()){status.textContent=e.message+'，仍可使用原連結。';load.disabled=false;}}
    };
  }
  return {open};
}
g.LFMessengerPreview={videoId,create};
})(window);
