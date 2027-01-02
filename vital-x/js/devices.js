// Measuring devices: known models with published specs, and validation of the stored list.
import {ident, text} from './board.js?v=1';
export const KINDS = {bp: '血壓計', scale: '體重計', glucose: '血糖機', oximeter: '血氧機', thermometer: '體溫計', watch: '手環／手錶', other: '其他'};
export const MAX = 20;
// `page` is where Vital-X receives from this model.
export const MODELS = {
  'aoj-33a': {kind: 'bp', brand: 'AOJ', model: 'AOJ-33A', page: 'bp', source: 'https://fccid.io/2A2EL-AOJ-33A', specs: [
    '量測方式：上臂式，示波法', '血壓範圍：收縮壓 57–255、舒張壓 25–195 mmHg', '血壓準確度：±3 mmHg', '脈搏：40–199 次／分，±5%',
    '適用臂圍：22–42 公分', '記憶：使用者 1、2 各 120 筆，訪客模式不儲存', '電源：內建 3.7 V 鋰電池，Type-C 充電約 2 小時',
    '連線：藍牙（說明書沒有列出，已實際接收成功）', '尺寸與重量：123 × 59 × 28 mm，約 225 g', '防護等級：IP22'].join('\n')},
  xmtzc01hm: {kind: 'scale', brand: '小米', model: 'XMTZC01HM', page: 'weight', source: 'https://e-catalog.com/XIAOMI-MI-SMART-SCALE.htm', specs: [
    '名稱：小米體重計一代（只量體重，沒有體脂）', '量測範圍：5–150 公斤', '最小刻度：50 公克', '單位：公斤／磅',
    '電源：4 顆 AA 電池', '連線：藍牙 4.0', '尺寸與重量：300 × 300 × 28.2 mm，約 1.9 公斤'].join('\n')}
};
const key = d => String(d.model).toLowerCase().replace(/\s/g, '');
export const known = d => Object.hasOwn(MODELS, key(d)) ? MODELS[key(d)] : null;
const lines = value => typeof value === 'string' ? value.split('\n').map(x => text(x, 100)).filter(Boolean).slice(0, 15).join('\n') : '';

export function cleanDevice(raw) {
  const id = ident(raw?.id), model = text(raw?.model, 40);
  if (!id || !model) return null;
  return {id, kind: Object.hasOwn(KINDS, raw.kind) ? raw.kind : 'other', brand: text(raw.brand, 40), model, specs: lines(raw.specs), note: text(raw.note, 200)};
}
export function cleanDevices(raw) {
  const seen = new Set();
  return (Array.isArray(raw) ? raw : []).map(cleanDevice).filter(d => d && !seen.has(d.id) && seen.add(d.id)).slice(0, MAX);
}
export const fromModel = (id, own = id) => { const {kind, brand, model, specs} = MODELS[id]; return {id: own, kind, brand, model, specs, note: ''}; };
// The site owner's own devices, shown until that account saves a list of its own. An emptied list stays empty.
export const ownerDevices = () => ['aoj-33a', 'xmtzc01hm'].map(id => fromModel(id));
export const ofKind = (data, kind) => (data.devices || []).filter(d => d.kind === kind);
// "AOJ" + "AOJ-33A" reads as just "AOJ-33A".
export const label = d => d.brand && !d.model.toLowerCase().startsWith(d.brand.toLowerCase()) ? d.brand + ' ' + d.model : d.model;
