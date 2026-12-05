(function(){'use strict';
function auditBuilders(unit,level,data){
 const B=[],p=data.patterns,R=(a,b)=>Math.floor(Math.random()*(b-a+1))+a,P=a=>a[R(0,a.length-1)],Q=(q,ans,h,ex,media)=>({type:'number',q,ans,fieldLabels:['答案'],hint1:h,hint2:ex,ex,media,diagnose:()=>h}),C=(q,yes,no,h,ex,media)=>({type:'choice',q,opts:[yes,...no.filter(x=>x!==yes)],a:0,hint1:h,hint2:ex,ex,media,diagnose:()=>h}),F=(q,ans,fieldLabels,h,ex,media)=>({type:'fill-many',q,ans,fieldLabels,hint1:h,hint2:ex,ex,media,diagnose:()=>h});
 const add=(k,l,skill,fn)=>{if(l===level)B.push({key:'source-audit-'+k,topic:'source-audit-'+k,skill,level:l,build:fn});};
 const angle=(deg,rot=0)=>{const rad=a=>a*Math.PI/180,pt=(a,r)=>[75+Math.cos(rad(a))*r,75-Math.sin(rad(a))*r];const a=pt(rot,55),b=pt(rot+deg,55);return `<svg viewBox="0 0 150 150" width="150" role="img" aria-label="角的圖形"><path d="M${a.join(' ')}L75 75L${b.join(' ')}" stroke="currentColor" fill="none" stroke-width="3" stroke-linecap="round"/><circle cx="75" cy="75" r="3" fill="#77b9a2"/></svg>`;};
 const grid=(cols,rows,n)=>`<svg viewBox="0 0 ${cols*22+8} ${rows*22+8}" width="${cols*22+8}" role="img" aria-label="每格一平方公分">${Array.from({length:cols*rows},(_,i)=>`<rect x="${4+i%cols*22}" y="${4+Math.floor(i/cols)*22}" width="22" height="22" stroke="currentColor" stroke-width="1" fill="${i<n?'#77b9a2':'var(--card)'}"/>`).join('')}</svg>`;
 const fact=(q,source)=>({...q,source});
 if(unit===5){
  add('angle-round',1,'has-angle',()=>fact(C('哪一種轉彎位置是數學上的角？',p.angle.rounded.shapes[0],[p.angle.rounded.shapes[1]],'角由兩條直線相交形成。','圓弧不是兩條直邊相交的角。'),p.angle.rounded.source));
  add('angle-class',2,'classify',()=>{let [name,d]=P(p.angle.classify.values);return fact(C('看圖，這是哪一種角？',name,p.angle.classify.values.map(x=>x[0]),'與直角比較張開程度。',`這是${name}。`,angle(d,R(0,359))),p.angle.classify.source);});
  add('angle-equal',4,'compare',()=>{let d=p.angle.equal.angle;return fact(C('兩個正方形的角轉成不同方向，哪一個角較大？','一樣大',['第一個較大','第二個較大'],'旋轉不改變角的大小。','正方形的每個角都是直角。',angle(d,R(0,70))+angle(d,R(100,260))),p.angle.equal.source);});
 }
 if(unit===6){
  add('area-unit',1,'unit',()=>{let a=p.area.unit.side;return fact(C(`邊長 ${a} 公分的正方形面積是多少？`,`${a*a} 平方公分`,['1 公分','10 平方公分','100 平方公分'],'面積要使用平方單位。','一個單位正方形就是1平方公分。',grid(1,1,1)),p.area.unit.source);});
  add('area-four',3,'compare',()=>{let base=R(4,9),nums=[base,base+1,base+2,base+3].sort(()=>Math.random()-.5);let names=nums.map((_,i)=>`圖${i+1}`);let m=nums.indexOf(base+3);let media=nums.map((n,i)=>`<div style="display:inline-block;text-align:center;margin:5px">${grid(4,3,n)}<div>${names[i]}</div></div>`).join('');return fact(C('每格1平方公分，哪一圖面積最大？',names[m],names,'逐一數塗色格數。',nums.map((n,i)=>`${names[i]}有${n}格`).join('；')+'。',media),p.area.compare.source);});
  add('area-count',4,'count',()=>{let c=R(3,6),r=R(2,4),n=R(c,c*r-1);return fact(Q('每格1平方公分，塗色部分面積是多少平方公分？',n,'只數塗色的完整方格。',`共${n}格，所以${n}平方公分。`,grid(c,r,n)),p.area.count.source);});
 }
 if(unit===7){
  add('div-terms',1,'meaning',()=>{let {n,d,source}=P(p.division.rem),k=Math.floor(n/d),m=n%d;return fact(C(`${n} ÷ ${d} ＝ ${k} 餘 ${m}，算式中的 ${n} 叫什麼？`,'被除數',['除數','商','餘數'],'除號前面的數是被除數。',`${n}是被除數。`),source+'; T I-5');});
  add('div-min-sub',3,'verify',()=>{let {n,d,source}=P(p.division.rem);let m=n%d;return fact(Q(`${n} 至少減掉多少，才可以被 ${d} 整除？`,m,'先求餘數。',`${n} ÷ ${d} 餘${m}，減${m}後剛好整除。`),source+'; X II-5');});
  add('div-next-buy',4,'apply',()=>{let {n,d,source}=P(p.division.rem),k=Math.floor(n/d),m=n%d;return fact(F(`有${n}元，每件${d}元，最多買幾件？還差幾元才能再買一件？`,[k,d-m],['件','元'],'先算商與餘數，再算差額。',`可買${k}件，剩${m}元，再補${d-m}元。`),source+'; X V-3');});
 }
 if(unit===8){
  add('cap-remain',2,'calc',()=>{let {n,m,source}=P(p.capacity.remaining);return fact(Q(`容器有${n}毫升水，倒出${m}毫升，還剩幾毫升？`,n-m,'同單位直接相減。',`${n}－${m}＝${n-m}毫升。`),source);});
  add('cap-space',4,'apply',()=>{let {n,m,source}=P(p.capacity.remaining);let d=n-m;return fact(F(`容量${Math.floor(n/1000)}公升${n%1000}毫升的水壺已裝${m}毫升，還能裝幾公升幾毫升？`,[Math.floor(d/1000),d%1000],['公升','毫升'],'容量減去已裝水量，再換算。',`${n}－${m}＝${d}毫升。`),source);});
 }
 if(unit===9){
  add('frac-fold',2,'equal',()=>{let {folds,source}=P(p.fraction.fold),d=2**folds;return fact(F(`一張紙每次對摺成兩個等份，共對摺${folds}次，取其中一份，是原紙的幾分之幾？`,[1,d],['分子','分母'],'每對摺一次，等份數加倍。',`共有${d}等份，取一份是1/${d}。`),source);});
  add('frac-whole',3,'compare',()=>{let d=p.fraction.whole.denominator;return fact(C(`兩條大小不同的蛋糕，都取1/${d}條；只知道這些，能確定哪一份比較多嗎？`,'無法確定',['一定一樣多','一定第一條較多','一定第二條較多'],'要比較實際份量，先知道整體大小。','整體不同，分數相同不代表實際份量相同。'),p.fraction.whole.source);});
  add('frac-seq',4,'sequence',()=>{let {denominator:d,first:a,last:b,source}=p.fraction.sequence;return fact(F(`填入缺少的分子：${a-1}/${d}、${a}/${d}、□/${d}、□/${d}、${b}/${d}。`,[a+1,a+2],['第一格','第二格'],'分母不變，分子依次加1。',`應是${a+1}/${d}、${a+2}/${d}。`),source);});
 }
 return B;
}
window.MATH_AUDIT_BUILDERS=(unit,level)=>auditBuilders(unit,level,window.MATH_SOURCE_AUDIT);
})();
