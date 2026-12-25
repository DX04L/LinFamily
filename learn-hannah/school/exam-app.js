(async function examApp(){
'use strict';
const root=document.getElementById('exam'),sub=SchoolSubjects.subject(new URLSearchParams(location.search).get('subject')),E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),R=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
function questionText(value) {
 const text = E(value);
 // Use the same {n} variation selectors as the Chinese lessons.
 return sub === 'chinese'
   ? text.replace(/(\p{Script=Han})\{(\d)\}/gu, (_, char, n) => char + String.fromCodePoint(0xE01E0 + Number(n)))
   : text;
}
function figureHtml(q){const svg=q.fig&&window.ExamFigures?ExamFigures.draw(q.fig):'';return svg?'<div class="exam-fig">'+svg+'</div>':'';}
const officialLessons=SchoolSubjects.isNew(sub)?SchoolSubjects.all(sub).filter(l=>SchoolSubjects.ready.includes(l[0])):sub==='math'?[["a-u1","一、10000以內的數（試行）","a",1],["a-u2","二、四位數的加減（試行）","a",2],["a-u3","三、毫米（試行）","a",3],["a-u4","四、乘法（試行）","a",4],['angle','五、角','a',5],['area','六、面積','a',6],['division','七、除法','a',7],['capacity','八、公升和毫升','a',8],['fraction','九、分數','a',9],['fraction-add','一、分數的加減（試行）','b',31],['b-division','二、除法（試行）','b',32],['b-pattern','三、尋找規律（試行）','b',33],['b-weight','四、公斤和公克（試行）','b',34],["b-decimal","五、小數（試行）","b",35],["b-circle","六、圓（試行）","b",36],["b-multiply-divide","七、乘法與除法（試行）","b",37],["b-time","八、時間（試行）","b",38],["b-statistics","九、統計表（試行）","b",39]]:[["l01","第1課 你好，新朋友（試行）","a"],["l02","第2課 我們的約定（試行）","a"],["l03","第3課 下課十分鐘（試行）","a"],["l04","第4課 一顆黑點（試行）","a"],["l05","第5課 火大了（試行）","a"],["l06","第6課 我該怎麼辦？（試行）","a"],["l07","第7課 最年輕的奶奶（試行）","a"],["l08","第8課 魔「髮」哥哥","a"],["l09","第9課 穿白袍的醫生伯伯","a"],["l10","第10課 唉呀！誤會大了（試行）","a"],["l11","第11課 石虎的告白","a"],["l12","第12課 昆蟲的保命妙招","a"],["b-l01","第1課 最美的模樣（試行）","b"],["b-l02","第2課 玩玩具（試行）","b"],["b-l03","第3課 愛玉的變身術（試行）","b"],["b-l04","第4課 楊修猜字（試行）","b"],["b-l05","第5課 唱反調（試行）","b"],["b-l06","第6課 一飛沖天（試行）","b"],["b-l07","第7課 井仔腳鹽田（試行）","b"],["b-l08","第8課 和魚一起游泳（試行）","b"],["b-l09","第9課 三峽老街樂藍染（試行）","b"],["b-l10","第10課 地球的眼淚（試行）","b"],["b-l11","第11課 枯木是大飯店（試行）","b"],["b-l12","第12課 騎樓（試行）","b"]];
if(sub==='chinese')root.classList.add('edu-chinese-exam');
document.querySelector('header a').href=SchoolSubjects.isNew(sub)?'subject.html?subject='+sub:sub==='math'?'../math/':'../chinese/3gd/';
const auth=await SchoolAuth.ready;if(!auth?.email)return;
const db=SchoolAuth.db,ref=db.collection('school_stats').doc(auth.email);
const personal=await PersonalBank.load(auth);const owned=personal.items.filter(q=>q.subject===sub);const lessons=[...officialLessons];for(const q of owned){if(!lessons.some(x=>x[0]===q.lesson)){let l=PersonalBank.catalog[sub][q.term].find(x=>x[0]===q.lesson);if(l)lessons.push([l[0],l[1]+'（自建題庫）',q.term]);}}
let stats={},circle={},cloudOK=true;
const modeLabels=SchoolExam.MODES,historyRef=db.collection('school_exam_history').doc(auth.email).collection('papers');
const storageKey='school_exam_v1_'+auth.email+'_'+sub;
const readLocal=()=>{try{return JSON.parse(localStorage.getItem(storageKey)||'{}')||{};}catch{return {};}};
const writeLocal=x=>{try{localStorage.setItem(storageKey,JSON.stringify(x));return true;}catch{return false;}};
const idOf=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const sameAccount=()=>firebase.auth().currentUser?.email?.toLowerCase()===auth.email;
let syncing=new Map();
function cachePaper(p){const local=readLocal();local.papers={...(local.papers||{}),[p.id]:{paper:p,pending:true}};delete local.active;return writeLocal(local);}
async function syncPaper(p){if(syncing.has(p.id))return syncing.get(p.id);const task=(async()=>{if(!sameAccount())throw Error('帳號已變更');const doc=historyRef.doc(p.id),changes=SchoolExam.updates(p);const inserted=await db.runTransaction(async tx=>{const old=await tx.get(doc);if(old.exists)return false;const F=firebase.firestore.FieldValue,fields={};for(const [key,v] of Object.entries(changes))fields[key]={r:F.increment(v.r),w:F.increment(v.w),t:F.serverTimestamp()};tx.set(doc,p);if(Object.keys(fields).length)tx.set(ref,{patterns:fields,updatedAt:F.serverTimestamp()},{merge:true});return true;});if(inserted)for(const [key,v] of Object.entries(changes)){const s=stats[key]||{r:0,w:0};stats[key]={r:(s.r||0)+v.r,w:(s.w||0)+v.w};}const local=readLocal();if(local.papers?.[p.id]){local.papers[p.id].pending=false;const done=Object.values(local.papers).filter(x=>!x.pending).sort((a,b)=>b.paper.finishedAt-a.paper.finishedAt);for(const x of done.slice(30))delete local.papers[x.paper.id];writeLocal(local);}return true;})();syncing.set(p.id,task);try{return await task;}finally{syncing.delete(p.id);}}
async function flushPending(){for(const x of Object.values(readLocal().papers||{})){if(!x.pending)continue;try{await syncPaper(x.paper);}catch{break;}}}
window.addEventListener('online',()=>{flushPending();});
try{stats=(await ref.get()).data()?.patterns||{};}catch(e){cloudOK=false;}
if(sub==='chinese')try{circle=(await db.collection('school_ciquan').doc(auth.email).get()).data()?.lessons||{};}catch(e){}
let pendingStats={};
function refreshPendingStats(){pendingStats={};for(const x of Object.values(readLocal().papers||{})){if(!x.pending)continue;for(const [k,v] of Object.entries(SchoolExam.updates(x.paper))){const z=pendingStats[k]||(pendingStats[k]={r:0,w:0});z.r+=v.r;z.w+=v.w;}}}
function combinedStat(key){const a=stats[key],b=pendingStats[key];return a||b?{r:(a?.r||0)+(b?.r||0),w:(a?.w||0)+(b?.w||0)}:undefined;}
function attach(q,key,alternate){const k=combinedStat(key)?key:alternate&&combinedStat(alternate)?alternate:key;return {...q,statKey:k,stat:combinedStat(k)};}
const json=async path=>{const r=await fetch(path,{cache:'no-cache'});if(!r.ok)throw Error(path);return r.json();};
async function chinese(id){
const bank=await json('../chinese/3gd/question-bank/'+id+'.json'),L=await json('../chinese/3gd/lessons/'+id+'.json'),out=[];
if(bank.schema==='edu-practice-bank-v1'){L.practiceBank=bank;for(const q of LearnChineseAdaptive.pool(L).filter(q=>q.t==='choice')){const k='chinese__'+id+'__'+(q.familyId||q.parentPatternId||q.id);out.push(attach({...q,id:id+'-'+q.id,lesson:id,family:q.familyId||q.parentPatternId||q.id,coverageKey:q.parentPatternId||q.familyId||q.id.replace(/-\d+$/,''),freq:0,researchPriority:q.patternPriority||0},k,'chinese__'+id+'__'+q.id));}}else {
for(const e of bank.items)for(const x of [{id:e.id,question:e.question},...(e.derived||[])]){const q=x.question;if(q.t!=='choice')continue;out.push(attach({...q,level:q.level??x.level??e.level,id:x.id,lesson:id,family:e.id,coverageKey:e.parentPatternId||q.parentPatternId||e.id,freq:new Set((e.sources||[]).map(s=>s.source)).size},'chinese__'+id+'__'+e.id,'chinese__'+id+'__'+x.id));}
// Include independently traceable pattern-bank choices already used by the lesson.
// Keep existing external item IDs and order; namespace only the newly reachable items.
const existing=new Set(out.map(q=>q.q)), evidence=new Set((L.patternBank?.patterns||[]).filter(p=>p.evidence?.some(e=>e.locator&&L.patternBank.sources?.[e.sourceId])).map(p=>p.patternId));
for(const q of LearnChineseAdaptive.pool(L)){
 if(q.t!=='choice'||!q.parentPatternId||!q.id.startsWith('pattern-')||!evidence.has(q.parentPatternId)||existing.has(q.q))continue;
 const k='chinese__'+id+'__'+q.parentPatternId;
 out.push(attach({...q,id:id+'-'+q.id,lesson:id,family:q.parentPatternId,coverageKey:q.parentPatternId,freq:0,researchPriority:q.patternPriority||0},k,'chinese__'+id+'__'+q.id));
 existing.add(q.q);
}
}
let words={};try{words=JSON.parse(circle[id]?.st||'{}').session?.words||{};}catch(e){}
for(const c of L.ci||[]){const w=words[c.w];if(!w||(!(w.wrong||w.hc||w.hints)&&!combinedStat('chinese__'+id+'__ci-'+c.w)?.w)||w.clean>=3&&!combinedStat('chinese__'+id+'__ci-'+c.w)?.w)continue;const opts=[c.mean,...new Set((L.ci||[]).filter(x=>x.w!==c.w&&x.mean!==c.mean).map(x=>x.mean))].slice(0,4);if(opts.length<2)continue;out.push({id:id+'-ci-'+c.w,lesson:id,family:'ci-'+c.w,q:'「'+c.w+'」的意思是？',opts,a:0,ex:c.mean,common:false,actualWrong:(w.wrong||0)+(combinedStat('chinese__'+id+'__ci-'+c.w)?.w||0),statKey:'chinese__'+id+'__ci-'+c.w,stat:{r:Math.max(0,(w.seen||0)-(w.wrong||0)-(w.hc||0))+(combinedStat('chinese__'+id+'__ci-'+c.w)?.r||0),w:(w.wrong||0)+(w.hc||0)+(w.hints||0)+(combinedStat('chinese__'+id+'__ci-'+c.w)?.w||0)}});}
return out;
}
const patterns=window.MATH_PATTERN_BANK.patterns;
function math(l){let [id,name,term,u]=l,out=[];// levelOnly records a builder's Lv1–5 without touching coverage keys; level maps Lv1–2/3/4–5 to 1/2/3.
const mk=(p,skill,q,yes,no,ex,builderKey,difficulty,levelOnly,fig)=>{const lv5=Number.isInteger(difficulty)?difficulty:levelOnly;let opts=[String(yes),...new Set(no.map(String).filter(x=>x!==String(yes)))];if(opts.length<2)return;let f=patterns.find(x=>x.patternId===p);const type=builderKey||skill||p,suffix='-'+difficulty,coverage=Number.isInteger(difficulty)&&difficulty>=1&&difficulty<=5&&type.endsWith(suffix)?type.slice(0,-suffix.length):type;out.push(attach({id:id+'-'+out.length,lesson:id,family:p,coverageKey:p+'__'+coverage,q,opts,a:0,ex,...(fig?{fig}:{}),...(Number.isInteger(lv5)&&lv5>=1&&lv5<=5?{mathLevel:lv5,level:lv5<=2?1:lv5===3?2:3}:{}),freq:f?.frequency||0,researchPriority:window.MATH_PAIRED_PRIORITY?.(u,builderKey||'')||0},'math__'+id+'__'+p,'math__'+id+'__'+skill));};
for(let lv=1;lv<=5;lv++)for(const b of window.MATH_PAIRED_BUILDERS?.(u,lv)||[])for(let i=0;i<12;i++){const q=b.build();mk(q.parentPatternId,b.skill,q.q,q.ans,[q.ans+1,q.ans+10,Math.max(0,q.ans-1)],q.ex,b.key,undefined,lv);}
if(u>=1&&u<=4)for(const b of window.Paper3ABank?.(u)||[])for(let i=0;i<40;i++){const q=b.build();mk(b.parentPatternId,b.skill,q.q,q.opts[q.a],q.opts.slice(1),q.ex,b.key,undefined,b.level);}
if(u>=1&&u<=4){for(let i=0;i<12;i++)for(let lv=1;lv<=5;lv++)for(const b of First3ABank(u,lv)){let q=b.build();if(q.type==='choice')mk(q.parentPatternId,b.skill,q.q,q.opts[q.a],q.opts.filter((_,j)=>j!==q.a),q.ex,b.key,lv);else mk(q.parentPatternId,b.skill,q.q,q.ans,[q.ans+1,q.ans+10,Math.max(0,q.ans-1)],q.ex,b.key,lv);}return out;}
// 2026-12-25: more picture questions (scales, number lines, clocks, fare tables). See picture-bank.js.
for(const b of window.PictureBank?.(id)||[])for(let i=0;i<12;i++){const q=b.build();mk(b.family,b.skill,q.q,q.opts[0],q.opts.slice(1),q.ex,b.key,undefined,b.lv,q.fig);}
// 2026-12-25: patterns from the lower-semester paper review. Each builder has one fixed level, so it is passed as levelOnly.
if(u>=31&&u<=39)for(const b of window.Paper3BBank?.(u-30)||[])for(let i=0;i<40;i++){const q=b.build();mk(b.parentPatternId,b.skill,q.q,q.opts[q.a],q.opts.slice(1),q.ex,b.key,undefined,b.level);}
if(u>=35&&u<=39){for(let i=0;i<12;i++)for(let lv=1;lv<=5;lv++)for(const b of Final3BBank(u-30,lv)){let q=b.build();if(q.type==='choice')mk(q.parentPatternId,b.skill,q.examText||q.q,q.opts[q.a],q.opts.filter((_,j)=>j!==q.a),q.ex,b.key,lv);else mk(q.parentPatternId,b.skill,q.examText||q.q,q.ans,[q.ans+1,q.ans+10,Math.max(0,q.ans-1)],q.ex,b.key,lv);}return out;}
if(u>=32&&u<=34){for(let i=0;i<12;i++)for(let lv=1;lv<=5;lv++)for(const b of Midterm3BBank(u-30,lv)){let q=b.build();if(q.type==='choice'){mk(q.parentPatternId,b.skill,q.examText||q.q,q.opts[q.a],q.opts.filter((_,j)=>j!==q.a),q.ex,b.key,lv);}else if(q.type==='number'){mk(q.parentPatternId,b.skill,q.examText||q.q,q.ans,[q.ans+1,q.ans+10,Math.max(0,q.ans-1)],q.ex,b.key,lv);}}return out;}
if(u>=7&&u<=9&&window.MATH_UNIT_BANK_789){
 // Keep the original quick templates below, then add the unit app's own choice/number builders.
 // Families follow the research pattern bank; unmatched builders get a unit-scoped family.
 // Picture-based items stay in the unit app because the exam renders text only.
 for(let i=0;i<12;i++)for(let lv=1;lv<=5;lv++)for(const b of window.MATH_UNIT_BANK_789(id,lv).concat(window.MATH_PATTERN_BUILDERS?.(u,lv)||[])){const q=b.build(),p=q.parentPatternId||window.MATH_PATTERN_MATCH?.(u,b.key)?.[0]?.patternId||u+'-'+b.key.replace(/^curr-/,'');if(q.media)continue;if(q.type==='choice')mk(p,b.skill,q.q,q.opts[q.a],q.opts.filter((_,j)=>j!==q.a),q.ex,b.key,lv);else if(q.type==='number')mk(p,b.skill,q.q,q.ans,[q.ans+1,q.ans+10,Math.max(0,q.ans-1)],q.ex,b.key,lv);}
}
if(u===31){for(let i=0;i<10;i++)for(let lv=1;lv<=5;lv++)for(const b of FractionAddBank(lv)){let q=b.build();mk(q.parentPatternId,b.skill,q.q,q.opts[q.a],q.opts.filter((_,i)=>i!==q.a),q.ex,undefined,undefined,lv);}return out;}
for(let i=0;i<60;i++){let a=R(2,12),b=R(2,12),d=R(3,12),n=R(1,d-1),k=R(2,9);
if(u===5){mk('5-compare','compare','兩個角張開程度相同，第一個角的邊長 '+a+' 公分，第二個角的邊長 '+b+' 公分。哪個角較大？','一樣大',['第一個','第二個'],'角大小與邊長無關。',undefined,undefined,1);mk('5-quad','shape','四邊都是 '+a+' 公分、四個角都是直角的圖形是？','正方形',['三角形','圓形','一般菱形'],'四邊等長且四角直角。',undefined,undefined,1);}
if(u===6){mk('6-count','count','每格 1 平方公分，有 '+a+' 個完整格及 '+2*b+' 個半格，總面積？',a+b,[a+2*b,a,b],'兩個半格合成一格。',undefined,undefined,2);mk('6-shape','shape','兩張不重疊紙片面積分別為 '+a+'、'+b+' 平方公分，拼合後面積？',a+b,[a*b,a,b],'面積相加。',undefined,undefined,2);}
// 2026-12-18: text-only templates for research families that the quick templates above missed.
// 2026-12-18 figures: picture items carry a short `fig` spec drawn by exam-figures.js; papers save the spec, not the image.
if(u===5){const h=[1,2,3,4,5,9,10,11][R(0,7)],small=Math.min(h,12-h)*30,cls=small<90?'比直角小':small===90?'直角':'比直角大';mk('5-class','class','時鐘在 '+h+' 點整時，長針和短針夾出比較小的那個角，和直角比起來是？',cls,['比直角小','直角','比直角大'].filter(x=>x!==cls),'每一大格是 30 度，'+h+' 點整兩針之間較小的角是 '+small+' 度；直角是 90 度。','clock',undefined,3);
const side=['內側','正好在三角板的另一邊上','外側'][R(0,2)],ans={'內側':'比直角小','正好在三角板的另一邊上':'直角','外側':'比直角大'}[side];mk('5-class','class','把三角板的直角頂點對準一個角的頂點，一邊貼齊。角的另一邊落在三角板直角的'+side+'，這個角是？',ans,['比直角小','直角','比直角大'].filter(x=>x!==ans),'另一邊在直角內側是比直角小，重合是直角，在外側是比直角大。','triangle-ruler',undefined,2);
mk('5-class','class',['長方形','正方形'][R(0,1)]+'有幾個直角？','4',['2','3','0'],'長方形和正方形的 4 個角都是直角。','count-right',undefined,1);
mk('5-compare','compare','把一個角的兩條邊都延長 '+a+' 公分，張開的程度不變，這個角會？','不變',['變大','變小'],'角的大小看兩邊張開的程度，和邊的長短無關。','extend',undefined,2);}
if(u===6){const names=['甲','乙','丙','丁'];let full,half,area;do{full=names.map(()=>R(4,12));half=names.map(()=>2*R(0,3));area=full.map((f,j)=>f+half[j]/2);}while(new Set(area).size<4||new Set(full).size<4||names.map((_,j)=>j).sort((x,y)=>full[x]-full[y]).join()===names.map((_,j)=>j).sort((x,y)=>area[x]-area[y]).join());
const up=R(0,1)===0,ord=names.map((_,j)=>j).sort((x,y)=>up?area[x]-area[y]:area[y]-area[x]),sym=up?'＜':'＞',txt=o=>o.map(j=>names[j]).join(sym),byFull=names.map((_,j)=>j).sort((x,y)=>up?full[x]-full[y]:full[y]-full[x]),swap=[...ord];[swap[1],swap[2]]=[swap[2],swap[1]];
mk('6-order','order','每格 1 平方公分，兩個半格合成一格。'+names.map((n,j)=>n+'有 '+full[j]+' 個完整格'+(half[j]?'和 '+half[j]+' 個半格':'')).join('，')+'。把面積'+(up?'由小排到大':'由大排到小')+'，正確的是？',txt(ord),[txt([...ord].reverse()),txt(byFull),txt(swap)],names.map((n,j)=>n+' '+area[j]+' 平方公分').join('，')+'。','order',undefined,4);
let L1,W1,L2,W2;do{L1=R(3,9);W1=R(1,L1-1);const p=L1+W1;L2=R(Math.floor(p/2)+1,p-1);W2=p-L2;}while(W2<1||L2===L1||L2*W2===L1*W1);
mk('6-perim-confuse','perimeter','長方形甲長 '+L1+' 公分、寬 '+W1+' 公分；長方形乙長 '+L2+' 公分、寬 '+W2+' 公分。哪個說法正確？','周長相同，但面積不同',['周長相同，所以面積一定相同','面積相同，但周長不同','周長和面積都不同'],'兩個周長都是 '+2*(L1+W1)+' 公分；面積分別是 '+L1*W1+' 和 '+L2*W2+' 平方公分。','same-perimeter',undefined,4);
mk('6-perim-confuse','unit','邊長 '+a+' 公分的正方形，面積是多少？',a*a+' 平方公分',[a*a+' 公分',4*a+' 公分',4*a+' 平方公分'],a+'×'+a+'＝'+a*a+'，面積單位是平方公分；'+4*a+' 公分是周長。','square-area',undefined,3);}
// 2026-12-25: parts of an angle (5 of 7 reviewed upper-final papers) and harder text items for the angle unit.
if(u===5){const V=i=>[['角的兩條邊相交的那個點，叫做什麼？','頂點',['邊','直角','角度'],'兩條邊相交的點是頂點。','name-vertex'],['從角的頂點畫出去的兩條直線，叫做角的什麼？','邊',['頂點','直角','面'],'一個角有 1 個頂點和 2 條邊。','name-side'],['一個角是由什麼組成的？','1 個頂點和 2 條邊',['2 個頂點和 1 條邊','1 個頂點和 1 條邊','2 個頂點和 2 條邊'],'兩條邊從同一個頂點張開，形成一個角。','count-parts'],['哪一種畫法可以畫出一個角？','從同一個點畫出兩條方向不同的直線',['畫兩條沒有相交的直線','畫一條彎彎的線','只畫一條直線'],'角要有一個頂點，和從頂點畫出的兩條直直的邊。','draw']][i];const v=V(R(0,3));mk('5-parts','parts',v[0],v[1],v[2],v[3],v[4],undefined,v[4]==='draw'?3:1);
const up5=R(0,1)===0,h1=up5?R(1,4):R(7,10),s1=Math.min(h1,12-h1)*30,s2=Math.min(h1+1,11-h1)*30;mk('5-compare','compare','時鐘從 '+h1+' 點整走到 '+(h1+1)+' 點整。比較這兩個時刻，長針和短針夾出比較小的那個角有什麼變化？',s2>s1?'變大':'變小',['變大','變小','一樣大'],h1+' 點整隔 '+s1/30+' 大格，'+(h1+1)+' 點整隔 '+s2/30+' 大格，所以角'+(s2>s1?'變大':'變小')+'。','clock-change',undefined,4);
const paper=[['三角形',3],['正方形',4],['長方形',4]][R(0,2)];mk('5-parts','parts','一張'+paper[0]+'的紙，用剪刀直直剪一刀，剪掉其中一個角。剪的時候沒有碰到其他的頂點，剩下的紙有幾個角？',paper[1]+1,[paper[1]-1,paper[1],paper[1]+2],'剪掉 1 個角，剪開的地方多出 2 個角，'+paper[1]+'－1＋2＝'+(paper[1]+1)+'。','cut-corner',undefined,5);}
if(u===5&&window.ExamFigures){const d=[30,45,60,90,120,135,150][R(0,6)],cls=d<90?'比直角小':d===90?'直角':'比直角大';
mk('5-class','class','看圖，這個角和直角比起來是？',cls,['比直角小','直角','比直角大'].filter(x=>x!==cls),'把三角板的直角對準這個角的頂點和一條邊，另一條邊'+(d<90?'落在直角內側，比直角小':d===90?'剛好和直角重合，是直角':'落在直角外側，比直角大')+'。','pic-classify',undefined,2,'ang|'+d+','+R(0,11)*30+','+R(40,56));
const ds=[30,50,70,95,115,140].sort(()=>Math.random()-.5).slice(0,4),lens=[56,50,44,38].sort(()=>Math.random()-.5),big=ds.indexOf(Math.max(...ds)),shortest=lens.indexOf(38);[lens[big],lens[shortest]]=[lens[shortest],lens[big]];
mk('5-compare','compare','看圖，哪一個角最大？','角'+(big+1),[1,2,3,4].filter(n=>n!==big+1).map(n=>'角'+n),'角的大小看兩條邊張開的程度，和邊畫得多長無關；角'+(big+1)+'張得最開。','pic-compare',undefined,3,'ang|'+ds.map((x,j)=>x+','+R(0,11)*30+','+lens[j]).join(';'));
const e=[40,60,80,100,120][R(0,4)];mk('5-compare','compare','看圖，角1 和角2 哪一個比較大？','一樣大',['角1','角2'],'兩個角張開的程度一樣，只是邊畫的長短不同，所以一樣大。','pic-equal',undefined,3,'ang|'+e+','+R(0,11)*30+',58;'+e+','+R(0,11)*30+',30');
const x0=R(0,2),y0=R(0,1),w=R(3,5),h=R(2,4),sh=[['4',[[x0,y0],[x0+w,y0],[x0+w,y0+h],[x0,y0+h]]],['2',[[x0,y0],[x0+w-1,y0],[x0+w+1,y0+h],[x0,y0+h]]],['1',[[x0,y0],[x0,y0+h],[x0+w,y0+h]]],['0',[[x0+1,y0],[x0+w+1,y0],[x0+w,y0+h],[x0,y0+h]]]][R(0,3)];
mk('5-class','class','看點格紙上的圖形，它有幾個直角？',sh[0],['4','2','1','0'].filter(x=>x!==sh[0]),'沿著格線的橫邊和直邊相交，才是直角；可以用三角板的直角對對看。','pic-count-right',undefined,2,'poly|'+sh[1].map(p=>p.join(',')).join(' '));
const qw=R(3,6),qh=R(2,4),rect=qw!==qh&&R(0,1)===0,qp=rect?[[1,1],[1+qw,1],[1+qw,1+qh],[1,1+qh]]:[[2,1],[2+qw,1],[1+qw,1+qh],[1,1+qh]];
mk('5-quad','shape','看點格紙上的圖形，它是哪一種？',rect?'長方形':'都不是',['正方形','長方形','都不是'].filter(x=>x!==(rect?'長方形':'都不是')),rect?'四個角都是直角，但長邊和短邊不一樣長，所以是長方形。':'它的角不是直角，所以不是正方形，也不是長方形。','pic-quad',undefined,2,'poly|'+qp.map(p=>p.join(',')).join(' '));}
if(u===6&&window.ExamFigures){const gw=R(3,7),gh=R(2,5),cells=Array.from({length:gh},()=>Array(gw).fill('1')),pos=[...Array(gw*gh).keys()].sort(()=>Math.random()-.5),blanks=R(1,3),halves=2*R(0,gw*gh-blanks>=5?2:1);pos.slice(0,blanks).forEach(k=>cells[k/gw|0][k%gw]='0');pos.slice(blanks,blanks+halves).forEach(k=>cells[k/gw|0][k%gw]=R(0,1)?'h':'j');
const full=gw*gh-blanks-halves,area=full+halves/2;mk('6-count','count','看圖，每格 1 平方公分，綠色部分的面積是多少平方公分？',area,[full+halves,full,area+1,gw*gh],halves?'兩個半格合成 1 格：'+full+' 個整格和 '+halves+' 個半格，'+full+'＋'+halves/2+'＝'+area+' 平方公分。':'數一數，共 '+area+' 個綠色整格，'+area+' 平方公分。','pic-count',undefined,halves?2:1,'grid|'+cells.map(r=>r.join('')).join('/'));
const nm=['甲','乙','丙','丁'];let shapes;do{shapes=nm.map(()=>{const w=R(2,5),h=R(2,4),k=R(0,Math.min(2,w-1)),rs=Array.from({length:h},(_,y)=>y===h-1?'1'.repeat(w-k)+'0'.repeat(k):'1'.repeat(w));return {rs,box:w*h,area:w*h-k};});}while(new Set(shapes.map(x=>x.area)).size<4);
const up=R(0,1)===0,ix=[0,1,2,3],ord=[...ix].sort((x,y)=>up?shapes[x].area-shapes[y].area:shapes[y].area-shapes[x].area),sym=up?'＜':'＞',t=o=>o.map(j=>nm[j]).join(sym),sw=[...ord];[sw[1],sw[2]]=[sw[2],sw[1]];const sw2=[...ord];[sw2[0],sw2[1]]=[sw2[1],sw2[0]];
const figs='grid|'+shapes.map((x,j)=>nm[j]+':'+x.rs.join('/')).join(';');
mk('6-order','order','看圖，每格 1 平方公分。把甲、乙、丙、丁的面積'+(up?'由小排到大':'由大排到小')+'，正確的是？',t(ord),[t([...ord].reverse()),t(sw),t(sw2)],nm.map((n,j)=>n+' '+shapes[j].area+' 平方公分').join('，')+'。','pic-order',undefined,4,figs);
const pairs=[];for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)pairs.push([i,j]);const sum=p=>shapes[p[0]].area+shapes[p[1]].area,good=pairs.filter(p=>pairs.filter(q=>sum(q)===sum(p)).length===1);
if(good.length){const pr=good[R(0,good.length-1)],lab=p=>nm[p[0]]+'和'+nm[p[1]];mk('6-shape','shape','看圖，每格 1 平方公分。哪兩張紙片的面積合起來是 '+sum(pr)+' 平方公分？',lab(pr),pairs.filter(p=>p!==pr).sort(()=>Math.random()-.5).slice(0,3).map(lab),lab(pr)+'：'+shapes[pr[0]].area+'＋'+shapes[pr[1]].area+'＝'+sum(pr)+' 平方公分。','pic-pair',undefined,4,figs);}}
if(u===7){let rem=R(0,d-1);mk('7-compute','calc',(d*k+rem)+' ÷ '+d+' 的商和餘數？',k+' 餘 '+rem,[k+1+' 餘 '+rem,k+' 餘 '+(rem+1),k-1+' 餘 '+rem],'除數×商＋餘數＝被除數。',undefined,undefined,3);mk('7-application','apply','有 '+(d*k+rem)+' 個球，每袋裝 '+d+' 個，至少需要幾袋？',k+(rem>0?1:0),[k,k+2,k-1],'有餘數就要再用一袋。',undefined,undefined,4);}
if(u===8){let ml=R(1,999);mk('8-convert','convert',a+' 公升 '+ml+' 毫升等於多少毫升？',a*1000+ml,[a*100+ml,a+ml,a*1000-ml],'1 公升＝1000 毫升。','curr-combine',undefined,2);mk('8-calc','calc',a+' 公升加 '+b+' 公升是多少毫升？',(a+b)*1000,[(a+b)*100,a+b,a*1000+b],'先相加再換算。',undefined,undefined,3);}
if(u===9){mk('9-symbol','symbol','一個整體平分 '+d+' 份，取 '+n+' 份，表示多少？',n+'/'+d,[d+'/'+n,n+'/'+(d+1),d+'/'+d],'分母表示等分數。',undefined,undefined,1);mk('9-quantity','quantity','一盒 '+d*k+' 顆球平分 '+d+' 份，取 '+n+'/'+d+' 盒，取幾顆？',n*k,[n,d*k,k],'每份 '+k+' 顆，取 '+n+' 份。',undefined,undefined,3);}}
return out;}
let subjectBank=null;
async function contentBank(id){subjectBank ||= await json('subject-bank.json');const items=(subjectBank.units[id]||[]).map(q=>attach({...q,lesson:id,family:q.parentPatternId,coverageKey:q.parentPatternId,common:true},sub+'__'+id+'__'+q.parentPatternId));
// Picture questions share the family (and so the statistics) of the text questions, but count as their own type in coverage mode.
for(const b of window.PictureBank?.(id)||[])for(let i=0;i<3;i++){const q=b.build();items.push(attach({id:id+'-'+b.key+'-'+i,lesson:id,family:b.family,coverageKey:b.family+'__'+b.key,skill:b.skill,level:b.lv<=2?1:b.lv===3?2:3,q:q.q,opts:q.opts,a:0,ex:q.ex,fig:q.fig,freq:0,researchPriority:1,common:true},sub+'__'+id+'__'+b.family));}
return items;}
const initialLesson=new URLSearchParams(location.search).get('lesson'),initialMode=new URLSearchParams(location.search).get('mode');
let selectedTerm=lessons.find(x=>x[0]===initialLesson)?.[2]||'a',chosenMode=Object.hasOwn(modeLabels,initialMode)?initialMode:'mixed',chosenMinutes=40,chosenCount=20,selectedLessons=new Set(initialLesson&&lessons.some(x=>x[0]===initialLesson)?[initialLesson]:SchoolSubjects.isNew(sub)?officialLessons.filter(l=>l[2]==='a'&&/a-u[34]$/.test(l[0])).map(l=>l[0]):[]),personalOnly=false;
function form(){
 root.innerHTML='<section class="card"><h2>'+SchoolSubjects.labels[sub]+'</h2><div class="exam-row"><button class="btn ghost" id="history">歷次試卷・複習</button><a href="question-import.html?subject='+sub+'">＋ 自行加入考題</a></div><fieldset class="exam-modes"><legend>練習模式</legend>'+Object.entries(modeLabels).map(([k,v])=>'<label><input type="radio" name="mode" value="'+k+'" '+(chosenMode===k?'checked':'')+'><span><b>'+v+'</b><small>'+({mixed:'常錯題＋常考題，依原有比例',predict:'依考題來源與出題權重，不看作答紀錄',weak:'只考錯過的題型，錯誤率高的優先',coverage:'涵蓋所有可用命題類型，不看作答紀錄'}[k])+'</small></span></label>').join('')+'</fieldset><p class="muted">目前為客觀選擇題。考卷研究仍在累積，猜題權重不等於正式統計機率。</p><label class="exam-opt"><input type="checkbox" id="personalOnly" '+(personalOnly?'checked':'')+'>僅使用我的補充題庫</label><div class="exam-row"><label>學期 <select id="term"><option value="a">三上</option><option value="b">三下</option></select></label><label>題數 <select id="count">'+[10,20,30,50].map(n=>'<option '+(n===chosenCount?'selected':'')+'>'+n+'</option>').join('')+'</select></label><label>時間 <input id="minutes" type="number" inputmode="numeric" min="1" max="180" value="'+chosenMinutes+'"> 分鐘</label></div><p class="muted">預設一堂課 40 分鐘；時間到自動交卷。滿分挑戰若題型多於題數，會增加題數以涵蓋全部。</p><div class="exam-row">'+(SchoolSubjects.isNew(sub)?'<button class="btn ghost" id="midScope">期中範圍</button><button class="btn ghost" id="finalScope">期末範圍</button>':'')+'<button class="btn ghost" id="all">全選／綜合</button><button class="btn ghost" id="none">清除</button></div><div id="lessons"></div><button class="btn" id="start">產生模擬考</button><p id="msg" role="status"></p></section>';
 const $=id=>document.getElementById(id);
 $('history').onclick=history;$('term').value=selectedTerm;
 const render=()=>{if(SchoolSubjects.isNew(sub)){const unavailable=selectedTerm!=='a';$('midScope').disabled=unavailable;$('finalScope').disabled=unavailable;}$('lessons').innerHTML=lessons.filter(l=>l[2]===selectedTerm).map(l=>'<label class="exam-opt"><input type="checkbox" value="'+l[0]+'" '+(selectedLessons.has(l[0])?'checked':'')+'>'+E(l[1])+'</label>').join('')||'<p>本學期尚無經核對題庫。</p>';if(SchoolSubjects.isNew(sub)&&selectedTerm==='b')$('lessons').insertAdjacentHTML('afterbegin','<p class="muted">三下請依實際進度手選單元；暫不預設期中、期末範圍。</p>');$('lessons').querySelectorAll('input').forEach(x=>x.onchange=()=>x.checked?selectedLessons.add(x.value):selectedLessons.delete(x.value));};
 render();$('term').onchange=()=>{selectedTerm=$('term').value;selectedLessons.clear();render();};$('all').onclick=()=>{$('lessons').querySelectorAll('input').forEach(x=>selectedLessons.add(x.value));render();};$('none').onclick=()=>{selectedLessons.clear();render();};if(SchoolSubjects.isNew(sub)){const preset=(part)=>{if(selectedTerm!=='a')return;selectedLessons=new Set(officialLessons.filter(l=>l[2]==='a'&&(part==='mid'?/a-u[12]$/.test(l[0]):/a-u[34]$/.test(l[0]))).map(l=>l[0]));render();};$('midScope').onclick=()=>preset('mid');$('finalScope').onclick=()=>preset('final');}
 root.querySelectorAll('[name=mode]').forEach(x=>x.onchange=()=>chosenMode=x.value);$('count').onchange=()=>chosenCount=+$('count').value;$('minutes').onchange=()=>chosenMinutes=+$('minutes').value;$('personalOnly').onchange=()=>personalOnly=$('personalOnly').checked;
 $('start').onclick=async()=>{const selected=[...selectedLessons],msg=$('msg'),btn=$('start');chosenMinutes=+$('minutes').value;if(!SchoolExam.validMinutes(chosenMinutes)){msg.textContent='請輸入 1 至 180 分鐘。';return;}if(!selected.length){msg.textContent='請選擇至少一課。';return;}if(chosenMode==='weak'&&!cloudOK&&!Object.values(readLocal().papers||{}).some(x=>x.pending)){msg.textContent='目前無法讀取錯題紀錄，請連線後再試。';return;}btn.disabled=true;
 try{await flushPending();refreshPendingStats();let pool=personalOnly?[]:(await Promise.all(officialLessons.filter(l=>selected.includes(l[0])).map(l=>SchoolSubjects.isNew(sub)?contentBank(l[0]):sub==='math'?math(l):chinese(l[0])))).flat();for(const q of owned.filter(q=>selected.includes(q.lesson))){const family='personal-'+q.id,key=sub+'__'+q.lesson+'__'+family;pool.push({...q,id:family,family,coverageKey:q.skill||family,statKey:key,stat:combinedStat(key)||(q.reportedWrong?{r:0,w:1}:undefined),freq:0,common:true});}
 const result=SchoolExam.generate(pool,chosenCount,Math.random,chosenMode);
 if(result.questions.length>500){msg.textContent='題型超過單份試卷上限，請縮小課程範圍。';btn.disabled=false;return;}
 if(!result.questions.length){msg.textContent=chosenMode==='weak'?'這個範圍沒有已記錄的錯題，請先完成其他練習。':'無可用題目。';btn.disabled=false;return;}
 if(result.questions.length!==chosenCount&&!confirm('本次將出 '+result.questions.length+' 題（'+(chosenMode==='coverage'?'涵蓋可用題型':'符合條件的題目數量')+'），時間 '+chosenMinutes+' 分鐘。開始嗎？')){btn.disabled=false;return;}
 const startedAt=Date.now(),session={id:idOf(),result,ans:{},i:0,startedAt,deadline:startedAt+chosenMinutes*60000};paper(session);
 }catch(e){msg.textContent='題庫載入失敗：'+e.message;btn.disabled=false;}};
}
function paper(session) {
 const { result, ans } = session;
 const questions = result.questions;
 let current = session.i || 0, finished = false, timer;
 const answered = index => Object.hasOwn(ans, index);
 const answerCount = () => Object.keys(ans).length;
 const persist = () => {
   session.i = current;
   const local = readLocal();
   local.active = session;
   writeLocal(local);
 };
 const scope = result.mode === 'mixed'
   ? '・錯題配額 '+Math.round(result.ratio * 100)+'%'
   : result.mode === 'coverage' ? '・涵蓋 '+result.covered+' 種可用題型' : '';
 root.innerHTML = `<section class="card">
   <div class="exam-row exam-top">
     <strong>${E(modeLabels[result.mode] || modeLabels.mixed)}｜第 <span id="exam-current"></span> / ${questions.length} 題</strong>
     <strong id="exam-clock" class="exam-clock" aria-label="剩餘時間"></strong>
   </div>
   <p class="muted">已作答 <span id="exam-answered"></span> / ${questions.length} 題${scope}</p>
   <progress max="${questions.length}" aria-label="作答進度"></progress>
   <nav class="exam-index" id="exam-index" aria-label="依題號跳題">
     ${questions.map((_, index) => `<button type="button" data-question-index="${index}">${index + 1}<span aria-hidden="true">✓</span></button>`).join('')}
   </nav>
   <div id="exam-question"></div>
   <div class="exam-row">
     <button type="button" class="btn ghost" id="prev">上一題</button>
     <button type="button" class="btn" id="next"></button>
     <button type="button" class="btn ghost" id="submit">交卷</button>
   </div>
 </section>`;
 const indexList = root.querySelector('#exam-index');
 const numbers = [...indexList.children];
 const clock = root.querySelector('#exam-clock');
 const currentLabel = root.querySelector('#exam-current');
 const answeredLabel = root.querySelector('#exam-answered');
 const progress = root.querySelector('progress');
 const question = root.querySelector('#exam-question');
 const prev = root.querySelector('#prev'), next = root.querySelector('#next');

 function updateNumber(index) {
   const button = numbers[index], hasAnswer = answered(index);
   button.dataset.answered = String(hasAnswer);
   button.setAttribute('aria-label', '第 '+(index + 1)+' 題，'+(hasAnswer ? '已作答' : '未作答'));
   if (index === current) button.setAttribute('aria-current', 'step');
   else button.removeAttribute('aria-current');
 }
 function updateProgress() {
   answeredLabel.textContent = answerCount();
   progress.value = answerCount();
 }
 function forwardIndex() {
   if (current < questions.length - 1) return current + 1;
   return questions.findIndex((_, index) => index !== current && !answered(index));
 }
 function updateControls() {
   const forward = forwardIndex();
   prev.disabled = current === 0;
   next.disabled = forward < 0;
   next.textContent = current === questions.length - 1 && forward >= 0
     ? '回到未作答題'
     : answered(current) ? '下一題' : '先跳過';
 }
 function showCurrentNumber() {
   const button = numbers[current].getBoundingClientRect();
   const list = indexList.getBoundingClientRect();
   if (button.top < list.top) indexList.scrollTop += button.top - list.top;
   else if (button.bottom > list.bottom) indexList.scrollTop += button.bottom - list.bottom;
 }
 function render() {
   const q = questions[current];
   const optionFont = q.plain || q.optsPlain ? 'plain' : 'zy';
   currentLabel.textContent = current + 1;
   question.innerHTML = `<h2 class="exam-question ${q.plain ? 'plain' : 'zy'}" tabindex="-1">${questionText(q.q)}</h2>${figureHtml(q)}
     ${q.opts.map((option, index) => `<label class="exam-opt">
       <input type="radio" name="answer" value="${index}" ${ans[current] === index ? 'checked' : ''}>
       <span class="${optionFont}">${questionText(option)}</span>
     </label>`).join('')}`;
   updateControls();
   showCurrentNumber();
 }
 function goTo(index) {
   if (finished || !Number.isInteger(index) || index < 0 || index >= questions.length || index === current) return;
   if (!SchoolExam.remaining(session.deadline)) return finish(true);
   const previous = current;
   current = index;
   persist();
   updateNumber(previous);
   updateNumber(current);
   render();
   root.scrollIntoView({ block:'start' });
   question.querySelector('h2').focus({ preventScroll:true });
 }
 indexList.onclick = event => {
   const button = event.target.closest('button[data-question-index]');
   if (button) goTo(Number(button.dataset.questionIndex));
 };
 prev.onclick = () => goTo(current - 1);
 next.onclick = () => goTo(forwardIndex());
 question.onchange = event => {
   if (finished || !event.target.matches('input[name="answer"]')) return;
   if (!SchoolExam.remaining(session.deadline)) return finish(true);
   ans[current] = Number(event.target.value);
   persist();
   updateNumber(current);
   updateProgress();
   updateControls();
 };
 root.querySelector('#submit').onclick = () => {
   if (answerCount() < questions.length && !confirm('尚有未答題目，確定交卷？')) return;
   finish(!SchoolExam.remaining(session.deadline));
 };
 function tick() {
   if (finished) return;
   const left = SchoolExam.remaining(session.deadline);
   clock.textContent = SchoolExam.fmt(left);
   clock.classList.toggle('exam-clock-low', left <= 300);
   if (!left) finish(true);
 }
 async function finish(expired) {
   if (finished) return;
   finished = true;
   clearInterval(timer);
   document.removeEventListener('visibilitychange', tick);
   const paper = SchoolExam.snapshot(sub, result, ans, session.startedAt, session.deadline, Math.min(Date.now(), session.deadline), session.id);
   const localOK = cachePaper(paper);
   review(paper, expired ? '時間到，自動交卷。' : '已交卷。');
   const status = document.getElementById('sync');
   status.textContent = '儲存試卷與作答彙總中…';
   try {
     await syncPaper(paper);
     if (status.isConnected) status.textContent = '試卷及作答紀錄已同步，可從歷次試卷複習。';
   } catch (e) {
     if (status.isConnected) status.textContent = localOK ? '已保存在這台裝置；雲端同步未完成，重新連線或開啟歷次試卷時會重試。' : '本機及雲端儲存均未確認，請先保留此頁。';
   }
 }
 persist();
 numbers.forEach((_, index) => updateNumber(index));
 updateProgress();
 render();
 timer = setInterval(tick, 250);
 document.addEventListener('visibilitychange', tick);
 tick();
}
function review(p, note = '歷次試卷') {
 const wrong = [], unanswered = [], correct = [];
 p.questions.forEach((q, index) => {
   const question = `<article class="card zy exam-review">
     <h4>第 ${index + 1} 題</h4>
     <p>${questionText(q.q)}</p>${figureHtml(q)}
     <p>你的答案：${questionText(q.opts[q.selected] ?? '未作答')}</p>
     <p>正確答案：${questionText(q.opts[q.a])}</p>
     ${q.ex ? `<p>解析：${questionText(q.ex)}</p>` : ''}
   </article>`;
   if (q.selected === null) unanswered.push(question);
   else if (q.selected === q.a) correct.push(question);
   else wrong.push(question);
 });
 root.innerHTML = `<section class="card">
   <h2>${E(modeLabels[p.mode] || '模擬考')}｜${p.score} 分</h2>
   <p>${E(note)} 答對 ${p.correct} / ${p.total} 題・答錯 ${wrong.length} 題・未作答 ${unanswered.length} 題・用時 ${SchoolExam.fmt(p.elapsedSeconds)}</p>
   <p>${E(new Date(p.finishedAt).toLocaleString('zh-TW'))}</p>
   <p id="sync" role="status"></p>
   <div class="exam-row"><button class="btn" id="again">重新組卷</button><button class="btn ghost" id="history">歷次試卷</button></div>
 </section>
 ${wrong.length ? `<section id="exam-review-wrong"><h3>錯題解析</h3>${wrong.join('')}</section>` : ''}
 ${unanswered.length ? `<section id="exam-review-unanswered"><h3>未作答題目</h3>${unanswered.join('')}</section>` : ''}
 ${correct.length ? `<details id="exam-review-correct"><summary>查看答對題目（${correct.length} 題）</summary>${correct.join('')}</details>` : ''}`;
 document.getElementById('again').onclick = form;
 document.getElementById('history').onclick = history;
 root.scrollIntoView({ block:'start' });
}
async function history(){
 root.innerHTML='<section class="card"><h2>歷次試卷・複習</h2><button class="btn ghost" id="back">返回組卷</button><p id="history-msg" role="status">讀取中…</p><div id="history-list"></div><button class="btn ghost" id="more" hidden>載入更多</button></section>';
 const list=document.getElementById('history-list'),msg=document.getElementById('history-msg'),more=document.getElementById('more'),papers=new Map();let cursor=null,loading=false;
 document.getElementById('back').onclick=form;
 function render(){if(!list.isConnected)return;list.replaceChildren();for(const p of [...papers.values()].sort((a,b)=>b.finishedAt-a.finishedAt)){const b=document.createElement('button');b.className='btn ghost exam-history-item';b.textContent=new Date(p.finishedAt).toLocaleString('zh-TW')+'｜'+modeLabels[p.mode]+'｜'+p.score+' 分・'+p.correct+'/'+p.total+' 題・'+SchoolExam.fmt(p.elapsedSeconds);b.onclick=()=>review(p);list.append(b);}if(!papers.size)list.textContent='目前沒有已保存的試卷。';}
 async function load(){if(loading)return;loading=true;more.disabled=true;try{await flushPending();let q=historyRef.orderBy('finishedAt','desc').limit(30);if(cursor)q=q.startAfter(cursor);const snap=await q.get();for(const d of snap.docs){const p=d.data();if(p.subject===sub)papers.set(d.id,p);}cursor=snap.docs.at(-1)||cursor;more.hidden=snap.size<30;msg.textContent='選擇試卷查看原題、答案與解析。';}catch(e){msg.textContent='雲端歷次試卷暫時無法讀取，顯示本機保存的試卷。';more.hidden=true;}finally{loading=false;more.disabled=false;render();}}
 for(const x of Object.values(readLocal().papers||{}))if(x.paper.subject===sub)papers.set(x.paper.id,x.paper);render();more.onclick=load;await load();
}
await flushPending();const saved=readLocal().active;if(saved?.result?.questions?.length&&saved.deadline&&saved.id){paper(saved);}else form();
})().catch(e=>{document.getElementById('exam').textContent='模擬考載入失敗，請重新整理。';console.error(e);});
