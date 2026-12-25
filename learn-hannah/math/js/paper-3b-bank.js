// Grade-3 lower-semester maths patterns found in school papers but missing from the unit banks.
// Used by the mock exam only. Each pattern has one level (1-5); numbers and contexts are original.
// Evidence and scope: ../3B-PAPER-REVIEW.md
function paper3BBank(unit){
 const R=(a,b)=>a+Math.floor(Math.random()*(b-a+1)),B=[],T=n=>String(n/10),F=(n,d)=>n===d?'1':n+'/'+d;
 const kg=g=>Math.floor(g/1000)+' 公斤 '+g%1000+' 公克',hm=t=>Math.floor(t/60)+' 時 '+t%60+' 分';
 const pick=(xs,n=xs.length)=>{const a=[...xs];for(let i=a.length-1;i>0;i--){const j=R(0,i);[a[i],a[j]]=[a[j],a[i]];}return a.slice(0,n);};
 const add=(family,key,level,build)=>B.push({key:'paper-3b-'+unit+'-'+key,parentPatternId:'3b-u'+unit+'-'+family,skill:family,level,build:()=>{
  const [q,answer,wrong,ex]=build(),yes=String(answer),no=[...new Set(wrong.map(String))].filter(x=>x!==yes).slice(0,3);
  return {type:'choice',q,opts:[yes,...no],a:0,ex};}});
 // Integer distractors: common slips first, then near misses; never negative or equal to the answer.
 const near=(ans,...slips)=>[...new Set([...slips,ans+1,ans-1,ans+2,ans+10])].filter(x=>Number.isInteger(x)&&x>0&&x!==ans);
 const near10=(ans,...slips)=>[...new Set([...slips,ans+1,ans-1,ans+10,ans+2])].filter(x=>x>0&&x!==ans).map(T);

 if(unit===1){
  const near1=(n,d,...slips)=>[...new Set([...slips,n+1,n-1,n+2,n-2])].filter(x=>x>0&&x<=d&&x!==n).map(x=>F(x,d));
  add('whole','equal-wholes',2,()=>{const [a,b]=pick([3,4,5,6,7,8,9],2);return ['安安和小華各有一條一樣長的巧克力棒。安安吃了 '+a+'/'+a+' 條，小華吃了 '+b+'/'+b+' 條。誰吃得比較多？','一樣多',['安安','小華','無法比較'],a+'/'+a+' 和 '+b+'/'+b+' 都等於 1，兩人都吃完一整條。'];});
  add('unknown','used-from-whole',2,()=>{const d=R(5,12),a=R(1,d-1);return ['一條 1 公尺長的緞帶，包裝禮物後剩下 '+a+'/'+d+' 公尺。用掉了幾公尺？',F(d-a,d),near1(d-a,d,a),'1 公尺是 '+d+'/'+d+' 公尺，'+d+'/'+d+' － '+a+'/'+d+' ＝ '+F(d-a,d)+'。'];});
  add('unknown','find-original',3,()=>{const d=R(8,15),a=R(1,3),b=R(1,3),c=R(1,d-a-b);return ['一瓶果汁，早上喝了 '+a+'/'+d+' 公升，下午喝了 '+b+'/'+d+' 公升，最後還剩 '+c+'/'+d+' 公升。原來有幾公升？',F(a+b+c,d),near1(a+b+c,d,a+b,b+c),'把喝掉的和剩下的加起來：'+a+'＋'+b+'＋'+c+'＝'+(a+b+c)+'，是 '+F(a+b+c,d)+' 公升。'];});
  add('two-step','both-ate',4,()=>{const d=R(10,18),a=R(1,Math.floor((d-3)/2)),b=R(1,Math.min(5,d-2*a));return ['一盒餅乾有 '+d+' 塊。弟弟吃了 '+a+'/'+d+' 盒，哥哥比弟弟多吃 '+b+' 塊。兩人一共吃了幾盒？',F(2*a+b,d),near1(2*a+b,d,a+b,2*a),'弟弟吃 '+a+' 塊，哥哥吃 '+(a+b)+' 塊，合起來 '+(2*a+b)+' 塊，是 '+F(2*a+b,d)+' 盒。'];});
  add('two-step','ribbon-left',5,()=>{const d=R(10,18),a=R(1,Math.floor((d-3)/2)),b=R(1,Math.min(4,d-2*a-1));return ['一條 1 公尺長的緞帶，做花用了 '+a+'/'+d+' 公尺，做卡片比做花多用 '+b+'/'+d+' 公尺。還剩幾公尺？',F(d-2*a-b,d),near1(d-2*a-b,d,d-a-b,2*a+b),'做卡片用了 '+(a+b)+'/'+d+'，一共用了 '+(2*a+b)+'/'+d+'；1 － '+(2*a+b)+'/'+d+' ＝ '+F(d-2*a-b,d)+'。'];});
 }
 if(unit===2){
  add('verify','largest-remainder',3,()=>{const d=R(3,9);return ['一個數除以 '+d+'，沒有整除。餘數最大可能是多少？',d-1,[d,d+1,1],'餘數一定比除數小，比 '+d+' 小的最大整數是 '+(d-1)+'。'];});
  add('leftover','last-bag',3,()=>{const d=R(4,9),k=R(10,30),m=R(1,d-1);return ['老師有 '+(d*k+m)+' 顆糖果，每 '+d+' 顆裝一袋，把糖果全部裝完。最後一袋有幾顆？',m,near(m,d,k,d-m),(d*k+m)+' ÷ '+d+' ＝ '+k+' 餘 '+m+'，裝滿 '+k+' 袋後剩下 '+m+' 顆，裝在最後一袋。'];});
  add('two-step','share-then-lose',3,()=>{const d=R(4,9),k=R(20,80),b=R(2,6);return ['學校把 '+d*k+' 支加油棒平均分給 '+d+' 個班。一班弄壞了 '+b+' 支，一班還有幾支可以用？',k-b,near(k-b,k,k+b,d*k-b),'每班分到 '+d*k+' ÷ '+d+' ＝ '+k+' 支，再減去弄壞的 '+b+' 支。'];});
  add('two-step','make-then-add',4,()=>{const d=R(6,9),k=R(15,45),b=R(3,9);return ['每 '+d+' 公分的緞帶可以做一個蝴蝶結。桌上已經有 '+b+' 個做好的，再把一條 '+d*k+' 公分的緞帶全部做完，一共有幾個蝴蝶結？',k+b,near(k+b,k,k-b,k+b+d),d*k+' ÷ '+d+' ＝ '+k+' 個，加上原有的 '+b+' 個。'];});
  add('two-step','rope-square',4,()=>{const s=R(15,60),m=R(3,19);return ['用一條 '+(4*s+m)+' 公尺的繩子圍成一個正方形，最後剩下 '+m+' 公尺。正方形的一邊是幾公尺？',s,near(s,4*s,s+m,2*s),'先扣掉剩下的 '+m+' 公尺，再把 '+4*s+' 公尺平分成 4 邊。'];});
  add('quotient-digits','two-digit-quotient',4,()=>{const d=R(3,9),b=R(0,9),c=R(0,9);return ['□'+b+c+' ÷ '+d+'，被除數是三位數，商是二位數。□ 裡最大可以填多少？',d-1,[d,d+1,1],'百位數字比除數小時，商才會是二位數。比 '+d+' 小的最大數字是 '+(d-1)+'。'];});
  add('unit-price','better-price',5,()=>{const a=R(3,5),b=R(6,8),p=R(12,25),up=R(0,1)?1:-1,q=p+up*R(1,3);return ['同一種鉛筆，甲店 '+a+' 枝賣 '+a*p+' 元，乙店 '+b+' 枝賣 '+b*q+' 元。哪一家店的鉛筆，每一枝比較便宜？',p<q?'甲店':'乙店',['甲店','乙店','一樣便宜'],'甲店每枝 '+a*p+' ÷ '+a+' ＝ '+p+' 元，乙店每枝 '+b*q+' ÷ '+b+' ＝ '+q+' 元。'];});
 }
 if(unit===3){
  add('cycle','colour-by-number',3,()=>{const c=pick(['黃','綠','藍','紅','白'],3),n=R(20,60);return ['老師照「'+c.join('、')+'」的順序，一直重複發背心。第 '+n+' 個小朋友拿到什麼顏色？',c[(n-1)%3],[...c,'橘'],'每 3 個重複一次，'+n+' ÷ 3 ＝ '+Math.floor(n/3)+' 餘 '+n%3+'，'+(n%3?'所以是一組裡的第 '+n%3+' 個。':'剛好整除，所以是一組裡的最後一個。')];});
  add('cycle','count-in-cycle',5,()=>{const s=pick(['□','△','○','☆']),n=R(14,38),i=R(0,3),ans=Math.floor(n/4)+(n%4>i?1:0);return ['圖形照「'+s.join('、')+'」的順序一直重複排。前 '+n+' 個圖形裡，「'+s[i]+'」有幾個？',ans,near(ans,Math.floor(n/4)),n+' ÷ 4 ＝ '+Math.floor(n/4)+' 餘 '+n%4+'。每一組有 1 個「'+s[i]+'」，剩下的 '+n%4+' 個裡'+(n%4>i?'還有 1 個':'沒有')+'，所以共有 '+ans+' 個。'];});
  add('square-numbers','square-picture',3,()=>{const n=R(5,9);return ['用小正方形排圖案：圖 1 有 1 個，圖 2 有 4 個，圖 3 有 9 個，圖 4 有 16 個。照這個規律，圖 '+n+' 有幾個？',n*n,near(n*n,4*n,n*n-n,(n+1)*(n+1)),'個數是 1×1、2×2、3×3、4×4……，圖 '+n+' 是 '+n+'×'+n+'。'];});
  add('joined-tables','seats-for-tables',3,()=>{const d=R(2,4),a=d+2,n=R(5,9);return ['1 張桌子坐 '+a+' 人，2 張桌子併起來坐 '+(a+d)+' 人，3 張併起來坐 '+(a+2*d)+' 人。照這個規律，'+n+' 張併起來坐幾人？',a+(n-1)*d,near(a+(n-1)*d,a*n,a+n*d),'每多 1 張桌子就多 '+d+' 人。從 1 張到 '+n+' 張多了 '+(n-1)+' 張，'+a+'＋'+(n-1)+'×'+d+'＝'+(a+(n-1)*d)+'。'];});
  add('joined-tables','tables-for-seats',5,()=>{const d=R(2,4),a=d+2,n=R(6,12);return ['1 張桌子坐 '+a+' 人，每多併 1 張桌子就多坐 '+d+' 人。要剛好坐 '+(a+(n-1)*d)+' 人，需要併幾張桌子？',n,near(n,n-1,n+1),'扣掉第 1 張的 '+a+' 人，還有 '+(n-1)*d+' 人，需要再加 '+(n-1)+' 張，所以一共 '+n+' 張。'];});
  add('number-grid','seat-number',4,()=>{const w=R(4,7),r=R(4,7),c=R(1,w),ans=(r-1)*w+c;return ['座號照順序排：第 1 排是 1 到 '+w+' 號，第 2 排是 '+(w+1)+' 到 '+2*w+' 號，後面照樣排下去。第 '+r+' 排的第 '+c+' 個是幾號？',ans,near(ans,r*w+c,(r-1)*w,r*c),'前 '+(r-1)+' 排有 '+(r-1)*w+' 人，再往後數 '+c+' 個，是 '+ans+' 號。'];});
 }
 if(unit===4){
  add('calc','fill-to-kg',2,()=>{const g=R(2,9)*100+R(0,1)*50,k=R(1,3);return ['媽媽要買剛好 '+k+' 公斤的水果，現在秤出來是 '+((k-1)*1000+g)+' 公克。還要再加幾公克？',1000-g,near(1000-g,g,1100-g,k*1000),k+' 公斤是 '+k*1000+' 公克，'+k*1000+' － '+((k-1)*1000+g)+' ＝ '+(1000-g)+'。'];});
  add('compare','heaviest-of-four',3,()=>{const k=R(2,8),t=R(2,9),x=[[k*1000+t*10,kg(k*1000+t*10)],[k*1000+t,k*1000+t+' 公克'],[k*1000+t*100,k*1000+t*100+' 公克'],[(k-1)*1000+990,kg((k-1)*1000+990)]],o=pick(x);return ['下面哪一個最重？'+o.map(v=>v[1]).join('、'),x[2][1],x.filter((_,i)=>i!==2).map(v=>v[1]),'都換成公克再比：'+o.map(v=>v[0]+' 公克').join('、')+'。'];});
  add('calc','cans-in-box',5,()=>{const n=R(3,6),w=R(3,9)*100+R(0,1)*50,b=R(2,6)*50;return [n+' 罐一樣重的奶粉，連箱子共重 '+kg(n*w+b)+'。空箱重 '+b+' 公克，每罐奶粉重幾公克？',w,near(w,w+b,n*w,w+50,w-50),'先扣掉箱子：'+(n*w+b)+' － '+b+' ＝ '+n*w+' 公克，再除以 '+n+' 罐。'];});
  add('calc','half-water',5,()=>{const h=R(4,9)*100,b=R(3,9)*50;return ['一瓶裝滿水的水壺重 '+(b+2*h)+' 公克，喝掉一半的水以後重 '+(b+h)+' 公克。空水壺重幾公克？',b,near(b,h,b+h,2*h,b+50),'喝掉的一半水重 '+(b+2*h)+' － '+(b+h)+' ＝ '+h+' 公克；再扣掉另一半的水，'+(b+h)+' － '+h+' ＝ '+b+'。'];});
 }
 if(unit===5){
  add('place','compose-over-ten',3,()=>{const a=R(3,40),b=R(11,29);return [a+' 個 1 和 '+b+' 個 0.1 合起來是多少？',T(a*10+b),near10(a*10+b,a*10+b%10,(a+b)*10,a*10+b+10),b+' 個 0.1 是 '+T(b)+'，'+a+' ＋ '+T(b)+' ＝ '+T(a*10+b)+'。'];});
  add('compare','largest-composed',4,()=>{const a=R(3,7),v=[[a*10+4,a+' 個 1 和 4 個 0.1'],[(a-2)*10+27,(a-2)+' 個 1 和 27 個 0.1'],[a*10+1,(a*10+1)+' 個 0.1'],[(a-1)*10+15,(a-1)+' 個 1 和 15 個 0.1']],o=pick(v);return ['下面哪一個數最大？'+o.map(x=>x[1]).join('、'),v[1][1],v.filter((_,i)=>i!==1).map(x=>x[1]),'先寫成小數再比：'+o.map(x=>x[1]+'是 '+T(x[0])).join('，')+'。'];});
  add('convert','grow-mixed-units',3,()=>{const a=R(41,95),b=R(11,39);return ['綠豆苗原來高 '+T(a)+' 公分，又長高了 '+Math.floor(b/10)+' 公分 '+b%10+' 毫米。現在高幾公分？',T(a+b),near10(a+b,a+Math.floor(b/10)*10,a+b%10,a+b+10),Math.floor(b/10)+' 公分 '+b%10+' 毫米是 '+T(b)+' 公分，'+T(a)+' ＋ '+T(b)+' ＝ '+T(a+b)+'。'];});
  add('calc','lighter-then-total',4,()=>{const a=R(251,399),b=R(12,78);return ['姐姐重 '+T(a)+' 公斤，弟弟比姐姐輕 '+T(b)+' 公斤。兩人一共重幾公斤？',T(2*a-b),near10(2*a-b,a+b,2*a+b,a-b),'弟弟重 '+T(a)+' － '+T(b)+' ＝ '+T(a-b)+' 公斤，再加上姐姐的 '+T(a)+' 公斤。'];});
  add('compare','tenths-between',5,()=>{const a=R(12,80),n=R(3,8);return ['小數點後只有一位的數裡，比 '+T(a)+' 大、又比 '+T(a+n+1)+' 小的有幾個？（整數也算，例如 3 就是 3.0）',n,near(n,n+1,n+2),'從 '+T(a+1)+' 開始，每次加 0.1，數到 '+T(a+n)+'，共 '+n+' 個。'];});
 }
 if(unit===6){
  add('parts','how-many-diameters',1,()=>['一個圓可以畫出幾條直徑？','無限多條',['1 條','2 條','10 條'],'只要通過圓心、兩端都在圓周上就是直徑，所以有無限多條。']);
  add('parts','fold-to-centre',1,()=>['把一張圓形紙對摺兩次，打開後兩條摺線相交的點是什麼？','圓心',['圓周','直徑','半徑'],'每條摺線都通過圓心，所以相交的點是圓心。']);
  add('compare','largest-circle',3,()=>{const r=R(5,9),v=[[2*r+2,'半徑 '+(r+1)+' 公分'],[2*r+1,'直徑 '+(2*r+1)+' 公分'],[2*r-2,'半徑 '+(r-1)+' 公分'],[2*r-1,'直徑 '+(2*r-1)+' 公分']],o=pick(v);return ['下面哪一個圓最大？'+o.map(x=>x[1]).join('、'),v[0][1],v.slice(1).map(x=>x[1]),'都換成直徑再比：'+o.map(x=>x[1]+'的圓，直徑 '+x[0]+' 公分').join('；')+'。'];});
  add('arranged-circles','centre-distance',4,()=>{const r=R(3,12);return ['兩個一樣大的圓緊緊靠在一起，只碰到一個點。圓的半徑是 '+r+' 公分，兩個圓心相距幾公分？',2*r,near(2*r,r,4*r,3*r),'從一個圓心到相碰的點是一個半徑，再到另一個圓心又是一個半徑，共 '+2*r+' 公分。'];});
  add('arranged-circles','rectangle-around',5,()=>{const d=R(3,15);return ['長方形裡剛好排進兩個一樣大的圓，兩圓左右相碰，也碰到長方形的四邊。圓的直徑是 '+d+' 公分，長方形的周長是幾公分？',6*d,near(6*d,3*d,4*d,8*d),'長是 '+2*d+' 公分，寬是 '+d+' 公分，周長是（'+2*d+'＋'+d+'）×2＝'+6*d+'。'];});
  add('compare','diameter-times-radius',5,()=>{const r=R(1,4),k=R(2,5),big=r*k;return ['大圓的半徑是 '+big+' 公分，小圓的直徑是 '+2*r+' 公分。大圓的直徑是小圓半徑的幾倍？',2*k+' 倍',[k+' 倍',4*k+' 倍',2*k+1+' 倍'],'大圓直徑 '+2*big+' 公分，小圓半徑 '+r+' 公分，'+2*big+' ÷ '+r+' ＝ '+2*k+'。'];});
 }
 if(unit===7){
  add('inverse','use-known-product',2,()=>{const a=R(12,29),b=R(31,49);return ['已知 '+a+' × '+b+' ＝ '+a*b+'。不用再計算，'+a*b+' ÷ '+b+' 是多少？',a,near(a,b,a+b),'乘和除互相對應，'+a+' × '+b+' ＝ '+a*b+'，所以 '+a*b+' ÷ '+b+' ＝ '+a+'。'];});
  add('two-step','rearrange-rows',4,()=>{const a=R(3,9);let b,c,n;do{b=R(3,9);c=R(12,24);n=b*c;}while(n%a||a===b);return ['同學每 '+b+' 人排一行，剛好排成 '+c+' 行。如果改成每 '+a+' 人排一行，可以排成幾行？',n/a,near(n/a,c,c+a,c+b),'人數不變，共有 '+b+' × '+c+' ＝ '+n+' 人，'+n+' ÷ '+a+' ＝ '+n/a+'。'];});
  add('two-step','price-then-change',5,()=>{const a=R(3,6),b=R(7,9),p=R(4,9)*10+R(0,1)*5,pay=Math.ceil((b*p+1)/100)*100;return ['買 '+a+' 個一樣的陀螺要 '+a*p+' 元。小杉帶 '+pay+' 元，買 '+b+' 個，還剩幾元？',pay-b*p,near(pay-b*p,b*p,p,pay-a*p,pay-b*p+10),'一個 '+a*p+' ÷ '+a+' ＝ '+p+' 元，'+b+' 個 '+b*p+' 元，'+pay+' － '+b*p+' ＝ '+(pay-b*p)+'。'];});
  add('unknown','times-and-more',5,()=>{const x=R(8,12),a=R(5,8),b=R(1,6);return ['奶奶今年 '+(x*a+b)+' 歲，剛好是小明年齡的 '+a+' 倍再多 '+b+' 歲。小明今年幾歲？',x,near(x,x+b,x+1,x-1),'先扣掉多出的 '+b+' 歲，'+x*a+' ÷ '+a+' ＝ '+x+'。'];});
  add('unknown','wrong-operation',5,()=>{const a=R(2,5),q=R(11,30);return ['小華把「某數 × '+a+'」看成「某數 ÷ '+a+'」，算出來是 '+q+'。正確的答案是多少？',q*a*a,near(q*a*a,q*a,q,q*a+a),'某數是 '+q+' × '+a+' ＝ '+q*a+'，正確答案是 '+q*a+' × '+a+' ＝ '+q*a*a+'。'];});
 }
 if(unit===8){
  add('clock','afternoon-to-24',2,()=>{const h=R(1,10),m=R(1,59);return ['「下午 '+h+' 時 '+m+' 分」用 24 時制表示是什麼時刻？',h+12+' 時 '+m+' 分',[h+10+' 時 '+m+' 分',h+' 時 '+m+' 分',h+11+' 時 '+m+' 分'],'下午的時刻，時數加 12，分數不變。'];});
  add('unit-sense','sensible-duration',1,()=>{const x=[['喝一口水','大約 4 秒','大約 4 小時','大約 4 日','大約 40 分'],['正確洗手','大約 40 秒','大約 40 小時','大約 40 日','大約 4 小時'],['跑完 100 公尺','大約 20 秒','大約 20 小時','大約 20 日','大約 2 小時'],['吃一頓午餐','大約 30 分','大約 30 秒','大約 30 小時','大約 30 日']][R(0,3)];return ['下面哪一個是「'+x[0]+'」最合理的時間？',x[1],x.slice(2),'想一想實際做這件事的感覺，'+x[1]+'最合理。'];});
  add('compare-duration','which-is-shorter',3,()=>{const h=R(2,5),m=R(5,50),d=(R(0,1)?1:-1)*R(5,40),t=h*60+m+d;return ['搭火車要 '+t+' 分鐘，搭客運要 '+h+' 小時 '+m+' 分鐘。哪一種比較快？快幾分鐘？',(d<0?'火車':'客運')+'，快 '+Math.abs(d)+' 分鐘',[(d<0?'客運':'火車')+'，快 '+Math.abs(d)+' 分鐘',(d<0?'火車':'客運')+'，快 '+(Math.abs(d)+10)+' 分鐘',(d<0?'客運':'火車')+'，快 '+(Math.abs(d)+10)+' 分鐘'],h+' 小時 '+m+' 分是 '+(h*60+m)+' 分鐘，和 '+t+' 分鐘相差 '+Math.abs(d)+' 分鐘。'];});
  add('compare-duration','faster-runner',3,()=>{const m=R(3,5),s=R(10,45),d=R(-1,1)*R(3,9),t=m*60+s+d;return ['跑 800 公尺，大明用了 '+m+' 分 '+s+' 秒，小美用了 '+t+' 秒。誰跑得比較快？',d<0?'小美':d>0?'大明':'一樣快',['大明','小美','一樣快'],m+' 分 '+s+' 秒是 '+(m*60+s)+' 秒，時間比較短的人跑得比較快。'];});
  add('calc','subtract-with-borrow',3,()=>{const h=R(5,9),m=R(5,25),g=R(1,3),n=R(m+5,55),t=h*60+m-g*60-n;return [h+' 時 '+m+' 分 － '+g+' 時 '+n+' 分 ＝？',hm(t),[hm(t+60),(h-g)+' 時 '+(n-m)+' 分',hm(t+40)],m+' 分不夠減 '+n+' 分，先把 1 時換成 60 分，再相減。'];});
  add('elapsed','across-noon',4,()=>{const a=R(9,11)*60+R(5,55),b=R(13,16)*60+R(0,55),t=b-a,s=v=>hm(v>=780?v-720:v);return ['活動從上午 '+s(a)+' 開始，下午 '+s(b)+' 結束。一共進行多久？',Math.floor(t/60)+' 小時 '+t%60+' 分',[Math.floor(t/60)+1+' 小時 '+t%60+' 分',Math.floor(t/60)-1+' 小時 '+t%60+' 分',Math.floor(t/60)+' 小時 '+(t%60+5)+' 分'],'換成 24 時制，下午 '+s(b)+' 是 '+hm(b)+'，再用結束時刻減開始時刻。'];});
  add('elapsed','across-midnight',5,()=>{const a=R(8,10)*60+R(5,55),b=R(5,7)*60+R(0,55),t=720-a+b;return ['姐姐晚上 '+hm(a)+' 睡覺，隔天早上 '+hm(b)+' 起床。她睡了多久？',Math.floor(t/60)+' 小時 '+t%60+' 分',[Math.floor(t/60)+1+' 小時 '+t%60+' 分',Math.floor(t/60)-1+' 小時 '+t%60+' 分',Math.floor(t/60)+' 小時 '+(t%60+5)+' 分'],'先算到半夜 12 時是 '+hm(720-a).replace('時','小時')+'，再加上隔天的 '+hm(b).replace('時','小時')+'。'];});
 }
 if(unit===9){
  add('read','months-over',3,()=>{const L=R(50,80)*100,n=R(1,4),v=pick(Array.from({length:6},(_,i)=>i<n?L+R(1,19)*50:L-R(1,19)*50));return ['美術館每月參觀人次：'+v.map((x,i)=>(i+1)+' 月 '+x).join('、')+'。超過 '+L+' 人次的有幾個月？',n,near(n,6-n),'一個月一個月和 '+L+' 比，超過的有 '+n+' 個月。'];});
  add('compare-tables','most-improved',4,()=>{const names=['國語','數學','社會','自然'],g=pick([2,4,7,-3]),a=names.map(()=>R(75,90)),b=a.map((x,i)=>x+g[i]),i=g.indexOf(7),f=v=>names.map((n,j)=>n+' '+v[j]+' 分').join('、');return ['期中考：'+f(a)+'。期末考：'+f(b)+'。哪一科進步最多？',names[i],names.filter((_,j)=>j!==i),'每一科用期末減期中，'+names[i]+'進步 7 分，最多。'];});
  add('choose-from-list','affordable-drinks',4,()=>{const cake=R(35,45),left=R(36,44),d=[['紅茶',left-R(2,8)],['果汁',left+R(3,12)],['奶茶',left-R(0,1)]];return ['價目表：蛋糕 '+cake+' 元、'+d.map(x=>x[0]+' '+x[1]+' 元').join('、')+'。媽媽帶 '+(cake+left)+' 元，先買 1 份蛋糕，剩下的錢可以買哪些飲料？（只買 1 杯）','紅茶或奶茶',['紅茶或果汁','只有紅茶','三種都可以'],'剩下 '+(cake+left)+' － '+cake+' ＝ '+left+' 元，不超過 '+left+' 元的飲料是紅茶和奶茶。'];});
  add('rule-table','ticket-rules',5,()=>{const p=R(15,25)*10,h=R(8,12)*10,old=R(65,80),young=R(3,5),mid=R(35,62),s=R(1,3);return ['門票：一般 '+p+' 元；65 歲以上和學生 '+h+' 元；未滿 6 歲免費。'+old+' 歲的爺爺、'+mid+' 歲的媽媽、'+s+' 個國小學生和 '+young+' 歲的妹妹一起去，一共要付幾元？',p+h*(1+s),near(p+h*(1+s),p+h*(2+s),2*p+h*s,h*(2+s),p+h*s),'爺爺 '+h+' 元，媽媽 '+p+' 元，學生 '+s+' 人共 '+h*s+' 元，妹妹免費，合計 '+(p+h*(1+s))+' 元。'];});
 }
 return B;
}
if(typeof module==='object'&&module.exports)module.exports={paper3BBank};else window.Paper3BBank=paper3BBank;
