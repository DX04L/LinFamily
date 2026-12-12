function grade3TimeDial(h,m,s){
 const seconds=Number.isInteger(s),cx=150,cy=136,point=(i,r)=>{const a=i*Math.PI/30;return [(cx+r*Math.sin(a)).toFixed(2),(cy-r*Math.cos(a)).toFixed(2)];};
 const numbers=Array.from({length:12},(_,i)=>{const [x,y]=point(i*5,79);return '<text class="grade3-clock-number" x="'+x+'" y="'+y+'" text-anchor="middle" dominant-baseline="middle" font-size="15" fill="currentColor">'+(i||12)+'</text>';}).join('');
 const ticks=Array.from({length:60},(_,i)=>{const [x,y]=point(i,110),[z,w]=point(i,i%5===0?100:105);return '<line class="grade3-clock-tick" x1="'+x+'" y1="'+y+'" x2="'+z+'" y2="'+w+'" stroke="currentColor" stroke-width="'+(i%5===0?2:1)+'"/>';}).join('');
 const hand=(cls,idx,r,w,col)=>{const [x,y]=point(idx,r);return '<line class="'+cls+'" x1="150" y1="136" x2="'+x+'" y2="'+y+'" stroke="'+col+'" stroke-width="'+w+'" stroke-linecap="round"/>';};
 let desc,needles;
 if(seconds){
  const big=Math.floor(s/5),small=s%5,[x,y]=point(s,97);
  desc='只有一支帶小圓環的秒針。從最上方起順時針數 '+big+' 個大間隔，再往前 '+small+' 個小間隔。每個大間隔含 5 個小間隔，每小間隔是 1 秒。';
  needles=hand('grade3-second-hand',s,97,2,'#bf5050')+'<circle cx="'+x+'" cy="'+y+'" r="3" fill="none" stroke="#bf5050" stroke-width="2"/>';
 }else{
  const step=Math.floor(m/5),left=m%5;
  desc='短針'+(m===0?'正對數字 '+h:'在數字 '+h+' 到 '+(h+1)+' 之間')+'。長針從最上方起順時針數 '+step+' 個大間隔，再往前 '+left+' 個小間隔；每個大間隔含 5 個小間隔，每小間隔是 1 分。';
  needles=hand('grade3-hour-hand',(h%12)*5+m/12,50,6,'currentColor')+hand('grade3-minute-hand',m,96,3,'currentColor');
 }
 const media='<svg viewBox="0 0 300 280" width="300" role="img" aria-label="'+desc+'"><circle cx="150" cy="136" r="114" stroke="currentColor" stroke-width="2" fill="none"/>'+ticks+numbers+needles+'<circle cx="150" cy="136" r="4" fill="currentColor"/><text x="150" y="273" text-anchor="middle" font-size="14" fill="currentColor">'+(seconds?'小圓環標出秒針尖端':'粗短是時針，細長是分針')+'</text></svg>';
 return {desc,media};
}
function finalBank(unit,level){
 const R=(a,b)=>a+Math.floor(Math.random()*(b-a+1)),B=[],N=(x)=>String(x/10),add=(k,s,build)=>B.push({key:'3b-'+unit+'-'+k+'-'+level,topic:s,skill:s,level,build});
 // Internal only: labels are authored constants and row cells are generated counts or times.
 const cell='border:1px solid currentColor;padding:.22em .38em;text-align:center';
 const table=(caption,headers,rows)=>'<table style="width:100%;max-width:24rem;margin:.35em auto;border-collapse:collapse"><caption>'+caption+'</caption><thead><tr>'+headers.map(v=>'<th scope="col" style="'+cell+'">'+v+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([key,...cells])=>'<tr><th scope="row" style="'+cell+'">'+key+'</th>'+cells.map(v=>'<td style="'+cell+'">'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
 const evidence=(media,family,s)=>({parentPatternId:family||'3b-u'+unit+'-'+s,...(media?{media}:{}),...(family?{sourceStatus:['3b-u6-compass-fixed-center','3b-u9-cross-table-row-total','3b-u9-make-frequency-table'].includes(family)?'curriculum-supplement':'source-form-derived'}:{})});
 const choice=(q,a,no,ex,s,media,family)=>({type:'choice',q,opts:[String(a),...new Set(no.map(String).filter(x=>x!==String(a)))],a:0,ex,hint1:ex,hint2:ex,diagnose:()=>ex,...evidence(media,family,s)});
 const number=(q,ans,ex,s,media,family)=>({type:'number',q,ans,fieldLabels:['答案'],ex,hint1:ex,hint2:ex,diagnose:()=>ex,...evidence(media,family,s)});
 if(unit===5){
 add('discrete-tenths-difference','calc',()=>{let a=R(1,4),b=R(a+1,10-a),c=10-a-b;return number('一盒有10顆糖果，其中草莓口味 '+a+' 顆、葡萄口味 '+b+' 顆，其餘 '+c+' 顆是橘子口味。葡萄口味比草莓口味多幾盒？（用小數表示）',(b-a)/10,'一顆是0.1盒，先求相差的顆數再換成小數。','calc')});
 add('plus','calc',()=>{let a=R(11,150),b=R(1,90);return number(N(a)+' ＋ '+N(b)+' ＝？',(a+b)/10,'小數點對齊，逐位相加。','calc')});
 add('minus','calc',()=>{let a=R(20,250),b=R(1,a-1);return number(N(a)+' － '+N(b)+' ＝？',(a-b)/10,'小數點對齊，必要時借位。','calc')});
 add('length','convert',()=>{let a=R(1,90),b=R(1,9);return number(a+' 公分 '+b+' 毫米＝幾公分？',a+b/10,'1毫米＝0.1公分。','convert')});
 add('tenths','read',()=>{let n=R(1,level===1?9:99);return choice(n+' 個 0.1 合起來是多少？',N(n),[n,N(n+1),N(n+10)],'每10個0.1是1。','read')});
 add('fraction','read',()=>{let n=R(1,9);return choice(n+'/10 用小數表示？',N(n),[n,N(10+n),N(10-n)],'十分之'+n+'是'+N(n),'read')});
 add('place','place',()=>{let a=R(1,20),b=R(0,9);return number(N(a*10+b)+' 的十分位數字是多少？',b,'小數點右邊第一位是十分位。','place')});
 add('compose','place',()=>{let a=R(1,20),b=R(1,level<3?9:29);return choice(a+' 個1和 '+b+' 個0.1，合起來是多少？',N(a*10+b),[N(a+b),N(a*10+b+10),N(a*10+b+1)],'先換算成十分之一再合併。','place')});
 add('compare','compare',()=>{let a=R(1,99),b=R(1,99);return choice(N(a)+' □ '+N(b),a>b?'＞':a<b?'＜':'＝',['＞','＜','＝'],'先比整數位，再比十分位。','compare')});
 add('order','compare',()=>{let a=R(1,80),b=a+R(1,9),c=b+R(1,9);return choice('把 '+[N(b),N(c),N(a)].join('、')+' 由小到大排列。',[N(a),N(b),N(c)].join('、'),[[N(c),N(b),N(a)].join('、'),[N(b),N(a),N(c)].join('、')],'先比較整數，再比較十分位。','compare')});
 }
 if(unit===6){
 add('compass-transfer','compass',()=>{let span=R(2,level<3?5:8),steps=R(2,level<3?3:5);return number('先在紙上畫一直線，再用圓規每次跨 '+span+' 公分，依序沿線向同一方向移動 '+steps+' 次。從起點到最後一個記號相距幾公分？',span*steps,'一個跨度是一段；起點不算一段，總長是每段長乘以段數。','compass',null,'3b-u6-compass-transfer');});
 add('compass-fixed-center','compass',()=>{let radius=R(2,6);return choice('在紙上畫直徑 '+(2*radius)+' 公分的圓。哪一個用法正確？','兩腳張開 '+radius+' 公分，尖腳固定在圓心',[ '兩腳張開 '+2*radius+' 公分，尖腳固定在圓心','兩腳張開 '+radius+' 公分，兩腳都沿圓周移動','兩腳距離任意，只要轉完一圈' ],'直徑是半徑的兩倍。兩腳張開半徑長，尖端固定在圓心，鉛筆腳繞一圈。','compass',null,'3b-u6-compass-fixed-center');});
 add('inscribed-circle','parts',()=>{let r=R(2,15);return number('在邊長 '+(2*r)+' 公分的正方形紙上，以正方形中心為圓心畫最大的圓，半徑是多少公分？',r,'最大的圓直徑等於正方形邊長，半徑是直徑的一半。','parts')});
 add('radius','parts',()=>{let r=R(1,15);return number('圓的半徑 '+r+' 公分，直徑是幾公分？',2*r,'直徑＝半徑×2。','parts')});
 add('diameter','parts',()=>{let r=R(1,15);return number('圓的直徑 '+2*r+' 公分，半徑是幾公分？',r,'半徑＝直徑÷2。','parts')});
 add('center','parts',()=>choice('圓心到圓周的線段叫什麼？','半徑',['直徑','圓周','圓心'],'一端在圓心、另一端在圓周。','parts'));
 add('compass','compass',()=>{let r=R(2,12);return number('要畫半徑 '+r+' 公分的圓，圓規兩腳應張開幾公分？',r,'兩腳間距就是半徑。','compass')});
 add('compare','compare',()=>{let r=R(2,8),d=2*r+R(-2,3);return choice('甲圓半徑 '+r+' 公分，乙圓直徑 '+d+' 公分，比較兩圓大小。',2*r>d?'甲':2*r<d?'乙':'一樣大',['甲','乙','一樣大'],'甲直徑是 '+2*r+' 公分，再與乙比較。','compare')});
 add('property','parts',()=>choice('同一個圓的所有半徑長度如何？','相同',['都不同','只有水平線相同'],'同一圓的半徑等長。','parts'));
 }
 if(unit===7){
 add('factor','factor',()=>{let a=R(2,9),b=R(2,level<3?12:99);return number(a+' × □ ＝ '+a*b,b,'用積除以已知的乘數。','factor')});
 add('dividend','divide',()=>{let a=R(2,9),b=R(2,99);return number('□ ÷ '+a+' ＝ '+b+'（整除）',a*b,'被除數＝商×除數。','divide')});
 add('divisor','divide',()=>{let a=R(2,9),b=R(2,99);return number(a*b+' ÷ □ ＝ '+b+'（整除）',a,'被除數÷商＝除數。','divide')});
 add('inverse','inverse',()=>{let a=R(2,9),b=R(10,99);return choice('已知 '+a+' × '+b+' ＝ '+a*b+'，哪個算式正確？',a*b+' ÷ '+a+' ＝ '+b,[a*b+' ÷ '+a+' ＝ '+a,a+' ÷ '+a*b+' ＝ '+b,a*b+' × '+a+' ＝ '+b],'乘除互逆。','inverse')});
 add('share','apply',()=>{let a=R(2,9),b=R(10,99);return number('有 '+a*b+' 本書平均分給 '+a+' 班，每班幾本？',b,'總數除以班數。','apply')});
 add('group','apply',()=>{let a=R(2,9),b=R(10,99);return number('有 '+a*b+' 張貼紙，每袋放 '+a+' 張，可以裝滿幾袋？',b,'總數除以每袋數量。','apply')});
 }
 if(unit===8){
 add('analog-clock-read','clock',()=>{const h=R(1,11),m=level<3?5*R(0,11):R(0,59),d=grade3TimeDial(h,m),morning=R(0,1)===1,time=(a,b)=>String(a).padStart(2,'0')+':'+String(b).padStart(2,'0'),hour=h+(morning?0:12),q='這是'+(morning?'上午':'下午')+'的鐘面。用 24 時制表示，現在是幾時幾分？';return {...choice(q,time(hour,m),[time(hour,m===59?0:m+1),time(morning?hour+12:hour-12,m),time(morning?hour+1:(hour===23?22:hour+1),m)],'短針看小時，長針從最上方順時針數，每小格一分；若是下午，這個時刻要把小時加 12。','clock',d.media,'3b-u8-analog-clock-read'),examText:q+' '+d.desc,sourceStatus:'curriculum-supplement'};});
 add('stopwatch-seconds-read','convert',()=>{const s=level<3?5*R(1,11):R(1,59),d=grade3TimeDial(0,0,s),q='碼錶上帶小圓環的秒針已經走了幾秒？（不到一圈）';return {...number(q,s,'沿順時針數：每大格 5 秒，每小格 1 秒。','convert',d.media,'3b-u8-stopwatch-seconds-read'),examText:q+' '+d.desc,sourceStatus:'curriculum-supplement'};});

 add('timetable-fastest-trip','elapsed',()=>{let gate=R(7,10)*60+R(5,38),f=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0'),a=R(2,5),b=a+R(14,19),p=R(20,24),s=R(10,13),ordered=['甲','乙','丙'],shift=R(0,2),fastFirst=R(0,1)===1,fast=ordered[(shift+(fastFirst?1:2))%3],slow=ordered[(shift+(fastFirst?2:1))%3],missed=ordered[shift],fastLeave=fastFirst?a:b,slowLeave=fastFirst?b:a,rows=[[missed,f(gate-5),f(gate+3)],[slow,f(gate+slowLeave),f(gate+slowLeave+p)],[fast,f(gate+fastLeave),f(gate+fastLeave+s)]].sort((x,y)=>x[1].localeCompare(y[1]));return choice('你 '+f(gate)+' 才到站，只能搭在這個時間或之後出發的車。哪一班「從發車到抵達」所花的時間最短？'+rows.map(([n,d,t])=>n+' '+d+' 出發、'+t+' 抵達').join('；')+'。',fast,[missed,slow],missed+'已出發；'+slow+'搭 '+p+' 分鐘，'+fast+'搭 '+s+' 分鐘。最早抵達不一定代表搭車時間最短。','elapsed',table('校園接駁車時刻表',['班次','出發','抵達'],rows),'3b-u8-timetable-fastest-trip');});
 add('start-time','elapsed',()=>{let h=R(10,19),m=R(0,59),d=R(65,115),z=h*60+m-d,f=x=>Math.floor(x/60)+' 時 '+x%60+' 分';return choice('用24時制表示，活動在 '+f(h*60+m)+' 結束，共進行 '+d+' 分鐘，何時開始？',f(z),[f(z+60),f(z-1),f(z+1)],'結束時刻減去活動時間，得到開始時刻。','elapsed')});
 add('day','clock',()=>{let h=R(1,11);return number('下午 '+h+' 時，用24時制表示是幾時？',h+12,'下午1至11時加12。','clock')});
 add('convert','convert',()=>{let h=R(1,6),m=R(0,59);return number(h+' 小時 '+m+' 分＝幾分？',60*h+m,'1小時＝60分。','convert')});
 add('seconds','convert',()=>{let m=R(1,9),s=R(0,59);return number(m+' 分 '+s+' 秒＝幾秒？',60*m+s,'1分＝60秒。','convert')});
 add('elapsed','elapsed',()=>{let h=R(7,17),m=R(0,59),d=R(15,120),z=h*60+m+d;return number('活動從 '+h+' 時 '+m+' 分到 '+Math.floor(z/60)+' 時 '+z%60+' 分，經過幾分？',d,'結束時刻減開始時刻。','elapsed')});
 add('end','elapsed',()=>{let h=R(7,17),m=R(0,59),d=R(15,120),z=h*60+m+d,f=x=>Math.floor(x/60)+' 時 '+x%60+' 分';return choice('現在 '+f(h*60+m)+'，再過 '+d+' 分是何時？',f(z),[f(z+60),f(z-1),f(z+1)],'分鐘滿60要進1小時。','elapsed')});
 add('midnight','clock',()=>choice('一天共有多少小時？','24',['12','60','100'],'一天24小時。','clock'));
 }
 if(unit===9){
 add('cross-table-row-total','table',()=>{let a=R(5,16),b=R(4,15),c=R(3,18),d=R(8,18),rows=[['甲班',a,'□',a+b],['乙班',c,d,c+d]];return number('借書統計：甲班借故事書 '+a+' 本、科普書 □ 本，合計 '+(a+b)+' 本；乙班借故事書 '+c+' 本、科普書 '+d+' 本，合計 '+(c+d)+' 本。甲班借的科普書是幾本？',b,'先找甲班這一列，用合計減故事書本數。','table',table('本週借書本數',['班級','故事書','科普書','合計'],rows),'3b-u9-cross-table-row-total');});
 add('make-frequency-table','table',()=>{let n=level<3?8:12,names=['跑步','跳繩','踢球'];const i=R(0,2),codes=Array.from({length:n},(_,k)=>k<3?k:R(0,2));for(let j=n-1;j>0;j--){let k=R(0,j);[codes[j],codes[k]]=[codes[k],codes[j]];}const rows=names.map(x=>[x,'□']);return number('每人只選一項，依序記錄：'+codes.map(k=>names[k]).join('、')+'。先把記錄填進人數表，「'+names[i]+'」應填幾人？',codes.filter(k=>k===i).length,'每讀到一次指定活動就畫一記，完整讀完後數記號，不重複計人。','table',table('最想參加的活動',['活動','人數'],rows),'3b-u9-make-frequency-table');});
 add('price-list-change','apply',()=>{let a=R(15,40),b=R(15,40),c=R(10,30),money=a+b+c+R(1,50);return number('價目表：豆漿 '+a+' 元、飯糰 '+b+' 元、饅頭 '+c+' 元。各買一份，付 '+money+' 元，應找回多少元？',money-a-b-c,'先加總價目表中三項，再從付款扣掉。','apply')});
 add('cross-table-missing','table',()=>{let a=R(8,18),b=R(1,5),c=R(1,5),d=R(1,5),sum=a+b+c+d;return number('全班 '+sum+' 人。國語、數學都及格 '+a+' 人；只有國語及格 '+b+' 人；只有數學及格 '+c+' 人。兩科都不及格有幾人？',d,'四類互不重複，以總人數扣除其他三類。','table')});
 const row=()=>Array.from({length:4},()=>R(3,30)), names=['蘋果','香蕉','橘子','芭樂'],fmt=a=>names.map((n,i)=>n+'：'+a[i]+' 個').join('；');
 add('read','read',()=>{let a=row(),i=R(0,3);return number('水果數量表：'+fmt(a)+'。'+names[i]+' 有幾個？',a[i],'找出該水果對應數量。','read')});
 add('total','apply',()=>{let a=row();return number('水果數量表：'+fmt(a)+'。合計幾個？',a.reduce((s,x)=>s+x,0),'加總四項。','apply')});
 add('diff','apply',()=>{let a=row();return number('水果數量表：'+fmt(a)+'。最多與最少相差幾個？',Math.max(...a)-Math.min(...a),'最大值減最小值。','apply')});
 add('two','read',()=>{let a=row(),b=row(),i=R(0,3);return number('甲班：'+fmt(a)+'。乙班：'+fmt(b)+'。乙班的'+names[i]+'有幾個？',b[i],'對準乙班與水果名稱。','read')});
 add('twototal','apply',()=>{let a=row(),b=row(),i=R(0,3);return number('甲班：'+fmt(a)+'。乙班：'+fmt(b)+'。兩班的'+names[i]+'合計幾個？',a[i]+b[i],'將同一欄兩班數量相加。','apply')});
 add('missing','table',()=>{let a=row(),i=R(0,3),s=a.reduce((x,y)=>x+y,0);return number('水果總共 '+s+' 個，其中'+names.map((n,j)=>n+'：'+(j===i?'□':a[j])+' 個').join('；')+'。□是多少？',a[i],'總數減去其他三項。','table')});
 }
 return B;
}
const FINAL_UNITS={"5":{"id":35,"slug":"b-decimal","name":"五、小數","desc":["一位小數","十分位與數的組成","小數大小比較","小數加減及長度換算"],"skills":{"read":"小數讀寫","place":"位值","compare":"比較","calc":"小數加減","convert":"單位換算"},"concept":[["一位小數","10個0.1合起來是1。"],["十分位","小數點右邊第一位。"],["比較","先比整數，再比十分位。"]]},"6":{"id":36,"slug":"b-circle","name":"六、圓","desc":["圓心、半徑、直徑","使用圓規","比較圓的大小"],"skills":{"parts":"圓的構造","compass":"圓規","compare":"比較"},"concept":[["半徑","圓心到圓周的線段。"],["直徑","通過圓心、兩端在圓周，為半徑兩倍。"],["圓規","兩腳距離等於半徑。"],["紙上做一次","請用尺量出半徑，再把圓規尖腳固定在圓心，轉一圈；量一條穿過圓心的線段，自查直徑是否為半徑的兩倍。紙上成果由自己或家長檢查，網站不自動判分。"]]},"7":{"id":37,"slug":"b-multiply-divide","name":"七、乘法與除法","desc":["乘除關係","未知乘數與被乘數","未知除數與被除數"],"skills":{"factor":"乘法未知數","divide":"除法未知數","inverse":"乘除互逆","apply":"應用"},"concept":[["乘除互逆","已知乘積與一個因數，可用除法找另一個。"],["除法","整除時被除數＝除數×商。"],["應用","先判斷要求每份量或份數。"]]},"8":{"id":38,"slug":"b-time","name":"八、時間","desc":["一日24小時","時、分、秒","時分加減與經過時間"],"skills":{"clock":"時刻","convert":"單位換算","elapsed":"經過時間"},"concept":[["一天","一天24小時。"],["換算","1小時60分、1分60秒。"],["經過時間","結束時刻減開始時刻。"]]},"9":{"id":39,"slug":"b-statistics","name":"九、統計表","desc":["一維表格","二維表格","製表與應用"],"skills":{"read":"報讀","apply":"統計應用","table":"補全表格"},"concept":[["一維表格","找項目與對應數量。"],["二維表格","確認列與欄交會處。"],["合計","加總各項，缺項可由總數反推。"],["自己製表","先寫表名和欄名；逐筆畫記號，再把記號數量填入格子。最後核對各類合計是否等於記錄筆數。"]]}};
if(typeof module==='object'&&module.exports)module.exports={finalBank,FINAL_UNITS,grade3TimeDial};else{window.Final3BBank=finalBank;const slug=location.pathname.split('/').filter(Boolean).filter(x=>x!=='index.html').pop();const entry=Object.entries(FINAL_UNITS).find(([n,u])=>u.slug===slug);if(entry){const [n,u]=entry;window.MATH_LESSON={...u,term:'3 下・研究試行',storeKey:'linfamily_learn_math_3b_u'+n+'_v1',bank:l=>finalBank(+n,l)};}}