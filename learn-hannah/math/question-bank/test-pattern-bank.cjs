const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
let rounds=0,questions=0,mapped=0;const keys=new Set();
for(const [id,slug,entry,runtime] of [[5,'angle','angle.html','js/math-app.js'],[6,'area','area/index.html','area/math-app.js'],[7,'division','division/index.html','js/unit-runtime.js'],[8,'capacity','capacity/index.html','js/unit-runtime.js'],[9,'fraction','fraction/index.html','js/unit-runtime.js']]){
 const mem=new Map(),el={setAttribute(){},classList:{contains(){return false},toggle(){return false}}};
 const window={speechSynthesis:null,addEventListener(){}},document={querySelector(){return el},documentElement:el},localStorage={getItem:k=>mem.get(k)||null,setItem:(k,v)=>mem.set(k,v)};
 const ctx=vm.createContext({window,document,localStorage,location:{pathname:'/learn-hannah/math/'+slug+'/'},expose:x=>ctx.engine=x});
 const html=read(entry);
 for(const m of html.matchAll(/<script src="([^"?]+)(?:\?[^"]*)?"/g)){
   const resolved=path.normalize(path.join(path.dirname(entry),m[1]));
   if(resolved.includes('question-bank/')||resolved==='js/source-papers-789.js'||resolved==='js/unit-banks-789.js')vm.runInContext(read(resolved),ctx);
 }
 assert.ok(window.MATH_PATTERN_BANK);assert.ok(window.MATH_PATTERN_BUILDERS);
 for(const p of window.MATH_PATTERN_BANK.patterns){assert.equal(p.independentPapers,Object.keys(p.evidence).length);assert.equal(p.denominator,Object.values(window.MATH_PATTERN_BANK.sources).filter(s=>s.units.includes(p.unit)).length);assert.ok(p.independentPapers<=p.denominator);}
 const original=read(runtime),patched=original.replace('  route();\n})();','  expose({getProg,saveProg,selectStage,generateQuestion,recordMastery,awardStage,coverage,requiredStage,isMastered,starCount,collectBuilders});\n})();');
 assert.notEqual(original,patched);
 vm.runInContext(patched,ctx);
 const e=ctx.engine;
 for(const b of [1,2,3,4,5].flatMap(e.collectBuilders).filter(b=>b.key.startsWith('pattern-')))for(let i=0;i<200;i++){const q=b.build();assert.ok(q.parentPatternId&&q.sampleId&&q.source&&q.ex);assert.ok(window.MATH_PATTERN_BANK.samples[q.sampleId]);if(q.opts)assert.equal(new Set(q.opts).size,q.opts.length);if(q.type==='sequence')assert.equal(new Set(q.correct).size,q.opts.length);if(q.type==='fill-many')assert.ok(q.ans.every(Number.isInteger));}
 for(let i=0;i<10;i++){mem.clear();let p=e.getProg();for(const stage of [3,1,2]){e.selectStage(p,stage);for(let j=0;j<50;j++){const q=e.generateQuestion(p);if(q.patternIds.length)mapped++;if(q.key.startsWith('pattern-'))keys.add(q.key);p.lastQKey=q.key;p.streak++;p.diffScore++;e.recordMastery(p,q,true);questions++;}assert.ok(e.isMastered(p),slug+' '+stage);e.awardStage(p);e.saveProg(p);p=e.getProg();rounds++;}assert.equal(e.starCount(p),3);}
}
assert.equal(keys.size,5);assert.ok(mapped>0);console.log({rounds,questions,mapped,newKeys:[...keys]});
