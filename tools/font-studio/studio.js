'use strict'
const $=id=>document.getElementById(id)
let active, face, revision=0, supported, picker, currentPhoto=null, currentFile=null, ready=false, generating=false
let sourceOriginalURL=null;
const labelsByPhoto=new Map()
let pageReview=null
function message(s){$('msg').textContent=s}
function busy(active){
  generating=active
  $('source-analyze').disabled=active||!picker?.getItems().length
  picker?.setDisabled(active)
  for(const id of ['scope','labels','font-name','engine-mode']) $(id).disabled=active
  $('go').disabled=active||!picker?.getItems().length
  $('scan-pages').disabled=active||!picker?.getItems().length
  $('page-review').querySelectorAll('input,button,select').forEach(el=>el.disabled=active)
  $('stop').hidden=$('bar').hidden=!active
  $('bar').removeAttribute('value')
}
function clearResult(){
  clearSourceResult();
  $('source-ai-result').replaceChildren();$('source-ai-result').hidden=true;
  globalThis.FontStudioStrokeAnalysis?.clearFont($('source-font-result'));
  $('result').hidden=true
  if(face) document.fonts.delete(face)
  for(const id of ['save','report']) URL.revokeObjectURL($(id).href)
}
function samePages(){return pageReview&&picker.getItems().length===pageReview.files.length&&picker.getItems().every((item,i)=>item.file===pageReview.files[i]);}
function resetReview(){pageReview=null;$('page-review').replaceChildren();$('page-review').hidden=true;$('go').textContent=$('engine-mode').value==='source'?'生成本機試作字型':'生成字體';}
async function selectPhoto(item){
  if(pageReview&&!samePages())resetReview()
  $('scan-pages').disabled=!picker?.getItems().length

  if(currentPhoto!==null) labelsByPhoto.set(currentPhoto,{file:currentFile,text:$('labels').value})
  currentPhoto=item?.id??null
  currentFile=item?.file??null
  clearResult()
  ready=false
  $('go').disabled=!item
  $('source-analyze').disabled=!item
  const saved=labelsByPhoto.get(currentPhoto)
  $('labels').value=saved?.file===currentFile?saved.text:''
  const file=currentFile
  if(!file){revision++;$('canvas').hidden=true;message('');return}
  const canvas=$('canvas'),ctx=canvas.getContext('2d'), rev=++revision
  canvas.hidden=true
  try{
    const img=await createImageBitmap(file)
    if(rev!==revision){img.close();return}
    const scale=Math.min(1,2400/Math.max(img.width,img.height))
    canvas.width=Math.max(1,img.width*scale)
    canvas.height=Math.max(1,img.height*scale)
    ctx.fillStyle='white'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(img,0,0,canvas.width,canvas.height)
    img.close()
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height)
    const d=pixels.data
    let sum=0
    for(let i=0;i<d.length;i+=4) sum+=d[i]=.299*d[i]+.587*d[i+1]+.114*d[i+2]
    const cutoff=sum*4/d.length*.76
    let count=0
    for(let i=0;i<d.length;i+=4){
      const black=d[i]<cutoff
      if(black)count++
      d[i]=d[i+1]=d[i+2]=black?0:255
    }
    ctx.putImageData(pixels,0,0)
    canvas.hidden=false
    if(count<80||count>d.length/8)return message('筆跡不清楚，請更換照片。')
    message('請確認筆跡清晰。')
    ready=true
    $('go').disabled=generating||!picker.getItems().length
  }catch{if(rev===revision)message('讀不到圖片，請改用 JPEG 或 PNG。')}
}
picker=mountPhotoInput($('photo-picker'),{onChange:item=>void selectPhoto(item),onError:message})
if(typeof window!=='undefined')window.addEventListener('font-studio-auth-lock',()=>{revision++;try{active?.terminate()}catch{}active=null;busy(false);clearResult();resetReview();message('登入狀態已變更，請重新登入 LF。')});
async function scanPages(autoGenerate=false){
  if(generating||picker.isEditing()||!picker.getItems().length)return
  if(globalThis.FontStudioLibrary){try{await globalThis.FontStudioLibrary.authorize()}catch(e){return message(e.message)}}
  if(generating)return
  const rev=++revision;clearResult();resetReview();busy(true)
  try{
    message('正在分析筆跡與篩選可用樣本…')
    const review=await scanFontPages(picker.getItems(),{onWorker:w=>{if(rev===revision)active=w},onStatus:message,isCurrent:()=>rev===revision})
    if(!review||rev!==revision)return
    pageReview=review
    try{renderFontReview($('page-review'),review)}catch{$('page-review').hidden=true;}
    $('go').textContent='生成字體'
    const stats=review.selection
    const warning=(review.modelFailures.length?'（部分 OCR 資源不可用）':'')+(review.pageFailures?.length?'（部分照片無法讀取）':'')
    message((stats.distinct>=4?'已自動採用 '+stats.accepted+' 個樣本，跳過 '+stats.skipped+' 個；不必逐字確認。':'FS-SAMPLE-004：自動篩選後不足四種可用文字。請加入較清楚的照片，或選用手動補選。')+warning)
  }catch(e){if(rev===revision)message(e.message?.startsWith('FS-')?e.message:'FS-PAGE-003：照片分析未完成，請重新分析或更換照片。此錯誤不一定是 OCR。')}
  finally{if(rev===revision){active=null;busy(false)}}
  if(autoGenerate&&rev===revision&&pageReview?.selection?.distinct>=4)return $('go').onclick()
}
$('scan-pages').onclick=()=>scanPages(false)
$('stop').onclick=()=>{
  revision++
  active?.terminate()
  active=null
  busy(false)
  message('已取消，可重新生成。')
}
if($('result-size'))$('result-size').oninput=()=>{const size=$('result-size').value;$('ink').style.fontSize=size+'px';$('phrase').style.fontSize=size+'px';$('result-size-value').textContent=size+' px';};
$('phrase').oninput=()=>{
  $('ink').textContent=$('phrase').value
  const missing=[...new Set([...$('phrase').value].filter(c=>!supported.has(c)))]
  $('note').textContent=missing.length?'以下字元由系統字體顯示：'+missing.join(''):'試寫字元均在檔案內'
}
$('go').onclick=async()=>{
  if(generating||picker.isEditing()||!picker.getItems().length)return message('請先完成照片選擇或裁切。')
  let member
  if(globalThis.FontStudioLibrary){try{member=await globalThis.FontStudioLibrary.authorize()}catch(e){return message(e.message)}}
  if(generating)return
  const fontName=$('font-name').value.normalize('NFC').trim()
  if(!fontName||[...fontName].length>64||/\p{C}/u.test(fontName)){
    $('font-name').focus();return message('請輸入有效字體名稱（最多 64 字元）。')
  }
  let text=$('labels').value.replace(/\s/g,'')
  if(pageReview&&!samePages())resetReview()
  if(!pageReview&&(!text||picker.getItems().length!==1||text.length>40))return scanPages(true)
  if(!pageReview&&!ready)return message('單張手動模式需要清楚的橫式照片；亦可使用整頁辨識。')
  let records
  if(pageReview){
    try{const selected=safeReviewedRecords(pageReview);records=selected.records;if(selected.distinct<4)throw Error('FS-SAMPLE-004：自動排除重疊及無效樣本後不足四種字，請加入較清楚的照片。')}
    catch(e){return message(e.message)}
    text=''
  }
  if(!/^[一-鿿㐀-䶿]*$/.test(text))return message('請只填中文，移除標點與數字。')
  const rev=++revision
  clearResult()
  busy(true)
  message('正在辨識與比對筆跡…')
  let worker
  try{
    const body=pageReview?null:await new Promise(resolve=>$('canvas').toBlob(resolve))
    if(!pageReview&&!body)throw Error('FS-SAMPLE-001：無法取得照片。')
    let pages
    if(pageReview){
      pages=[]
      for(const canvas of pageReview.canvases){
        if(rev!==revision)return
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
        if(!blob)throw Error('FS-PAGE-002：無法讀取頁面。')
        pages.push(await blob.arrayBuffer())
      }
    }
    if(rev!==revision)return
    message('正在載入本機字體引擎，首次使用需要一些時間…')
    worker=active=new Worker('engine.js?v=0.5-preview4')
    const photo=body?await body.arrayBuffer():null
    if(rev!==revision)return
    const {report:r,bytes}=await new Promise((resolve,reject)=>{
      worker.onerror=()=>reject(Error('引擎啟動失敗，請重試。'))
      worker.onmessage=({data})=>{
        if(rev!==revision)return
        if(data.error)return reject(Error(data.error))
        if(data.status){message(data.status);return;}
        if(data.report)return resolve(data)
        $('bar').value=data.done/data.total
        message('生成與檢查字形中　'+data.done+' / '+data.total)
      }
      if(pages)worker.postMessage({pages,records,fontName,scope:$('scope').value,pageDiagnostics:pageReview.diagnostics,ocrModelFailures:pageReview.modelFailures},pages)
      else worker.postMessage({photo,text,fontName,scope:$('scope').value},[photo])
    })
    if(rev!==revision)return
      const font=await new FontFace('Studio'+rev,bytes).load()
      if(rev!==revision)return
      document.fonts.add(face=font)
      $('ink').style.fontFamily=font.family
      $('phrase').style.fontFamily=font.family
      $('result-size')?.oninput()
      let filename=fontName.replace(/[<>:"/\\|?*]/g,'_').replace(/[. ]+$/g,'')||'FontStudio'
      if(/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(filename))filename='Font-'+filename
      $('save').download=filename+'.ttf'
      $('report').download=filename+'-report.json'
      $('save').href=URL.createObjectURL(new Blob([bytes],{type:'font/ttf'}))
      $('report').href=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:'application/json'}))
      supported=new Set(r.characters+' ')
      $('phrase').oninput()
      if(!pages)$('labels').value=r.sample_text
      $('summary').textContent='收錄中文 '+r.target_count+' 字，直接取樣 '+r.direct_count+' 字，降低強度 '+r.style_reduced.length+' 字，沿用基礎字形 '+r.style_fallback.length+' 字。'
      $('summary').textContent+=' 幾何防護排除樣本 '+(r.rejected_geometry_samples?.length||0)+' 個；英數與符號沿用基礎字型。'
      $('result').hidden=false
      void globalThis.FontStudioLibrary?.acceptGenerated(bytes,$('scope').value,member?.uid,r.font_name||fontName)
      message(pages?'預覽生成完成；已採用 '+r.sample_count+' 個有效樣本，生成時排除 '+r.rejected_samples.length+' 個不可靠樣本。':'生成完成，請核對辨識文字。')
      $('result').scrollIntoView({behavior:'smooth'})
  }catch(e){
    if(rev===revision)message(e.message||'FS-GENERATE-008：生成失敗。')
  }finally{
    worker?.terminate()
    if(rev===revision){busy(false);active=null}
  }
}

