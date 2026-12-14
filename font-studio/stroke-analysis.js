(function (global) {
  const family = { horizontal:'橫', vertical:'豎', 'falling-left':'撇', 'falling-right':'捺', dot:'點', turn:'折', hook:'鉤', other:'其他' };
  const errors = {
    free_tier_unverified:'研究端點尚未確認 Google 免費額度。',
    quota:'Google 免費額度或服務限流已達上限。',
    forbidden:'僅已授權的 LF 會員可分析。',
    invalid_crop:'請將原稿裁成更小的局部後再試。',
    bad_output:'AI 未回傳可定位的筆畫資料，請改用較清晰的裁圖。'
  };

  async function prepare(file) {
    const bitmap = await createImageBitmap(file);
    try {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      if (Math.min(canvas.width, canvas.height) < 16) throw Error(errors.invalid_crop);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob || blob.size > 1024 * 1024) throw Error(errors.invalid_crop);
      return { canvas, blob };
    } finally { bitmap.close(); }
  }

  async function analyze(blob, token, signal) {
    const response = await fetch(new URL('../api/font-studio-strokes', location.href), {
      method: 'POST', signal, body: blob,
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'image/png', 'X-Font-Studio-Consent': 'google-crop-v1' }
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.analysis) throw Error(errors[result?.why] || 'AI 分析暫時無法完成。');
    return result;
  }

  function render(node, canvas, { analysis, model }) {
    const title = document.createElement('p');
    title.textContent = model + ' · ' + analysis.style;
    const legend = document.createElement('p');
    legend.textContent = '藍框標示模型判斷為可見的墨跡，橙框標示模型推論的區域。';
    const list = document.createElement('ol');
    canvas.style.maxWidth = '100%';
    canvas.setAttribute('aria-label', '送交分析的影像及 AI 筆畫框');
    const ctx = canvas.getContext('2d');
    const step = Math.max(12, canvas.width / 34);
    ctx.font = 'bold ' + step + 'px sans-serif';
    ctx.lineWidth = Math.max(1.5, step / 10);
    analysis.strokes.forEach(({ family: kind, box, evidence, detail }, i) => {
      const [x1,y1,x2,y2] = box.map((n, j) => n * (j % 2 ? canvas.height : canvas.width) / 1000);
      const inferred = evidence === 'inferred';
      ctx.strokeStyle = ctx.fillStyle = inferred ? '#a53f00' : '#0056a3';
      ctx.setLineDash(inferred ? [step / 2, step / 3] : []);
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
      ctx.fillRect(Math.min(x1, canvas.width - step * 2), Math.min(y1, canvas.height - step), step * 2, step);
      ctx.fillStyle = 'white';
      ctx.fillText(String(i + 1), Math.min(x1, canvas.width - step * 2) + 2, Math.min(y1, canvas.height - step) + step * .83);
      const row = document.createElement('li');
      row.textContent = (family[kind] || kind) + ' · ' + (inferred ? '推論' : '可見') + ' · ' + detail;
      list.append(row);
    });
    if (!analysis.strokes.length) legend.textContent = '模型未找到足以定位的筆畫。';
    node.replaceChildren(title, legend, canvas, list);
    node.hidden = false;
  }
  global.FontStudioStrokeAnalysis = { prepare, analyze, render };
})(globalThis);
