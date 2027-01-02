const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('five peer tabs with one direct visit entry; report remains the checkup route',()=>{
  const html=read('vital-x/index.html'),nav=html.match(/<nav class="tabs"[\s\S]*?<\/nav>/)[0];
  assert.deepEqual([...nav.matchAll(/data-act="([^"]+)"/g)].map(m=>m[1]),['home','ledger','plan','checkup','visits']);
  assert.match(nav,/data-act="checkup"[^>]*>[^]*?<\/i>報告/);
  assert.doesNotMatch(html.match(/<div id="vx-menu"[\s\S]*?<\/div>/)[0],/data-act="visits"/);
  const pages=read('vital-x/js/pages.js');assert.doesNotMatch(pages,/key==='visits'\?'checkup'/);
  assert.doesNotMatch(read('vital-x/js/clinic.js'),/data-act="visits">看診／回診/);
});
test('report mobile compare contains all dates, values, reference and delta; desktop table remains',()=>{
  const src=read('vital-x/js/clinic.js'),start=src.indexOf('  function table() {'),end=src.indexOf('  const about',start);
  const columns=['2025-01-01','2026-01-01'].map(date=>({date}));
  const lines=[{key:'ldl',group:'脂質',name:'LDL',unit:'mg/dL',ref:'100 以內',delta:5,cells:[{value:100},{value:105,flag:'H'}]}];
  const render=new Function('compare','app','all','MAIN','FLAG','badge','esc','action',src.slice(start,end)+';return table();');
  const markup=render(()=>({columns,lines,groups:['脂質']}),{data:{checkups:{}}},true,[],{H:'偏高'},(_,x)=>x,String,(_,x)=>x);
  const mobile=markup.split('report-compare-mobile')[1];assert.match(mobile,/2025\/01\/01/);assert.match(mobile,/2026\/01\/01/);assert.match(mobile,/105 偏高/);assert.match(mobile,/100 以內/);assert.match(mobile,/▲ 5/);
  assert.match(markup,/report-compare-table/);
  const css=read('vital-x/css/report-photo.css');assert.match(css,/\.report-compare-mobile\{display:none\}/);assert.match(css,/@media\(max-width:920px\)/);assert.match(css,/\.report-page \.report-compare-table\{display:none\}/);
});
test('shared photo engine and camera loaded in order with matching source pins',()=>{
  const html=read('vital-x/index.html');assert.ok(html.indexOf('vendor/camera.v1.js')<html.indexOf('vendor/photo-input.v1.js'));
  const lock=JSON.parse(read('vital-x/vendor/photo-input.SOURCE.json'));const crypto=require('node:crypto');
  function blob(p){const b=fs.readFileSync(path.join(root,p));return crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');}
  assert.equal(blob('vital-x/vendor/photo-input.v1.js'),lock.blob);assert.equal(blob('vital-x/vendor/camera.v1.js'),lock.camera.blob);
  const s=read('vital-x/vendor/photo-input.v1.js');assert.match(s,/data-h=/);assert.match(s,/pointermove/);assert.doesNotMatch(s,/data-edge=/);
});
