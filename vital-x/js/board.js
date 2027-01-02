// Pure board model shared by the browser and functions/api/health-coach.js.
// The AI never sends markup. It returns blocks and operations from this fixed list, and both sides validate.
export const GOALS = {
  diet: {
    glucose: ['西', '血糖控制'], lipid: ['西', '血脂控制'], pressure: ['西', '血壓控制'], weight: ['西', '體重管理'],
    tongue: ['中', '舌象觀察'], spleen: ['中', '脾胃調養'], light: ['中', '清淡少濕膩']
  },
  move: {
    weight: ['西', '降體重'], glucose: ['西', '改善血糖'], pressure: ['西', '改善血壓'], heart: ['西', '心肺耐力'], strength: ['西', '增加肌力'],
    baduan: ['中', '八段錦'], stretch: ['中', '伸展舒壓']
  }
};
export const METRICS = {
  weight: ['體重', 'kg'], waist: ['腰圍', 'cm'], ldl: ['LDL', 'mg/dL'], hdl: ['HDL', 'mg/dL'], tg: ['三酸甘油脂', 'mg/dL'],
  tc: ['總膽固醇', 'mg/dL'], fast: ['空腹血糖', 'mg/dL'], a1c: ['HbA1c', '%'], sys: ['收縮壓', 'mmHg'], dia: ['舒張壓', 'mmHg'],
  kcal: ['熱量', 'kcal'], fat: ['飽和脂肪', 'g'], sugar: ['添加糖', 'g'], carbs: ['碳水', 'g']
};
export const TYPES = ['checklist', 'week', 'meals', 'note', 'metric', 'tongue'];
export const MAX_BLOCKS = 14;
const WEEK = ['一', '二', '三', '四', '五', '六', '日'];
const SLOTS = ['早餐', '午餐', '晚餐', '點心'];
const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);

// Angle brackets become full-width: "< 130" keeps its meaning and markup stays inert.
export function text(value, max) {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value).replace(/</g, '＜').replace(/>/g, '＞').replace(/[\u0000-\u0009\u000b-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, max);
}
export const ident = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,39}$/.test(value) ? value : '';
const list = value => Array.isArray(value) ? value : [];

export function cleanBlock(raw) {
  if (!raw || typeof raw !== 'object' || !TYPES.includes(raw.type) || !ident(raw.id)) return null;
  const block = {id: raw.id, type: raw.type, title: text(raw.title, 40)};
  if (raw.type === 'checklist') {
    const seen = new Set();
    block.items = list(raw.items).slice(0, 10).map((x, i) => {
      let id = ident(x?.id) || 'i' + i;
      while (seen.has(id)) id += 'x';
      seen.add(id);
      return {id, text: text(x?.text, 60), detail: text(x?.detail, 90)};
    }).filter(x => x.text);
    if (!block.items.length) return null;
  }
  if (raw.type === 'week') {
    block.items = WEEK.map(day => ({day, text: text(list(raw.items).find(x => x?.day === day)?.text, 60) || '休息'}));
    if (block.items.every(x => x.text === '休息')) return null;
  }
  if (raw.type === 'meals') {
    block.items = list(raw.items).slice(0, 8).filter(x => SLOTS.includes(x?.slot))
      .map(x => ({slot: x.slot, text: text(x.text, 90), why: text(x.why, 90)})).filter(x => x.text);
    if (!block.items.length) return null;
  }
  if (raw.type === 'note') {
    block.text = text(raw.text, 500);
    if (!block.text) return null;
  }
  if (raw.type === 'metric') {
    if (!own(METRICS, raw.metric)) return null;
    block.metric = raw.metric;
    block.target = Number.isFinite(raw.target) && raw.target > 0 && raw.target < 10000 ? raw.target : null;
  }
  block.title ||= raw.type === 'metric' ? METRICS[raw.metric][0] : raw.type === 'tongue' ? '舌象紀錄' : '我的計畫';
  return block;
}
export function cleanBoard(raw) {
  const seen = new Set();
  return list(raw).map(cleanBlock).filter(b => b && !seen.has(b.id) && seen.add(b.id)).slice(0, MAX_BLOCKS);
}
export const cleanGoals = (tab, raw) => [...new Set(list(raw))].filter(g => own(GOALS[tab], g));

export function cleanOps(tab, raw) {
  return list(raw).slice(0, 12).map(o => {
    if (o?.op === 'put') {
      const block = cleanBlock(o.block);
      return block && {op: 'put', block, ...(ident(o.after) ? {after: o.after} : {})};
    }
    if (o?.op === 'remove') return ident(o.id) && {op: 'remove', id: o.id};
    if (o?.op === 'order') {
      const ids = list(o.ids).filter(ident).slice(0, MAX_BLOCKS);
      return ids.length > 0 && {op: 'order', ids};
    }
    if (o?.op === 'goals') return Array.isArray(o.goals) && {op: 'goals', goals: cleanGoals(tab, o.goals)};
    if (o?.op === 'plan' && tab === 'move') {
      const items = list(o.items).slice(0, 8).map(x => ({name: text(x?.name, 40), detail: text(x?.detail, 80)})).filter(x => x.name);
      return items.length > 0 && {op: 'plan', items};
    }
    return null;
  }).filter(Boolean);
}