/* Source-first proof is deliberately isolated from Classic TTF and publication. */
function clearSourceResult(){
  $('source-result').hidden=true;
  $('source-samples').replaceChildren();$('source-glyphs').replaceChildren();
  $('source-original').removeAttribute('src');
  if(sourceOriginalURL)URL.revokeObjectURL(sourceOriginalURL);
  sourceOriginalURL=null;
}
function proofImage(uri,alt){
  if(typeof uri!=='string'||!uri.startsWith('data:image/png;base64,'))throw Error('試樣影像格式錯誤。');
  const img=document.createElement('img');img.src=uri;img.alt=alt;return img;
}
function renderSourceProof(result,file){
  clearSourceResult();
  const groups=result.groups||{};const glyphs=result.glyphs||{};
  let count=0;
  for(const d of ['horizontal','vertical'])for(const row of groups[d]||[]){
    $('source-samples').append(proofImage(row.image,d==='horizontal'?'原稿橫筆':'原稿豎筆'));
  }
  for(const c of '一二三十工王'){
    const card=document.createElement('div');card.className='source-card';
    const title=document.createElement('b');title.textContent=c;card.append(title);
    if(glyphs[c]?.image){card.append(proofImage(glyphs[c].image,c+' 重建字形'));count++;}
    else {const p=document.createElement('p');p.textContent=glyphs[c]?.reason||'證據不足';card.append(p);}
    $('source-glyphs').append(card);
  }
  $('source-summary').textContent='橫筆 '+(groups.horizontal?.length||0)+'、豎筆 '+(groups.vertical?.length||0)+'；生成 '+count+'/6 字。'+(result.meta?' 排除不可靠筆畫 '+result.meta.rejected+' 個；局部 4 倍灰階取樣，'+result.meta.output_px+' px 輸出；平滑重繪 '+(result.meta.redrawn||0)+' 個筆畫。':'');
  sourceOriginalURL=URL.createObjectURL(file);$('source-original').src=sourceOriginalURL;
  $('source-result').hidden=false;$('source-result').scrollIntoView({behavior:'smooth'});
}
function syncEngine(){
  const source=$('engine-mode').value==='source';
  $('classic-settings').hidden=source;$('source-mode-note').hidden=!source;
  $('scan-pages').hidden=source;
  $('source-ai-controls').hidden=!source;
  $('page-review').hidden=source||!pageReview;
  $('go').textContent=source?'生成本機試作字型':'生成字體';
}
$('engine-mode').onchange=()=>{if(!generating){syncEngine();message('');}};
function sourceRequest(worker,signal){
  return (data,transfer=[])=>new Promise((resolve,reject)=>{
      const abort=()=>reject(signal.reason);
      signal.addEventListener('abort',abort,{once:true});
      const finish=(err,value)=>{
        signal.removeEventListener('abort',abort);
        if(err)reject(err);else resolve(value);
      };
      worker.onerror=()=>finish(Error('試作字型引擎啟動失敗。'));
      worker.onmessage=({data})=>{
        if(data.error)return finish(Error(data.error));
        if(data.status)return message(data.status);
        if(data.result)finish(null,data.result);
      };
      worker.postMessage(data,transfer);
    });
}

