'use strict';
function cropRect(w,h,margins){
  const [l,t,r,b]=margins.map(v=>Math.max(0,Math.min(95,Number(v)||0)));
  const x=Math.min(w-1,Math.floor(w*l/100)),y=Math.min(h-1,Math.floor(h*t/100));
  return {x,y,w:Math.max(1,Math.min(w-x,Math.ceil(w*(100-r)/100)-x)),h:Math.max(1,Math.min(h-y,Math.ceil(h*(100-b)/100)-y))};
}
function isPhoto(file){return !!file && (/^image\//i.test(file.type||'')||(!file.type&&/\.(jpe?g|png|webp|gif|bmp|heic|heif|avif|tiff?)$/i.test(file.name||'')));}
function mountPhotoInput(root,{onChange=()=>{},onError=()=>{}}={}){
  root.classList.add('photo-input');
  root.innerHTML=`<style>
.photo-input{--pi-bg:#f5f5f7;--pi-border:#c7c7cc;--pi-fg:#202324;color:var(--pi-fg)}
.photo-input [hidden]{display:none!important}.photo-input .pi-zone{border:1.5px dashed var(--pi-border);border-radius:16px;padding:18px;text-align:center;background:var(--pi-bg);outline-offset:4px}.photo-input .pi-zone[data-drag]{border-color:#6136bb;background:#eee6ff}.photo-input button{min-height:44px;font:inherit;cursor:pointer}.photo-input .pi-actions{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}.photo-input .pi-list{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}.photo-input .pi-item{border:1px solid var(--pi-border);border-radius:12px;overflow:hidden;width:138px;max-width:100%;padding:5px}.photo-input .pi-item[data-selected]{outline:2px solid #6136bb;outline-offset:1px}.photo-input .pi-thumb{display:block;width:100%;padding:4px;text-align:center}.photo-input .pi-thumb img{display:block;width:100%;height:88px;object-fit:contain}.photo-input .pi-name{display:block;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.photo-input .pi-item .pi-actions button{font-size:13px;padding:6px}.photo-input dialog{max-width:min(92vw,600px);max-height:88dvh;overflow:auto;border:1px solid var(--pi-border);border-radius:18px;padding:16px;color:var(--pi-fg);background:white}.photo-input dialog::backdrop{background:#0007}.photo-input .pi-canvas{display:block;width:100%;height:auto;max-height:40dvh;object-fit:contain;margin:8px 0;touch-action:none}.photo-input .pi-crop-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px 14px}.photo-input .pi-crop-grid label{font-size:14px}.photo-input .pi-crop-grid input{padding:0;margin:0;width:100%}.photo-input .pi-status{font-size:14px;margin:8px 0}.photo-input button:disabled{opacity:.55;cursor:default}@media(prefers-color-scheme:dark){.photo-input{--pi-bg:#242426;--pi-border:#666;--pi-fg:#eee}.photo-input dialog{background:#242426}.photo-input .pi-zone[data-drag]{background:#3b2755}}
</style><div class="pi-zone" tabindex="0" aria-label="加入照片，支援拖曳與貼上"><div class="pi-actions"><button type="button" data-pi="add" aria-expanded="false">＋ 加入照片</button></div><div class="pi-actions" data-pi="sources" hidden><button type="button" data-pi="choose">選擇照片</button><button type="button" data-pi="shoot">拍照</button></div><small>可拖入多張照片，或直接貼上圖片（Ctrl／⌘ + V）</small><input type="file" data-pi="file" accept="image/*" multiple hidden><input type="file" data-pi="camera" accept="image/*" capture="environment" hidden></div><div class="pi-list" data-pi="list" role="group" aria-label="照片清單"></div><div class="pi-status" data-pi="status" role="status"></div><dialog data-pi="crop" aria-label="裁切照片"><strong>裁切照片</strong><p>調整四邊裁切範圍，保留需要的筆跡。</p><canvas class="pi-canvas" data-pi="preview"></canvas><div class="pi-crop-grid">${['左側','上方','右側','下方'].map((s,i)=>`<label>${s}<input type="range" data-edge="${i}" min="0" max="95" value="0"></label>`).join('')}</div><div class="pi-actions"><button type="button" data-pi="reset">重設</button><button type="button" data-pi="cancel">取消裁切</button><button type="button" data-pi="apply">確認裁切</button></div></dialog>`;
  const q=s=>root.querySelector(`[data-pi="${s}"]`), zone=root.querySelector('.pi-zone'), list=q('list'), dlg=q('crop'), preview=q('preview'), edges=[...root.querySelectorAll('[data-edge]')];
  let items=[], selected=null, serial=0, disabled=false, cropping=null, bitmap=null, cropToken=0, preparing=false, destroyed=false;
  const current=()=>items.find(x=>x.id===selected)||null;
  const status=s=>{q('status').textContent=s;};
  function error(s){status(s);onError(s);}
  function emit(){onChange(current());}
  function refreshDisabled(){
    root.querySelectorAll('button,input').forEach(el=>{el.disabled=disabled||preparing;});
    if(cropping&&!disabled&&!preparing)dlg.querySelectorAll('button,input').forEach(el=>el.disabled=false);
  }
  function render(){
    list.replaceChildren();
    for(const item of items){
      const card=document.createElement('div');card.className='pi-item';
      if(item.id===selected)card.dataset.selected='';
      const thumb=document.createElement('button');thumb.type='button';thumb.className='pi-thumb';thumb.setAttribute('aria-pressed',String(item.id===selected));thumb.setAttribute('aria-label','使用照片 '+item.name);
      const img=document.createElement('img');img.src=item.url;img.alt='';const label=document.createElement('span');label.className='pi-name';label.textContent=item.name;thumb.append(img,label);
      thumb.onclick=()=>{if(disabled||preparing||cropping)return;if(selected!==item.id){selected=item.id;render();emit();}};
      const actions=document.createElement('div');actions.className='pi-actions';
      for(const [title,fn] of [['裁切',()=>openCrop(item)],['移除',()=>remove(item.id)]]){
        const btn=document.createElement('button');btn.type='button';btn.textContent=title;btn.setAttribute('aria-label',title+' '+item.name);btn.onclick=fn;actions.append(btn);
      }card.append(thumb,actions);list.append(card);
    }
    status(items.length?`已加入 ${items.length} 張照片${items.length>1?'，點選縮圖切換目前使用的照片。':''}`:'');refreshDisabled();
  }
  function add(files,source='file'){
    if(disabled||preparing||cropping||destroyed)return;
    const accepted=Array.from(files||[]).filter(isPhoto);
    if(!accepted.length){error('請加入可讀取的圖片檔。');return;}
    const added=accepted.map(file=>({id:++serial,original:file,file,name:file.name||'貼上的圖片',url:URL.createObjectURL(file),source}));
    items.push(...added);selected=added[0].id;render();emit();
    if(source==='camera')void openCrop(added[0]);
  }
  function remove(id){
    if(disabled||preparing||cropping)return;
    const index=items.findIndex(x=>x.id===id);if(index<0)return;
    const [item]=items.splice(index,1);URL.revokeObjectURL(item.url);
    const changed=selected===id;if(changed)selected=items[Math.min(index,items.length-1)]?.id??null;
    render();if(changed)emit();
  }
  function draw(){
    if(!bitmap)return;
    const ctx=preview.getContext('2d'), r=cropRect(preview.width,preview.height,edges.map(e=>e.value));
    ctx.drawImage(bitmap,0,0,preview.width,preview.height);ctx.fillStyle='rgba(0,0,0,.48)';
    ctx.fillRect(0,0,preview.width,r.y);ctx.fillRect(0,r.y+r.h,preview.width,preview.height-r.y-r.h);ctx.fillRect(0,r.y,r.x,r.h);ctx.fillRect(r.x+r.w,r.y,preview.width-r.x-r.w,r.h);
    ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.strokeRect(r.x,r.y,r.w,r.h);
  }
  edges.forEach((e,i)=>e.oninput=()=>{const opposite=edges[(i+2)%4];e.value=String(Math.min(Number(e.value),95-Number(opposite.value)));draw();});
  q('reset').onclick=()=>{edges.forEach(e=>e.value='0');draw();};
  function closeCrop(){cropToken++;bitmap?.close();bitmap=null;cropping=null;preparing=false;if(dlg.open)dlg.close();refreshDisabled();}
  q('cancel').onclick=closeCrop;dlg.addEventListener('cancel',e=>{e.preventDefault();if(!preparing)closeCrop();});
  async function openCrop(item){
    if(disabled||preparing||cropping||destroyed)return;
    preparing=true;refreshDisabled();const token=++cropToken;
    try{
      const img=await createImageBitmap(item.original);
      if(token!==cropToken||destroyed){img.close();return;}
      bitmap=img;cropping=item;
      const scale=Math.min(1,900/Math.max(img.width,img.height));preview.width=Math.max(1,Math.round(img.width*scale));preview.height=Math.max(1,Math.round(img.height*scale));edges.forEach(e=>e.value='0');draw();preparing=false;refreshDisabled();dlg.showModal();
    }catch{closeCrop();error('無法開啟裁切，請改用 JPEG 或 PNG。');}
  }
  q('apply').onclick=async()=>{
    if(!bitmap||!cropping||preparing)return;
    const item=cropping,token=cropToken;
    const r=cropRect(bitmap.width,bitmap.height,edges.map(e=>e.value));
    preparing=true;refreshDisabled();
    try{
      const c=document.createElement('canvas');const scale=Math.min(1,4096/Math.max(r.w,r.h));c.width=Math.max(1,Math.round(r.w*scale));c.height=Math.max(1,Math.round(r.h*scale));c.getContext('2d').drawImage(bitmap,r.x,r.y,r.w,r.h,0,0,c.width,c.height);
      const blob=await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('crop')),'image/png'));
      if(token!==cropToken||destroyed)return;
      URL.revokeObjectURL(item.url);item.file=blob;item.url=URL.createObjectURL(blob);selected=item.id;closeCrop();render();emit();
    }catch{closeCrop();error('裁切失敗，已保留原照片。');}
  };
  q('add').onclick=()=>{q('sources').hidden=!q('sources').hidden;q('add').setAttribute('aria-expanded',String(!q('sources').hidden));};
  for(const [button,input,source] of [['choose','file','file'],['shoot','camera','camera']]){
    q(button).onclick=()=>q(input).click();
    q(input).onchange=e=>{const files=Array.from(e.target.files);e.target.value='';if(files.length)add(files,source);};
  }
  zone.addEventListener('dragover',e=>{if(Array.from(e.dataTransfer?.types||[]).includes('Files')){e.preventDefault();if(!disabled&&!preparing&&!cropping)zone.dataset.drag='';}});
  zone.addEventListener('dragleave',e=>{if(!zone.contains(e.relatedTarget))delete zone.dataset.drag;});
  zone.addEventListener('drop',e=>{if(!e.dataTransfer?.files?.length)return;e.preventDefault();delete zone.dataset.drag;add(e.dataTransfer.files,'drop');});
  function paste(e){
    const target=e.target;if(disabled||preparing||cropping||destroyed||target?.closest?.('input,textarea,[contenteditable="true"]'))return;
    if(!root.contains(target)&&target!==document.body&&target!==document.documentElement)return;
    const files=Array.from(e.clipboardData?.items||[]).filter(i=>i.kind==='file'&&/^image\//i.test(i.type)).map(i=>i.getAsFile()).filter(Boolean);
    if(!files.length)files.push(...Array.from(e.clipboardData?.files||[]).filter(isPhoto));
    if(files.length){e.preventDefault();add(files,'paste');}
  }
  document.addEventListener('paste',paste);
  return {setDisabled(value){disabled=!!value;refreshDisabled();},getItems(){return items.slice();},isEditing(){return preparing||!!cropping;},destroy(){destroyed=true;closeCrop();document.removeEventListener('paste',paste);items.forEach(i=>URL.revokeObjectURL(i.url));items=[];root.replaceChildren();}};
}
if(typeof module!=='undefined')module.exports={cropRect,isPhoto,mountPhotoInput};
