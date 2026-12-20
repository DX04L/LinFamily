const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const html=fs.readFileSync('index.html','utf8');
const def=html.match(/const SECOND_BRAIN = (\{[^\n]+\});/)[1];
const bankDef=html.match(/const HANNAH_BANK = (\{[^\n]+\});/)[1];
const xmasDef=html.match(/const CHRISTMAS_READING = (\{[^\n]+\});/)[1];
const pmDef=html.match(/const PHOTO_MEASURE = (\{[^\n]+\});/)[1];
const fn=html.slice(html.indexOf('    function effectiveAppIcon(app)'),html.indexOf('    // LF 子 App',html.indexOf('    function iconEl(app)')));
const legacy='https://clc-dx04.pages.dev/shared/icons/second-brain.v1.svg',local='app-icons/second-brain.v1.svg';
function render(app){const doc={createElement:tag=>({tag,classList:{add(){}},append(i){this.image=i},addEventListener(){}})};return vm.runInNewContext('const SECOND_BRAIN='+def+';const HANNAH_BANK='+bankDef+';const CHRISTMAS_READING='+xmasDef+';const PHOTO_MEASURE='+pmDef+';'+fn+';iconEl(app)',{app,document:doc,window:{},bookwormDesktopIcon:()=>'',isGoogleIcon:x=>String(x).includes('/s2/favicons'),isImageUrl:()=>true,safeIcon:x=>x,PRESET_EMOJI:{},monogram(){}}).image?.src;}
test('approved DX Second Brain SVG is byte-identical and present locally',()=>{const data=fs.readFileSync(local);assert.equal(crypto.createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex'),'af3e4b0f576162c4c6da2e7a8c254f0d6b1a5fbb');assert.match(data.toString(),/viewBox="4 2 120 120"/);assert.match(data.toString(),/data:image\/webp;base64,/);});
test('new and historical Second Brain icons resolve locally without changing custom icons',()=>{assert.equal(render({id:'second-brain',icon:local}),local);assert.equal(render({id:'second-brain',icon:legacy}),local);assert.equal(render({id:'second-brain',icon:'app-icons/second-brain.png'}),local);assert.equal(render({id:'second-brain',iconUrl:legacy}),local);assert.equal(render({id:'second-brain'}),local);assert.equal(render({id:'second-brain',icon:'custom.png'}),'custom.png');assert.equal(render({id:'other',icon:'other.png'}),'other.png');});
