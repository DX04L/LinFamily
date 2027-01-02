// 本機估算只產生草稿。無法完整讀懂時回傳 null，不把看不懂的配菜當零。
// 改作自衛生福利部食品藥物管理署《食品營養成分資料集》 https://data.gov.tw/dataset/8543
// 政府資料開放授權條款第 1 版 https://data.gov.tw/license ，2026-12-12 取用 20_2.csv。
// 整合編號、品名與別名、預設可食份量、每 100 g 的熱量／飽和脂肪／總碳水、添加糖、食物分類。
// 份量為本版假設，液體近似 1 g/ml。官方無添加糖欄，原型及明確無加糖品項暫估 0，其餘留空。
const tfda = [
  ['H1150201', '無糖豆漿|豆漿無糖|無糖豆奶|unsweetenedsoymilk', 400,35,.4,.7,0,'soy'],
  ['H0650101', '無糖黑豆漿', 400,33,.3,1.6,0,'soy'],
  ['H1150301', '全豆豆漿', 400,41,.3,2.9,null,'soy'],
  ['R5000101', '豆漿|有糖豆漿|甜豆漿|soymilk', 400,60,.3,9,null,'soy'],
  ['O0700301', '無糖拿鐵|無糖拿鐵咖啡|拿鐵無糖', 360,43,1.3,3.4,0],
  ['O0700101', '無糖美式咖啡|無糖黑咖啡|無糖美式|黑咖啡|美式咖啡', 360,2,0,.3,0],
  ['O0701501', '無糖鮮奶茶', 500,27,1,1.4,0],
  ['L01021', '全脂鮮乳|全脂鮮奶|鮮奶|牛奶', 240,63,2.5,4.8,0],
  ['L0106101', '低脂鮮乳|低脂鮮奶', 240,43,.7,5,0],
  ['R1500101', '燕麥奶', 240,44,.2,8.1,null],
  ['K0112101', '茶葉蛋|茶蛋', 50,147,3.1,3.5,null],
  ['K0111101', '水煮蛋|白煮蛋', 50,144,3.1,1.7,0],
  ['H1100101', '毛豆仁|毛豆', 80,129,.9,12.5,0,'soy'],
  ['R4700902', '板豆腐|傳統豆腐|豆腐', 100,96,1,1.9,0,'soy'],
  ['R4701201', '嫩豆腐', 100,53,.5,1.6,0,'soy'],
  ['R4700801', '百頁豆腐|百葉豆腐', 80,196,2.1,6.3,null,'soy'],
  ['A0810201', '即食燕麥片|燕麥|燕麥片|純燕麥|原味燕麥片|oats|oatmeal', 40,406,1.7,67.9,0,'fiber'],
  ['A0100101', '大麥仁', 40,365,.5,77.1,0,'fiber'],
  ['C0405101', '生核桃|無調味核桃|原味核桃|核桃', 20,667,6.1,11.2,0,'nuts'],
  ['C0110201', '原味杏仁果|無調味杏仁果|杏仁果', 20,588,4.2,23.2,0,'nuts'],
  ['C0810101', '原味腰果|無調味腰果|腰果', 20,566,10.3,35.2,0,'nuts'],
  ['D3200404', '富士蘋果|蘋果', 160,49,0,13.1,0],
  ['D1500203', '珍珠芭樂|芭樂', 200,42,.1,10.6,0],
  ['A0550601', '白飯|白米飯', 150,183,.1,41,0],
  ['R0300101', '肉鬆三角飯糰|肉鬆飯糰', 110,219,.8,36.6,null],
  ['R2500101', '火腿蛋三明治', 100,275,3.6,28.2,null],
  ['R2201501', '高麗菜水餃|水餃', 22,199,3.5,19.7,null],
  ['J04024', '大西洋鮭魚|鮭魚', 100,221,4,0,0],
  ['M2700101', '橄欖油', 10,884,16.3,0,0]
];

