const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {firstBank}=require('../learn-hannah/math/js/first-3a-bank.js');
const {finalBank}=require('../learn-hannah/math/js/final-3b-bank.js');
const {midtermBank}=require('../learn-hannah/math/js/midterm-3b-bank.js');
const engine=require('../learn-hannah/school/exam-engine.js');
const source=fs.readFileSync(path.join(__dirname,'../learn-hannah/school/exam-app.js'),'utf8');
const extracted=source.slice(source.indexOf('function math(l)'),source.indexOf('let subjectBank',source.indexOf('function math(l)')));
const ctx={Final3BBank:finalBank,Midterm3BBank:midtermBank,First3ABank:firstBank,patterns:[],attach:(q,key)=>({...q,statKey:key,stat:{r:5,w:10}}),R:(a,b)=>a+Math.floor(Math.random()*(b-a+1)),window:{MATH_PAIRED_PRIORITY:(_u,k)=>k.endsWith('-5')?2:0}};
const math=vm.runInNewContext(extracted+';math',ctx);
test('數學滿分挑戰：五個難度只算同一考法，同家族裡不同結構仍可覆蓋',()=>{
 for(const [id,u,bank] of [['a-u1',1,firstBank],['b-division',32,midtermBank],['b-statistics',39,finalBank]]){
  const pool=math([id,id,u>=31?'b':'a',u]),types=new Set(pool.map(x=>x.coverageKey));
  assert.equal(types.size,bank(u>=31?u-30:u,1).length);
  assert.equal(pool.length,types.size*60);
  // Distinct templates can share adaptation history while staying distinct in coverage.
  assert.ok(new Set(pool.map(x=>x.family)).size<types.size);
  for(const q of pool){assert.equal(q.statKey,'math__'+id+'__'+q.family);assert.ok(q.id.startsWith(id+'-'));assert.equal(q.freq,0);}
  for(const key of types){const rows=pool.filter(q=>q.coverageKey===key);assert.equal(rows.length,60);assert.equal(rows.filter(q=>q.researchPriority===2).length,12);}
  const result=engine.generate(pool,1,()=>0.37,'coverage');
  assert.equal(result.totalTypes,types.size);assert.equal(result.covered,types.size);assert.equal(result.questions.length,types.size);
  const answers=result.questions.map(q=>q.a);
  const paper=engine.snapshot('math',result,answers,0,1000,1000,'synthetic-test-only');assert.equal(paper.score,100);
  for(const q of paper.questions)assert.equal(q.statKey,'math__'+id+'__'+q.family);
 }
});
