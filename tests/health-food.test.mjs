import test from 'node:test';
import assert from 'node:assert/strict';
import { estimate, examples } from '../vital-x/js/food.js';

test('all suggestions work without a model and return new draft objects', () => {
  for (const text of examples) {
    const draft = estimate(text);
    assert.ok(draft.name && draft.source && draft.items.length && draft.warning);
    assert.ok(Number.isFinite(draft.kcal) && Number.isFinite(draft.fat) && Number.isFinite(draft.carbs));
    draft.tags.push('unsafe');
    assert.ok(!estimate(text).tags.includes('unsafe'));
  }
});

test('H1150201 and K0112101 use edible portion, aggregate before rounding and retain unknown sugar', () => {
  const meal = estimate('早餐：我在 7-11 喝了無糖豆漿 ４００ ｍｌ＋一顆茶葉蛋。');
  assert.equal(meal.kcal, 214);
  assert.equal(meal.fat, 3.2);
  assert.equal(meal.carbs, 4.6);
  assert.equal(meal.sugar, null);
  assert.deepEqual(meal.tags, ['soy']);
  assert.deepEqual(meal.items, ['無糖豆漿 400 ml', '茶葉蛋 50 g']);
  assert.match(meal.source, /食藥署/);
  assert.match(meal.warning, /未知/);
  assert.deepEqual(estimate('全家一瓶無糖豆漿 (400cc) 和茶葉蛋'), meal);
  assert.deepEqual(estimate('無糖豆漿兩顆茶葉蛋'), estimate('無糖豆漿 400ml + 茶葉蛋兩顆'));
  assert.equal(estimate('無糖豆漿兩顆茶葉蛋').kcal, 287);
});

test('portion units, fractions and limits', () => {
  assert.equal(estimate('早餐燕麥40公克').kcal, 162);
  assert.equal(estimate('一顆半水煮蛋').kcal, 108);
  assert.equal(estimate('十二顆水餃').kcal, 525);
  assert.equal(estimate('2碗白飯').carbs, 123);
  assert.equal(estimate('半碗白飯').sugar, 0);
  assert.equal(estimate('白飯0.5碗').kcal, 137);
  assert.equal(estimate('大碗排骨蛋炒飯').kcal, 1209);
  for (const text of ['排骨蛋炒飯半份', '1/2份排骨蛋炒飯', '排骨蛋炒飯，只吃了一半']) {
    assert.equal(estimate(text).kcal, 465);
  }
  assert.equal(estimate('無糖茶').kcal, 0);
  assert.equal(estimate('水 500ml').kcal, 0);
  assert.equal(estimate('無糖豆漿一瓶 375ml').kcal, 131);
  for (const text of ['白飯 300 ml','茶葉蛋兩瓶','雞排-1份','白飯0碗','奶茶1000000000ml','排骨蛋炒飯8碗']) {
    assert.equal(estimate(text), null, text);
  }
});

test('half rice changes only the rice in a bento', () => {
  const bento = estimate('午餐排骨便當，飯吃一半');
  assert.equal(bento.kcal, 663);
  assert.equal(bento.carbs, 74.3);
  assert.match(bento.name, /飯半份/);
  assert.match(bento.source, /估算/);
  assert.equal(estimate('排骨便當').kcal, 800);
  assert.equal(estimate('排骨便當（飯半碗）').kcal, 663);
  assert.equal(estimate('半份排骨便當').kcal, 400);
  assert.deepEqual(estimate('豆腐便當飯減半').tags, ['soy']);
});

test('known sugar survives incomplete coverage, no hidden total-sugar substitution', () => {
  const combo = estimate('半糖珍奶加一顆茶葉蛋');
  assert.equal(combo.sugar, null);
  assert.equal(combo.sugarKnown, 25);
  assert.match(combo.warning, /25 g/);
  assert.equal(estimate('全糖紅茶 250 ml').sugar, 22.5);
  assert.equal(estimate('無糖豆漿').sugar, 0);
  assert.equal(estimate('蘋果').sugar, 0);
  assert.ok(estimate('蘋果').carbs > 0);
});

test('food indicators reflect supported foods, never infer fortified sterols from fish or oils', () => {
  assert.deepEqual(estimate('無糖豆漿搭配毛豆、燕麥和無調味堅果一小把').tags, ['soy','fiber','nuts']);
  assert.deepEqual(estimate('鮭魚配橄欖油').tags, []);
  assert.deepEqual(estimate('燕麥奶和綜合堅果').tags, []);
  assert.deepEqual(estimate('添加植物固醇無糖豆漿 100 kcal 飽和脂肪 1.5 g 添加糖 0 g 碳水 3 g').tags, ['sterol','soy']);
  assert.equal(estimate('添加植物固醇飲品'), null);
});

test('Chinese and English corrections replace the relevant item or quantity exactly once', () => {
  assert.deepEqual(estimate('燕麥加 soy milk 400 ml，改半瓶').items, ['即食燕麥片 40 g', '豆漿 200 ml']);
  assert.equal(estimate('無糖豆漿 350ml，改為半杯').items[0], '無糖豆漿 175 ml');
  assert.equal(estimate('不是茶葉蛋，是水煮蛋').kcal, 72);
  assert.equal(estimate('水煮蛋，不對，改成茶葉蛋').kcal, 74);
  assert.deepEqual(estimate('燕麥配豆漿，改成無糖豆漿').items, ['即食燕麥片 40 g','無糖豆漿 400 ml']);
});

test('partial recognition, negation, ambiguous quantities, future and questions do not produce a draft', () => {
  for (const text of ['', null, {}, '茶葉蛋'.repeat(300),'今天沒吃雞排','無糖豆漿，不要茶葉蛋','明天吃排骨便當',
    '無糖豆漿可以嗎？','我等一下要吃一份炸雞排加披薩，可以嗎？','超商怎麼挑晚餐？','超商未知三明治搭配茶葉蛋',
    '兩顆茶葉蛋還有爆米花','無糖豆漿配','豆腐便當飯很多','水餃改成別的','兩瓶無糖豆漿400ml','全糖紅茶200ml或半糖紅茶']) {
    assert.equal(estimate(text), null, String(text));
  }
});

test('manual entries take consumed totals, rejecting missing nutrients or implausible quantities', () => {
  const meal = estimate('雞肉飯 500 kcal 飽和脂肪 3 g 添加糖 2 g 碳水 60 g');
  assert.equal(meal.name, '雞肉飯');
  assert.equal(meal.source, '自行填寫');
  assert.deepEqual([meal.kcal, meal.fat, meal.sugar, meal.sugarKnown, meal.carbs], [500,3,2,2,60]);
  assert.equal(estimate('自製早餐 325 大卡，飽和脂肪 2.5 克，碳水化合物 37.5 克').sugar, null);
  for (const text of ['雞肉飯 500 kcal', '雞肉飯 15000 kcal 飽和脂肪 3g 添加糖 2g 碳水 60g',
    '雞肉飯 500 kcal 飽和脂肪 3 g 總糖 2 g 碳水 60 g', '雞肉飯 500 kcal 飽和脂肪 3g 添加糖 90g 碳水 60g',
    '雞肉飯 50 kcal 飽和脂肪 3g 添加糖 2g 碳水 60g', '<script> 500 kcal 飽和脂肪 3g 添加糖 2g 碳水 60g']) {
    assert.equal(estimate(text), null, text);
  }
});
