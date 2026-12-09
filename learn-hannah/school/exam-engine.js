/* EDU-ENGINE-001 §11–12 */
function ratio(r,w){return r+w===0?0:r/(r+w)<.6?.5:r/(r+w)<=.8?.35:.2}
function generate(pool,count,rng=Math.random){
 const seen=new Set(),ids=new Set(),a=pool.filter(q=>{if(!q.id||!q.q||!Array.isArray(q.opts)||q.opts.length<2||!Number.isInteger(q.a)||q.a<0||q.a>=q.opts.length||seen.has(q.q)||ids.has(q.id))return false;seen.add(q.q);ids.add(q.id);return true;});
 const stats=new Map();for(const q of a)if(q.statKey&&q.stat)stats.set(q.statKey,q.stat);
 let r=0,w=0;for(const s of stats.values()){r+=Number(s.r)||0;w+=Number(s.w)||0;}
 const p=ratio(r,w),limit=Math.min(count,a.length),out=[],used=new Set();
 const pick=(c,weight)=>{let v=rng()*c.reduce((n,q)=>n+weight(q),0);for(const q of c){v-=weight(q);if(v<0)return q;}return c[c.length-1];};
 const add=q=>{used.add(q.id);out.push(q);};
 const weak=q=>q.stat&&(q.stat.w||0)>0;
 for(let i=0;i<Math.round(limit*p);i++){let c=a.filter(q=>!used.has(q.id)&&weak(q));if(!c.length)break;add(pick(c,q=>1+4*q.stat.w/Math.max(1,q.stat.r+q.stat.w)));}
 const weakCount=out.length;
 while(out.length<limit){let c=a.filter(q=>!used.has(q.id)&&q.common!==false);if(!c.length)break;const min=Math.min(...c.map(q=>out.filter(x=>x.lesson===q.lesson).length));add(pick(c.filter(q=>out.filter(x=>x.lesson===q.lesson).length===min),q=>.1+Math.max(0,q.freq||0)+Math.min(2,Math.max(0,q.researchPriority||0))));}
 for(let i=out.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
 return {questions:out.map(q=>{let o=q.opts.map((v,i)=>({v,i}));for(let i=o.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[o[i],o[j]]=[o[j],o[i]];}return {...q,opts:o.map(x=>x.v),a:o.findIndex(x=>x.i===q.a)};}),weakCount,ratio:p,accuracy:r+w?r/(r+w):null};
}
if(typeof module==='object'&&module.exports)module.exports={ratio,generate};else window.SchoolExam={ratio,generate};