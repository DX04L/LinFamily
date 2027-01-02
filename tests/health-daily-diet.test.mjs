import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyMeals,dailyEnergy,mealSlot} from '../vital-x/js/daily-diet.js';
import {ledgerSections} from '../vital-x/js/details.js';
import {today,offset} from '../vital-x/js/model.js';
const meal=(id,time,kcal)=>({id,time,kcal,name:'Sample '+id,source:'Test',fat:1,sugar:2,carbs:3,tags:[]});
test('daily meal layout groups and sorts only the selected day without mutation',()=>{
  const day={meals:[meal('b','12:15',200),meal('a','08:00',100),meal('c','18:00',300),meal('d','15:00',50),meal('e','',20)]};
  const snapshot=structuredClone(day),g=dailyMeals(day);
  assert.deepEqual(g.breakfast.map(m=>m.id),['a']);
  assert.deepEqual(g.lunch.map(m=>m.id),['b']);
  assert.deepEqual(g.dinner.map(m=>m.id),['c']);
  assert.deepEqual(g.snack.map(m=>m.id),['d']);
  assert.deepEqual(g.other.map(m=>m.id),['e']);
  assert.equal(mealSlot('99:00'),'other');
  assert.deepEqual(day,snapshot);
});
test('energy placeholders are null, not fabricated expenditure or balance',()=>{
  assert.deepEqual(dailyEnergy(),{intake:null,expenditure:null,balance:null});
  const day={meals:[meal('a','08:00',100),meal('b','10:00',200)]};
  assert.deepEqual(dailyEnergy(day),{intake:300,expenditure:null,balance:null});
  assert.deepEqual(dailyEnergy(day,450),{intake:300,expenditure:450,balance:-150});
  assert.equal(dailyEnergy(day,-1).expenditure,null);
});
test('ledger date switch preserves nutrient totals, edit/delete, and camera actions',()=>{
  const date=today(),prev=offset(date,-1);
  const app={date,mode:'demo',data:{coach:{},days:{[date]:{meals:[meal('today','08:00',100)]},[prev]:{meals:[meal('prior','12:30',900)]}}}};
  app.data.days[date].activity={activeKcal:85};
  const current=ledgerSections(app);
  assert.match(current.energy,/100/);assert.match(current.energy,/活動 85 kcal/);assert.match(current.energy,/尚無完整資料/);
  assert.match(current.records,/Sample today/);assert.doesNotMatch(current.records,/Sample prior/);
  for(const act of ['edit','delete','meal'])assert.match(current.records,new RegExp('data-act="'+act+'"'));
  assert.match(current.nutrition,/其他營養素/);assert.match(current.nutrition,/編輯參考量/);
  app.date=prev;const past=ledgerSections(app);
  assert.match(past.energy,/900/);assert.match(past.records,/Sample prior/);assert.doesNotMatch(past.records,/Sample today/);
});
