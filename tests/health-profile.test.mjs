import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseProfile} from '../vital-x/js/model.js';

const patch = text => parseProfile(text).patch;
test('everyday sentences are understood', () => {
  for (const text of ['體重89.3', '我體重89.3', '我今天體重是89.3公斤', '體重：89.3 kg。', '體重大概 89.3', '89.3公斤', '今天量89.3公斤', '體重八十九點三', '８９．３公斤'])
    assert.deepEqual(patch(text), {weight: 89.3}, text);
  for (const text of ['目標80', '我想要目標體重設定80公斤', '我的目標是80公斤', '把目標體重設為 80', '體重目標 80', '想減到80公斤', '目標八十公斤'])
    assert.deepEqual(patch(text), {target: 80}, text);
  assert.deepEqual(patch('體重 86.2，目標 80'), {weight: 86.2, target: 80});
  assert.deepEqual(patch('身高一百七十五，年齡三十八歲，性別女'), {height: 175, age: 38, sex: '女'});
  assert.deepEqual(patch('身高一百七'), {height: 170});
  assert.deepEqual(patch('身高一百零七'), {height: 107});
  assert.deepEqual(patch('飯後兩小時血糖 120，LDL 110 mg/dL，糖化血色素 6.1%'), {post: 120, ldl: 110, a1c: 6.1});
  assert.deepEqual(patch('熱量 2000，飽和脂肪 15，添加糖 25，碳水 250'), {kcal: 2000, fat: 15, sugar: 25, carbs: 250});
});
test('a lone number asks which field it is', () => {
  const r = parseProfile('89.3');
  assert.equal(r.patch, undefined);
  assert.deepEqual(r.choices.map(c => Object.keys(patch(c))[0]), ['weight', 'target', 'height']);
});
test('anything doubtful is not recorded', () => {
  for (const text of ['', '你好', '體重 180 磅', '體重 150 台斤', 'LDL 3.2 mmol/L', '體重 89 90', '體重 89，血壓 120', '體重 893', '瘦了 5 公斤', '目標腰圍 85', '熱量目標 2000', '體重不是 89', '體重 89 不是 88', '5公斤'])
    assert.ok(parseProfile(text).error, text);
});
test('weight page has its own fields for weight and target', () => {
  const page = readFileSync(new URL('../vital-x/js/weight.js', import.meta.url), 'utf8');
  assert.match(page, /field\('weight'/);
  assert.match(page, /field\('target'/);
  assert.doesNotMatch(page, /action\('values'/);
});
