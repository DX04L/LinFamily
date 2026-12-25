// 2026-12-18: math 3A units 7–9 in the school mock exam reuse the unit apps' text builders.
// Needs: python3 -m http.server 8765 --bind 127.0.0.1 at repo root. Mock auth; all external requests blocked.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const init=fs.readFileSync(path.join(__dirname,'school-exam-ui.test.cjs'),'utf8').split('\n')[5].trim().replace(/^await c\.addInitScript\(/,'').replace(/\);$/,'');
function verify(lessons){let n=0,bad=[],unk={};const cmp=(a,b)=>a<b?'＜':a>b?'＞':'＝';const zh=['零','一','二','三','四','五','六','七','八','九','十','十一','十二'];
for(const l of lessons)for(const x of l.sample){const q=x.q;let m,exp;
 if(new Set(x.opts).size!==x.opts.length||!x.opts.includes(x.ans)){bad.push(['opts',x]);continue;}
 if(m=q.match(/^(\d+) ÷ □ ＝ (\d+)$/))exp=String(m[1]/m[2]);
 else if(m=q.match(/^(\d+) ÷ (\d+) = (\d+) 的正確讀法？$/))exp=`${m[1]} 除以 ${m[2]} 等於 ${m[3]}`;
 else if(m=q.match(/^(\d+) 顆貼紙平均分給 (\d+) 人，每人幾顆？$/))exp=String(m[1]/m[2]);
 else if(m=q.match(/^(\d+) 顆積木，每組放 (\d+) 顆，可以分幾組？$/))exp=String(m[1]/m[2]);
 else if(m=q.match(/^(\d+) ÷ (\d+) = ？$/))exp=String(m[1]/m[2]);
 else if(m=q.match(/^0 ÷ (\d+) ＝？$/))exp='0';
 else if(m=q.match(/^除以 (\d+) 時，哪個可能是非零餘數？$/)){const c=x.opts.filter(o=>+o>0&&+o<+m[1]);exp=c.length===1?c[0]:'AMBIG';}
 else if(m=q.match(/^(\d+) ÷ (\d+) □ (\d+) ÷ (\d+)$/))exp=cmp(m[1]/m[2],m[3]/m[4]);
 else if(m=q.match(/^(\d+) 個飯糰，每 (\d+) 個一盒，最多裝滿幾盒？$/))exp=String(Math.floor(m[1]/m[2]));
 else if(m=q.match(/^(\d+) 位學生搭車，每輛最多 (\d+) 人，至少幾輛能全部搭走？$/))exp=String(Math.ceil(m[1]/m[2]));
 else if(m=q.match(/^商 (\d+)、除數 (\d+)、餘數 (\d+)，被除數是多少？$/)){if(+m[3]>=+m[2])bad.push(['rem>=div',x]);exp=String(m[1]*m[2]+ +m[3]);}
 else if(m=q.match(/^(\d+) ÷ (\d+) 的(正確答案|商和餘數)？$/))exp=`${Math.floor(m[1]/m[2])} 餘 ${m[1]%m[2]}`;
 else if(m=q.match(/^有 (\d+) 個球，每袋裝 (\d+) 個，至少需要幾袋？$/))exp=String(Math.ceil(m[1]/m[2]));
 else if(m=q.match(/^(\d+) 公升等於幾毫升？$/))exp=String(m[1]*1000);
 else if(m=q.match(/^(\d+) 公升＝幾毫升？$/))exp=String(m[1]*1000);
 else if(m=q.match(/^(\d+) 毫升＝幾公升？$/))exp=String(m[1]/1000);
 else if(m=q.match(/^(\d+) 公升 (\d+) 毫升(＝幾毫升|等於多少毫升)？$/))exp=String(m[1]*1000+ +m[2]);
 else if(m=q.match(/^(\d+) 公升 (\d+) 毫升 □ (\d+) 毫升$/))exp=cmp(m[1]*1000+ +m[2],+m[3]);
 else if(m=q.match(/^(\d+) 公升＋(\d+) 毫升 □ (\d+) 毫升$/))exp=cmp(m[1]*1000+ +m[2],+m[3]);
 else if(m=q.match(/^(\d+) 毫升加 (\d+) 毫升，共多少毫升？$/))exp=String(+m[1]+ +m[2]);
 else if(m=q.match(/^原有 (\d+) 公升水，剩下 (\d+) 毫升，用掉幾毫升？$/))exp=String(m[1]*1000-m[2]);
 else if(m=q.match(/^甲店的水每瓶 (\d+) 毫升，乙店每瓶 (\d+) 毫升，各買一瓶共幾毫升？$/))exp=String(+m[1]+ +m[2]);
 else if(m=q.match(/^(\d+) 公升加 (\d+) 公升是多少毫升？$/))exp=String((+m[1]+ +m[2])*1000);
 else if(m=q.match(/約(\d+)，適合的單位？$/)){const big=/鍋|水桶|浴缸|水塔|游泳池/.test(q),small=/眼藥水|水壺|杯|湯匙|瓶/.test(q);exp=big&&!small?'公升':small&&!big?'毫升':'UNK:'+q;}
 else if(q==='哪個情況能用四分之一表示？')exp='一張紙平分4份取1份';
 else if(m=q.match(/^(\d+)\/(\d+) 的分子是多少？$/))exp=m[1];
 else if(m=q.match(/^(\d+)\/(\d+) 的分母是多少？$/))exp=m[2];
 else if(m=q.match(/^(\d+)\/(\d+) 讀作？$/))exp=zh[m[2]]+'分之'+zh[m[1]];
 else if(m=q.match(/^(\d+)\/(\d+) 裡有幾個 1\/(\d+)？$/))exp=m[1];
 else if(m=q.match(/^一袋有(\d+)顆糖，平分(\d+)份。(\d+)\/(\d+)袋有幾顆？$/))exp=String(m[1]/m[2]*m[3]);
 else if(m=q.match(/^(\d+)\/(\d+)、□\/(\d+)、(\d+)\/(\d+)，空格分子是多少？$/))exp=String((+m[1]+ +m[4])/2);
 else if(m=q.match(/^一袋有(\d+)顆糖，(\d+)顆 □ (\d+)\/(\d+)袋（比較數量）$/))exp=cmp(+m[2],m[1]*m[3]/m[4]);
 else if(q==='同一個整體，哪個分數最大？'){const v=x.opts.map(o=>o.split('/')).map(([a,b])=>a/b);exp=x.opts[v.indexOf(Math.max(...v))];}
 else if(m=q.match(/^一個整體平分 (\d+) 份，取 (\d+) 份，表示多少？$/))exp=m[2]+'/'+m[1];
 else if(m=q.match(/^一盒 (\d+) 顆球平分 (\d+) 份，取 (\d+)\/(\d+) 盒，取幾顆？$/))exp=String(m[1]/m[2]*m[3]);
 else if(m=q.match(/^下面哪一個數是(奇數|偶數)？$/)){const c=x.opts.filter(o=>(+o%2===1)===(m[1]==='奇數'));exp=c.length===1?c[0]:'AMBIG';}
 else if(m=q.match(/^(\d+) 除以 2 的餘數是多少？\1 是奇數還是偶數？$/))exp=`餘數 ${m[1]%2}，是${m[1]%2?'奇數':'偶數'}`;
 else if(m=q.match(/^(\d+) 是(奇數|偶數)。比 \1 大的下一個\2是多少？$/)){if((m[1]%2===1)!==(m[2]==='奇數'))bad.push(['parity',x]);exp=String(+m[1]+2);}
 else if(m=q.match(/^「(\d)□」是一個兩位數，它是(奇數|偶數)，而且比 (\d+) (大|小)。□ 可以填哪些數字？$/))exp=[0,1,2,3,4,5,6,7,8,9].filter(d=>{const v=+m[1]*10+d;return (v%2===1)===(m[2]==='奇數')&&(m[4]==='大'?v>+m[3]:v<+m[3]);}).join('、');
 else if(m=q.match(/^全班 (\d+) 人，座號從 1 號排到 \1 號，每個號碼都有人。座號是(單號（奇數）|雙號（偶數）)的有幾人？$/)){let k=0;for(let i=1;i<=+m[1];i++)if((i%2===1)===m[2].startsWith('單'))k++;exp=String(k);}
 else if(m=q.match(/^比 (\d+) 大、比 (\d+) 小的(奇數|偶數)有幾個？$/)){let k=0;for(let i=+m[1]+1;i<+m[2];i++)if((i%2===1)===(m[3]==='奇數'))k++;exp=String(k);}
 else if(m=q.match(/^一盒彈珠每 2 顆排一排，最後剩 1 顆。彈珠比 (\d+) 顆多、比 (\d+) 顆少，而且不是 (\d+) 顆。彈珠有幾顆？$/)){const c=[];for(let i=+m[1]+1;i<+m[2];i++)if(i%2===1&&i!==+m[3])c.push(i+' 顆');exp=c.length===1?c[0]:'AMBIG';}
 else {unk[q.replace(/\d+/g,'N')]=1;continue;}
 n++;if(exp!==x.ans)bad.push([exp,x]);}
return {n,bad,unk:Object.keys(unk)};}
(async()=>{const b=await chromium.launch({headless:true});try{
 for(const viewport of [{width:390,height:844},{width:1280,height:900}]){
 const c=await b.newContext({viewport,serviceWorkers:'block'});await c.addInitScript(eval(init));
 await c.route('**/*',async r=>{const u=r.request().url();if(!u.startsWith('http://127.0.0.1:8765/'))return r.abort();
  if(u.includes('/school/exam-app.js')){const res=await r.fetch();const t=(await res.text()).replace('const initialLesson=','window.__inv={officialLessons,math};const initialLesson=');return r.fulfill({response:res,body:t});}
  return r.continue();});
 const errs=[];
 for(const slug of ['division','capacity','fraction']){const p=await c.newPage();p.on('pageerror',e=>errs.push(slug+': '+e.message));await p.goto('http://127.0.0.1:8765/learn-hannah/math/'+slug+'/');await p.waitForFunction(()=>window.MATH_LESSON);assert.equal(await p.evaluate(()=>window.MATH_LESSON.slug),slug);await p.close();}
 const p=await c.newPage();p.on('pageerror',e=>errs.push('exam: '+e.message));p.on('dialog',d=>d.accept());
 await p.goto('http://127.0.0.1:8765/learn-hannah/school/exam.html?subject=math');await p.waitForFunction(()=>window.__inv);
 // Picture questions are checked against their figure spec in school-picture-bank-20261225.test.cjs.
 const lessons=await p.evaluate(()=>window.__inv.officialLessons.filter(l=>['division','capacity','fraction'].includes(l[0])).map(l=>({id:l[0],sample:window.__inv.math(l).filter(q=>!q.fig).map(q=>({f:q.family,q:q.q,ans:q.opts[q.a],opts:q.opts}))})));
 const fam=Object.fromEntries(lessons.map(l=>[l.id,new Set(l.sample.map(x=>x.f))]));
 for(const f of ['7-meaning','7-compute','7-remainder','7-application','7-special','7-parity'])assert(fam.division.has(f),f);
 for(const f of ['8-unit','8-convert','8-compare','8-calc'])assert(fam.capacity.has(f),f);
 for(const f of ['9-symbol','9-quantity','9-sequence','9-compare','9-fold'])assert(fam.fraction.has(f),f);
 const v=verify(lessons);assert.deepEqual(v.unk,[]);assert.deepEqual(v.bad,[]);assert(v.n>=600,'verified '+v.n);
 await p.locator('#lessons').waitFor();for(const id of ['division','capacity','fraction'])await p.locator(`#lessons input[value="${id}"]`).check();
 await p.locator('[name=mode][value=coverage]').check();await p.locator('#start').click();await p.locator('#exam-clock').waitFor();
 const qs=await p.evaluate(()=>{const k=Object.keys(localStorage).find(k=>k.startsWith('school_exam_v1_'));return JSON.parse(localStorage.getItem(k)).active.result.questions;});
 assert.equal(await p.locator('#exam-index button').count(),qs.length);assert(qs.length>=30);
 for(const q of qs)assert(Number.isInteger(q.a)&&q.a>=0&&q.a<q.opts.length&&new Set(q.opts).size===q.opts.length);
 assert.deepEqual(errs,[]);await c.close();
 console.log('PASS math 3A U7-9 exam pools viewport '+viewport.width+': '+v.n+' items independently verified, coverage paper '+qs.length);}
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
