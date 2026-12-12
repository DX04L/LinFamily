// Pedagogical gauge, with a 270° clockwise arc and an unused bottom quarter.
function grade3WeightDial(capacity,index){
 const count=capacity===1000?20:30,group=5,small=capacity/count;
 const cx=180,cy=148,point=(i,r)=>{const a=(-225+270*i/count)*Math.PI/180;return [(cx+r*Math.cos(a)).toFixed(2),(cy+r*Math.sin(a)).toFixed(2)];};
 const a=point(0,104),z=point(count,104);
 const lo=Math.floor(index/group)*group,hi=lo+group;
 const label='圓弧秤示意圖：指針在 '+lo*small+' 和 '+hi*small+' 公克兩個相鄰有數字的刻度之間；這兩個大刻度之間有 '+group+' 個相等的小間隔，從 '+lo*small+' 公克起，往較重方向數到第 '+(index-lo)+' 個小間隔的終點。';
 const ticks=Array.from({length:count+1},(_,i)=>{const big=i%group===0,x=point(i,104),y=point(i,big?90:96),p=point(i,127);return '<line class="grade3-weight-tick" x1="'+x[0]+'" y1="'+x[1]+'" x2="'+y[0]+'" y2="'+y[1]+'" stroke="currentColor" stroke-width="'+(big?2:1)+'"/>'+(big?'<text class="grade3-weight-value" x="'+p[0]+'" y="'+p[1]+'" text-anchor="middle" dominant-baseline="middle" font-size="13" fill="currentColor">'+i*small+'</text>':'');}).join('');
 const tip=point(index,89);
 const media='<svg viewBox="0 0 360 276" width="360" role="img" aria-label="'+label+'"><path d="M '+a.join(' ')+' A 104 104 0 1 1 '+z.join(' ')+'" stroke="currentColor" fill="none" stroke-width="2"/>'+ticks+'<line class="grade3-weight-needle" x1="180" y1="148" x2="'+tip[0]+'" y2="'+tip[1]+'" stroke="#bf5050" stroke-width="3" stroke-linecap="round"/><circle cx="180" cy="148" r="4" fill="#bf5050"/><text x="180" y="192" text-anchor="middle" font-size="16" fill="currentColor">'+capacity/1000+' 公斤秤</text><text x="180" y="216" text-anchor="middle" font-size="13" fill="currentColor">刻度單位：公克</text></svg>';
 return {value:index*small,label,media,small,lo:lo*small};
}
function midtermBank(unit,level){
 const R=(a,b)=>a+Math.floor(Math.random()*(b-a+1)),B=[];
 const add=(key,skill,build)=>B.push({key:'3b-'+unit+'-'+key+'-'+level,topic:skill,skill,level,build});
 const choice=(q,ans,wrong,ex,skill,media)=>({type:'choice',q,opts:[String(ans),...new Set(wrong.map(String).filter(x=>x!==String(ans)))],a:0,ex,hint1:ex,hint2:ex,diagnose:()=>ex,parentPatternId:'3b-u'+unit+'-'+skill,...(media?{media}:{})});
 const number=(q,ans,ex,skill)=>({type:'number',q,ans,fieldLabels:['答案'],ex,hint1:ex,hint2:ex,diagnose:()=>ex,parentPatternId:'3b-u'+unit+'-'+skill});
 const integer=(n,d)=>[Math.floor(n/d),n%d];
 if(unit===2){
  add('subtract-then-divide','apply',()=>{const groups=R(2,9),per=R(4,level<3?12:26),used=R(4,level<3?27:39),total=groups*per+used,q=number('美勞教室有 '+total+' 張色紙，先用掉 '+used+' 張，再把剩下的平均分給 '+groups+' 組。每組拿到幾張？',per,'先扣掉用掉的張數，再把剩下的平均分組。','apply');return {...q,parentPatternId:'3b-u2-subtract-then-divide',sourceStatus:'curriculum-supplement'};});

add('sum-then-divide','apply',()=>{let d=R(2,9),k=R(12,40),bonus=R(1,20),n=d*k-bonus;return number('原有 '+n+' 元，又收到 '+bonus+' 元，剛好買 '+d+' 本同價筆記本，每本多少元？',k,'先相加得到 '+(n+bonus)+' 元，再平均分成 '+d+' 份。','apply');});
 add('supply','apply',()=>{let d=R(2,8),k=R(12,45),delta=R(1,8),sup=k+delta;return number('有 '+d*k+' 人，每 '+d+' 人一組，每組需要一盒材料。準備 '+sup+' 盒，會多幾盒？',delta,'先除出組數 '+k+'，再用材料總數減組數。','apply')});
  const pair=()=>{let d=R(2,9),n=level===1?R(20,99):R(100,999);return [n,d,...integer(n,d)]};
  add('compute','compute',()=>{let [n,d,k,m]=pair();return choice(n+' ÷ '+d+' 的商和餘數？',k+' 餘 '+m,[k+1+' 餘 '+m,k+' 餘 '+(m+1),k-1+' 餘 '+m],d+' × '+k+' ＋ '+m+' ＝ '+n,'compute')});
  add('quotient','compute',()=>{let [n,d,k,m]=pair();return number(n+' ÷ '+d+'，商是多少？',k,'先求除數乘幾不超過被除數；商是 '+k+'。','compute')});
  add('zero','compute',()=>{let d=R(2,9),k=R(1,9)*100+R(1,9),n=d*k;if(n>999){k=R(1,Math.floor(999/d));n=d*k;}return number(n+' ÷ '+d+' ＝？（整除）',k,n+' ÷ '+d+' ＝ '+k,'compute')});
  add('remainder','verify',()=>{let [n,d,k,m]=pair();return number(n+' ÷ '+d+' 的餘數是多少？',m,'餘數＝'+n+'－'+d+'×'+k+'＝'+m,'verify')});
  add('verify','verify',()=>{let [n,d,k,m]=pair();return choice('商 '+k+'、餘數 '+m+'、除數 '+d+'，被除數是多少？',n,[n+1,k+d+m,k*m+d],d+'×'+k+'＋'+m+'＝'+n,'verify')});
  add('pack','apply',()=>{let [n,d,k,m]=pair();return number('有 '+n+' 顆球，每袋最多 '+d+' 顆，至少需幾袋才裝完？',k+(m>0?1:0),'整袋 '+k+' 袋，餘 '+m+' 顆；有餘數就多一袋。','apply')});
  add('maximum','apply',()=>{let [n,d,k,m]=pair();return number('有 '+n+' 元，每枝筆 '+d+' 元，最多能買幾枝？',k,'只能購買完整的一枝，取商 '+k+'。','apply')});
  add('estimate','estimate',()=>{let d=R(2,9),k=R(2,Math.floor(900/(d*10)))*10,n=d*k+R(-Math.floor(d*4),Math.floor(d*4));return choice(n+' ÷ '+d+' 的商最接近哪個數？',k,[k+10,k-10,k+20],'用接近的整十數估算，'+(d*k)+' ÷ '+d+' ＝ '+k,'estimate')});
 }
 if(unit===3){
add('repeat-count','cycle',()=>{let n=R(4,7),seq=[];for(let i=1;i<=n;i++)for(let j=0;j<i;j++)seq.push(i);let index=seq.length-R(1,n);return number(seq.map((v,i)=>i===index?'□':v).join('、')+'，空格是多少？（數字幾就出現幾次）',n,'每個數出現和自身相同的次數。','cycle');});
 add('growing-diff','sequence',()=>{let start=R(0,8),d=R(1,5),s=[start];for(let i=0;i<5;i++)s.push(s[i]+d+i);return number(s.slice(0,5).join('、')+'、□，空格是多少？（相鄰數的差每次增加1）',s[5],'相鄰數的差依次增加1。','sequence')});
  const syms=['●','▲','■','◆','★','○'];
  add('repeat','cycle',()=>{let len=level<=2?3:4,start=R(0,syms.length-1),seq=Array.from({length:len},(_,i)=>syms[(start+i)%syms.length]),n=R(len+1,len*4);return choice(seq.join(' ')+'　'+seq.join(' ')+'　…第 '+n+' 個圖案？',seq[(n-1)%len],syms.filter(x=>x!==seq[(n-1)%len]).slice(0,3),'每 '+len+' 個重複，從第1個數起。','cycle')});
  add('missing','cycle',()=>{let len=R(2,4),seq=syms.slice(0,len),n=R(1,len*3-1),s=Array.from({length:len*3},(_,i)=>i===n?'□':seq[i%len]);return choice('找出缺少的圖案：'+s.join(' '),seq[n%len],syms.filter(x=>x!==seq[n%len]).slice(0,3),'先圈出重複的一組，再補上空格。','cycle')});
  add('growth','sequence',()=>{let a=R(2,30),d=R(2,level+4),n=R(4,7);return number('第1項 '+a+'、第2項 '+(a+d)+'、第3項 '+(a+2*d)+'，第 '+n+' 項？',a+(n-1)*d,'每次增加 '+d+'，共增加 '+(n-1)+' 次。','sequence')});
  add('decrease','sequence',()=>{let a=R(70,100),d=R(2,8),n=R(4,7);return number(a+'、'+(a-d)+'、'+(a-2*d)+'、…第 '+n+' 項是多少？',a-(n-1)*d,'每次減少 '+d+'，第 '+n+' 項減 '+(n-1)+' 次。','sequence')});
  add('rule','rule',()=>{let a=R(5,20),d=R(2,9);return choice('數列 '+a+'、'+(a+d)+'、'+(a+2*d)+'、'+(a+3*d)+' 的規律？','每次加 '+d,['每次減 '+d,'每次加 '+(d+1),'每次乘 '+d],'相鄰兩項相差 '+d,'rule')});
  add('table','apply',()=>{let a=R(4,20),d=R(2,6),n=R(5,9);return number('禮堂第一排有 '+a+' 席，後面每一排比前一排多 '+d+' 席，第 '+n+' 排有幾席？',a+(n-1)*d,'第 '+n+' 排比第一排多 '+(n-1)+' 次 '+d+'。','apply')});
  add('shape','apply',()=>{let n=R(3,9);return number('用火柴棒排一列相連的正方形，第一個用4根，以後每多一個加3根。排 '+n+' 個需要幾根？',4+(n-1)*3,'第一個4根，之後每個只加3根。','apply')});
 }
 if(unit===4){
  for(const capacity of [1000,3000]){
   add('circle-dial-'+capacity,'measure',()=>{const group=R(0,capacity===1000?3:5),i=group*5+R(1,4),d=grade3WeightDial(capacity,i),q='看這個 '+capacity/1000+' 公斤圓弧秤，指針所指的重量是幾公克？';return {...number(q,d.value,'先看兩個相鄰的大刻度，求每小格是 '+d.small+' 公克；再從 '+d.lo+' 公克往前數小格。','measure'),media:d.media,examText:q+' '+d.label,parentPatternId:'3b-u4-circle-dial-'+capacity,sourceStatus:'curriculum-supplement'};});
  }

add('weight-two-boxes','calc',()=>{let a=R(1100,4500),d=R(100,950);return number('甲箱重 '+a+' 公克，乙箱比甲箱重 '+d+' 公克，兩箱共重多少公克？',2*a+d,'先求乙箱 '+(a+d)+' 公克，再加上甲箱。','calc');});
 add('tare','calc',()=>{let fruit=R(1200,7500),box=R(100,650),gross=fruit+box;return number('水果連盒重 '+Math.floor(gross/1000)+' 公斤 '+gross%1000+' 公克，空盒重 '+box+' 公克，水果淨重幾公克？',fruit,'總重扣掉空盒重量。','calc')});
  add('unit','unit',()=>{let x=[['一袋米','公斤'],['一顆雞蛋','公克'],['一本薄筆記本','公克'],['一個裝滿書的書包','公斤']][R(0,3)];return choice(x[0]+' 的重量，通常用哪個單位較方便？',x[1],['公斤','公克','公升','公分'].filter(v=>v!==x[1]),'公斤適合較重物品，公克適合較輕物品。','unit')});
  add('convert','convert',()=>{let k=R(1,9),g=R(1,999);return number(k+' 公斤 '+g+' 公克等於幾公克？',k*1000+g,'1 公斤＝1000 公克。','convert')});
  add('reverse','convert',()=>{let k=R(1,9),g=R(0,999);return choice(k*1000+g+' 公克＝？',k+' 公斤 '+g+' 公克',[k+1+' 公斤 '+g+' 公克',g+' 公斤 '+k+' 公克',k+' 公斤 '+(g+1)+' 公克'],'每 1000 公克換 1 公斤。','convert')});
  add('compare','compare',()=>{let a=R(1,5)*1000+R(0,999),b=a+R(-500,500);return choice(Math.floor(a/1000)+' 公斤 '+a%1000+' 公克 □ '+b+' 公克',a>b?'＞':a<b?'＜':'＝',['＞','＜','＝'],'先統一成公克：'+a+' 和 '+b+'。','compare')});
  add('sum','calc',()=>{let a=R(1,4)*1000+R(0,999),b=R(1,4)*1000+R(0,999);return number('兩袋米分別重 '+a+' 公克和 '+b+' 公克，合計幾公克？',a+b,'加法：'+a+'＋'+b+'＝'+(a+b),'calc')});
  add('diff','calc',()=>{let a=R(3,7)*1000+R(0,999),b=R(1,2)*1000+R(0,999);return number(Math.floor(a/1000)+' 公斤 '+a%1000+' 公克減去 '+Math.floor(b/1000)+' 公斤 '+b%1000+' 公克，剩幾公克？',a-b,'換成公克再相減：'+a+'－'+b+'＝'+(a-b),'calc')});
  add('equal','compare',()=>{let k=R(1,5);return choice('哪個重量等於 '+k+' 公斤？',k*1000+' 公克',[k*100+' 公克',k*1000+100+' 公克',k+' 公克'],'每公斤1000公克。','compare')});
  add('scale','measure',()=>{let step=R(0,1)?100:200,n=R(1,9),max=10*step,svg='<svg viewBox="0 0 240 80" width="240" role="img" aria-label="秤的刻度">'+Array.from({length:11},(_,i)=>'<path d="M'+(20+i*20)+' 20v20" stroke="currentColor"/>'+(i%5===0?'<text x="'+(20+i*20)+'" y="58" text-anchor="middle" font-size="11" fill="currentColor">'+i*step+'</text>':'')).join('')+'<path d="M20 40H220" stroke="currentColor"/><path d="M'+(20+n*20)+' 13l-5 -8h10z" fill="#c44"/><text x="120" y="75" fill="currentColor" text-anchor="middle">公克</text></svg>';return choice('秤的每小格 '+step+' 公克，指針指向第 '+n+' 小格（從0起算），重量是多少？',n*step+' 公克',[(n+1)*step+' 公克',(n-1)*step+' 公克',max+' 公克'],'每格 '+step+' 公克，乘 '+n+'。','measure',svg)});
 }
 return B;
}
const MIDTERM_UNITS={"2":{"id":32,"slug":"b-division","name":"二、除法","desc":["二位數除以一位數","三位數除以一位數、商和餘數","估算、驗算及生活應用"],"skills":{"compute":"直式除法","verify":"餘數與驗算","apply":"除法應用","estimate":"商的估算"},"concept":[["先分位值","由最高位開始除，依序處理百位、十位、個位。"],["商與餘數","餘數比除數小。"],["驗算","除數乘商，再加餘數，等於被除數。"],["生活應用","問最多買幾個取商；問全部裝完需要多少容器，有餘數則加一。"],["估算","找容易整除且接近被除數的數。"]]},"3":{"id":33,"slug":"b-pattern","name":"三、尋找規律","desc":["圖案重複規律","數字增減規律","圖形與生活情境"],"skills":{"cycle":"重複規律","sequence":"數列增減","rule":"描述規律","apply":"情境應用"},"concept":[["週期","找出最小重複單位。"],["數列","觀察相鄰數字如何增加或減少。"],["第幾項","從第一項開始數，避免多算一次。"],["生活規律","座位和圖形可依固定規律排列。"]]},"4":{"id":34,"slug":"b-weight","name":"四、公斤和公克","desc":["重量單位與秤","公斤公克換算及比較","重量加減與生活應用"],"skills":{"unit":"重量量感","measure":"秤的刻度","convert":"單位換算","compare":"重量比較","calc":"加減與應用"},"concept":[["公斤、公克","較重的物品用公斤，較輕的物品用公克。"],["認識秤","讀刻度前先確認單位與每小格代表重量。"],["換算","1公斤＝1000公克。"],["比較","先統一單位再比較。"],["加減","公克滿1000進1公斤，不足可借1公斤。"]]}};
if(typeof module==='object'&&module.exports)module.exports={midtermBank,MIDTERM_UNITS,grade3WeightDial};else{window.Midterm3BBank=midtermBank;const slug=location.pathname.split('/').filter(Boolean).filter(x=>x!=='index.html').pop();const entry=Object.entries(MIDTERM_UNITS).find(([n,u])=>u.slug===slug);if(entry){const [n,u]=entry;window.MATH_LESSON={...u,term:'3 下・研究試行',storeKey:'linfamily_learn_math_3b_u'+n+'_v1',bank:l=>midtermBank(+n,l)};}}