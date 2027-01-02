// "My devices" page: list, add, edit and remove.
import {icon} from './icons.js?v=3';
import {$, esc, action, pageTop} from './dashboard.js?v=5';
import {mini} from './details.js?v=5';
import {KINDS, MAX, MODELS, cleanDevice, fromModel, known, label, ofKind} from './devices.js?v=1';

import {syncLine} from './nexus-sync.js?v=2';
// One line on the blood pressure and weight pages.
export function usedDevices(data, kind) {
  const names = ofKind(data, kind).map(label);
  return `<button class="link" data-act="devices">${names.length ? '使用裝置：' + esc(names.join('、')) : '登記我的裝置'}${icon('chevron-right')}</button>${syncLine()}`;
}
export function devicePage(ctx) {
  const {app, commit, toast} = ctx;
  let open = false, form = null, choice = '';
  const blank = () => ({id: '', kind: 'bp', brand: '', model: '', specs: '', note: ''});
  function editor() {
    const option = (value, label, chosen) => `<option value="${value}" ${value === chosen ? 'selected' : ''}>${esc(label)}</option>`;
    return `<section class="chunk"><h3>${form.id ? '修改裝置' : '新增裝置'}</h3><div class="updform">
      ${form.id ? '' : `<label>常用型號<select data-dev-model>${option('', '其他型號，自行輸入', choice)}${Object.entries(MODELS).map(([id, m]) => option(id, `${label(m)}（${KINDS[m.kind]}）`, choice)).join('')}</select></label>`}
      <div class="bpform"><label>類型<select data-dev="kind">${Object.entries(KINDS).map(([k, v]) => option(k, v, form.kind)).join('')}</select></label>
      <label>品牌（選填）<input data-dev="brand" maxlength="40" value="${esc(form.brand)}"></label>
      <label>型號<input data-dev="model" maxlength="40" placeholder="通常在機身底部" value="${esc(form.model)}"></label></div>
      <label>規格（選填，一行一項）<textarea data-dev="specs" rows="7" maxlength="1500" placeholder="例如：量測範圍：5–150 公斤">${esc(form.specs)}</textarea></label>
      <label>備註（選填）<input data-dev="note" maxlength="200" placeholder="例如：購買日期、放在哪裡" value="${esc(form.note)}"></label>
      <div class="inline">${action('dv-save', '儲存裝置', 'primary')}${action('dv-cancel', '取消', 'secondary')}</div></div></section>`;
  }
  function card(d) {
    const match = known(d), title = label(d);
    return `<section class="chunk"><div class="mealrow"><div><b>${esc(title)}</b><small>${KINDS[d.kind]}</small></div>
      ${mini('dv-edit', 'pencil', '修改 ' + title, d.id)}${mini('dv-remove', 'trash-2', '移除 ' + title, d.id)}</div>
      ${d.specs ? `<dl class="specs">${d.specs.split('\n').map(x => { const at = x.indexOf('：'); return at > 0 ? `<div><dt>${esc(x.slice(0, at))}</dt><dd>${esc(x.slice(at + 1))}</dd></div>` : `<div><dd>${esc(x)}</dd></div>`; }).join('')}</dl>` : '<p>還沒有填規格。</p>'}
      ${d.note ? `<p>${esc(d.note)}</p>` : ''}
      ${match ? `<div class="inline">${action(match.page, match.page === 'bp' ? '接收血壓' : '接收體重', 'secondary')}<a class="link" href="${match.source}" target="_blank" rel="noreferrer">規格來源</a></div>` : ''}</section>`;
  }
  function draw() {
    open = true;
    const list = app.data.devices || [];
    $('page').innerHTML = `${pageTop('我的裝置')}<div class="flow clinic">
      ${form ? editor() : `<div class="inline">${action('dv-new', icon('plus') + '新增裝置', 'primary')}</div>`}
      ${list.length ? `<div class="two">${list.map(card).join('')}</div>` : '<section class="chunk"><p>還沒有登記裝置。新增血壓計或體重計後，型號和規格會列在這裡。</p></section>'}
      <p>目前能用藍牙接收的是血壓計和小米體重計一代。其他裝置可以先登記型號和規格。</p></div>`;
    document.title = '我的裝置 · Vital-X';
  }
  const redraw = () => { if (open) draw(); };
  document.addEventListener('input', e => { const k = e.target.dataset?.dev; if (k && form) form[k] = e.target.value; });
  document.addEventListener('change', e => {
    if (!form || !('devModel' in (e.target.dataset || {}))) return;
    choice = e.target.value;
    form = choice ? {...fromModel(choice), id: '', note: form.note} : blank();
    redraw();
  });
  async function run(key, id, el) {
    switch (key) {
      case 'dv-new':
        if ((app.data.devices || []).length >= MAX) return toast(`最多登記 ${MAX} 台裝置。`);
        form = blank(); choice = ''; return redraw();
      case 'dv-edit': form = {...app.data.devices.find(d => d.id === id)}; redraw(); window.scrollTo(0, 0); return;
      case 'dv-cancel': form = null; return redraw();
      case 'dv-save': {
        const device = cleanDevice({...form, id: form.id || crypto.randomUUID()});
        if (!device) return toast('請填型號。');
        await commit(data => {
          const list = data.devices || [];
          data.devices = list.some(d => d.id === device.id) ? list.map(d => d.id === device.id ? device : d) : [...list, device];
        });
        form = null; redraw(); return toast('已儲存裝置。');
      }
      case 'dv-remove':
        if (!el.dataset.sure) { el.dataset.sure = '1'; el.classList.add('sure'); return toast('再按一次移除。量過的紀錄會保留。'); }
        if (form?.id === id) form = null;
        await commit(data => { data.devices = (data.devices || []).filter(d => d.id !== id); });
        return toast('已移除裝置，量過的紀錄都還在。');
    }
  }
  return {draw, run, leave() { open = false; form = null; }, reset() { form = null; }};
}
