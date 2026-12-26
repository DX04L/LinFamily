const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(__dirname+'/../../js/cozy-logout.js','utf8');
const COZY='https://cozy-reader.darren710404.workers.dev';
function load(store){
 const page={frames:[]},data=new Map(Object.entries(store));
 vm.runInNewContext(code,{
  localStorage:{getItem:k=>data.get(k)??null,removeItem:k=>data.delete(k)},
  document:{createElement:()=>({contentWindow:{},remove(){page.frames.pop();}}),body:{append:f=>page.frames.push(f)}},
  addEventListener:(_,listener)=>{page.message=listener;},
 });
 return {...page,data};
}
const logout=(t,entry='lf')=>JSON.stringify({entry,t});

test('an LF logout after the last visit signs Cozy Reader out once',()=>{
 const page=load({lf_cozy_entered:'100',clc_logout:logout(200)});
 const [frame]=page.frames;
 assert.equal(frame.src,COZY+'/clc-logout');
 page.message({origin:'https://example.com',source:frame.contentWindow,data:'cozy-signed-out'});
 assert.equal(page.data.has('lf_cozy_entered'),true);
 page.message({origin:COZY,source:frame.contentWindow,data:'cozy-signed-out'});
 assert.equal(page.data.has('lf_cozy_entered'),false);
 assert.equal(page.frames.length,0);
});

test('nothing is loaded without a newer LF logout',()=>{
 for(const store of [{},{clc_logout:logout(200)},{lf_cozy_entered:'300',clc_logout:logout(200)},{lf_cozy_entered:'100',clc_logout:logout(200,'dx')},{lf_cozy_entered:'100'}])
  assert.equal(load(store).frames.length,0);
});