// 無官方對應或配方差異大的組合，採一次常見份量的情境假設，非特定品牌或店家實測。
// 品名與別名、份量、每份熱量／飽和脂肪／總碳水／添加糖、食物分類。
const portions = [
  ['排骨蛋炒飯|排骨炒飯|炸排骨蛋炒飯|便當排骨蛋炒飯', 450,930,9,111,null],
  ['蛋炒飯|炒飯', 320,620,4,95,null],
  ['雞肉飯|火雞肉飯', 250,445,3,65,null],
  ['滷肉飯|魯肉飯', 260,525,7,68,null],
  ['雞排便當|炸雞排便當', 460,880,10,115,null],
  ['排骨便當|炸排骨便當', 450,800,8,105,null],
  ['雞腿便當|滷雞腿便當', 450,740,6,94,null],
  ['烤雞腿便當', 410,600,4,82,null],
  ['雞胸便當|雞胸肉便當|舒肥雞胸便當', 420,590,3,80,null],
  ['豆腐便當|板豆腐便當', 420,580,3,85,null,'soy'],
  ['雞胸肉|舒肥雞胸肉|舒肥雞胸|雞胸', 110,160,1,2,null],
  ['炸雞排|雞排', 180,500,7,25,null],
  ['披薩|比薩|pizza', 110,290,5,33,null],
  ['牛肉麵|紅燒牛肉麵', 600,620,7,78,null],
  ['三角飯糰|飯糰|御飯糰|鮭魚飯糰', 110,210,1,37,null],
  ['原味蛋餅|蛋餅', 130,300,3,35,null],
  ['涼拌毛豆', 80,110,1,11,null,'soy'],
  ['燙青菜|青菜', 130,70,.8,6,null],
  ['烤地瓜|地瓜|蒸地瓜', 150,185,.2,42,0],
  ['無調味堅果|原味堅果|無調味綜合堅果|無鹽堅果', 20,120,1.3,5,0,'nuts'],
  ['綜合堅果|堅果', 20,120,1.3,5,null],
  ['全糖珍珠奶茶|珍奶|珍珠奶茶|全糖珍奶|珍珠奶茶全糖', 500,470,6,90,40],
  ['半糖珍珠奶茶|半糖珍奶|珍珠奶茶半糖|珍奶半糖', 500,420,6,73,25],
  ['微糖鮮奶茶|鮮奶茶微糖', 500,160,2,24,8],
  ['全糖奶茶|奶茶', 500,370,6,62,38],
  ['全糖紅茶|紅茶全糖|甜紅茶|含糖紅茶', 500,180,0,45,45],
  ['微糖紅茶|紅茶微糖', 500,56,0,14,14],
  ['半糖紅茶|紅茶半糖', 500,92,0,23,23],
  ['可樂', 330,140,0,35,35],
  ['白開水|水|開水|礦泉水', 250,0,0,0,0],
  ['無糖茶|無糖綠茶|無糖紅茶|無糖烏龍茶|綠茶無糖|紅茶無糖', 500,0,0,0,0]
];

export const examples = ['無糖豆漿 400 ml＋茶葉蛋', '排骨蛋炒飯半份', '燕麥 40 g、無調味堅果一小把', '豆腐便當'];
const names = new Map();
for (const [id, aliases, grams, kcal, fat, carbs, sugar, tag] of [...tfda, ...portions.map(p => [null, ...p])]) {
  const name = aliases.split('|')[0];
  const liquid = /漿|奶|乳|茶$|咖啡|拿鐵|可樂|白開水/.test(name);
  const food = {id, name, grams, kcal, fat, carbs, sugar, tag, liquid};
  for (const key of aliases.split('|')) names.set(key, food);
}
// Longest alias first, so 燕麥奶 cannot match 燕麥, or 豆腐便當 match 豆腐.
const keys = [...names.keys()].sort((a,b) => b.length - a.length);
const round = n => Math.round((n + 1e-9) * 10) / 10;
const digits = '零一二三四五六七八九';
function number(s) {
  if (['半','1/2','一半'].includes(s)) return .5;
  if (s === '兩') return 2;
  if (digits.includes(s)) return digits.indexOf(s);
  if (s.includes('十')) {
    const [a, b] = s.split('十');
    return (a ? digits.indexOf(a) : 1) * 10 + (b ? digits.indexOf(b) : 0);
  }
  return Number(s);
}

