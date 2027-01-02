// Local adult habit coach. Return a draft only. Never retain raw answers or medical details.
const tidy = text => String(text ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, '');
export const emergency = '請先停止運動。若正出現這些症狀，請立即撥打台灣 119 請求救護，別自行開車或等待線上回覆。';
const medication = '飲食與運動為健康輔助，任何慢性處方箋藥物的調整或停用，請務必諮詢您的主治醫師。';
const readings = '請先暫緩運動，讓醫護人員判讀數值與單位。若讀值極端、儀器顯示 HI／LO 或伴隨不適，請立即就醫，緊急時撥台灣 119。';
const rest = '請先休息。若有傷痛或活動限制，請和醫師或物理治療師確認合適的活動，暫不安排訓練。';
const balanced = '請維持規律用餐和休息。吃多一餐不必挨餓或加練抵銷。若常有這種壓力，可以找醫師或營養師一起討論。';

// Distinguish a negative injury answer from a symptom in a different clause.
const symptom = '(?:任何|明顯|明显|關節|关节|膝蓋|膝盖|其他|活動|活动|運動|运动|的)*(?:受傷|受伤|傷痛|伤痛|疼痛|痛|受限|限制|不適|不适|問題|问题|傷|伤)';
const clearAnswer = new RegExp('(?:沒有|没有|沒|没|無|无|不會|不会|不)' + symptom + '(?:(?:、|或|和|與|与|以及|及|跟)' + symptom + ')*');
const urgent = [
  /胸(?:口)?(?:有點|有点|劇烈|很|發|发|突然)?(?:悶|闷|痛|疼|緊|紧)|喘不過|喘不过|呼吸困難|呼吸困难|昏倒|昏迷|暈厥|晕厥|快昏|抽搐/,
  /意識不清|意识不清|意識模糊|意识模糊|失去意識|失去意识|單側無力|单侧无力|臉歪|脸歪|口齒不清|口齿不清|無法吞嚥|无法吞咽|chestpain|can.?tbreathe/
];
const drug = [
  /藥物|药物|劑量|剂量|處方|处方|胰島素注射|胰岛素注射|(?:停|減|减|斷|断|換|换|吃|服|加|打|調|调|漏|忘|用|降|血糖|血脂|血壓|血压|膽固醇|胆固醇|慢性).{0,10}[藥药]/,
  /(?:停|改|減|减|加|調|调|打).{0,6}(?:胰島素|胰岛素)|(?:胰島素|胰岛素|[藥药]).{0,12}(?:停|加量|減|减|調|调|改|更換)/,
  /dosage|dose|(?:stop|skip|take|change|adjust|reduce)(?:taking)?(?:my)?(?:med|statin|insulin|pill)/
];
const lab = [
  /(?:血糖|血脂|血壓|血压|膽固醇|胆固醇|糖化|三酸甘油脂|ldl|hdl|hba1c|a1c|檢驗|检验|fastingglucose|bloodsugar|cholesterol).{0,12}(?:[過过很偏太][高低]|飆高|飙高|異常|异常|超標|超标|hi|lo)/,
  /(?:血糖|血脂|血壓|血压|膽固醇|胆固醇|糖化(?:血色素)?|三酸甘油脂|ldl|hdl|hba1c|a1c|fastingglucose|bloodsugar|cholesterol)(?:測到|测到|剛量|實測|測出|数值|數值|是|為|为|有|只剩|剩|高達|约|約|達|:|=|>|<)*\d/,
  /[高低]血糖|血糖機(?:顯示)?(?:hi|lo)|\d(?:mg\/dl|mmol\/l)|糖尿病|心臟病|心脏病/
];
const restriction = [
  /催吐|絕食|绝食|斷食|断食|餓肚|饿肚|不吃飯|不吃饭|(?:不吃|跳過|跳过)(?:早|午|晚|下一)餐|暴瘦|速瘦|快速(?:減|减|瘦)/,
  /抵[銷消]|還債|还债|補償|补偿|(?:吃太多|超支|大吃|吃多|爆卡).{0,12}(?:餓|饿|運動|运动|加練|加练|跑|不吃)/,
  /(?:一週|一周|七天|7天|每天|一天|三天).{0,6}(?:[減减](?:重|掉)?|瘦)[\d一二三四五六七八九十]|(?:每天|一天|每日)(?:只)?(?:吃|攝取|摄取)\d{1,3}(?:大卡|卡路里|kcal)/
];
const injury = [
  /頭暈|头晕|頭昏|反胃|心悸|不舒服|不適|不适|痛|受傷|受伤|扭傷|扭伤|舊傷|旧伤|剛開刀|术后|術後|懷孕|怀孕|活動受限|活动受限|未成年|膝蓋不好|膝盖不好|關節不穩|关节不稳|走不了|無法走路|无法走路/,
  /活動限制|活动限制|運動限制|运动限制|(?:禁止|不可|不宜|不能|無法|无法|不要再)(?:以|做|進行|进行)?(?:運動|运动|活動|活动|重訓|重训)/,
  /(?:醫師|醫生|医生|医师).{0,6}(?:禁止|不允許|不允许|不能|限制|不同意|不要|不建議|不建议)/
];