const classicGenerate=$('go').onclick;
$('go').onclick=async()=>{
  if($('engine-mode').value!=='source')return classicGenerate();
  if(generating||picker.isEditing()||!currentFile)return message('請先選取一張原稿照片。');
  const file=currentFile, before=revision;
  if(file.size>25*1024*1024)return message('請裁切至 25 MB 以內。');
  try{
    if(!globalThis.FontStudioLibrary)throw Error('無法驗證登入，請重新開啟 LF。');
    await globalThis.FontStudioLibrary.authorize();
  }catch(e){return message(e.message);}
  if(generating||revision!==before||currentFile!==file||$('engine-mode').value!=='source')return;
  const rev=++revision;clearResult();busy(true);message('正在載入原稿筆畫引擎…');
  let worker;
  const controller=new AbortController();
  try{
    const bytes=await file.arrayBuffer();
    if(rev!==revision)return;
    worker=new Worker('source-proof-worker.js?v=6');
    active={terminate:()=>{controller.abort();worker.terminate();}};
    const call=sourceRequest(worker,controller.signal);
    const result=await call({bytes},[bytes]);
    if(rev!==revision)return;
    renderSourceProof(result,file);
    const boxes=Object.values(result.groups).flat().map(row=>row.box);
    if(!boxes.length){message('找不到足夠的原稿筆畫，請裁切有分離橫筆或豎筆的區域。');return;}
    message('正在編譯本機試作字型…');
    const source=await file.arrayBuffer();
    if(rev!==revision)return;
    const draft=await call({fontStep:'draft',bytes:source,boxes},[source]);
    if(rev!==revision)return;
    const structurallyValid=Object.keys(draft.glyphs).filter(c=>draft.glyphs[c].image);
    if(!structurallyValid.length){message('目前只完成影像預覽，沒有符合結構檢查的試作字。');return;}
    const font=await call({fontStep:'export',reviewed:structurallyValid});
    if(rev!==revision)return;
    await globalThis.FontStudioStrokeAnalysis.renderFont($('source-font-result'),font,[],controller.signal);
    if(rev===revision)message('本機試作字型完成，可以試寫及下載。');
  }catch(e){if(rev===revision)message(e.message||'原稿試樣未完成。');}
  finally{worker?.terminate();if(rev===revision){active=null;busy(false);syncEngine();}}
};
syncEngine();

