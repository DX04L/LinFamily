import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanActivity,readActivity,mergeActivity} from '../vital-x/js/health-connect.js';
import {complete} from '../vital-x/js/schema.js';
import {split,join,changes} from '../vital-x/js/cloud.js';
const now=Date.parse('2026-12-30T10:00:00Z');
const payload=(days=[{date:'2026-12-30',steps:1234,activeKcal:105.2}], measuredAt=new Date(now).toISOString())=>JSON.stringify({version:1,source:'health-connect',measuredAt,days});
test('Health Connect permits real zero and preserves missing values',()=>{
  const items=readActivity(payload([{date:'2026-12-30',steps:0,activeKcal:null}]),now);
  assert.equal(items[0].value.steps,0);assert.equal(items[0].value.activeKcal,null);
});
test('malformed, invalid, future and duplicate device records are rejected',()=>{
  for(const days of [[{date:'2026-02-30',steps:10,activeKcal:0}],[{date:'2026-12-31',steps:10,activeKcal:0}],[{date:'2026-12-30',steps:-1,activeKcal:0}],[{date:'2026-12-30',steps:1.5,activeKcal:0}],[{date:'2026-12-30',steps:'5',activeKcal:0}],[{date:'2026-12-30',steps:5}],Array(2).fill({date:'2026-12-30',steps:5,activeKcal:0})])assert.throws(()=>readActivity(payload(days),now));
  assert.throws(()=>readActivity('x'.repeat(16001),now));
  assert.throws(()=>readActivity(payload(undefined,'2026-12-31T00:00:00Z'),now));
});
test('a snapshot updates the day without touching unrelated values and is idempotent',()=>{
  const before={coach:{},days:{'2026-12-30':{values:{weight:70},meals:[{id:'test'}]}}};
  const data=structuredClone(before), entries=readActivity(payload(),now);
  assert.equal(mergeActivity(data,entries),1);assert.equal(mergeActivity(data,entries),0);
  assert.equal(mergeActivity(data,readActivity(payload(undefined,'2026-12-30T09:00:00Z'),now)),0);
  assert.deepEqual(data.days['2026-12-30'].values,before.days['2026-12-30'].values);
  assert.deepEqual(data.days['2026-12-30'].meals,before.days['2026-12-30'].meals);
  assert.deepEqual(Object.keys(changes(before,data)),['m-2026-12']);
  assert.deepEqual(join(split(data)).days,data.days);
});
test('old and malformed stored activity is not displayed; compatible data survives schema completion',()=>{
  const data={coach:{},days:{'2026-12-30':{activity:readActivity(payload(),now)[0].value},'2026-12-29':{activity:{steps:5}}}};
  assert.equal(complete(data).days['2026-12-30'].activity.steps,1234);
  assert.equal(complete(data).days['2026-12-29'].activity,undefined);assert.equal(cleanActivity(null),null);
});
