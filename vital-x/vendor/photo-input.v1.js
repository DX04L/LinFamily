'use strict';
function cropRect(w,h,margins){
  const [l,t,r,b]=margins.map(v=>Math.max(0,Math.min(95,Number(v)||0)));
  const x=Math.min(w-1,Math.floor(w*l/100)),y=Math.min(h-1,Math.floor(h*t/100));
  return {x,y,w:Math.max(1,Math.min(w-x,Math.ceil(w*(100-r)/100)-x)),h:Math.max(1,Math.min(h-y,Math.ceil(h*(100-b)/100)-y))};
}
// LF Messenger: normalized draggable frame, with optional aspect ratio.
const fullCrop=()=>({x:0,y:0,w:1,h:1});
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
function fitCropRatio(k,ratio,W,H){
  if(!ratio)return {...k};
  let w=k.w*W,h=k.h*H;
  if(w/h>ratio)w=h*ratio;else h=w/ratio;
  const cx=(k.x+k.w/2)*W,cy=(k.y+k.h/2)*H;
  return {x:clamp(cx-w/2,0,W-w)/W,y:clamp(cy-h/2,0,H-h)/H,w:w/W,h:h/H};
}
function dragCrop(k,handle,dx,dy,ratio=0,W=1,H=1){
  let {x,y,w,h}=k;
  if(handle==='mv')return {x:clamp(x+dx,0,1-w),y:clamp(y+dy,0,1-h),w,h};
  const west=handle.includes('w'),north=handle.includes('n'),min=.04;
  let x2=x+w,y2=y+h;
  if(west)x=clamp(x+dx,0,x2-Math.min(min,w));else x2=clamp(x2+dx,x+Math.min(min,w),1);
  if(north)y=clamp(y+dy,0,y2-Math.min(min,h));else y2=clamp(y2+dy,y+Math.min(min,h),1);
  w=x2-x;h=y2-y;
  if(ratio){const wanted=ratio*H/W;if(w/h>wanted){const nw=h*wanted;if(west)x+=w-nw;w=nw;}else{const nh=w/wanted;if(north)y+=h-nh;h=nh;}}
  return {x,y,w,h};
}
function boxPixels(k,w,h){
  const x=clamp(Math.floor(k.x*w),0,w-1),y=clamp(Math.floor(k.y*h),0,h-1);
  return {x,y,w:clamp(Math.ceil((k.x+k.w)*w)-x,1,w-x),h:clamp(Math.ceil((k.y+k.h)*h)-y,1,h-y)};
}
function isPhoto(file){return !!file && (/^image\//i.test(file.type||'')||(!file.type&&/\.(jpe?g|png|webp|gif|bmp|heic|heif|avif|tiff?)$/i.test(file.name||'')));}
function mountPhotoInput(root,{onChange=()=>{},onError=()=>{}}={}){
  root.classList.add('photo-input');
  root.innerHTML=`<style>
.photo-input{--pi-bg:#f5f5f7;--pi-border:#c7c7cc;--pi-fg:#202324;color:var(--pi-fg)}
.photo-input [hidden]{display:none!important}.photo-input .pi-zone{border:1.5px dashed var(--pi-border);border-radius:16px;padding:18px;text-align:center;background:var(--pi-bg);outline-offset:4px}.photo-input .pi-zone[data-drag]{border-color:#6136bb;background:#eee6ff}.photo-input button{min-height:44px;font:inherit;cursor:pointer}.photo-input .pi-actions{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}.photo-input .pi-list{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}.photo-input .pi-item{border:1px solid var(--pi-border);border-radius:12px;overflow:hidden;width:138px;max-width:100%;padding:5px}.photo-input .pi-item[data-selected]{outline:2px solid #6136bb;outline-offset:1px}.photo-input .pi-thumb{display:block;width:100%;padding:4px;text-align:center}.photo-input .pi-thumb img{display:block;width:100%;height:88px;object-fit:contain}.photo-input .pi-name{display:block;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.photo-input .pi-item .pi-actions button{font-size:13px;padding:6px}.photo-input dialog{max-width:min(92vw,600px);max-height:88dvh;overflow:auto;border:1px solid var(--pi-border);border-radius:18px;padding:16px;color:var(--pi-fg);background:white}.photo-input dialog::backdrop{background:#0007}.photo-input .pi-canvas{display:block;width:100%;height:auto;max-height:40dvh;object-fit:contain;margin:8px 0;touch-action:none}.photo-input .pi-status{font-size:14px;margin:8px 0}.photo-input button:disabled{opacity:.55;cursor:default}@media(prefers-color-scheme:dark){.photo-input{--pi-bg:#242426;--pi-border:#666;--pi-fg:#eee}.photo-input dialog{background:#242426}.photo-input .pi-zone[data-drag]{background:#3b2755}}

.photo-input dialog.pi-editor{box-sizing:border-box;width:min(920px,94vw);height:min(780px,90dvh);max-width:94vw;max-height:90dvh;padding:0;border:0;border-radius:16px;overflow:hidden;background:#090b0e;color:#fff}
.photo-input dialog.pi-editor[open]{display:flex;flex-direction:column}
.photo-input .pi-editor button{background:#ffffff1a;color:#fff;border:0;border-radius:20px;padding:6px 12px;min-height:44px;font-size:14px;white-space:nowrap}
.photo-input .pi-editor button[aria-pressed=true],.photo-input .pi-editor [data-pi=apply]{background:#087c90;color:#fff}
.photo-input .pi-editor-head{display:flex;align-items:center;justify-content:space-between;gap:4px;padding:8px 10px;flex:none}
.photo-input .pi-editor-head strong{font-size:16px}
.photo-input .pi-crop-stage{display:flex;align-items:center;justify-content:center;flex:1;min-height:0;min-width:0;overflow:hidden;padding:24px;position:relative}
.photo-input .pi-frame{position:relative;flex:none;touch-action:none}
.photo-input .pi-canvas{display:block;width:100%;height:100%;max-height:none;margin:0}
.photo-input .pi-crop-box{box-sizing:border-box;position:absolute;border:2px solid white;box-shadow:0 0 0 9999px #0009;cursor:move;touch-action:none;outline:none}
.photo-input .pi-crop-box:focus-visible{outline:2px solid #5cecff;outline-offset:3px}
.photo-input .pi-crop-box:before,.photo-input .pi-crop-box:after{content:'';position:absolute;pointer-events:none}
.photo-input .pi-crop-box:before{inset:0 33.333%;border-inline:1px solid #fff6}
.photo-input .pi-crop-box:after{inset:33.333% 0;border-block:1px solid #fff6}
.photo-input .pi-editor .pi-handle{position:absolute;z-index:1;width:44px;height:44px;min-height:44px;padding:0;background:transparent;border:0;border-radius:0;touch-action:none}
.photo-input .pi-handle:after{content:'';position:absolute;inset:11px;border:4px solid #fff}
.photo-input .pi-handle[data-h=nw]{left:-22px;top:-22px;cursor:nwse-resize}.photo-input .pi-handle[data-h=nw]:after{border-right:0;border-bottom:0}
.photo-input .pi-handle[data-h=ne]{right:-22px;top:-22px;cursor:nesw-resize}.photo-input .pi-handle[data-h=ne]:after{border-left:0;border-bottom:0}
.photo-input .pi-handle[data-h=sw]{left:-22px;bottom:-22px;cursor:nesw-resize}.photo-input .pi-handle[data-h=sw]:after{border-right:0;border-top:0}
.photo-input .pi-handle[data-h=se]{right:-22px;bottom:-22px;cursor:nwse-resize}.photo-input .pi-handle[data-h=se]:after{border-left:0;border-top:0}
.photo-input .pi-editor-foot{flex:none;display:flex;flex-direction:column;gap:4px;padding:6px 10px max(10px,env(safe-area-inset-bottom));background:#090b0e}
.photo-input .pi-editor-foot .pi-actions{gap:5px}
.photo-input .pi-cam-stage{display:flex;align-items:center;justify-content:center;flex:1;min-height:0;overflow:hidden;position:relative;background:#000}
.photo-input .pi-cam-stage video{width:100%;height:100%;object-fit:contain}
.photo-input .pi-cam-controls{display:flex;align-items:center;justify-content:space-around;gap:6px;flex-wrap:wrap;padding:10px 8px max(10px,env(safe-area-inset-bottom));flex:none}
.photo-input .pi-editor .pi-shutter{width:64px;height:64px;min-height:64px;padding:0;border-radius:50%;border:4px solid #fff;background:transparent;font-size:12px}
.photo-input .pi-cam-status{text-align:center;color:#fff;font-size:13px;margin:6px;overflow-wrap:anywhere}
@media(max-width:795px){.photo-input dialog.pi-editor{width:100vw;height:100dvh;max-width:100vw;max-height:100dvh;margin:0;border-radius:0}.photo-input .pi-editor-head{padding-top:max(8px,env(safe-area-inset-top))}}
@media(max-height:420px){.photo-input .pi-editor-foot{flex-direction:row;flex-wrap:wrap;justify-content:center}.photo-input .pi-editor button{min-height:36px;padding:4px 9px}.photo-input .pi-editor .pi-handle{min-height:44px;padding:0}.photo-input .pi-crop-stage{padding:20px}.photo-input .pi-cam-controls{padding-block:4px}}
</style><div class="pi-zone" tabindex="0" aria-label="加入照片，支援拖曳與貼上"><div class="pi-actions"><button type="button" data-pi="add" aria-expanded="false">＋ 加入照片</button></div><div class="pi-actions" data-pi="sources" hidden><button type="button" data-pi="choose">選擇照片</button><button type="button" data-pi="shoot">拍照</button></div><small>可拖入多張照片，或直接貼上圖片（Ctrl／⌘ + V）</small><input type="file" data-pi="file" accept="image/*" multiple hidden><input type="file" data-pi="camera" accept="image/*" capture="environment" hidden></div><div class="pi-list" data-pi="list" role="group" aria-label="照片清單"></div><div class="pi-status" data-pi="status" role="status"></div><dialog class="pi-editor" data-pi="crop" aria-label="裁切照片"><div class="pi-editor-head"><button type="button" data-pi="cancel">取消</button><strong>裁切照片</strong><button type="button" data-pi="apply">完成</button></div><div class="pi-crop-stage" data-pi="stage"><div class="pi-frame" data-pi="frame"><canvas class="pi-canvas" data-pi="preview"></canvas><div class="pi-crop-box" data-pi="box" tabindex="0" role="group" aria-label="裁切範圍，拖曳移動或使用方向鍵">${[['nw','左上'],['ne','右上'],['sw','左下'],['se','右下']].map(([h,label])=>`<button type="button" class="pi-handle" data-h="${h}" aria-label="調整${label}角，方向鍵微調"></button>`).join('')}</div></div></div><div class="pi-editor-foot"><div class="pi-actions" role="group" aria-label="裁切比例">${[[0,'自由'],[1,'1:1'],[4/3,'4:3'],[3/4,'3:4']].map(([r,label])=>`<button type="button" data-ratio="${r}" aria-pressed="${r===0}">${label}</button>`).join('')}</div><div class="pi-actions"><button type="button" data-pi="rotate">旋轉</button><button type="button" data-pi="flip">翻轉</button><button type="button" data-pi="reset">重設</button></div></div></dialog><dialog class="pi-editor" data-pi="cam" aria-label="拍照"><div class="pi-editor-head"><button type="button" data-pi="cam-close">取消</button><strong>拍照</strong><button type="button" data-pi="cam-flip">換鏡頭</button></div><div class="pi-cam-stage"><video playsinline muted autoplay></video></div><p class="pi-cam-status" data-pi="cam-status" role="status"></p><div class="pi-cam-controls"><button type="button" data-pi="cam-native">預設相機</button><button type="button" class="pi-shutter" data-pi="cam-shot" disabled aria-label="拍照">拍照</button><button type="button" data-pi="cam-close2">取消</button></div></dialog>`;
  const q=s=>root.querySelector(`[data-pi="${s}"]`), zone=root.querySelector('.pi-zone'), list=q('list'), dlg=q('crop'), preview=q('preview'), stage=q('stage'), frame=q('frame'), box=q('box'),cam=q('cam'),video=cam.querySelector('video');
  let cameraSession=null,cameraActive=false,cameraReady=false,cameraEpoch=0,facing='environment',cameraBusy=false;
  let ck=fullCrop(),ratio=0,rot=0,flip=false,gesture=null,resizeObserver=null;
  let items=[], selected=null, serial=0, disabled=false, cropping=null, bitmap=null, cropToken=0, preparing=false, destroyed=false;
  const current=()=>items.find(x=>x.id===selected)||null;
  const status=s=>{q('status').textContent=s;};
  function error(s){status(s);onError(s);}
  function emit(){onChange(current());}
  function refreshDisabled(){
    root.querySelectorAll('button,input').forEach(el=>{el.disabled=disabled||preparing;});
    if(cropping&&!disabled&&!preparing)dlg.querySelectorAll('button,input').forEach(el=>el.disabled=false);
    if(cameraActive){cam.querySelectorAll('button').forEach(el=>{el.disabled=disabled;});q('cam-shot').disabled=disabled||!cameraReady||cameraBusy;q('cam-flip').disabled=disabled||cameraBusy;}
    box.setAttribute('aria-disabled',String(disabled||preparing));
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
    if(disabled||preparing||cropping||cameraActive||destroyed)return;
    const accepted=Array.from(files||[]).filter(isPhoto);
    if(!accepted.length){error('請加入可讀取的圖片檔。');return;}
    const added=accepted.map(file=>({id:++serial,original:file,file,name:file.name||'貼上的圖片',url:URL.createObjectURL(file),source}));
    items.push(...added);selected=added[0].id;render();emit();
    if(source==='camera'||(source==='file'&&added.length===1&&!/gif/i.test(added[0].original.type)&&!/\.gif$/i.test(added[0].name)))void openCrop(added[0]);
  }
  function remove(id){
    if(disabled||preparing||cropping)return;
    const index=items.findIndex(x=>x.id===id);if(index<0)return;
    const [item]=items.splice(index,1);URL.revokeObjectURL(item.url);
    const changed=selected===id;if(changed)selected=items[Math.min(index,items.length-1)]?.id??null;
    render();if(changed)emit();
  }
  const orientedSize=()=>rot%180?{w:bitmap.height,h:bitmap.width}:{w:bitmap.width,h:bitmap.height};
  function drawOriented(ctx,w,h){
    ctx.save();ctx.translate(w/2,h/2);ctx.scale(flip?-1:1,1);ctx.rotate(rot*Math.PI/180);
    const dw=rot%180?h:w,dh=rot%180?w:h;ctx.drawImage(bitmap,-dw/2,-dh/2,dw,dh);ctx.restore();
  }
  function drawBox(){
    Object.assign(box.style,{left:(ck.x*100)+'%',top:(ck.y*100)+'%',width:(ck.w*100)+'%',height:(ck.h*100)+'%'});
    root.querySelectorAll('[data-ratio]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.ratio)===ratio)));
  }
  function fitPreview(){
    if(!bitmap||!dlg.open)return;
    const {w,h}=orientedSize(),pad=window.innerHeight<=420?40:48;
    const scale=Math.min(Math.max(1,stage.clientWidth-pad)/w,Math.max(1,stage.clientHeight-pad)/h);
    const fw=Math.max(1,w*scale),fh=Math.max(1,h*scale);
    frame.style.width=fw+'px';frame.style.height=fh+'px';
    const px=Math.min(2,window.devicePixelRatio||1,1200/Math.max(fw,fh));
    preview.width=Math.max(1,Math.round(fw*px));preview.height=Math.max(1,Math.round(fh*px));
    drawOriented(preview.getContext('2d'),preview.width,preview.height);drawBox();
  }
  function constrainRatio(){const {w,h}=orientedSize();ck=fitCropRatio(ck,ratio,w,h);drawBox();}
  frame.addEventListener('pointerdown',e=>{
    if(disabled||preparing||!cropping||gesture||!e.target.closest('[data-pi="box"]'))return;
    if(e.pointerType==='mouse'&&e.button!==0)return;
    const rect=frame.getBoundingClientRect();if(!rect.width||!rect.height)return;
    e.preventDefault();try{frame.setPointerCapture(e.pointerId);}catch{return;}gesture={id:e.pointerId,h:e.target.closest('[data-h]')?.dataset.h||'mv',x:e.clientX,y:e.clientY,k:{...ck},w:rect.width,height:rect.height};
  });
  frame.addEventListener('pointermove',e=>{
    if(!gesture||gesture.id!==e.pointerId||!cropping)return;
    const g=gesture,size=orientedSize();ck=dragCrop(g.k,g.h,(e.clientX-g.x)/g.w,(e.clientY-g.y)/g.height,ratio,size.w,size.h);drawBox();
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])frame.addEventListener(event,e=>{if(gesture?.id===e.pointerId)gesture=null;});
  box.addEventListener('keydown',e=>{
    if(disabled||preparing||!cropping)return;
    const step=e.shiftKey?.05:.01,dir={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key];
    if(!dir)return;e.preventDefault();const size=orientedSize();ck=dragCrop(ck,e.target.dataset.h||'mv',...dir,ratio,size.w,size.h);drawBox();
  });
  root.querySelectorAll('[data-ratio]').forEach(b=>b.onclick=()=>{if(!bitmap||preparing)return;ratio=Number(b.dataset.ratio);constrainRatio();});
  q('rotate').onclick=()=>{if(!bitmap||preparing)return;rot=(rot+90)%360;ck=fullCrop();constrainRatio();fitPreview();};
  q('flip').onclick=()=>{if(!bitmap||preparing)return;flip=!flip;ck={...ck,x:1-ck.x-ck.w};fitPreview();};
  q('reset').onclick=()=>{if(!bitmap||preparing)return;rot=0;flip=false;ratio=0;ck=fullCrop();fitPreview();};
  function closeCrop(){cropToken++;resizeObserver?.disconnect();resizeObserver=null;gesture=null;bitmap?.close?.();bitmap=null;cropping=null;preparing=false;if(dlg.open)dlg.close();refreshDisabled();}
  dlg.addEventListener('close',()=>{if(!dlg.open&&cropping)closeCrop();});
  q('cancel').onclick=closeCrop;dlg.addEventListener('cancel',e=>{e.preventDefault();if(!preparing)closeCrop();});
  async function decodePhoto(file){
    if(typeof createImageBitmap==='function')try{return await createImageBitmap(file);}catch{}
    const url=URL.createObjectURL(file);
    try{const image=new Image();image.src=url;await image.decode();return image;}finally{URL.revokeObjectURL(url);}
  }
  async function openCrop(item){
    if(disabled||preparing||cropping||cameraActive||destroyed)return;
    preparing=true;refreshDisabled();const token=++cropToken;
    try{
      const img=await decodePhoto(item.original);
      if(token!==cropToken||destroyed){img.close?.();return;}
      bitmap=img;cropping=item;
      const state=item.cropState;ck=state?{...state.ck}:fullCrop();ratio=state?.ratio||0;rot=state?.rot||0;flip=state?.flip||false;
      preparing=false;refreshDisabled();dlg.showModal();fitPreview();
      if(typeof ResizeObserver==='function'){resizeObserver=new ResizeObserver(fitPreview);resizeObserver.observe(stage);}
    }catch{closeCrop();error('無法開啟裁切，請改用 JPEG 或 PNG。');}
  }
  q('apply').onclick=async()=>{
    if(!bitmap||!cropping||preparing)return;
    const item=cropping,token=cropToken,size=orientedSize(),r=boxPixels(ck,size.w,size.h);
    preparing=true;refreshDisabled();
    try{
      const c=document.createElement('canvas');const scale=Math.min(1,4096/Math.max(r.w,r.h));c.width=Math.max(1,Math.round(r.w*scale));c.height=Math.max(1,Math.round(r.h*scale));
      const ctx=c.getContext('2d');ctx.scale(c.width/r.w,c.height/r.h);ctx.translate(-r.x,-r.y);drawOriented(ctx,size.w,size.h);
      const blob=await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('crop')),'image/png'));
      if(token!==cropToken||destroyed)return;
      URL.revokeObjectURL(item.url);item.file=blob;item.cropState={ck:{...ck},ratio,rot,flip};item.url=URL.createObjectURL(blob);selected=item.id;closeCrop();render();emit();
    }catch{closeCrop();error('裁切失敗，已保留原照片。');}
  };
  // Shared camera session: live preview, flip, shutter, and native-camera fallback.
  function cameraStatus(s){q('cam-status').textContent=s;}
  function closeCamera(){cameraEpoch++;cameraActive=false;cameraReady=false;cameraBusy=false;cameraSession?.stop();cameraSession=null;if(cam.open)cam.close();refreshDisabled();}
  async function startCamera(){
    const epoch=++cameraEpoch;cameraReady=false;cameraBusy=true;refreshDisabled();cameraStatus('正在開啟相機…');
    try{const started=await cameraSession.start({facingMode:facing});if(epoch!==cameraEpoch||!cameraActive)return;if(started){cameraReady=true;cameraStatus('');}}
    catch{if(epoch===cameraEpoch&&cameraActive)cameraStatus('無法開啟相機，可使用預設相機或返回選擇照片。');}
    finally{if(epoch===cameraEpoch){cameraBusy=false;refreshDisabled();}}
  }
  function openCamera(){
    if(disabled||preparing||cropping||cameraActive||destroyed)return;
    if(!globalThis.CLCCameraV1||!navigator.mediaDevices?.getUserMedia){q('camera').click();return;}
    cameraSession=globalThis.CLCCameraV1.createSession(video);cameraActive=true;facing='environment';cam.showModal();void startCamera();
  }
  q('cam-close').onclick=q('cam-close2').onclick=closeCamera;
  cam.addEventListener('cancel',e=>{e.preventDefault();closeCamera();});
  cam.addEventListener('close',()=>{if(!cam.open&&cameraActive)closeCamera();});
  q('cam-native').onclick=()=>{closeCamera();q('camera').click();};
  q('cam-flip').onclick=()=>{if(!cameraActive||cameraBusy)return;facing=facing==='environment'?'user':'environment';void startCamera();};
  q('cam-shot').onclick=async()=>{
    if(!cameraActive||!cameraReady||cameraBusy)return;
    const epoch=cameraEpoch;cameraBusy=true;refreshDisabled();
    try{const blob=await cameraSession.capture({maxEdge:2400});if(epoch!==cameraEpoch||!cameraActive)return;closeCamera();add([new File([blob],'photo-'+Date.now()+'.jpg',{type:'image/jpeg'})],'camera');}
    catch{if(epoch===cameraEpoch){cameraBusy=false;cameraStatus('相機尚未準備好，請稍候再拍。');refreshDisabled();}}
  };
  function onPageHide(){if(cameraActive)closeCamera();}
  function onVisibility(){if(document.hidden&&cameraActive)closeCamera();}
  window.addEventListener('pagehide',onPageHide);document.addEventListener('visibilitychange',onVisibility);
  q('add').onclick=()=>{q('sources').hidden=!q('sources').hidden;q('add').setAttribute('aria-expanded',String(!q('sources').hidden));};
  for(const [button,input,source] of [['choose','file','file'],['shoot','camera','camera']]){
    q(button).onclick=button==='shoot'?openCamera:()=>q(input).click();
    q(input).onchange=e=>{const files=Array.from(e.target.files);e.target.value='';if(files.length)add(files,source);};
  }
  zone.addEventListener('dragover',e=>{if(Array.from(e.dataTransfer?.types||[]).includes('Files')){e.preventDefault();if(!disabled&&!preparing&&!cropping)zone.dataset.drag='';}});
  zone.addEventListener('dragleave',e=>{if(!zone.contains(e.relatedTarget))delete zone.dataset.drag;});
  zone.addEventListener('drop',e=>{if(!e.dataTransfer?.files?.length)return;e.preventDefault();delete zone.dataset.drag;add(e.dataTransfer.files,'drop');});
  function paste(e){
    const target=e.target;if(disabled||preparing||cropping||cameraActive||destroyed||target?.closest?.('input,textarea,[contenteditable="true"]'))return;
    if(!root.contains(target)&&target!==document.body&&target!==document.documentElement)return;
    const files=Array.from(e.clipboardData?.items||[]).filter(i=>i.kind==='file'&&/^image\//i.test(i.type)).map(i=>i.getAsFile()).filter(Boolean);
    if(!files.length)files.push(...Array.from(e.clipboardData?.files||[]).filter(isPhoto));
    if(files.length){e.preventDefault();add(files,'paste');}
  }
  document.addEventListener('paste',paste);
  return {setDisabled(value){disabled=!!value;if(disabled&&cameraActive)closeCamera();refreshDisabled();},getItems(){return items.slice();},isEditing(){return preparing||!!cropping||cameraActive;},destroy(){destroyed=true;closeCamera();closeCrop();window.removeEventListener('pagehide',onPageHide);document.removeEventListener('visibilitychange',onVisibility);document.removeEventListener('paste',paste);items.forEach(i=>URL.revokeObjectURL(i.url));items=[];root.replaceChildren();}};
}
if(typeof module!=='undefined')module.exports={cropRect,fullCrop,fitCropRatio,dragCrop,boxPixels,isPhoto,mountPhotoInput};
