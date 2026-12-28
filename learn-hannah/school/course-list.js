/* 快樂小學堂｜共用科目首頁：單一標題、同層學期與全年練習。
   render(root,{icon,title,subtitle,note,importHref,sections:[{term,meta,courses:[{href,name,desc,art,progress()}]}]}).
   舊版單學期 cfg.term / cfg.courses 仍相容；無 progress 的練習卡不顯示星星。 */ 
(function () {
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var painters = new WeakMap();
  function render(root, cfg) {
    var sections = cfg.sections || [cfg];
    var old = painters.get(root);
    if (old) { window.removeEventListener('pageshow', old); window.removeEventListener('storage', old); }
    function card(c, i, si) {
      var art = /^\s*</.test(c.art || '') ? c.art : '<b style="font-size:30px">' + esc(c.art || '') + '</b>';
      var tag = c.href ? 'a' : 'div';
      return '<' + tag + ' class="course-card' + (c.href ? '' : ' course-unavailable') + '"' + (c.href ? ' href="' + esc(c.href) + '"' : '') + ' data-section="' + si + '" data-i="' + i + '"><div class="course-art">' + art + '</div><div><h3 class="zy">' + c.name + '</h3>' + (c.desc ? '<p class="description">' + esc(c.desc) + '</p>' : '') +
        (c.progress ? '<div class="course-status"><span class="course-stars">☆☆☆</span><span class="course-count"></span></div><div class="course-progress"><i></i></div>' : '') + '</div>' + (c.href ? '<span class="course-chevron" aria-hidden="true">›</span>' : '') + '</' + tag + '>';
    }
    var groups = sections.map(function (s, si) {
      var cards = (s.courses || []).map(function(c,i){return card(c,i,si);}).join('');
      return '<details class="course-term"' + (s.open ? ' open' : '') + (s.id ? ' id="' + esc(s.id) + '"' : '') + '><summary class="course-heading"><h2>' + esc(s.term || '') + '</h2>' + (s.meta ? '<small>' + esc(s.meta) + '</small>' : '') + '<span class="course-term-chevron" aria-hidden="true"></span></summary><div class="course-list">' + (cards || '<p class="course-empty">' + esc(s.empty || '目前沒有練習項目。') + '</p>') + '</div></details>';
    }).join('');
    root.innerHTML = '<div class="sc-courses"><div class="sc-hero">' + (cfg.icon ? '<img src="' + esc(cfg.icon) + '" alt="">' : '') + '<div><h2>' + esc(cfg.title) + '</h2>' + (cfg.subtitle ? '<p>' + esc(cfg.subtitle) + '</p>' : '') + '</div></div>' +
      (cfg.importHref ? '<div class="sc-actions"><a class="sc-action" href="' + esc(cfg.importHref) + '">＋ 自行加入考題</a></div>' : '') + '<div class="sc-sections">' + groups + '</div>' + (cfg.note ? '<p class="sc-note">' + esc(cfg.note) + '</p>' : '') + '</div>';
    function paint() {
      [].forEach.call(root.querySelectorAll('.course-card[data-section][data-i]'), function (el) {
        var c = sections[+el.dataset.section].courses[+el.dataset.i], p = { stars: 0, text: '', pct: 0 };
        if (!c.progress) return;
        try { p = Object.assign(p, c.progress()); } catch (e) {}
        var st = Math.max(0, Math.min(3, p.stars | 0)), s = el.querySelector('.course-stars');
        s.textContent = '★'.repeat(st) + '☆'.repeat(3 - st); s.setAttribute('aria-label', st + ' 顆星');
        el.querySelector('.course-count').textContent = p.text || '';
        el.querySelector('.course-progress i').style.width = Math.max(0, Math.min(100, p.pct || 0)) + '%';
      });
    }
    paint();
    painters.set(root, paint);
    window.addEventListener('pageshow', paint); window.addEventListener('storage', paint);
    return { repaint: paint };
  }
  window.SchoolCourseList = { render: render };
})();
