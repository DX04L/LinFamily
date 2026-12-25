/* Photo Measure AR panel: shows the AR button where the browser supports it and lists AR results. */
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);

  function connect({ sizes, names, format, toast }) {
    /* AR is offered only where the browser supports it; everywhere else the photo mode is the app. */
    const arStart = $('arStart');
    window.PMAr.supported().then(ok => { arStart.hidden = !ok; });
    arStart.addEventListener('click', async () => {
      arStart.disabled = true;
      try {
        await window.PMAr.start({
          sizes, names, format,
          onResult: list => {
            $('arPanel').hidden = !list.length;
            $('arResults').replaceChildren(...list.map((r, i) => {
              const li = document.createElement('li');
              li.textContent = `${i + 1}. ${r.kind === 'height' ? '高度 ' : ''}約 ${format(r.mm)}（${r.calibrated ? '已校正' : '純 AR，僅供參考'}）`;
              return li;
            }));
          },
          onEnd: msg => { arStart.disabled = false; if (msg) toast(msg); }
        });
      } catch (err) {
        arStart.disabled = false;
        toast(err && err.name === 'NotAllowedError' ? '沒有相機權限，請在瀏覽器設定允許後再試' : 'AR 無法啟動，請改用照片量測');
      }
    });
  }

  root.PMArPanel = { connect };
})(window);
