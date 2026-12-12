const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {grade3WeightDial,midtermBank}=require('../learn-hannah/math/js/midterm-3b-bank.js');
const {grade3TimeDial,finalBank}=require('../learn-hannah/math/js/final-3b-bank.js');
const engine=require('../learn-hannah/school/exam-engine.js');
const source=fs.readFileSync(path.join(__dirname,'../learn-hannah/school/exam-app.js'),'utf8');
const angle=(x,y,cx,cy)=>((Math.atan2(y-cy,x-cx)*180/Math.PI)%360+360)%360;
const distance=(a,b)=>Math.abs(((a-b+540)%360)-180);
const coordinates=(s,name)=>{const [,x1,y1,x2,y2]=s.match(new RegExp('class="'+name+'" x1="([^"]+)" y1="([^"]+)" x2="([^"]+)" y2="([^"]+)"'));return [x1,y1,x2,y2].map(Number);};
const nTokens=(svg,cl)=>[...svg.matchAll(new RegExp('class="'+cl+'"[^>]*>([0-9]+)<','g'))].map(x=>+x[1]);
test('1/3kg 圓弧秤的所有可出指針，位置、標籤與可存取等價資訊一致',()=>{
 for(const [max,count] of [[1000,20],[3000,30]]){
  for(let i=1;i<count;i++){
   if(i%5===0)continue;
   const d=grade3WeightDial(max,i),[cx,cy,x,y]=coordinates(d.media,'grade3-weight-needle');
   assert.ok(distance(angle(x,y,cx,cy),(135+270*i/count)%360)<.015);
   assert.equal((d.media.match(/class="grade3-weight-tick"/g)||[]).length,count+1);
   const markings=nTokens(d.media,'grade3-weight-value');
   assert.deepEqual(markings,Array.from({length:count/5+1},(_,j)=>max/count*5*j));
   assert.ok(!markings.includes(d.value),'needle never lands on a labelled answer');
   const [,lo,hi,n,k]=d.label.match(/在 (\d+) 和 (\d+) 公克.*有 (\d+) 個相等.*數到第 (\d+) 個/).map(Number);
   assert.equal(lo+(hi-lo)*k/n,max*i/count);
   assert.equal(d.value,max*i/count);
   assert.ok(!d.label.includes(' '+d.value+' 公克'),'accessible text describes position, not answer value');
  }
 }
});
test('鐘面 11×60 全時刻與 0–59 秒刻度幾何，不把時間答案寫在描述',()=>{
 for(let h=1;h<=11;h++)for(let m=0;m<60;m++){
  const d=grade3TimeDial(h,m);
  const c=coordinates(d.media,'grade3-hour-hand'), l=coordinates(d.media,'grade3-minute-hand');
  assert.ok(distance(angle(...[c[2],c[3],c[0],c[1]]),(270+30*h+.5*m)%360)<.015);
  assert.ok(distance(angle(...[l[2],l[3],l[0],l[1]]),(270+6*m)%360)<.015);
  assert.deepEqual(nTokens(d.media,'grade3-clock-number'),[12,1,2,3,4,5,6,7,8,9,10,11]);
  assert.equal((d.media.match(/class="grade3-clock-tick"/g)||[]).length,60);
  const [,a,b]=d.desc.match(/順時針數 (\d+) 個大間隔，再往前 (\d+) 個小間隔/).map(Number);
  assert.equal(a*5+b,m);
  assert.ok(!d.desc.includes(':'));
 }
 for(let s=0;s<60;s++){
  const d=grade3TimeDial(0,0,s),n=coordinates(d.media,'grade3-second-hand');
  assert.ok(distance(angle(n[2],n[3],n[0],n[1]),(270+6*s)%360)<.015);
  const [,a,b]=d.desc.match(/順時針數 (\d+) 個大間隔，再往前 (\d+) 個小間隔/).map(Number);
  assert.equal(a*5+b,s);
  assert.match(d.media,/小圓環標出秒針尖端/);
  assert.ok(!d.desc.includes('走了 '+s+' 秒'));
 }
});
test('兩課實際數學模擬考轉換有四新題型，純文字可作答、無頻率與歷史變更',()=>{
 const code=source.slice(source.indexOf('function math(l)'),source.indexOf('let subjectBank',source.indexOf('function math(l)')));
 const math=vm.runInNewContext(code+';math',{Midterm3BBank:midtermBank,Final3BBank:finalBank,patterns:[],attach:(q,k)=>({...q,statKey:k}),window:{},R:(a,b)=>a+Math.floor(Math.random()*(b-a+1))});
 for(const [u,id,re] of [[34,'b-weight',/circle-dial/],[38,'b-time',/analog-clock|stopwatch/]]){
  const p=math([id,id,'b',u]),newQ=p.filter(q=>re.test(q.family));
  assert.equal(new Set(newQ.map(q=>q.family)).size,2);
  assert.equal(newQ.length,120);
  for(const q of newQ){
   assert.equal(q.freq,0);assert.equal(q.statKey,'math__'+id+'__'+q.family);
   if(q.family.includes('circle-dial')){
    const [,lo,hi,n,k]=q.q.match(/在 (\d+) 和 (\d+) 公克.*有 (\d+) 個相等.*數到第 (\d+) 個/).map(Number);
    assert.equal(+q.opts[q.a],lo+(hi-lo)*k/n);
   }else{
    const [,a,b]=q.q.match(/順時針數 (\d+) 個大間隔，再往前 (\d+) 個小間隔/).map(Number);
    if(q.family.includes('stopwatch'))assert.equal(+q.opts[q.a],a*5+b);
    else {const h=+q.q.match(/短針.*?數字 (\d+)/)[1];const time=q.opts[q.a].split(':').map(Number);assert.equal(time[0],h+(q.q.includes('下午')?12:0));assert.equal(time[1],a*5+b);}
   }
  }
  const result=engine.generate(p,1,()=>0.5,'coverage');
  assert.equal(new Set(result.questions.filter(q=>re.test(q.family)).map(q=>q.family)).size,2);
 }
});
