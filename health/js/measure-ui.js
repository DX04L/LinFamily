// Common controls for the blood pressure and weight measurement pages.
import {icon} from './icons.js?v=3';
import {action, esc} from './dashboard.js?v=4';
import {measurementSettings} from './measurements.js?v=1';
const option = (key, title, value) => `<option value="${key}" ${value === key ? 'selected' : ''}>${title}</option>`;
const modes = [['first', '第一筆'], ['last', '最後一筆']];
const select = (id, title, choices, value) => `<label>${title}<select id="${id}">${choices.map(([k, v]) => option(k, v, value)).join('')}</select></label>`;
const time = (id, title, value) => `<label>${title}<input type="time" id="${id}" value="${value}" required></label>`;
export function openMeasureSettings(ctx, kind, prefix) {
  const {bp, weight} = measurementSettings(ctx.app.data.measurements);
  const blood = kind === 'bp';
  const body = blood
    ? time('ms-morning', '早上截止時間（不含）', bp.morningEnd) + time('ms-evening', '晚上開始時間（含）', bp.eveningStart) +
      select('ms-first', '早上代表值', modes, bp.morning) + select('ms-last', '晚上代表值', modes, bp.evening) +
      '<p>只有一筆的日期，早上與晚上皆可顯示。原始血壓與心跳全部保留；722 統計不受影響。</p>'
    : time('ms-morning', '早上截止時間（不含）', weight.morningEnd) +
      select('ms-method', '每日代表值', [['morning-first','早上第一筆，沒有早上紀錄就取平均'],['average','每日平均'],['first','每日第一筆'],['last','每日最後一筆']], weight.method) +
      '<p>全部有效量測都保留；設定只影響趨勢與每日代表值。</p>';
  ctx.show((blood ? '血壓' : '體重') + '量測設定', '<div class="measure-settings">' + body + '</div>', action('close','取消','secondary') + action(prefix + '-settings-save','儲存','primary'));
}
export async function saveMeasureSettings(ctx, kind) {
  const get = id => document.getElementById(id)?.value;
  const morningEnd = get('ms-morning'), eveningStart = get('ms-evening');
  if (!morningEnd || kind === 'bp' && (!eveningStart || morningEnd > eveningStart)) return ctx.toast('請確認時間區段，早上截止不能晚於晚上開始。');
  const values = kind === 'bp' ? {morningEnd, eveningStart, morning: get('ms-first'), evening: get('ms-last')} : {morningEnd, method: get('ms-method')};
  await ctx.commit(data => { data.measurements = measurementSettings({...measurementSettings(data.measurements), [kind]: values}); });
  ctx.close(); ctx.toast('已儲存量測設定。');
}
export const measureGear = prefix => `<button class="measure-gear" type="button" data-act="${prefix}-settings" title="量測設定" aria-label="量測設定">${icon('settings')}</button>`;
export const trendSwitch = (prefix, active) => `<div class="measure-filter" role="group" aria-label="趨勢時段">${[['all','全部'],['morning','早上'],['evening','晚上']].map(([id,label]) => `<button data-act="${prefix}-filter" data-id="${id}" aria-pressed="${id === active}">${label}</button>`).join('')}</div>`;
export const trendDot = picked => `<span class="measure-dot${picked ? ' used' : ''}" title="${picked ? '納入目前趨勢圖' : '未納入目前趨勢圖'}" aria-label="${picked ? '納入目前趨勢圖' : '未納入目前趨勢圖'}"></span>`;
export const deleteHeader = (prefix, editing, count, hasRows) => `<div class="measure-head"><h3>紀錄</h3>${hasRows ? editing ? `<div class="measure-actions">${action(prefix+'-delete-cancel','取消','secondary')}${action(prefix+'-delete-confirm','確認刪除 (' + count + ')','danger')}</div>` : `<button class="measure-gear" data-act="${prefix}-delete-start" aria-label="選取要刪除的紀錄" title="選取要刪除的紀錄">${icon('trash-2')}</button>` : ''}</div>`;
export const deleteCheck = (prefix, key, checked) => `<label class="measure-check-wrap"><input class="measure-check" type="checkbox" data-measure-delete="${prefix}" value="${esc(key)}" ${checked ? 'checked' : ''} aria-label="選取此筆紀錄"></label>`;
