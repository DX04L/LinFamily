// Grade-3 upper-semester maths patterns (units 1-4) found in school mid-term papers but missing from first-3a-bank.js.
// Used by the mock exam only. Each pattern has one level (1-5); numbers and contexts are original.
// Evidence and scope: ../3A-MIDTERM-PAPER-REVIEW.md
function paper3ABank(unit){
 const R=(a,b)=>a+Math.floor(Math.random()*(b-a+1)),B=[];
 const mm=n=>(n>=10?Math.floor(n/10)+' 公分':'')+(n>=10&&n%10?' ':'')+(n%10?n%10+' 毫米':'');
 const pick=(xs,n=xs.length)=>{const a=[...xs];for(let i=a.length-1;i>0;i--){const j=R(0,i);[a[i],a[j]]=[a[j],a[i]];}return a.slice(0,n);};
 const add=(family,key,level,build)=>B.push({key:'paper-3a-'+unit+'-'+key,parentPatternId:'3a-u'+unit+'-'+family,skill:family,level,build:()=>{
  const [q,answer,wrong,ex]=build(),yes=String(answer),no=[...new Set(wrong.map(String))].filter(x=>x!==yes).slice(0,3);
  return {type:'choice',q,opts:[yes,...no],a:0,ex};}});
 // Integer distractors: common slips first, then near misses; never negative or equal to the answer.
 const near=(ans,...slips)=>[...new Set([...slips,ans+1,ans-1,ans+10,ans+100])].filter(x=>Number.isInteger(x)&&x>0&&x!==ans);
 const nearMm=(ans,...slips)=>near(ans,...slips).map(mm);

 if(unit===1){
  add('missing-compare','smallest-fill',3,()=>{const a=R(1,9),h=R(1,8),low=R(10,49),high=R(50,99),up=R(0,1)===0,left=up?high:low,right=up?low:high,ans=up?h:h+1;return [a+'□'+left+' ＞ '+a+h+right+'，□裡最小可以填多少？',ans,[up?h+1:h,h+2,0,h-1].filter(x=>x>=0&&x<=9),'千位都是 '+a+'。□填 '+h+' 時，比十位和個位：'+left+(up?' 比 ':' 沒有比 ')+right+' 大，所以最小填 '+ans+'。'];});
  add('missing-compare','count-fills',4,()=>{const a=R(1,9),h=R(2,7),low=R(10,49),high=R(50,99),up=R(0,1)===0,left=up?low:high,right=up?high:low,ans=up?h+1:h;return [a+'□'+left+' ＜ '+a+h+right+'，□裡可以填的數字一共有幾個？',ans,near(ans,up?h:h+1,h-1,9-h),'□可以從 0 填到 '+(ans-1)+'，不要忘記 0，一共 '+ans+' 個。'];});
  add('count-between','between',3,()=>{const m=R(2,9)*1000,x=R(1,6),y=R(1,6);return ['比 '+(m-x)+' 大，又比 '+(m+y)+' 小的整數有幾個？',x+y-1,near(x+y-1,x+y,x+y+1,x+y-2),'從 '+(m-x+1)+' 數到 '+(m+y-1)+'，兩端的數不算，一共 '+(x+y-1)+' 個。'];});
  add('money-exchange','hundred-notes',3,()=>{const a=R(1,8),b=R(1,9),c=R(1,9);return ['媽媽有 '+(a*1000+b*100+c*10)+' 元，想盡量換成 100 元鈔票，最多可以換幾張？',a*10+b,near(a*10+b,b,a+b,a*100+b*10+c),a+' 個千是 '+a*10+' 個百，再加 '+b+' 個百，是 '+(a*10+b)+' 個百。'];});
  add('money-exchange','save-more',4,()=>{const a=R(1,4),b=R(11,18),c=R(1,9),have=a*1000+b*100+c*10,goal=(Math.floor(have/1000)+R(1,2))*1000;return ['小安存了 '+a+' 張 1000 元、'+b+' 張 100 元和 '+c+' 個 10 元。再存多少元，就有 '+goal+' 元？',goal-have,near(goal-have,goal-have+100,goal-have+1000,goal-have-10),b+' 張 100 元是 '+b*100+' 元，一共有 '+have+' 元；'+goal+'－'+have+'＝'+(goal-have)+'。'];});
  add('digit-riddle','riddle',5,()=>{const t=R(1,5),d=R(1,4),o=R(1,4),h=t+d,n=t*1000+h*100+2*o;return ['一個四位數，千位是 '+t+'，百位比千位多 '+d+'，十位是 0，個位是 '+o+' 的 2 倍。這個數是多少？',n,[t*1000+h*100+20*o,t*1000+d*100+2*o,t*1000+h*100+o+2,h*1000+t*100+2*o,n+1],'百位是 '+t+'＋'+d+'＝'+h+'，個位是 '+o+'×2＝'+2*o+'，所以是 '+n+'。'];});
 }
 if(unit===2){
  add('multi-step','spend-then-get',3,()=>{const a=R(3000,6000),b=R(1200,2800),c=R(300,1900);return ['撲滿裡有 '+a+' 元，買腳踏車拿出 '+b+' 元，奶奶又給了 '+c+' 元放進去。撲滿裡現在有多少元？',a-b+c,near(a-b+c,a+b+c,a-b,a-b-c),a+'－'+b+'＝'+(a-b)+'，'+(a-b)+'＋'+c+'＝'+(a-b+c)+'。'];});
  add('multi-step','less-then-total',4,()=>{const a=R(1500,4500),d=R(200,900);return ['果園上午採了 '+a+' 顆橘子，下午比上午少採 '+d+' 顆。這一天一共採了幾顆？',2*a-d,near(2*a-d,a-d,a+d,2*a+d),'下午採了 '+a+'－'+d+'＝'+(a-d)+' 顆，一共 '+a+'＋'+(a-d)+'＝'+(2*a-d)+' 顆。'];});
  add('pick-two','exact-pair',4,()=>{const names=pick(['球鞋','外套','書包','檯燈'],4);let p,pairs,s;const sum=([i,j])=>p[i]+p[j];do{p=names.map(()=>R(210,980));pairs=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]];s=pairs.map(sum);}while(new Set(s).size<6);const k=pick(pairs)[0],lab=([i,j])=>names[i]+'和'+names[j];return ['商店的價錢：'+names.map((n,i)=>n+' '+p[i]+' 元').join('、')+'。買其中兩樣，剛好花 '+sum(k)+' 元，買的是哪兩樣？',lab(k),pick(pairs.filter(x=>x!==k),3).map(lab),lab(k)+'：'+p[k[0]]+'＋'+p[k[1]]+'＝'+sum(k)+'。可以先看個位數字的和，比較快找到。'];});
  add('inverse-error','plus-as-minus',5,()=>{const b=R(120,980),c=R(1100,4500);return ['小華做加法時看錯了，把「加 '+b+'」算成「減 '+b+'」，結果得到 '+c+'。正確的答案應該是多少？',c+2*b,near(c+2*b,c+b,c,c-b),'原來的數是 '+c+'＋'+b+'＝'+(c+b)+'，再加 '+b+' 才是正確答案 '+(c+2*b)+'。'];});
  add('inverse-error','give-away',5,()=>{const k=R(20,150),d=R(2*k+10,900),b=R(1000,3000),a=b+d;return ['甲箱有 '+a+' 顆彈珠，乙箱有 '+b+' 顆。從甲箱拿 '+k+' 顆放進乙箱後，甲箱比乙箱多幾顆？',d-2*k,near(d-2*k,d-k,d,d+k),'甲箱剩 '+(a-k)+' 顆，乙箱變成 '+(b+k)+' 顆，相差 '+(d-2*k)+' 顆。'];});
 }
 if(unit===3){
  add('sense','sensible-length',2,()=>{const v=pick([['一枝新鉛筆的長度','大約 18 公分',['大約 18 毫米','大約 180 公分','大約 2 毫米']],['一本課本的厚度','大約 9 毫米',['大約 9 公分','大約 90 公分','大約 90 毫米']],['一粒白米的長度','大約 6 毫米',['大約 6 公分','大約 60 毫米','大約 60 公分']],['一扇教室門的高度','大約 210 公分',['大約 210 毫米','大約 21 公分','大約 21 毫米']],['一張悠遊卡的長邊','大約 86 毫米',['大約 86 公分','大約 8 毫米','大約 860 毫米']]])[0];return ['「'+v[0]+'」，哪一個最合理？',v[1],v[2],'1 公分＝10 毫米。想一想，1 公分大約是一根手指的寬度，1 毫米是尺上最小的一格。'];});
  add('order-mixed','longest-of-four',3,()=>{const base=R(6,30)*10,v=pick([base+R(1,3),base+R(4,6),base+R(7,9),base-R(1,9)]),show=(n,i)=>i%2?mm(n):n+' 毫米',opts=v.map(show),best=v.indexOf(Math.max(...v));return ['哪一段緞帶最長？'+opts.join('、'),opts[best],opts.filter((_,i)=>i!==best),'都換成毫米再比：'+v.map(n=>n+' 毫米').join('、')+'，最長的是 '+v[best]+' 毫米。'];});
  add('two-step','cut-twice',4,()=>{const a=R(31,69),left=R(15,120);const t=2*a+left;return ['一條緞帶長 '+mm(t)+'，剪下兩段，每段都是 '+mm(a)+'。還剩下多長？',mm(left),nearMm(left,left+a,left+10,left-1),'兩段是 '+2*a+' 毫米，'+t+'－'+2*a+'＝'+left+' 毫米，也就是 '+mm(left)+'。'];});
  add('two-step','longer-then-total',4,()=>{const a=R(41,99),d=R(12,35);return ['紅色紙條長 '+mm(a)+'，藍色紙條比紅色長 '+mm(d)+'。兩條接起來不重疊，一共多長？',mm(2*a+d),nearMm(2*a+d,a+d,2*a,2*a+d+10),'藍色長 '+(a+d)+' 毫米，兩條一共 '+a+'＋'+(a+d)+'＝'+(2*a+d)+' 毫米，也就是 '+mm(2*a+d)+'。'];});
  add('two-step','find-overlap',5,()=>{const a=R(55,140),b=R(55,140),o=R(6,25);return ['一條紙帶長 '+mm(a)+'，另一條長 '+mm(b)+'。把它們的一端重疊黏起來，全長是 '+mm(a+b-o)+'。重疊的部分長多少？',mm(o),nearMm(o,o+10,2*o,o+1),'不重疊時長 '+(a+b)+' 毫米，黏好後少了 '+(a+b)+'－'+(a+b-o)+'＝'+o+' 毫米，就是重疊的部分。'];});
 }
 if(unit===4){
  add('week','weeks-and-days',4,()=>{const p=R(6,9),w=R(2,5),d=R(1,6);return ['小美每天讀 '+p+' 頁故事書，連續讀了 '+w+' 個星期又 '+d+' 天，一共讀了幾頁？',(7*w+d)*p,near((7*w+d)*p,7*w*p,(w+d)*p,7*w*p+d),w+' 個星期又 '+d+' 天是 '+(7*w+d)+' 天，'+(7*w+d)+'×'+p+'＝'+(7*w+d)*p+'。'];});
  add('chain-times','times-of-times',4,()=>{const a=R(12,48),m=R(2,4),n=m===3?R(4,5):3;return ['弟弟有 '+a+' 張卡片，姐姐的張數是弟弟的 '+m+' 倍，哥哥的張數是姐姐的 '+n+' 倍。哥哥有幾張？',a*m*n,near(a*m*n,a*(m+n),a*n,a*m),'姐姐有 '+a+'×'+m+'＝'+a*m+' 張，哥哥有 '+a*m+'×'+n+'＝'+a*m*n+' 張。'];});
  add('trial','most-you-can-buy',4,()=>{const p=R(23,89),k=R(4,8),r=R(1,p-1);return ['一杯果汁 '+p+' 元，帶 '+(p*k+r)+' 元，最多可以買幾杯？',k,near(k,k+1,k-1,k+2),p+'×'+k+'＝'+p*k+'，夠；'+p+'×'+(k+1)+'＝'+p*(k+1)+'，不夠，所以最多買 '+k+' 杯。'];});
  add('table-error','missed-carry',3,()=>{const a=R(1,4),n=R(3,6),b=R(4,9),c=b*n;const t=a*10+b;return ['小明算 '+t+'×'+n+' 時，先算 '+b+'×'+n+'＝'+c+'，再算 '+a*10+'×'+n+'。第二步的答案和最後的答案各是多少？',a*10*n+'，'+t*n,[a*n+'，'+(a*n+c),a*10*n+'，'+(t*n-10*Math.floor(c/10)),a*n+'，'+t*n],a+' 在十位，表示 '+a*10+'，'+a*10+'×'+n+'＝'+a*10*n+'；'+c+'＋'+a*10*n+'＝'+t*n+'。'];});
  add('promotion','two-shops',5,()=>{let p,n,cut,a,b;do{p=R(6,24)*10;n=R(3,6);cut=R(1,5)*5;a=p*n;b=(p-cut)*(n+1);}while(a===b||p<=cut);const yes=(a<b?'甲店，便宜 ':'乙店，便宜 ')+Math.abs(a-b)+' 元',other=(a<b?'乙店，便宜 ':'甲店，便宜 ')+Math.abs(a-b)+' 元';return ['同一種盒餐，甲店每盒 '+p+' 元，買 '+n+' 盒送 1 盒；乙店每盒 '+(p-cut)+' 元，沒有送。要拿到 '+(n+1)+' 盒，到哪一店買比較便宜？便宜多少元？',yes,[other,'乙店，便宜 '+cut+' 元','甲店，便宜 '+p+' 元','一樣便宜'],'甲店只要付 '+n+' 盒，'+p+'×'+n+'＝'+a+' 元；乙店付 '+(n+1)+' 盒，'+(p-cut)+'×'+(n+1)+'＝'+b+' 元。'];});
 }
 return B;
}
if(typeof module==='object'&&module.exports)module.exports={paper3ABank};else window.Paper3ABank=paper3ABank;
