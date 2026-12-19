const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../tools/font-studio/v05/page-review.js'),'utf8');
for(const scenario of ['teardown-throws','teardown-non-promise','bad-blocks','cleanup-throws','decode-one','layout-throws','mode-throws']){
  test('page pipeline recovers: '+scenario,async()=>{
    const w=240,h=220,rgba=new Uint8ClampedArray(w*h*4).fill(255);let decodes=0,modes=0;
    const doc={createElement:()=>({width:w,height:h,getContext:()=>({fillRect(){},drawImage(){},getImageData:()=>({data:rgba})})})};
    const tess={createWorker:async()=>({setParameters:async()=>{modes++;if(scenario==='mode-throws'&&modes===1)throw Error('mode')},recognize:async()=>({data:{blocks:scenario==='bad-blocks'?{}:[]}}),terminate:()=>{if(scenario==='teardown-throws')throw Error('teardown');if(scenario==='teardown-non-promise')return;return Promise.resolve()}})};
    class U{constructor(){this.href='https://example.test/font-studio/'}}
    const scan=new Function('document','createImageBitmap','prepareFontPage','Tesseract','URL','location','ruledColumnBoxes','supplementRuledRows',source+'\nreturn scanFontPages;')(doc,async()=>{if(scenario==='decode-one'&&++decodes===1)throw Error('bad file');return {width:w,height:h,close(){}}},canvas=>{if(scenario==='cleanup-throws')throw Error('cleanup');return {canvas,angle:0,removedRows:0,removedCols:0}},tess,U,{href:'https://example.test/font-studio/'},()=>{if(scenario==='layout-throws')throw Error('layout');return {rules:[],boxes:[]}},r=>r);
    const r=await scan(Array.from({length:scenario==='decode-one'?2:1},()=>({file:{}})),{onWorker(){},onStatus(){},isCurrent:()=>true});
    assert.equal(r.canvases.length,1);
    if(scenario==='teardown-throws')assert.equal(r.modelFailures.length,2);
    if(scenario==='bad-blocks')assert.equal(r.modelFailures.length,3);
    if(scenario==='cleanup-throws')assert.ok(r.diagnostics[0].cleanup_fallback);
    if(scenario==='decode-one'){assert.equal(r.pageFailures.length,1);assert.equal(r.diagnostics[0].source_page,1)}
    if(scenario==='layout-throws')assert.ok(r.diagnostics[0].layout_failed);
    if(scenario==='mode-throws'){assert.equal(r.modelFailures.length,1);assert.equal(modes,3)}
  });
}