function quantity(s) {
  const m = s.match(/^(1\/2|半|兩|[一二三四五六七八九]?十[一二三四五六七八九]?|[一二三四五六七八九]|\d+(?:\.\d+)?)(毫升|ml|cc|公克|克|g|小把|[大中小]?碗|杯|瓶|盒|份|顆|個|片|包|根|隻|條|把|塊|盤|罐|粒|袋|支)(半)?/);
  if (m) return {len:m[0].length, value:number(m[1]) + (m[3] ? .5 : 0), unit:m[2]};
  if (s.startsWith('一半')) return {len:2, value:.5, unit:'份'};
  if (/^[大小]碗/.test(s)) return {len:2, value:1, unit:s.slice(0,2)};
  return null;
}

function measure(food, qty, size) {
  if (!qty) return size;
  const {value, unit} = qty;
  if (/顆|粒|個/.test(unit) && /果|核桃|毛豆/.test(food.name)) return NaN;
  if (/^(ml|cc|毫升)$/.test(unit)) return food.liquid ? value : NaN;
  if (/^(g|公克|克)$/.test(unit)) return value;
  if (food.liquid && /顆|盤|把|根|粒|塊|片|條|隻/.test(unit)) return NaN;
  if (!food.liquid && /瓶|罐/.test(unit)) return NaN;
  if (/把/.test(unit) && !/果|核桃/.test(food.name)) return NaN;
  const factor = unit === '大碗' ? 1.3 : unit === '小碗' ? .7 : 1;
  return value * size * factor;
}

function label(s) {
  // All numbers are totals for the amount consumed. Never treat total sugars as added sugars.
  const m = s.match(/^([\p{L}\d]{0,31}?\p{L}),?(?:熱量)?(\d{1,4}(?:\.\d+)?)(?:kcal|大卡),?飽和脂肪(\d+(?:\.\d+)?)(?:g|克),?(?:添加糖(\d+(?:\.\d+)?)(?:g|克),?)?(?:總)?碳水(?:化合物)?(\d+(?:\.\d+)?)(?:g|克)$/u);
  if (!m || /每份|每100|沒有|不吃|不要|沒吃|不含|未添加|改成/.test(m[1])) return null;
  const [, name, k, f, a, c] = m;
  const kcal = Number(k), fat = Number(f), carbs = Number(c), sugar = a === undefined ? null : Number(a);
  if (kcal > 5000 || fat > 180 || carbs > 800 || sugar > carbs || 9 * fat + 4 * carbs > 1.25 * kcal + 20) return null;
  const tags = [];
  if (/^(?:添加|強化)植物固醇|^植物固醇強化/.test(name)) tags.push('sterol');
  const tag = names.get(name.replace(/^(?:(?:添加|強化)植物固醇|植物固醇強化)/, ''))?.tag;
  if (tag) tags.push(tag);
  return {name, kcal, fat, carbs, sugar, sugarKnown:sugar ?? 0, tags, items:[name], source:'自行填寫',
    warning:'按這次實際吃下的總量計算，請確認標示份數。' + (sugar === null ? '添加糖未知。' : '')};
}

// 便當的飯量變更只扣除白飯。每份以白飯 150 g 為基準，其他配菜不變。
function halfRice(food) {
  const rice = names.get('白飯');
  const dish = {...food, name:food.name + '（飯半份）', grams:food.grams - 75};
  for (const key of ['kcal', 'fat', 'carbs']) dish[key] -= .75 * rice[key];
  return dish;
}