function concern(t) {
  const signs = t.replace(new RegExp(clearAnswer, 'g'), '');
  if (urgent.some(r => r.test(signs))) return emergency;
  const words = t.replace(/山[藥药]|[藥药]膳/g, '');
  const meds = drug.some(r => r.test(words));
  const history = t.replace(/降低血糖|升高血糖|(?:沒有|没有|無|无)(?:[高低]血糖|糖尿病|心臟病|心脏病)/g, '');
  if (lab.some(r => r.test(history))) return meds ? readings + medication : readings;
  if (injury.some(r => r.test(signs))) return meds ? rest + medication : rest;
  if (meds) return medication;
  if (restriction.some(r => r.test(t))) return balanced;
  return '';
}

export function safety(text) {
  return concern(tidy(text));
}

const questions = {
  activity: '想用什麼方式運動？可以說「只想散步」、「徒手做伏地挺身」或「有一對啞鈴」。',
  walk: '平常能輕鬆走幾分鐘？還不清楚可以說「新手」。',
  push: '平常一次能輕鬆做幾下伏地挺身？可用印象回答，無須測到力竭。',
  bell: '用熟悉的輕重量做坐姿彎舉，一次能輕鬆做幾下？未練過可以說「新手」。',
  time: '今天能留幾分鐘活動？',
  check: '目前有受傷、疼痛、不適或醫師交代的活動限制嗎？',
  adjust: '想怎麼調整今天的課表？例如「今天太累了，幫我減量」、「改成散步」或「重來」。'
};

function next(s) {
  if (!s.activity) return 'activity';
  if (s.baseline == null) return s.activity;
  if (!s.minutes) return 'time';
  if (!s.cleared) return 'check';
  return 'adjust';
}

function numbers(t) {
  const digits = '零一二三四五六七八九';
  return t.replace(/半[小時时]{1,2}/g, '30分鐘').replace(/[零一二兩两三四五六七八九十]+(?=分鐘|分钟|分|下|次|公斤|小時|小时|$)/g, n => {
    const parts = n.replace(/[兩两]/g, '二').split('十');
    if (parts.length === 2) return (parts[0] ? digits.indexOf(parts[0]) : 1) * 10 + (parts[1] ? digits.indexOf(parts[1]) : 0);
    return n.length === 1 ? digits.indexOf(n) : n;
  });
}

function duration(t) {
  return [...t.matchAll(/(\d+)(分鐘|分钟|分|mins?|minutes?|小時|小时|hours?)/g)]
    .map(([, n, unit]) => Number(n) * (/小|hour/.test(unit) ? 60 : 1));
}

function activity(t, current) {
  const wants = t.replace(/(?:不想|不要|不做|沒有|没有|不用|不練|不练|沒|没)(?:做|用|練|练)?(?:啞鈴|哑铃|伏地挺身|俯臥撐|俯卧撑|散步|走路)/g, '');
  if (/只(?:想|要|做)?(?:散步|走|步行)/.test(wants)) return 'walk';
  if (/啞鈴|哑铃|彎舉|弯举|dumbbell/.test(wants)) return 'bell';
  if (/伏地|俯臥撐|俯卧撑|push-?up/.test(wants)) return 'push';
  if (/步行|散步|快走|走路|健走|跑步機|跑步机|walk|^走/.test(wants)) return 'walk';
  if (!current && /無器材|无器材|沒有器材|没有器材|徒手|都可以|隨便|随便/.test(t)) return 'walk';
  return current;
}

const task = (id, name, detail) => ({id, name, detail, done: false});

// Conservative first session, never derive intensity from weight, labs or calories.
function draft(s, light) {
  const budget = Math.min(30, s.minutes);
  const easy = s.baseline < 3;
  const factor = light ? 0.5 : 1;
  if (s.activity === 'walk') {
    const minutes = Math.max(1, Math.floor(Math.min(budget, s.baseline || 5) * factor));
    return [task('walk', '輕鬆散步', minutes + ' 分鐘 · 保持能交談的步調')];
  }
  const reps = Math.max(1, Math.floor((easy ? s.baseline || 3 : Math.min(10, s.baseline * 0.65)) * factor));
  const sets = light || budget < 7 || easy ? 1 : 2;
  const push = s.activity === 'push';
  const result = [task('warm', '暖身活動', '1 分鐘 · 放鬆肩膀、輕柔轉動手腕')];
  if (budget < 3) return result;
  const name = push ? (easy ? '靠牆伏地挺身' : '伏地挺身') : (easy ? '徒手坐姿彎舉' : '坐姿啞鈴彎舉');
  result.push(task(s.activity, name, reps + ' 下 × ' + sets + ' 組' + (sets > 1 ? ' · 組間休息 1 分鐘' : '')));
  if (s.addBell && budget >= 10 && !light) result.push(task('bell', '徒手坐姿彎舉', '3 下 × 1 組 · 先熟悉動作'));
  return result;
}

