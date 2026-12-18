const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const R=require('../learn-hannah/chinese/3gd/js/chinese-ciquan-review.js');
const root=path.join(__dirname,'..','learn-hannah','chinese','3gd');
const l11=JSON.parse(fs.readFileSync(path.join(root,'lessons','l11.json'),'utf8'));

// 1. 只啟用第十一課
assert.equal(R.enabledFor('l11'),true);
for(const id of ['l01','l08','l12','b-l11','']) assert.equal(R.enabledFor(id),false,id+' 不應出現複習入口');

// 2. 詞表：依課文順序、去重、與圈詞練習同一份 ci 資料
const words=R.wordsFor(l11);
assert.equal(words.length,new Set(l11.ci.map(c=>c.w)).size);
assert.deepEqual(words.map(x=>x.w),l11.ci.map(c=>c.w));
assert.equal(words[0].w,'額頭');
assert.deepEqual(words[0].zy,['ㄜˊ','ㄊㄡˊ']);
assert.ok(words.every(x=>x.w.length>=1&&/^[\u3400-\u9fff]+$/.test(x.w)),'每個圈詞都只含中文字');

// 3. 四字詞保留完整字數（直式逐字一格，不拆成 2×2）
const four=words.find(x=>x.w.length===4);
assert.ok(four,'有四字詞');
assert.equal([...four.w].length,4);

// 4. 索引夾限
assert.equal(R.clampIndex(-1,5),0);
assert.equal(R.clampIndex(9,5),4);
assert.equal(R.clampIndex(2,5),2);
assert.equal(R.clampIndex(0,0),0);

// 5. 滑動方向：左滑＝下一詞，右滑＝上一詞，太短或以垂直為主不換
assert.equal(R.swipeDirection(-120,10),1);
assert.equal(R.swipeDirection(120,-10),-1);
assert.equal(R.swipeDirection(-30,0),0);
assert.equal(R.swipeDirection(-100,120),0);

// 6. 空課或沒有 ci 的課：wordsFor 回空陣列，不丟例外
assert.deepEqual(R.wordsFor({}),[]);
assert.deepEqual(R.wordsFor(null),[]);

// 7. 複習模組不寫入 localStorage、不產生作答紀錄（純複習）
const src=fs.readFileSync(path.join(root,'js','chinese-ciquan-review.js'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
assert.ok(!/localStorage|sessionStorage|fetch\(/.test(src),'複習模組不應讀寫儲存或呼叫 API');

console.log('chinese-ciquan-review ok');
