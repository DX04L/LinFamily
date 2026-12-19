(function (global) {
  const family = { horizontal:'橫', vertical:'豎', 'falling-left':'撇', 'falling-right':'捺', dot:'點', turn:'折', hook:'鉤', other:'其他' };
  const errors = {
    not_configured:'預覽端點無法讀到既有 Gemini 設定。',
    quota:'Google 免費額度或服務限流已達上限。',
    forbidden:'僅已授權的 LF 會員可分析。',
    invalid_crop:'請將原稿裁成更小的局部後再試。',
    bad_output:'AI 未回傳完整的筆畫分析，請再試一次。'
  };
  const canvas = (width,height) => Object.assign(document.createElement('canvas'),{width,height});

  async function prepare(file, groups) {
    const bitmap = await createImageBitmap(file);
    try {
      const candidates = ['horizontal','vertical'].flatMap(direction => (groups[direction] || []).slice(0,3).map(row=>({...row,direction})));
      if (!candidates.length) throw Error('試樣引擎未找到可分離的橫筆或豎筆。');
      const samples = candidates.map(({box, image, direction}, i) => {
        const [x,y,right,bottom] = box, width = right - x, height = bottom - y;
        if (width < 1 || height < 1 || right > bitmap.width || bottom > bitmap.height || x < 0 || y < 0) {
          throw Error(errors.invalid_crop);
        }
        const original = canvas(width,height), ink = original.getContext('2d');
        ink.drawImage(bitmap,x,y,width,height,0,0,width,height);
        const scale = Math.min(1, 240 / Math.max(width,height));
        const w = Math.max(1,Math.round(width*scale)), h = Math.max(1,Math.round(height*scale));
        const thumbnail = canvas(w+16,h+16), paint = thumbnail.getContext('2d');
        paint.fillStyle = 'white';
        paint.fillRect(0,0,thumbnail.width,thumbnail.height);
        paint.drawImage(original,8,8,w,h);
        return { id:i+1,box,direction,original:original.toDataURL('image/png'),redraw:image,submitted:thumbnail.toDataURL('image/png').split(',')[1] };
      });
      const digest = await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
      const sha256 = Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
      return { source:{sha256,width:bitmap.width,height:bitmap.height},samples };
    } finally { bitmap.close(); }
  }

  async function send(payload, token, signal) {
    const response = await fetch(new URL('../../api/font-studio-strokes', location.href), {
      method: 'POST', signal, body: JSON.stringify(payload),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', 'X-Font-Studio-Consent': 'google-crop-v1' }
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.analysis) throw Error(errors[result?.why] || 'AI 分析暫時無法完成。');
    return result;
  }

  const analyze = (prepared,token,signal) => send({crops:prepared.samples.map(row=>row.submitted)},token,signal);

  function makeLibrary(prepared, result) {
    const byId = new Map(result.analysis.strokes.map(row=>[row.id,row]));
    const samples = [], rejected = [];
    for (const {id,box,direction,original,redraw} of prepared.samples) {
      const row = byId.get(id);
      if (row?.evidence !== 'observed') { rejected.push({id,box,detail:row?.detail || '無分析資料'}); continue; }
      if (row.family !== direction) { rejected.push({id,box,detail:'AI 判斷與原稿試樣方向不一致。'+row.detail}); continue; }
      samples.push({id,box,original,redraw,family:row.family,detail:row.detail});
    }
    return { schema:1,source:prepared.source,model:result.model,extractor:'source-first-v0.3',samples,rejected };
  }

  function render(node, library) {
    const title = document.createElement('p');
    title.textContent = library.model + ' · 原稿筆畫庫 ' + library.samples.length + ' 筆，待確認 ' + library.rejected.length + ' 筆。';
    const list = document.createElement('ol');
    for (const row of library.samples) {
      const item = document.createElement('li'), photo = document.createElement('img');
      photo.src = row.original;
      photo.alt = '原稿筆畫 ' + row.id;
      photo.style.maxWidth = '100%';
      item.append(photo, document.createTextNode(' ' + (family[row.family] || row.family) + ' · ' + row.detail));
      list.append(item);
    }
    for (const row of library.rejected) {
      const item = document.createElement('li');
      item.textContent = '待確認 ' + row.id + ' · ' + row.detail;
      list.append(item);
    }
    const download = document.createElement('button');
    download.type = 'button';
    download.textContent = '下載本機筆畫庫';
    download.disabled = !library.samples.length;
    download.onclick = () => {
      const link = document.createElement('a');
      link.download = 'source-strokes-' + library.source.sha256.slice(0,12) + '.json';
      const url = URL.createObjectURL(new Blob([JSON.stringify(library,null,2)],{type:'application/json'}));
      link.href = url;
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
    node.replaceChildren(title, list, download);
    node.hidden = false;
  }
  const loadImage = src => new Promise((resolve,reject) => {
    const image = new Image();
    image.onload=()=>resolve(image);
    image.onerror=()=>reject(Error('試作字形影像讀取失敗。'));
    image.src=src;
  });

  async function reviewFont(glyphs, prepared, library, token, signal) {
    const rows = Object.entries(glyphs).filter(([,row])=>row.image);
    if (!rows.length) return {passed:[],revise:[],model:''};
    const columns=4, cell=112;
    const sheet=canvas(columns*cell, Math.ceil(rows.length/columns)*cell);
    const ctx=sheet.getContext('2d');
    ctx.fillStyle='white';ctx.fillRect(0,0,sheet.width,sheet.height);
    const images=await Promise.all(rows.map(([,row])=>loadImage(row.image)));
    images.forEach((image,i)=>{
      const x=i%columns*cell,y=Math.floor(i/columns)*cell;
      ctx.drawImage(image,x+12,y+18,88,88);
      ctx.fillStyle='#111';ctx.font='bold 14px sans-serif';ctx.fillText(String(i+1),x+8,y+16);
    });
    const sources = [...new Map(library.samples.map(row=>[row.family,row.id])).values()]
      .map(id=>prepared.samples.find(row=>row.id===id)?.submitted).filter(Boolean);
    const result=await send({review:rows.map(([c])=>c).join(''),crops:[sheet.toDataURL('image/png').split(',')[1],...sources]},token,signal);
    const passed=[],revise=[];
    for (const {id,decision,detail} of result.analysis.glyphs) {
      if (decision==='pass') passed.push(rows[id-1][0]);
      else revise.push({character:rows[id-1][0],detail});
    }
    return {passed,revise,model:result.model};
  }

  let proofFace, proofURL;
  function clearFont(node) {
    if (proofFace) document.fonts.delete(proofFace);
    if (proofURL) URL.revokeObjectURL(proofURL);
    proofFace=proofURL=null;
    node.hidden=true;
    node.replaceChildren();
  }

  async function renderFont(node, result, reports, signal) {
    const familyName='source-proof-' + crypto.randomUUID();
    const blob=new Blob([result.font],{type:'font/ttf'});
    const face=await new FontFace(familyName,result.font).load();
    if (signal.aborted) return;
    clearFont(node);
    proofFace=face;document.fonts.add(face);
    proofURL=URL.createObjectURL(blob);
    const title=document.createElement('b');title.textContent='Source-first 試作字型';
    const summary=document.createElement('p');
    summary.textContent='收錄 '+[...result.characters].length+' 字。可試寫 '+result.characters+'。字型只保存在本機。';
    const input=document.createElement('input');
    input.setAttribute('aria-label','輸入試作字型已收錄的字');
    input.value=result.characters;
    const preview=document.createElement('p');
    preview.style.fontFamily=familyName;
    preview.style.fontSize='52px';
    preview.style.overflowWrap='anywhere';
    const show=()=>{preview.textContent=[...input.value].filter(c=>c===' '||result.characters.includes(c)).join('');};
    input.oninput=show;show();
    const download=document.createElement('a');
    download.href=proofURL;download.download='Font-Studio-Source-Proof.ttf';download.textContent='下載試作 TTF';
    const notes=document.createElement('p');
    notes.textContent=reports.length ? reports.map(r=>'第 '+r.round+' 輪 AI 審核 '+r.model+'，通過 '+r.passed.length+' 字。').join(' ') : '本機結構檢查試作，未送 Google 審核。';
    node.replaceChildren(title,summary,input,preview,download,notes);
    node.hidden=false;node.scrollIntoView({behavior:'smooth'});
  }
  global.FontStudioStrokeAnalysis = { prepare, analyze, makeLibrary, render, reviewFont, renderFont, clearFont };
})(globalThis);
