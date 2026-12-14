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

  async function analyze(prepared, token, signal) {
    const response = await fetch(new URL('../api/font-studio-strokes', location.href), {
      method: 'POST', signal, body: JSON.stringify({crops:prepared.samples.map(row=>row.submitted)}),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', 'X-Font-Studio-Consent': 'google-crop-v1' }
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.analysis) throw Error(errors[result?.why] || 'AI 分析暫時無法完成。');
    return result;
  }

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
  global.FontStudioStrokeAnalysis = { prepare, analyze, makeLibrary, render };
})(globalThis);