$('source-analyze').onclick=async()=>{
  if(generating||picker.isEditing()||!currentFile||$('engine-mode').value!=='source')return;
  if(!confirm('將最多六張原稿筆畫局部裁圖及試作字形送往 Google Gemini 免費服務，用於筆畫分析與字型審核。Google 可能使用提交內容改善服務。請先裁切所需局部，並僅提交可分享的原稿。是否繼續？'))return;
  const file=currentFile,rev=++revision,controller=new AbortController();
  let worker;
  active={terminate:()=>{controller.abort();worker?.terminate();}};
  clearResult();busy(true);message('正在準備筆畫分析…');
  try{
    const token=await globalThis.FontStudioLibrary.analysisToken();
    if(rev!==revision)return;
    const bytes=await file.arrayBuffer();
    if(rev!==revision)return;
    worker=new Worker('source-proof-worker.js?v=6');
    const proof=await new Promise((resolve,reject)=>{
      controller.signal.addEventListener('abort',()=>reject(controller.signal.reason),{once:true});
      worker.onerror=()=>reject(Error('筆畫試樣引擎啟動失敗。'));
      worker.onmessage=({data})=>{
        if(data.error)return reject(Error(data.error));
        if(data.status)return message(data.status);
        if(data.result)return resolve(data.result);
      };
      worker.postMessage({bytes,strokeSamplesOnly:true},[bytes]);
    });
    worker.terminate();
    const prepared=await globalThis.FontStudioStrokeAnalysis.prepare(file,proof.groups);
    if(rev!==revision)return;
    message('Google Gemini 正在分析原稿筆畫…');
    const result=await globalThis.FontStudioStrokeAnalysis.analyze(prepared,token,controller.signal);
    if(rev!==revision)return;
    const library=globalThis.FontStudioStrokeAnalysis.makeLibrary(prepared,result);
    globalThis.FontStudioStrokeAnalysis.render($('source-ai-result'),library);
    if(!library.samples.length){message('這次沒有可用於字型的筆畫，請改用筆畫更清晰的原稿。');return;}
    const fontWorker=worker=new Worker('source-proof-worker.js?v=6');
    const sendWorker=sourceRequest(fontWorker,controller.signal);
    const fontBytes=await file.arrayBuffer();
    if(rev!==revision)return;
    const draft=await sendWorker({fontStep:'draft',bytes:fontBytes,boxes:library.samples.map(r=>r.box)},[fontBytes]);
    if(rev!==revision)return;
    message('正在比對原稿和試作字形…');
    const first=await globalThis.FontStudioStrokeAnalysis.reviewFont(draft.glyphs,prepared,library,token,controller.signal);
    if(rev!==revision)return;
    const reports=[{...first,round:1}],passed=[...first.passed];
    if(first.revise.length){
      message('正在重新套用較接近原稿的筆畫輪廓並複審…');
      try{
        const repair=await sendWorker({fontStep:'repair',reviewed:passed});
        if(rev!==revision)return;
        const second=await globalThis.FontStudioStrokeAnalysis.reviewFont(repair.glyphs,prepared,library,token,controller.signal);
        if(rev!==revision)return;
        reports.push({...second,round:2});passed.push(...second.passed);
      }catch(e){
        if(rev!==revision||!passed.length)throw e;
        reports.push({round:2,model:'服務未完成',passed:[]});
      }
    }
    if(!passed.length)throw Error('AI 尚未審核通過可編入字型的字。你可以下載本輪原稿筆畫庫。');
    const font=await sendWorker({fontStep:'export',reviewed:passed});
    if(rev!==revision)return;
    await globalThis.FontStudioStrokeAnalysis.renderFont($('source-font-result'),font,reports,controller.signal);
    if(rev===revision)message('試作字型完成，可以試寫及下載。');
  }catch(e){if(rev===revision)message(e.message||'AI 筆畫分析未完成。');}
  finally{worker?.terminate();if(rev===revision){active=null;busy(false);}}
};