// Returns a new board. Unknown ids are ignored so a stale instruction cannot damage other blocks.
export function applyOps(board, goals, ops) {
  let next = structuredClone(board), chosen = [...goals], changed = 0;
  for (const o of ops) {
    const before = JSON.stringify([next, chosen]);
    if (o.op === 'put') {
      const at = next.findIndex(b => b.id === o.block.id);
      if (at >= 0) next[at] = o.block;
      else if (next.length < MAX_BLOCKS) {
        const after = next.findIndex(b => b.id === o.after);
        next.splice(after >= 0 ? after + 1 : next.length, 0, o.block);
      }
    }
    if (o.op === 'remove') next = next.filter(b => b.id !== o.id);
    if (o.op === 'order') {
      const rank = id => { const i = o.ids.indexOf(id); return i < 0 ? 99 : i; };
      next = next.map((b, i) => [b, i]).sort((a, b) => rank(a[0].id) - rank(b[0].id) || a[1] - b[1]).map(x => x[0]);
    }
    if (o.op === 'goals') chosen = o.goals;
    if (JSON.stringify([next, chosen]) !== before) changed++;
  }
  return {board: next, goals: chosen, changed};
}

const checks = (...items) => ({type: 'checklist', items: items.map((x, i) => ({id: 'i' + i, text: x[0], detail: x[1] || ''}))});
const metric = (name, target = null) => ({type: 'metric', metric: name, title: METRICS[name][0], target});
// Starter blocks work with no AI. General habits only, no calorie prescription.
const STARTERS = {
  diet: {
    glucose: [metric('a1c'), {title: '血糖・每日習慣', ...checks(['先吃菜和蛋白質，再吃飯'], ['飲料改無糖', '手搖飲、果汁都算'], ['主食選全穀或減半碗'])}],
    lipid: [metric('ldl'), {title: '血脂・每日習慣', ...checks(['油炸換成蒸、滷、烤'], ['吃一份燕麥或豆類'], ['肥肉、加工肉換魚或豆腐'])}],
    pressure: [metric('sys'), {title: '血壓・每日習慣', ...checks(['湯和醬汁留一半'], ['今天不吃加工食品'], ['至少三份蔬菜、兩份水果'])}],
    weight: [metric('weight'), {title: '體重・每日習慣', ...checks(['三餐定時，不跳餐'], ['晚餐後不再吃點心'], ['吃到七八分飽'])}],
    tongue: [{type: 'tongue', title: '舌象紀錄'}],
    spleen: [{title: '脾胃・每日習慣', ...checks(['三餐溫熱、細嚼慢嚥'], ['少喝冰飲'], ['睡前三小時不進食'])}],
    light: [{title: '清淡・每日習慣', ...checks(['少甜、少油炸'], ['今天不喝酒'], ['多一份當季蔬菜'])}]
  },
  move: {
    weight: [metric('weight'), {type: 'week', title: '一週運動安排', items: [
      ['一', '快走 30 分鐘'], ['二', '肌力 20 分鐘'], ['三', '快走 30 分鐘'], ['四', '快走 30 分鐘'], ['五', '肌力 20 分鐘'], ['六', '騎車或健走 30 分鐘'], ['日', '快走 30 分鐘']
    ].map(([day, t]) => ({day, text: t}))}],
    glucose: [{title: '血糖・每日活動', ...checks(['飯後走 10 到 15 分鐘'], ['坐滿一小時就起身'])}],
    pressure: [metric('sys'), {title: '血壓・運動原則', ...checks(['運動前先量血壓', '達 180/110 就不運動並就醫確認'], ['以能說話的強度為主'], ['用力時吐氣，不憋氣'])}],
    heart: [{title: '心肺・今天', ...checks(['有氧 30 分鐘', '可以分成三次，每次 10 分鐘'], ['暖身和緩和各 5 分鐘'])}],
    strength: [{title: '肌力・這次練習', ...checks(['椅子深蹲', '8 到 10 下，2 組'], ['靠牆伏地挺身', '8 到 10 下，2 組'], ['橋式', '10 下，2 組'])}],
    baduan: [{title: '八段錦', ...checks(['練一輪八段錦', '約 12 分鐘，動作放慢'], ['收功後靜坐 2 分鐘'])}],
    stretch: [{title: '伸展舒壓', ...checks(['肩頸伸展 5 分鐘'], ['睡前腹式呼吸 10 次'])}]
  }
};
export function toggleGoal(tab, goal, board, goals) {
  if (!own(GOALS[tab], goal)) return {board, goals};
  const prefix = `g-${goal}-`;
  if (goals.includes(goal)) return {goals: goals.filter(g => g !== goal), board: board.filter(b => !b.id.startsWith(prefix))};
  const shown = new Set(board.filter(b => b.type === 'metric').map(b => b.metric));
  const fresh = STARTERS[tab][goal].filter(b => !(b.type === 'metric' && shown.has(b.metric)))
    .map((b, i) => cleanBlock({...b, id: prefix + i}));
  return {goals: [...goals, goal], board: cleanBoard([...board.filter(b => !b.id.startsWith(prefix)), ...fresh])};
}
