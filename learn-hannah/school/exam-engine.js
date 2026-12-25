/* EDU-ENGINE-001: shared exam selection and clock. */
const MODES={mixed:'綜合練習',predict:'考前猜題',weak:'加強練習',coverage:'滿分挑戰'};
const DEFAULT_MINUTES=40;
function ratio(r,w){return r+w===0?0:r/(r+w)<.6?.5:r/(r+w)<=.8?.35:.2}
function validMinutes(n){return Number.isInteger(n)&&n>=1&&n<=180;}
function remaining(deadline,now=Date.now()){return Math.max(0,Math.ceil((deadline-now)/1000));}
function fmt(seconds){seconds=Math.max(0,Math.floor(seconds));return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');}
function family(q){return String(q.lesson||'')+'__'+String(q.coverageKey||q.family||q.parentPatternId||q.skill||q.id);}
function weight(q){return .1+Math.max(0,Number(q.freq)||0)+Math.min(2,Math.max(0,Number(q.researchPriority)||0));}
function wrongRate(q){const w=Math.max(0,Number(q.stat?.w)||0),r=Math.max(0,Number(q.stat?.r)||0);return w/(r+w||1);}
function statId(subject,q){return String(q.statKey||subject+'__'+q.lesson+'__'+q.family).replace(/[^\w一-鿿-]/g,'_').slice(0,120);}
function generate(pool,count,rng=Math.random,mode='mixed'){
 if(!Object.hasOwn(MODES,mode))throw Error('未知練習模式');
 const seen=new Set(),ids=new Set(),a=pool.filter(q=>{if(!q.id||!q.q||!Array.isArray(q.opts)||q.opts.length<2||new Set(q.opts.map(String)).size!==q.opts.length||!Number.isInteger(q.a)||q.a<0||q.a>=q.opts.length||seen.has(q.q)||ids.has(q.id))return false;seen.add(q.q);ids.add(q.id);return true;});
 const stats=new Map();if(mode==='mixed')for(const q of a)if(q.statKey&&q.stat)stats.set(q.statKey,q.stat);
 let r=0,w=0;for(const s of stats.values()){r+=Number(s.r)||0;w+=Number(s.w)||0;}
 const p=mode==='mixed'?ratio(r,w):mode==='weak'?1:0,out=[],used=new Set();
 const common=a.filter(q=>q.common!==false),weak=a.filter(q=>wrongRate(q)>0&&(mode!=='weak'||q.actualWrong===undefined||q.actualWrong>0));
 const types=new Set(common.map(family));
 const requested=Math.max(0,Math.floor(Number(count)||0));
 const limit=mode==='weak'?Math.min(requested,weak.length):mode==='coverage'?Math.min(common.length,Math.max(requested,types.size)):Math.min(requested,a.length);
 const pick=(c,w)=>{let v=rng()*c.reduce((n,q)=>n+w(q),0);for(const q of c){v-=w(q);if(v<0)return q;}return c[c.length-1];};
 const add=q=>{used.add(q.id);out.push(q);};
 const weakWeight=q=>wrongRate(q);
 if(mode==='mixed'||mode==='weak')for(let i=0;i<(mode==='weak'?limit:Math.round(limit*p));i++){const c=weak.filter(q=>!used.has(q.id));if(!c.length)break;add(pick(c,weakWeight));}
 const weakCount=out.length;
 if(mode==='coverage'){const groups=new Map();for(const q of common){const k=family(q);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(q);}for(const qs of groups.values())add(pick(qs,weight));}
 while(out.length<limit&&mode!=='weak'){let c=common.filter(q=>!used.has(q.id));if(!c.length)break;if(mode==='mixed'||mode==='coverage'){const min=Math.min(...c.map(q=>out.filter(x=>x.lesson===q.lesson).length));c=c.filter(q=>out.filter(x=>x.lesson===q.lesson).length===min);}add(pick(c,weight));}
 for(let i=out.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
 return {questions:out.map(q=>{const o=q.opts.map((v,i)=>({v,i}));for(let i=o.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[o[i],o[j]]=[o[j],o[i]];}return {...q,opts:o.map(x=>x.v),a:o.findIndex(x=>x.i===q.a)};}),mode,weakCount,ratio:p,accuracy:mode==='mixed'&&r+w?r/(r+w):null,covered:new Set(out.map(family)).size,totalTypes:types.size,requested};
}
function snapshot(subject,result,answers,startedAt,deadline,finishedAt,id){
 const questions=result.questions.map((q,i)=>({id:String(q.id),lesson:String(q.lesson||''),family:String(q.family||q.id),statKey:statId(subject,q),q:String(q.q),opts:q.opts.map(String),a:q.a,ex:String(q.ex||''),...(typeof q.fig==='string'&&q.fig.length<=400&&/^(ang|poly|grid|flag|cyl|therm|bars|map|tag|line|circ|clock|scale|tri)\|/.test(q.fig)?{fig:q.fig}:{}),selected:Number.isInteger(answers[i])&&answers[i]>=0&&answers[i]<q.opts.length?answers[i]:null}));
 const correct=questions.filter(q=>q.selected===q.a).length;
 return {id,subject,mode:result.mode||'mixed',startedAt,finishedAt,deadline,elapsedSeconds:Math.max(0,Math.min(Math.ceil((deadline-startedAt)/1000),Math.floor((finishedAt-startedAt)/1000))),score:Math.round(correct/questions.length*100),correct,total:questions.length,questions};
}
function updates(paper){const out={};for(const q of paper.questions){if(q.selected===null)continue;const t=out[q.statKey]||(out[q.statKey]={r:0,w:0});q.selected===q.a?t.r++:t.w++;}return out;}
const api={MODES,DEFAULT_MINUTES,validMinutes,ratio,generate,remaining,fmt,statId,snapshot,updates};
if(typeof module==='object'&&module.exports)module.exports=api;else window.SchoolExam=api;
