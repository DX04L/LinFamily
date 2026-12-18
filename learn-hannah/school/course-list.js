/* 快樂小學堂｜共用課程清單（所有科目的「首頁」都用這個，介面一律一致）
   用法：SchoolCourseList.render(container, {
     icon:'icon.svg', title:'三年級數學', subtitle:'康軒版・選一個單元開始', term:'三年級上學期', meta:'康軒版・5 個單元',
     note:'題目取材說明（選填）', courses:[{ href, name, desc, art:'<svg…>'或文字, progress(): {stars:0-3, text:'0 / 150 題', pct:0-100} }]
   });  進度變動（pageshow／storage）時會自動重畫進度。 */
(function () {
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function render(root, cfg) {
    var cards = (cfg.courses || []).map(function (c, i) {
      var art = /^\s*</.test(c.art || '') ? c.art : '<b style="font-size:30px">' + esc(c.art || '') + '</b>';
      return '<a class="course-card" href="' + esc(c.href) + '" data-i="' + i + '"><div class="course-art">' + art + '</div><div><h3 class="zy">' + c.name + '</h3>' + (c.desc ? '<p class="description">' + esc(c.desc) + '</p>' : '') +
        '<div class="course-status"><span class="course-stars">☆☆☆</span><span class="course-count"></span></div><div class="course-progress"><i></i></div></div><span class="course-chevron" aria-hidden="true">›</span></a>';
    }).join('');
    root.innerHTML = '<div class="sc-hero">' + (cfg.icon ? '<img src="' + esc(cfg.icon) + '" alt="">' : '') + '<div><h2>' + esc(cfg.title) + '</h2><p>' + esc(cfg.subtitle || '') + '</p></div></div>' + (cfg.note ? '<p class="sc-note">' + esc(cfg.note) + '</p>' : '') +
      '<details class="course-term"><summary class="course-heading"><h2>' + esc(cfg.term || '') + '</h2><small>' + esc(cfg.meta || '') + '</small><span class="course-term-chevron" aria-hidden="true"></span></summary><div class="course-list">' + cards + '</div></details>';
    function paint() {
      [].forEach.call(root.querySelectorAll('.course-card'), function (el) {
        var c = cfg.courses[+el.dataset.i], p = { stars: 0, text: '', pct: 0 };
        try { p = Object.assign(p, c.progress ? c.progress() : {}); } catch (e) {}
        var st = Math.max(0, Math.min(3, p.stars | 0)), s = el.querySelector('.course-stars');
        s.textContent = '★'.repeat(st) + '☆'.repeat(3 - st); s.setAttribute('aria-label', st + ' 顆星');
        el.querySelector('.course-count').textContent = p.text || '';
        el.querySelector('.course-progress i').style.width = Math.max(0, Math.min(100, p.pct || 0)) + '%';
      });
    }
    paint();
    window.addEventListener('pageshow', paint); window.addEventListener('storage', paint);
    return { repaint: paint };
  }
  window.SchoolCourseList = { render: render };
})();