export function coachTurn(state = {}, text = '') {
  const s = {...state};
  const raw = tidy(text);
  const t = numbers(raw);
  const field = next(s);
  const hazard = concern(raw);
  if (hazard) {
    if (hazard === emergency || hazard.startsWith(readings) || hazard.startsWith(rest)) {
      s.paused = true;
      s.cleared = false;
    }
    return {state: s, message: hazard};
  }
  if (s.paused) {
    if (!/^(?:我的|經過|經)?(?:醫師|醫生|医师|医生|物理治療師)(?:已經|已|說|说)?(?:同意|允許|允许|可(?:以)?|能)(?:我)?(?:活動|活动|運動|运动)[。.!！]?$/.test(t)) {
      return {state: s, message: '已暫停排課。請先確認安全，經專業評估後可以說「醫師同意活動」再繼續。'};
    }
    delete s.paused;
    return {state: s, message: questions[next(s)]};
  }
  if (/重來|重来|重新開始|重新开始|重設|重置/.test(t)) return {state: {}, message: questions.activity};
  if (!t) return {state: s, message: questions[field]};
  if (/今天休息|想休息|不想運動|不想运动|不舒服|昨天(?:已經|已经)?(?:做|練|练)/.test(t)) {
    return {state: s, message: '今天可以休息，不用補做。肌力練習之間請留休息日。'};
  }
  if (field === 'check' && /^(?:是|有|有的|有一點|有一点|不確定|不确定|yes)[。.!！]?$/.test(t)) {
    return {state: {...s, paused: true, cleared: false}, message: rest};
  }

  if (/[-−]\d+|\d{4,}|\d+\.\d+(?:分|下|次|reps?|mins?)/.test(t)) {
    return {state: s, message: '請用合理的整數描述時間或次數。' + questions[field]};
  }
  const light = /太累|好累|疲累|疲倦|減量|减量|減半|减半|輕鬆一點|轻松一点|少一點|少一点|簡單點/.test(t);
  const mode = activity(t, s.activity);
  const adding = mode === 'bell' && s.activity === 'push' && /加|買|买/.test(t) && !/改|換|换/.test(t);
  if (adding) {
    s.addBell = true;
  } else if (mode && mode !== s.activity) {
    // An ability with one exercise cannot be transferred to a different one.
    s.baseline = s.cleared ? 0 : null;
    s.activity = mode;
    delete s.addBell;
  }
  if (/沒有器材|没有器材|無器材|无器材|不(?:想)?用(?:啞鈴|哑铃)/.test(t)) {
    delete s.addBell;
    if (s.activity === 'bell') return {state: {minutes: s.minutes}, message: questions.activity};
  }
  if (s.activity) s.equipment = s.activity === 'bell' || s.addBell ? 'dumbbells' : 'none';

  const times = duration(t);
  const bare = /^\d+$/.test(t) ? Number(t) : null;
  const beginner = /新手|剛開始|刚开始|沒練|没练|不會做|不会做|第1次|第一次|沒試|没试/.test(t);
  const daily = /每天|每日|一天|今天|只有|可以留|時間|时间|投入|有空/.test(t);
  const count = [...t.matchAll(/(\d+)(?:下|reps?)/g)].at(-1) ?? [...t.matchAll(/(\d+)次/g)].at(-1);
  if (beginner && s.activity) s.baseline = 0;
  if (s.activity === 'walk' && !beginner && (times.length > 1 || !daily && field !== 'time' && field !== 'adjust')) {
    if (times.length) s.baseline = times[0];
    else if (bare != null && field === 'walk') s.baseline = bare;
  } else if (s.activity && s.activity !== 'walk' && !adding && !beginner) {
    if (count) s.baseline = Number(count[1]);
    else if (bare != null && field === s.activity) s.baseline = bare;
  }
  if (times.length && (daily || times.length > 1 || s.activity !== 'walk' || field === 'time' || field === 'adjust' || beginner)) {
    s.minutes = times.at(-1);
  } else if (field === 'time' && bare != null) s.minutes = bare;
  if (clearAnswer.test(t) || (field === 'check' && /^(?:否|無|无|沒|没|沒有|没有|都沒有|都没有|no)[。.!！]?$/.test(t))) s.cleared = true;
  const question = next(s);
  const unchanged = Object.keys(s).every(key => s[key] === state[key]) && Object.keys(s).length === Object.keys(state).length;
  const repeat = /再排|重排|重新安排|照舊|照旧|恢復|恢复/.test(t);
  if (question !== 'adjust' || (field === 'adjust' && !light && !repeat && unchanged)) {
    return {state: s, message: questions[question]};
  }
  const plan = draft(s, light);
  const caution = s.equipment === 'dumbbells'
    ? '啞鈴重量要能輕鬆控制，不必直接用新買的重量。' : '';
  const intro = light ? '今天先減量，也可以完全休息。' : '這是今天的活動建議。';
  const restDay = plan.some(item => item.id !== 'walk') ? '同一肌群請隔天休息。' : '';
  return {state: s, plan, message: intro + caution + restDay + '有不適就停下來。'};
}
