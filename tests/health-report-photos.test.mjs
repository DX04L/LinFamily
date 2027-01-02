import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanReport, reportFiles} from '../vital-x/js/reports.js';
const file = (n, mime='image/jpeg') => ({key:'f-'+String(n).padStart(36,'0'),parts:1,size:124,name:n+'.jpg',mime});
const base = {date:'2026-12-01',items:[{key:'ldl',value:120}]};
test('legacy file remains readable and single-file reports stay backward compatible',()=>{
  const single=cleanReport({...base,file:file(1)});
  assert.deepEqual(reportFiles(single),[file(1)]);
  assert.equal(single.files,undefined);
});
test('multi-page originals retain order and survive repeat normalization',()=>{
  const source=[file(2),file(3,'image/webp'),file(4,'image/png')];
  const report=cleanReport({...base,file:source[0],files:source});
  assert.deepEqual(reportFiles(report),source);
  assert.deepEqual(cleanReport(report),report);
});
test('invalid and duplicate pointers are rejected and six-page limit is enforced',()=>{
  const files=[file(1),file(1),{...file(2),mime:'text/html'},...Array.from({length:7},(_,i)=>file(i+3))];
  const report=cleanReport({...base,files});
  assert.equal(reportFiles(report).length,6);
  assert.equal(new Set(reportFiles(report).map(f=>f.key)).size,6);
  assert.equal(reportFiles(report).some(f=>f.mime==='text/html'),false);
});
