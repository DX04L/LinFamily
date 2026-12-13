'use strict';
function pageCandidates(data,page,width,height){
  const out=[];
  const words=(data.blocks||[]).flatMap(b=>(b.paragraphs||[]).flatMap(p=>(p.lines||[]).flatMap(l=>l.words||[])));
  for(const word of words){
    const symbols=word.symbols?.length?word.symbols:([...(word.text||'')].length===1?[word]:[]);
    for(const symbol of symbols){
      const char=(symbol.text||'').trim(), b=symbol.bbox, confidence=Number(symbol.confidence??word.confidence);
      if(!/^[\u3400-\u9fff]$/.test(char)||!b||!Number.isFinite(confidence)||confidence<35)continue;
      if(![b.x0,b.y0,b.x1,b.y1].every(Number.isFinite))continue;
      const box=[Math.max(0,Math.floor(b.x0)),Math.max(0,Math.floor(b.y0)),Math.min(width,Math.ceil(b.x1)),Math.min(height,Math.ceil(b.y1))];
      const w=box[2]-box[0],h=box[3]-box[1];
      if(Math.min(w,h)<8||Math.max(w,h)>4*Math.min(w,h))continue;
      out.push({page,char,box,confidence});
    }
  }
  return out;
}
function chooseCandidates(modes){
  const score=rows=>rows.reduce((n,r)=>n+(r.confidence>=80?1:r.confidence>=55?.25:0),0);
  return modes.slice().sort((a,b)=>score(b.rows)-score(a.rows))[0]||{mode:'none',rows:[]};
}
function limitCandidates(rows,limit=160){
  const sorted=rows.slice().sort((a,b)=>b.confidence-a.confidence);
  const seen=new Map(), unique=[], repeated=[];
  for(const row of sorted){const count=seen.get(row.char)||0;if(count===0)unique.push(row);else if(count<4)repeated.push(row);seen.set(row.char,count+1);}
  return [...unique,...repeated].slice(0,limit);
}
// Conservative automatic sample selection. Confidence is a heuristic, not a verified label.
function sampleOverlap(a,b){
  if(a.page!==b.page)return 0;
  const x=a.box,y=b.box,area=(x[2]-x[0])*(x[3]-x[1]),other=(y[2]-y[0])*(y[3]-y[1]);
  if(area<=0||other<=0)return 0;
  return Math.max(0,Math.min(x[2],y[2])-Math.max(x[0],y[0]))*Math.max(0,Math.min(x[3],y[3])-Math.max(x[1],y[1]))/Math.min(area,other);
}
function usableSampleCrop(row,canvases){
  const canvas=canvases[row.page],b=row.box;
  if(!canvas||!Array.isArray(b)||b.length!==4||!b.every(Number.isInteger))return false;
  const [x,y,r,z]=b,w=r-x,h=z-y;
  if(x<0||y<0||r>canvas.width||z>canvas.height||Math.min(w,h)<8||Math.max(w,h)>4*Math.min(w,h))return false;
  try{
    const d=canvas.getContext('2d').getImageData(x,y,w,h).data,n=w*h,hist=new Uint32Array(256),gray=new Uint8Array(n);
    let sum=0;
    for(let i=0;i<n;i++){const v=Math.round(.299*d[4*i]+.587*d[4*i+1]+.114*d[4*i+2]);gray[i]=v;hist[v]++;sum+=v;}
    let count=0,part=0,max=-1,threshold=0;
    for(let v=0;v<255;v++){count+=hist[v];part+=v*hist[v];if(!count||count===n)continue;const score=count*(n-count)*(part/count-(sum-part)/(n-count))**2;if(score>max){max=score;threshold=v;}}
    if(max<=0)return false;
    let ink=0,left=0,right=0,top=0,bottom=0,l=w,rgt=-1,u=h,bottomY=-1;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(gray[j*w+i]<=threshold){
      ink++;l=Math.min(l,i);rgt=Math.max(rgt,i);u=Math.min(u,j);bottomY=Math.max(bottomY,j);
      if(i===0)left++;if(i===w-1)right++;if(j===0)top++;if(j===h-1)bottom++;
    }
    if(ink<12||ink/n<.015||ink/n>.72||Math.min(rgt-l+1,bottomY-u+1)<2)return false;
    if(Math.min(w,h)>=12&&((top/w>.95&&bottom/w>.95)||(left/h>.95&&right/h>.95)))return false;
    return true;
  }catch{return false;}
}
function autoSelectSamples(rows,canvases,diagnostics=[],limit=160,quality=usableSampleCrop){
  const valid=rows.filter(r=>quality(r,canvases));
  const eligible=valid.filter(r=>/^[\u3400-\u9fff]$/.test(r.char||'')&&Number.isFinite(r.confidence)&&r.confidence>=85&&!diagnostics[r.page]?.layout_failed&&(!(diagnostics[r.page]?.layout_box_candidates>0)||r.source==='ruled-ocr'));
  // Conflicting labels for the same physical crop and broad boxes containing two
  // separate glyphs are uncertain; discard rather than guess.
  const ambiguous=new Set();
  for(let i=0;i<eligible.length;i++){
    const a=eligible[i],contained=[];
    for(let j=0;j<eligible.length;j++){
      if(i===j)continue;const b=eligible[j],overlap=sampleOverlap(a,b);
      if(overlap<.65)continue;
      const ar=(a.box[2]-a.box[0])*(a.box[3]-a.box[1]),br=(b.box[2]-b.box[0])*(b.box[3]-b.box[1]);
      if(ar>=1.6*br)contained.push(b);
      if(ar/br>=.625&&ar/br<=1.6&&a.char!==b.char){ambiguous.add(a);ambiguous.add(b);}
    }
    if(contained.some((b,j)=>contained.slice(j+1).some(c=>sampleOverlap(b,c)<.15)))ambiguous.add(a);
  }
  const sorted=eligible.filter(r=>!ambiguous.has(r)).sort((a,b)=>b.confidence-a.confidence);
  const kept=[],seen=new Set();
  // Prefer distinct characters before repeated evidence, within a fixed sample budget.
  for(const pass of [0,1])for(const r of sorted){
    if(kept.length>=limit)break;
    if(pass===0&&seen.has(r.char)||pass===1&&!seen.has(r.char))continue;
    if(kept.includes(r)||kept.some(k=>sampleOverlap(k,r)>=.65)||kept.filter(k=>k.char===r.char).length>=4)continue;
    kept.push(r);seen.add(r.char);
  }
  return {rows:kept.map(r=>({...r,checked:true})),total:rows.length,qualityPassed:valid.length,eligible:eligible.length,accepted:kept.length,distinct:seen.size,skipped:rows.length-kept.length};
}
function safeReviewedRecords(review,quality=usableSampleCrop){
  const records=[],counts=new Map();let skipped=0;
  for(const r of review.rows){
    if(!(r.checkbox?.checked??r.checked))continue;
    const char=(r.input?.value??r.char??'').trim(),record={page:r.page,char,box:r.box};
    if(!/^[\u3400-\u9fff]$/.test(char)||!quality(record,review.canvases)||(counts.get(char)||0)>=4||records.some(k=>sampleOverlap(k,record)>=.65)){skipped++;continue;}
    records.push(record);counts.set(char,(counts.get(char)||0)+1);
  }
  return {records,skipped,distinct:counts.size};
}
async function scanFontPages(items,{onWorker,onStatus,isCurrent}){
  const canvases=[],all=[],diagnostics=[],preparedPages=[],modelFailures=[],pageFailures=[];
  if(items.length>12)throw Error('FS-PAGE-001：每次最多處理 12 張照片，請先移除其他照片。');
  for(let page=0;page<items.length;page++){
    if(!isCurrent())return null;
    onStatus('正在清理第 '+(page+1)+' / '+items.length+' 張照片…');
    let bitmap;
    try{
      bitmap=await createImageBitmap(items[page].file);
      if(!isCurrent())return null;
      const canvas=document.createElement('canvas'),scale=Math.min(1,3000/Math.max(bitmap.width,bitmap.height),Math.sqrt(24000000/items.length/(bitmap.width*bitmap.height)));
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      const ctx=canvas.getContext('2d');
      if(!ctx)throw Error('canvas');
      const draw=()=>{ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);};
      draw();
      let prepared;
      try{prepared=prepareFontPage(canvas);}
      catch{draw();prepared={canvas,angle:0,removedRows:0,removedCols:0,cleanupFallback:true};}
      canvases.push(prepared.canvas);preparedPages.push({...prepared,sourcePage:page});
    }catch{pageFailures.push({page,stage:'decode'});}
    finally{try{bitmap?.close();}catch{}}

  }
  if(!canvases.length)throw Error('FS-PAGE-002：無法讀取任何照片，請使用清楚的 JPEG 或 PNG。');
  const candidates=canvases.map(()=>[]);
  async function runModel(lang,modes){
    let ocr;
    try{
      if(!isCurrent())return;
      ocr=await Tesseract.createWorker(lang,1,{
        langPath:new URL('./',location.href).href,gzip:false,
        workerPath:'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/worker.min.js',
        corePath:'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0'
      });
      if(!isCurrent())return;
      onWorker(ocr);
      for(let page=0;page<canvases.length;page++){
        const clean=canvases[page];
        for(const mode of modes){
          if(!isCurrent())return;
          onStatus('正在'+(lang==='chi_tra_vert'?'直排':'橫排')+'辨識第 '+(page+1)+' / '+canvases.length+' 張照片…');
          try{
            await ocr.setParameters({tessedit_pageseg_mode:String(mode)});
            const {data}=await ocr.recognize(clean,{}, {blocks:true});
            if(!isCurrent())return;
            candidates[page].push({mode,lang,rows:pageCandidates(data,page,clean.width,clean.height)});
          }catch{if(isCurrent())modelFailures.push(lang+':'+mode+':page'+page);}
        }
      }
    }catch(e){if(isCurrent())modelFailures.push(lang);}
    finally{try{if(ocr)await ocr.terminate();}catch{if(isCurrent())modelFailures.push(lang+':cleanup');}finally{onWorker(null);}}
  }
  await runModel('chi_tra',[6,11]);
  if(!isCurrent())return null;
  await runModel('chi_tra_vert',[5]);
  if(!isCurrent())return null;
  const layouts=[];
  for(let page=0;page<canvases.length;page++){
    const chosen=chooseCandidates(candidates[page]),p=preparedPages[page];
    diagnostics.push({page,mode:chosen.mode,lang:chosen.lang||null,candidates:chosen.rows.length,deskew:p.angle,removedRows:p.removedRows,removedCols:p.removedCols,source_page:p.sourcePage,cleanup_fallback:!!p.cleanupFallback});
    all.push(...chosen.rows);
    const canvas=canvases[page],w=canvas.width,h=canvas.height;
    let layout;
    try{
      const pixels=canvas.getContext('2d').getImageData(0,0,w,h).data,gray=new Uint8Array(w*h);
      for(let i=0;i<gray.length;i++)gray[i]=Math.round(.299*pixels[i*4]+.587*pixels[i*4+1]+.114*pixels[i*4+2]);
      layout=ruledColumnBoxes(gray,w,h);
    }catch{layout={rules:[],boxes:[]};diagnostics[page].layout_failed=true;}
    layouts.push(layout);
    diagnostics[page].ruled_columns=Math.max(0,layout.rules.length-1);
    diagnostics[page].layout_box_candidates=layout.boxes.length;
  }
  let rows=all.slice();
  for(let page=0;page<layouts.length;page++){
    const before=rows.length;
    rows=supplementRuledRows(rows,layouts[page].boxes,page,rows.length+160);
    diagnostics[page].layout_boxes_added=rows.length-before;
  }
  const selection=autoSelectSamples(rows,canvases,diagnostics);
  const reviewRows=selection.distinct>=4?selection.rows:limitCandidates(rows).map(r=>({...r,checked:selection.rows.some(k=>k.page===r.page&&k.char===r.char&&sampleOverlap(k,r)>=.99)}));
  return {canvases,rows:reviewRows,diagnostics,total:all.length,selection,files:items.map(i=>i.file),modelFailures,pageFailures};
}
function boxFromPoints(a,b,w,h){
 const box=[Math.max(0,Math.floor(Math.min(a.x,b.x))),Math.max(0,Math.floor(Math.min(a.y,b.y))),Math.min(w,Math.ceil(Math.max(a.x,b.x))),Math.min(h,Math.ceil(Math.max(a.y,b.y)))];
 const x=box[2]-box[0],y=box[3]-box[1];return Math.min(x,y)>=8&&Math.max(x,y)<=4*Math.min(x,y)?box:null;
}
function attachManualBoxEditor(root,review,grid){
 const wrap=document.createElement('details'),heading=document.createElement('summary');heading.textContent='手動補選／修正單字範圍';wrap.append(heading);
 const select=document.createElement('select');select.setAttribute('aria-label','選擇來源照片');review.canvases.forEach((_,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent='第 '+(i+1)+' 張';select.append(o);});
 const canvas=document.createElement('canvas');canvas.className='manual-page';canvas.setAttribute('aria-label','拖曳框選單字範圍');
 const char=document.createElement('input');char.type='text';char.maxLength=1;char.placeholder='輸入單字';char.setAttribute('aria-label','框選的中文字');
 const save=document.createElement('button');save.type='button';save.textContent='加入單字';
 const cancel=document.createElement('button');cancel.type='button';cancel.textContent='取消修改';
 const info=document.createElement('p');info.textContent='在照片上拖曳框選一個字，輸入正確文字，再加入。';
 let start=null,box=null,editing=null,scale=1; select.value='0';
 function redraw(){
   const src=review.canvases[Number(select.value)];if(!src)return;
   scale=Math.min(1,900/Math.max(src.width,src.height));canvas.width=Math.max(1,Math.round(src.width*scale));canvas.height=Math.max(1,Math.round(src.height*scale));
   const ctx=canvas.getContext('2d');ctx.drawImage(src,0,0,canvas.width,canvas.height);
   if(box){ctx.strokeStyle='#7854d5';ctx.lineWidth=2;ctx.strokeRect(box[0]*canvas.width/src.width,box[1]*canvas.height/src.height,(box[2]-box[0])*canvas.width/src.width,(box[3]-box[1])*canvas.height/src.height);}
 }
 function point(e){const r=canvas.getBoundingClientRect(),src=review.canvases[Number(select.value)];return{x:(e.clientX-r.left)/r.width*src.width,y:(e.clientY-r.top)/r.height*src.height};}
 function reset(){start=null;box=null;editing=null;char.value='';save.textContent='加入單字';redraw();}
 select.onchange=reset;cancel.onclick=reset;
 canvas.onpointerdown=e=>{if(select.disabled)return;start=point(e);canvas.setPointerCapture(e.pointerId);};
 canvas.onpointerup=e=>{if(!start)return;const src=review.canvases[Number(select.value)];box=boxFromPoints(start,point(e),src.width,src.height);start=null;redraw();if(!box)info.textContent='範圍太小或比例不適合，請重新框選。';};
 canvas.onpointercancel=()=>{start=null;};
 save.onclick=()=>{
   if(!box||!/^[\u3400-\u9fff]$/.test(char.value.trim())){info.textContent='請先框選有效範圍並填入一個中文字。';return;}
   if(!editing&&review.rows.length>=160){info.textContent='已達 160 個樣本上限，請先刪除不需要的樣本。';return;}
   for(const row of review.rows){if(row.input)row.char=row.input.value.trim();if(row.checkbox)row.checked=row.checkbox.checked;}
   const record={page:Number(select.value),char:char.value.trim(),box:box.slice(),confidence:null,checked:true};
   if(editing)Object.assign(editing,record);else review.rows.push(record);
   renderFontReview(root,review);
 };
 review.editBox=row=>{wrap.open=true;editing=row;select.value=String(row.page);char.value=row.input?.value||row.char;box=row.box.slice();save.textContent='更新單字';redraw();wrap.scrollIntoView({block:'nearest'});};
 wrap.append(select,info,canvas,char,save,cancel);root.append(wrap);redraw();
}
function renderFontReview(root,review){
  root.replaceChildren();
  for(const row of review.rows){delete row.input;delete row.checkbox;}
  const heading=document.createElement('p');
  const stats=review.selection;
  heading.textContent=stats?'候選 '+stats.total+' 個；品質初檢 '+stats.qualityPassed+' 個；自動採用 '+stats.accepted+' 個（'+stats.distinct+' 種字）；跳過 '+stats.skipped+' 個。':'樣本可選擇性校正。';
  root.append(heading);
  const grid=document.createElement('div');grid.className='review-grid';
  function populate(){
  if(grid.childElementCount)return;
  for(const row of review.rows){
    const card=document.createElement('div');card.className='review-card';
    const [x,y,r,b]=row.box,crop=document.createElement('canvas');crop.width=r-x;crop.height=b-y;
    crop.getContext('2d').drawImage(review.canvases[row.page],x,y,r-x,b-y,0,0,r-x,b-y);
    const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=row.checked??(row.confidence>=80);checkbox.setAttribute('aria-label','使用此樣本');
    const input=document.createElement('input');input.type='text';input.maxLength=1;input.value=row.char;input.setAttribute('aria-label','校正單字');
    const note=document.createElement('small');note.textContent='第 '+(row.page+1)+' 張 · '+(row.source==='ruled-layout'&&!row.char?'待填字':row.source==='ruled-ocr'?'OCR 建議，待確認':row.confidence===null?'手動':Math.round(row.confidence)+'%');
    const controls=document.createElement('div');controls.className='review-controls';controls.append(checkbox,input);
    const edit=document.createElement('button');edit.type='button';edit.textContent='調整範圍';edit.onclick=()=>review.editBox(row);
    const remove=document.createElement('button');remove.type='button';remove.textContent='移除';remove.onclick=()=>{for(const r of review.rows){r.char=r.input.value.trim();r.checked=r.checkbox.checked;}review.rows=review.rows.filter(r=>r!==row);renderFontReview(root,review);};
    card.append(crop,controls,note,edit,remove);grid.append(card);row.checkbox=checkbox;row.input=input;
  }
  }
  const details=document.createElement('details'),summary=document.createElement('summary');
  summary.textContent='檢視／校正樣本（選用）';details.append(summary,grid);root.append(details);
  details.addEventListener('toggle',()=>{if(details.open)try{populate();}catch{grid.replaceChildren();summary.textContent='樣本預覽暫不可用；不影響自動生成';}});
  try{attachManualBoxEditor(root,review,grid);}catch{/* Optional manual editor must never block generation. */}
  root.hidden=false;
}
function reviewedRecords(review){
  const records=review.rows.filter(r=>r.checkbox.checked).map(r=>{
    const char=r.input.value.trim();
    if(!/^[\u3400-\u9fff]$/.test(char))throw Error('FS-OCR-002：每個已選取樣本須填入一個正確的中文字。');
    return {page:r.page,char,box:r.box};
  });
  for(let i=0;i<records.length;i++){
    const a=records[i],x=a.box,area=(x[2]-x[0])*(x[3]-x[1]);
    for(let j=0;j<i;j++){
      const b=records[j],y=b.box;if(a.page!==b.page)continue;
      const other=(y[2]-y[0])*(y[3]-y[1]);
      const overlap=Math.max(0,Math.min(x[2],y[2])-Math.max(x[0],y[0]))*Math.max(0,Math.min(x[3],y[3])-Math.max(x[1],y[1]));
      if(100*overlap>=65*Math.min(area,other))throw Error('FS-SAMPLE-006：同一照片有重疊的單字框，請取消重複樣本或調整範圍。');
    }
  }
  return records;
}
if(typeof module!=='undefined')module.exports={pageCandidates,chooseCandidates,limitCandidates,reviewedRecords,boxFromPoints,autoSelectSamples,safeReviewedRecords,usableSampleCrop,sampleOverlap};
