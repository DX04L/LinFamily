const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../learn-hannah/chinese/3gd/js/chinese-adaptive.js');
// Everyday texts (notices, schedules, labels, notes): reviewed upper-term papers use them, and the lessons had almost none.
const START=/^讀一讀：(迎新活動節目表|圖書角使用約定|跳繩比賽報名公告|「墨水變變變」畫展|消消氣小卡片|失物招領|社區健走活動|愛心剪髮日|藥袋上的說明|小玲留給媽媽的紙條|山區道路告示牌|昆蟲館參觀須知)。/;
test('each upper-term lesson has one everyday text with three questions',()=>{
 const texts=new Set();let longest=0,total=0;
 for(let n=1;n<=12;n++){
  const id='l'+String(n).padStart(2,'0'),L=require('../learn-hannah/chinese/3gd/lessons/'+id+'.json'),B=require('../learn-hannah/chinese/3gd/question-bank/'+id+'.json');
  const items=[2,3].flatMap(level=>L.bank.sec[level].filter(q=>START.test(q.q)).map(q=>[level,q]));
  assert.deepEqual(items.map(x=>x[0]),[2,3,3],id);
  const passage=new Set(items.map(([,q])=>q.q.split('\n')[0]));assert.equal(passage.size,1,id);assert(!texts.has([...passage][0]));texts.add([...passage][0]);
  for(const [,q] of items){const [yes,...no]=q.opts;total++;assert.equal(q.a,0);assert.equal(new Set(q.opts).size,4,id);assert(q.ex.length>=15,id+q.q);if(no.every(o=>o.length<yes.length))longest++;}
  const pool=A.pool({...L,practiceBank:B}).filter(q=>q.t==='choice'&&START.test(q.q));
  assert.equal(new Set(pool.map(q=>q.q)).size,3,id+' practice pool');
 }
 assert(longest<=total/3,`the answer is the longest option in ${longest} of ${total}`);
});
