const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {autoSelectSamples,safeReviewedRecords,usableSampleCrop}=require('../tools/font-studio/v05/page-review.js');
const row=(char,box,confidence=99,page=0)=>({char,box,confidence,page});
const basic=[row('天',[0,0,20,20]),row('地',[20,0,40,20]),row('玄',[40,0,60,20]),row('黃',[60,0,80,20])];
const yes=()=>true;
test('skip bad OCR and duplicate regions without blocking four good labels',()=>{
  const a=autoSelectSamples([...basic,row('春',[0,0,20,20],60),row('',[80,0,100,20]),row('天地',[100,0,120,20]),row('天',[0,0,20,20],95),row('夏',[120,0,140,20],83)],[],[],160,yes);
  assert.equal(a.accepted,4);assert.equal(a.skipped,5);assert.equal(a.distinct,4);
});
test('conflicting labels for same region are excluded',()=>{
  const a=autoSelectSamples([row('天',[0,0,20,20]),row('地',[0,0,20,20]),row('玄',[40,0,60,20])],[],[],160,yes);
  assert.equal(a.accepted,1);assert.equal(a.rows[0].char,'玄');
});
test('broad OCR rectangle containing two independent glyphs is excluded',()=>{
  const a=autoSelectSamples([row('天',[0,0,20,40]),row('地',[0,0,20,18]),row('玄',[0,22,20,40])],[],[],160,yes);
  assert.equal(a.accepted,2);assert.ok(!a.rows.some(r=>r.char==='天'));
});
test('ruled page requires one-to-one geometry match for automatic use',()=>{
  const a=autoSelectSamples([basic[0],{...basic[1],source:'ruled-ocr'}],[],[{layout_box_candidates:2}],160,yes);
  assert.equal(a.accepted,1);assert.equal(a.rows[0].char,'地');
});
test('generation skips invalid or overlapping checked rows instead of throwing',()=>{
  const a=safeReviewedRecords({rows:[...basic,row('春',[0,0,20,20]),row('',[80,0,100,20])].map(r=>({...r,checked:true})),canvases:[]},yes);
  assert.equal(a.records.length,4);assert.equal(a.skipped,2);
});
function pixels(kind){
  const w=20,h=20,d=new Uint8ClampedArray(w*h*4).fill(255);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(kind==='ink'&&x>=7&&x<13&&y>=4&&y<16||kind==='border'&&(x===0||x===19))d.fill(0,(y*w+x)*4,(y*w+x)*4+3);
  return d;
}
test('crop quality rejects blank and border; accepts simple ink',()=>{
  const canvas=kind=>({width:20,height:20,getContext:()=>({getImageData:()=>({data:pixels(kind)})})});
  assert.ok(usableSampleCrop(basic[0],[canvas('ink')]));
  assert.ok(!usableSampleCrop(basic[0],[canvas('blank')]));
  assert.ok(!usableSampleCrop(basic[0],[canvas('border')]));
});
const studio=fs.readFileSync(path.join(__dirname,'../tools/font-studio/studio.js'),'utf8');
for(const [id,distinct,click,expected] of [['one-click',4,'go',1],['insufficient',3,'go',0],['analysis-only',4,'scan-pages',0],['manual',4,'go',1],['reviewed-duplicates',4,'go',1]]){
  test('mock route: '+id,async()=>{
    const els={},items=[{file:{}}],labels=id==='manual'?'天地玄黃':'';
    const data=pixels('ink');
    const doc={getElementById:id=>els[id]??={value:'',href:'',hidden:false,removeAttribute(){},querySelectorAll(){return[]},replaceChildren(){},toBlob(cb){cb({arrayBuffer:async()=>new Uint8Array([1,2,3]).buffer})},width:200,height:200,getContext:()=>({getImageData:()=>({data})})}};
    doc.getElementById('labels').value=labels;doc.getElementById('scope').value='moe';
    const picker={setDisabled(){},isEditing(){return false},getItems:()=>items};let scans=0,workers=0,posted;
    const rows=basic.slice(0,distinct).map(r=>({...r,checked:true}));
    if(id==='reviewed-duplicates')rows.push({...rows[0],char:'春'});
    const review={files:items.map(i=>i.file),rows,canvases:[doc.getElementById('canvas')],diagnostics:[],modelFailures:[],selection:{distinct,accepted:rows.length,skipped:5}};
    class W{constructor(url){workers++;assert.equal(url,'engine.js?v=0.5-preview3')}postMessage(d){posted=d;this.onmessage({data:{error:'mock generation result'}})}terminate(){}}
    const init=new Function('document','mountPhotoInput','scanFontPages','renderFontReview','safeReviewedRecords','Worker','URL',studio+'\nreturn r=>{ready=true;pageReview=r;};')(doc,()=>picker,async()=>{scans++;return review},()=>{},safeReviewedRecords,W,{revokeObjectURL(){}});
    init(id==='reviewed-duplicates'?review:null);await doc.getElementById(click).onclick();
    assert.equal(workers,expected);
    if(id==='manual'){assert.equal(posted.text,labels);assert.equal(scans,0)}
    else if(id==='reviewed-duplicates'){assert.equal(posted.records.length,4);assert.equal(scans,0)}
    else{assert.equal(scans,1);if(expected){assert.equal(posted.records.length,4);assert.equal(posted.scope,'moe')}}
  });
}
