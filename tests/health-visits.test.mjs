import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanVisitCandidates,cleanVisits,addVisitCandidates,dueVisits,visitDate,visitTime,reminderTimes,visitCalendar,taipeiDay} from '../vital-x/js/visits-model.js';
import {split,join,changes} from '../vital-x/js/cloud.js';
const visit={id:'visit-1',source:'r-2026-12-31',date:'2027-01-02',time:'07:30',item:'心臟內科',clinic:'醫院',done:false};
test('dates and times are strict, unknowns remain blank',()=>{
 assert.equal(visitDate('2027-02-29'),'');assert.equal(visitDate('2028-02-29'),'2028-02-29');assert.equal(visitTime('24:00'),'');
 assert.deepEqual(cleanVisitCandidates([{item:'回診',date:'2027-02-30',time:'上午'}]),[{item:'回診',date:'',time:'',clinic:''}]);
});
test('AI candidates are deduplicated, user confirmation links to source',()=>{
 const c={date:visit.date,time:visit.time,item:visit.item,clinic:visit.clinic};
 assert.equal(addVisitCandidates([visit],[c,c],visit.source,()=>{throw Error('duplicate');}).length,1);
 assert.deepEqual(addVisitCandidates([], [c], visit.source,()=>visit.id),[visit]);
 assert.equal(cleanVisits([{...visit,id:'<script>'}]).length,0);
});
test('reminder appears the prior and same local date, never after completion',()=>{
 assert.equal(taipeiDay(Date.parse('2027-01-01T16:01:00Z')),'2027-01-02');
 assert.equal(dueVisits([visit],'2026-12-31').length,0);
 assert.equal(dueVisits([visit],'2027-01-01').length,1);
 assert.equal(dueVisits([visit],'2027-01-02').length,1);
 assert.equal(dueVisits([{...visit,done:true}],'2027-01-02').length,0);
 assert.equal(dueVisits([{...visit,date:''}],'2027-01-02').length,0);
 assert.deepEqual(reminderTimes(visit).map(x=>new Date(x).toISOString()),['2027-01-01T01:00:00.000Z','2027-01-01T22:30:00.000Z']);
});
test('calendar export has two same-timezone alarms and requires complete appointment',()=>{
 const text=visitCalendar(visit,0);
 assert.match(text,/DTSTART:20270101T233000Z/);assert.match(text,/DTEND:20270102T000000Z/);
 assert.equal((text.match(/BEGIN:VALARM/g)||[]).length,2);
 assert.equal(visitCalendar({...visit,time:''}),'');assert.equal(visitCalendar({...visit,done:true}),'');
 assert.match(visitCalendar({...visit,item:'test\r\nSUMMARY:evil'},0),/SUMMARY:test\\nSUMMARY:evil/);
});
test('private cloud document round trip and deletion without changing main',()=>{
 const old={coach:{},days:{},checkups:{},visits:[]};const next={...old,visits:[visit]};
 assert.deepEqual(join(split(next)).visits,[visit]);assert.deepEqual(join(split(next)).checkups,{});
 assert.deepEqual(Object.keys(changes(old,next)),['c-vx-visit-index']);
 assert.equal(changes(next,old)['c-vx-visit-index'],null);
});
