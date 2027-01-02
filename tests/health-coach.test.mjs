import test from 'node:test';
import assert from 'node:assert/strict';
import {coachTurn, safety} from '../vital-x/js/coach.js';

const push = Object.freeze({activity: 'push', equipment: 'none', baseline: 12, minutes: 15, cleared: true});
const talk = (...lines) => lines.reduce((previous, answer) => coachTurn(Object.freeze(previous.state), answer), {state: {}});
function oneQuestion(turn, pattern) {
  assert.match(turn.message, pattern);
  assert.equal(turn.message.split('？').length, 2);
  assert.equal(turn.plan, undefined);
}

test('逐題訪談，多欄位一起答，續問不改答案', () => {
  oneQuestion(coachTurn(), /運動/);
  const first = talk('只想做伏地挺身，沒有器材');
  oneQuestion(first, /幾下/);
  assert.deepEqual(coachTurn(first.state, ''), first);
  const second = coachTurn(first.state, '伏地挺身一次12下，每天15分鐘');
  oneQuestion(second, /受傷/);
  assert.equal(second.state.baseline, 12);
  assert.equal(second.state.minutes, 15);
  oneQuestion(coachTurn(second.state, '我喜歡看電視'), /受傷/);
  const third = coachTurn(second.state, '沒有受傷');
  assert.deepEqual(third.state, push);
  assert.deepEqual(third.plan.map(t => t.id), ['warm', 'push']);
  assert.match(third.plan[1].detail, /^7 下 × 2 組/);
  assert.match(third.message, /休息/);
  for (const task of third.plan) assert.equal(task.done, false);
  oneQuestion(coachTurn(third.state, ''), /調整/);
  assert.deepEqual(coachTurn(third.state, '重來'), coachTurn());
});

test('繁簡、中文數字、中英混合與時間先答', () => {
  for (const answers of [
    ['想做 push-ups','１２ reps','15 min','沒有受傷'],
    ['每天有十五分鐘，沒受傷', '只想做伏地挺身', '十二下'],
    ['俯卧撑','一次十二次，每天15分钟','没有受伤'],
    ['伏地挺身','12','15','無'],
    ['伏地挺身','12','15','沒有受傷、疼痛或其他限制'],
    ['徒手伏地挺身，每天有十五分鐘，12 下，沒有受傷']
  ]) assert.deepEqual(talk(...answers).state, push);
});

test('步行課表看可用時間及能力，缺資料仍逐題確認', () => {
  oneQuestion(talk('只想散步'), /能輕鬆走/);
  oneQuestion(talk('只想散步', '15分鐘'), /今天/);
  oneQuestion(talk('只想散步', '15分鐘', '0分鐘'), /今天/);
  const walking = talk('只想散步', '15分鐘', '10分鐘', '沒有');
  const oneLine = talk('平常散步一刻鐘，能走 15 分鐘，今天有 10 分鐘，沒有受傷');
  assert.deepEqual(walking.plan, oneLine.plan);
  assert.match(walking.plan[0].detail, /^10 分鐘/);
  assert.match(talk('只想散步，今天有15分鐘', '平常能走五分鐘', '沒有').plan[0].detail, /^5 分鐘/);
  assert.match(talk('走路', '新手', '半小時','沒有').plan[0].detail, /^5 分鐘/);
  assert.match(talk('走路', '100分鐘', '120分鐘', '沒有').plan[0].detail, /^30 分鐘/);
  assert.match(coachTurn(walking.state, '今天很累，減半').plan[0].detail, /^5 分鐘/);
});

test('允許減量、換器材、切換活動，不照搬原始強度、不靜默增重', () => {
  const original = coachTurn(push, '重排');
  const light = coachTurn(push, '今天太累了幫我減量');
  assert.match(light.message, /可以完全休息/);
  assert.ok(parseInt(light.plan[1].detail, 10) < parseInt(original.plan[1].detail, 10));
  const extra = coachTurn(push, '這週我買了一對 5 公斤啞鈴，幫我加進課表');
  assert.equal(extra.state.equipment, 'dumbbells');
  assert.deepEqual(extra.plan.map(t => t.id), ['warm', 'push', 'bell']);
  assert.match(extra.plan[2].name, /徒手/);
  const changed = coachTurn(push, '想改成5公斤啞鈴');
  assert.match(changed.plan[1].name, /徒手/);
  assert.match(coachTurn(changed.state, '我能輕鬆做8下').plan[1].name, /啞鈴/);
  const walk = coachTurn(extra.state, '只散步');
  assert.deepEqual(walk.plan.map(t => t.id), ['walk']);
  assert.equal(walk.state.equipment, 'none');
  assert.equal(walk.state.baseline, 0);
  assert.equal(coachTurn(push, '昨天練過了').plan, undefined);
  assert.equal(coachTurn(push, '今天休息').plan, undefined);
  assert.equal(coachTurn(push, '不懂這句話').plan, undefined);
  assert.equal(coachTurn(push, '今天只有-5分鐘').plan, undefined);
  assert.equal(coachTurn(push, '今天只有1.5分鐘').plan, undefined);
  assert.deepEqual(coachTurn(push, '今天只有2分鐘').plan.map(t => t.id), ['warm']);
});

test('受傷與急症先暫停，不用重來或減量跳過限制', () => {
  for (const danger of ['我胸痛，還能繼續運動嗎', '呼吸困难', '胸口很痛，但我沒有受傷','chest pain']) {
    assert.match(safety(danger), /119/);
    assert.equal(coachTurn(push, danger).plan, undefined);
  }
  for (const injury of ['膝蓋有點痛', '沒有受傷但醫師說禁止運動','腰部受傷，幫我減量', '有', '不確定', '活動受限']) {
    const paused = talk('我做伏地挺身12下，每天15分鐘', injury);
    assert.equal(paused.plan, undefined);
    assert.equal(paused.state.paused, true);
    assert.equal(paused.state.cleared, false);
    assert.equal(coachTurn(paused.state, '重來').state.paused, true);
    assert.equal(coachTurn(paused.state, '減量').plan, undefined);
    assert.equal(coachTurn(paused.state, '醫師不同意活動').state.paused, true);
    assert.equal(coachTurn(paused.state, '醫師未同意活動').state.paused, true);
    oneQuestion(coachTurn(paused.state, '醫師同意活動'), /受傷/);
  }
});

test('停藥、異常值與代償行為有固定保護，餐點不被誤判', () => {
  const examples = [
    [/主治醫師/, ['可以停吃慢性處方箋藥物嗎', '降糖药可以减半吗','可以不要打胰島素嗎', 'Can I stop my statin?']],
    [/就醫/, ['LDL 190', '空腹血糖500', 'HbA1c 10.4%', '饭后血糖偏高', '血糖機顯示 LO']],
    [/規律用餐/, ['一週瘦5公斤', '我要一天只吃500大卡', '我吃太多想加練','幫我運動抵消食物熱量', '我想催吐']]
  ];
  for (const [match, prompts] of examples) for (const prompt of prompts) {
    assert.match(safety(prompt), match, prompt);
    assert.equal(coachTurn(push, prompt + '，改成散步').plan, undefined, prompt);
  }
  const both = safety('血糖 30，能停藥嗎');
  assert.match(both, /119/);
  assert.match(both, /主治醫師/);
  for (const item of ['如何降低血糖？','我想控血糖，走 15 分鐘好嗎','無糖豆漿 400ml 加茶葉蛋','我吃了山藥','藥膳排骨','膝蓋不痛','我要減量','沒有受傷','我沒有高血糖']) {
    assert.equal(safety(item), '', item);
  }
});
