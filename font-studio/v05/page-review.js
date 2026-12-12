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
async function scanFontPages(items,{onWorker,onStatus,isCurrent}){
  const canvases=[],all=[],diagnostics=[];
  if(items.length>12)throw Error('FS-PAGE-001：每次最多處理 12 張照片，請先移除其他照片。');
  const ocr=await Tesseract.createWorker('chi_tra',1,{
    langPath:new URL('./',location.href).href,gzip:false,
    workerPath:'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/worker.min.js',
    corePath:'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0'
  });
  if(!isCurrent()){await ocr.terminate();return null;}
  onWorker(ocr);
  try{
    for(let page=0;page<items.length;page++){
      if(!isCurrent())return null;
      onStatus('正在分析第 '+(page+1)+' / '+items.length+' 張照片…');
      const bitmap=await createImageBitmap(items[page].file);
      const canvas=document.createElement('canvas'),scale=Math.min(1,3000/Math.max(bitmap.width,bitmap.height));
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
      canvases.push(canvas);
      const modes=[];
      for(const mode of [6,5,11]){
        if(!isCurrent())return null;
        await ocr.setParameters({tessedit_pageseg_mode:String(mode)});
        const {data}=await ocr.recognize(canvas,{}, {blocks:true});
        if(!isCurrent())return null;
        modes.push({mode,rows:pageCandidates(data,page,canvas.width,canvas.height)});
      }
      const chosen=chooseCandidates(modes);
      diagnostics.push({page,mode:chosen.mode,candidates:chosen.rows.length});
      all.push(...chosen.rows);
    }
    return {canvases,rows:limitCandidates(all),diagnostics,total:all.length,files:items.map(i=>i.file)};
  }finally{await ocr.terminate().catch(()=>{});}
}
function renderFontReview(root,review){
  root.replaceChildren();
  const heading=document.createElement('p');
  heading.textContent='辨識 '+review.total+' 個候選字；顯示 '+review.rows.length+' 個。請核對字形與文字，取消不正確或不清楚的樣本。至少保留四種不同的字。';
  root.append(heading);
  const grid=document.createElement('div');grid.className='review-grid';
  for(const row of review.rows){
    const card=document.createElement('div');card.className='review-card';
    const [x,y,r,b]=row.box,crop=document.createElement('canvas');crop.width=r-x;crop.height=b-y;
    crop.getContext('2d').drawImage(review.canvases[row.page],x,y,r-x,b-y,0,0,r-x,b-y);
    const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=row.confidence>=80;checkbox.setAttribute('aria-label','使用此樣本');
    const input=document.createElement('input');input.type='text';input.maxLength=1;input.value=row.char;input.setAttribute('aria-label','校正單字');
    const note=document.createElement('small');note.textContent='第 '+(row.page+1)+' 張 · '+Math.round(row.confidence)+'%';
    const controls=document.createElement('div');controls.className='review-controls';controls.append(checkbox,input);
    card.append(crop,controls,note);grid.append(card);row.checkbox=checkbox;row.input=input;
  }
  root.append(grid);root.hidden=false;
}
function reviewedRecords(review){
  return review.rows.filter(r=>r.checkbox.checked).map(r=>{
    const char=r.input.value.trim();
    if(!/^[\u3400-\u9fff]$/.test(char))throw Error('FS-OCR-002：每個已選取樣本須填入一個正確的中文字。');
    return {page:r.page,char,box:r.box};
  });
}
if(typeof module!=='undefined')module.exports={pageCandidates,chooseCandidates,limitCandidates,reviewedRecords};