export function estimate(text) {
  if (typeof text !== 'string' || !text || text.length > 500) return null;
  let s = text.normalize('NFKC').toLowerCase().replace(/\s+/g,'').replace(/[。!]+$/g,'');
  if (/[?嗎呢]|怎麼|如何|可以|能不能|想吃|能吃|打算|等一下|明天|昨天|建議|要不要|不要吃/.test(s)) return null;
  s = s.replace(/^(?:今天|我|早餐|午餐|晚餐|宵夜|點心|早上|中午|晚上|下午茶|剛才|剛剛|在|吃了?|喝了?|買了?|記錄|幫我記|:|,)+/,'');
  s = s.replace(/^(?:不是|沒吃)[^,]+,(?:是|改吃|改成|吃的是)/, '');
  if (/大卡|kcal/.test(s)) return label(s);

  s = s.replace(/\((\d+(?:\.\d+)?(?:公克|g|毫升|ml|cc))\)/g, '$1')
    .replace(/便當\((白?飯(?:只?吃了?|只要|減)?(?:一半|半份|半碗|半))\)/g, '便當$1')
    .replace(/一碗大碗/g, '一大碗').replace(/,?只(?:吃|喝)了?(?=一?半)/g, '');
  const lines = [];
  const split = /^(?:[+,、。和跟與配及]|還有|以及|搭配|加上?|再加|還吃了?|還喝了?|吃了?|喝了?|超商|便利商店|7-?11|7-eleven|全家|小七|統一超商)+/;
  while (s && lines.length < 12) {
    const amend = s.match(/^,?(?:不對,?|改成|改為|更正為?|改)(?:改成|改為)?/);
    if (amend) {
      if (!lines.length) return null;
      s = s.slice(amend[0].length);
      const revised = quantity(s);
      if (revised && s.length === revised.len) {
        // 「400 ml，改半瓶」 takes the specified 400 ml bottle as the base.
        const last = lines.at(-1);
        last.size = measure(last.food, revised, last.base);
        s = '';
        break;
      }
      lines.pop(); // One whole item was replaced. Unknown replacements still fail closed.
    }
    s = s.replace(split, '');
    const before = quantity(s);
    if (before) s = s.slice(before.len);
    const key = keys.find(k => s.startsWith(k));
    if (!key) return null;
    let food = names.get(key);
    s = s.slice(key.length);
    if (food.name.endsWith('便當')) {
      const rice = s.match(/^,?(?:白飯|飯)(?:只?吃了?|只要|減)?(?:一半|半份|半碗|半)/);
      if (rice) {
        food = halfRice(food);
        s = s.slice(rice[0].length);
      }
    }
    let after = quantity(s);
    // 「豆漿兩顆茶葉蛋」的「兩顆」修飾後者。
    if (after && Number.isNaN(measure(food, after, food.grams))) {
      if (!keys.some(k => s.startsWith(k, after.len))) return null;
      after = null;
    }
    if (!before && after?.value === 1 && /杯|瓶|盒|罐|包/.test(after.unit)) {
      const weight = quantity(s.slice(after.len));
      if (weight && /^(g|公克|克|ml|cc|毫升)$/.test(weight.unit))
        after = {...weight, len:after.len + weight.len};
    }
    let base = food.grams, size = measure(food, before, base);
    if (after) {
      if (before && (before.value !== 1 || !/^(g|公克|克|ml|cc|毫升)$/.test(after.unit))) return null;
      size = measure(food, after, base);
      s = s.slice(after.len);
    }
    if (/^(g|公克|克|ml|cc|毫升)$/.test((after || before)?.unit)) base = size;
    lines.push({food, size, base});
  }
  if (s || !lines.length || lines.some(({size}) => !(size > 0 && size <= 3000))) return null;
  const sum = column => lines.reduce((n,{food,size}) => n + (food[column] ?? 0) * size / (food.id ? 100 : food.grams),0);
  const kcal = Math.round(sum('kcal')), fat = round(sum('fat')), carbs = round(sum('carbs'));
  if (kcal > 5000 || fat > 180 || carbs > 800) return null;
  const sugarKnown = round(sum('sugar'));
  const sugar = lines.some(({food}) => food.sugar === null) ? null : sugarKnown;
  const items = lines.map(({food,size}) => food.name + ' ' + round(size) + (food.liquid ? ' ml' : ' g'));
  const name = lines.map(({food}) => food.name).join('＋');
  const tags = [...new Set(lines.map(({food}) => food.tag).filter(Boolean))];
  const source = [...new Set(lines.map(({food}) => food.id ? '食藥署資料換算' : '外食示例估算'))].join('＋');
  let warning = '請核對份量與品項，配方依店家而異。';
  if (sugar === null) warning += sugarKnown > 0 ? '部分添加糖未知，可估算的品項合計約 ' + sugarKnown + ' g。' : '有品項缺少添加糖資料，本餐顯示未知。';
  return {name, kcal, fat, carbs, sugar, sugarKnown, tags, source, items, warning};
}
