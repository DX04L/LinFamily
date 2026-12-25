/* Picture questions for the mock exam, added 2026-12-25. Numbers, places and goods are made up here.
   Each question stores a short `fig` spec that exam-figures.js draws; the first option is the answer.
   The exam keeps one question per wording, so every type needs its own wording.
   `family` reuses the unit's existing question family, so results count towards the same statistics. */
(function(){
'use strict';
const R=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const pick=(xs,n=xs.length)=>{const a=[...xs];for(let i=a.length-1;i>0;i--){const j=R(0,i);[a[i],a[j]]=[a[j],a[i]];}return a.slice(0,n);};
const one=xs=>xs[R(0,xs.length-1)];
const Q=(q,yes,no,ex,fig)=>({q,opts:[String(yes),...[...new Set(no.map(String))].filter(x=>x!==String(yes)).slice(0,3)],ex,fig});
const DIR={N:'北',NE:'東北',E:'東',SE:'東南',S:'南',SW:'西南',W:'西',NW:'西北'},KEYS=Object.keys(DIR),opposite=k=>KEYS[(KEYS.indexOf(k)+4)%8];
const kg=g=>(g>=1000?Math.floor(g/1000)+' 公斤':'')+(g>=1000&&g%1000?' ':'')+(g%1000?g%1000+' 公克':'');
const span=t=>(t>=60?Math.floor(t/60)+' 小時':'')+(t>=60&&t%60?' ':'')+(t%60?t%60+' 分鐘':'');
// A reading that is not on a numbered mark: `n` small marks above the numbered mark `base`.
const reading=(top,step,every)=>{const n=R(1,every-1),base=step*every*R(0,top/(step*every)-1);return {n,base,v:base+n*step};};
const B={
 capacity:()=>[
  {family:'8-read-scale',key:'pic-cylinder',skill:'scale',lv:2,build(){const [top,step]=one([[50,2],[200,10],[500,20]]),{n,base,v}=reading(top,step,5);
   return Q('看圖，量筒裡的水有多少毫升？',v,[base+n,v+step,v-step,base+5*step],'兩個數字之間平分成 5 小格，每小格 '+step+' 毫升。水面在 '+base+' 往上 '+n+' 小格，是 '+v+' 毫升。','cyl|ml,'+[top,step,v]);}},
  {family:'8-read-scale',key:'pic-cylinder-add',skill:'scale',lv:4,build(){const step=10,{v}=reading(100,step,5),add=step*R(3,9);
   return Q('看圖，再倒入 '+add+' 毫升的水，水面會到幾毫升？',v+add,[v+add+step,v+add-step,add,v],'現在是 '+v+' 毫升，'+v+'＋'+add+'＝'+(v+add)+'，水面會到 '+(v+add)+' 毫升。','cyl|ml,'+[200,step,v]);}}],
 fraction:()=>[
  {family:'9-number-line',key:'pic-line',skill:'line',lv:2,build(){const d=R(4,12),n=R(1,d-1);
   return Q('看圖，箭頭指的地方是多少？',n+'/'+d,[n+'/'+(d+1),(n+1)+'/'+d,...(2*n===d?[]:[(d-n)+'/'+d]),(n+2)+'/'+(d+1)].filter(x=>{const [a,b]=x.split('/');return a*d!==n*b;}),'從 0 到 1 平分成 '+d+' 段，箭頭在第 '+n+' 段的地方，是 '+n+'/'+d+'。','line|'+[1,d,n]);}}],
 'b-decimal':()=>[
  {family:'3b-u5-number-line',key:'pic-line',skill:'line',lv:2,build(){const w=R(1,2),t=R(1,9),v=w*10+t;
   return Q('看圖，箭頭指的數是多少？',v/10,['0.'+t,(v+1)/10,(v-1)/10,v].filter(x=>x!==v/10),'每 1 平分成 10 小格，每小格 0.1。箭頭在 '+w+' 往右 '+t+' 小格，是 '+v/10+'。','line|'+[3,10,v]);}}],
 'b-circle':()=>['d','r'].map(kind=>({family:'3b-u6-parts',key:kind==='d'?'pic-diameter':'pic-radius',skill:'parts',lv:2,build(){const a=R(0,11)*30,[d,r,c1,c2]=pick(['甲','乙','丙','丁']),m=x=>x%360,parts=[[d,'d,'+a],[r,'r,'+m(a+55)],[c1,'c,'+m(a+85)+','+m(a+155)],[c2,'c,'+m(a+210)+','+m(a+330)]].sort((x,y)=>'甲乙丙丁'.indexOf(x[0])-'甲乙丙丁'.indexOf(y[0]));
   return Q('看圖，中間的點是圓心。哪一條線段是'+(kind==='d'?'直徑':'半徑')+'？',kind==='d'?d:r,['甲','乙','丙','丁'],kind==='d'?'直徑要通過圓心，兩端都在圓上，所以是'+d+'。':'半徑的一端是圓心，另一端在圓上，所以是'+r+'。','circ|'+parts.map(p=>p.join(':')).join(';'));}})),
 'b-weight':()=>[
  {family:'3b-u4-read-scale',key:'pic-scale',skill:'scale',lv:2,build(){const w=R(1,2),n=R(1,9),g=w*1000+n*100;
   return Q('看圖，秤上的東西有多重？',kg(g),[kg(w*1000+n*10),kg(g+100),kg(g-100),kg(n*100)],'1 公斤平分成 10 小格，每小格 100 公克。指針在 '+w+' 公斤再過 '+n+' 小格，是 '+kg(g)+'。','scale|'+[3000,100,g]);}},
  {family:'3b-u4-read-scale',key:'pic-scale-small',skill:'scale',lv:3,build(){const {n,base,v}=reading(1000,20,5);
   return Q('看圖，這個小秤上的東西重多少公克？',v+' 公克',[base+n,v+20,v-20,base+n*10].map(x=>x+' 公克'),'100 公克平分成 5 小格，每小格 20 公克。指針在 '+base+' 公克再過 '+n+' 小格，是 '+v+' 公克。','scale|'+[1000,20,v]);}},
  {family:'3b-u4-read-scale',key:'pic-scale-basket',skill:'scale',lv:4,build(){const g=1000*R(1,2)+100*R(1,9),b=100*R(2,7);
   return Q('看圖，水果和籃子一起放在秤上。空籃子重 '+b+' 公克，水果重多少？',kg(g-b),[kg(g+b),kg(g),kg(g-b+100),kg(g-b-100)],'水果和籃子共 '+kg(g)+'，減掉籃子 '+b+' 公克，水果重 '+kg(g-b)+'。','scale|'+[3000,100,g]);}}],
 'b-time':()=>[
  {family:'3b-u8-duration',key:'pic-clocks',skill:'duration',lv:3,build(){const s=60*R(1,4)+5*R(0,11),d=5*R(7,33),e=s+d,h=t=>[Math.floor(t/60),t%60].join(',');
   return Q('看圖，活動在同一天下午開始和結束。活動進行了多久？',span(d),[d+60,d-10,d+10,d+5].map(span),'下午 '+Math.floor(s/60)+' 時 '+s%60+' 分到下午 '+Math.floor(e/60)+' 時 '+e%60+' 分，經過 '+span(d)+'。','clock|'+h(s)+';'+h(e));}}],
 'b-statistics':()=>{const table=()=>{let leg,f;do{leg=[R(12,30),R(12,30),R(12,30)];f=[[leg[0]],[leg[0]+leg[1]-R(1,4),leg[1]],[leg[0]+leg[1]+leg[2]-R(5,9),leg[1]+leg[2]-R(1,4),leg[2]]];}while(new Set(f.flat()).size<6);return f;},N=['甲站','乙站','丙站','丁站'],fig=f=>'tri|'+N.join()+';'+f.map(r=>r.join(' ')).join(';');
  const ride=()=>{const f=table(),to=R(1,3),from=R(0,to-1);return {f,to,from,p:f[to-1][from]};};
  return [
  {family:'3b-u9-fare-table',key:'pic-fare',skill:'table',lv:3,build(){const {f,to,from,p}=ride(),[a,b]=pick([from,to]);
   return Q('看票價表（單位：元），從'+N[a]+'到'+N[b]+'，一張票多少元？',p,pick(f.flat().filter(x=>x!==p)),'找到'+N[from]+'那一直行和'+N[to]+'那一橫列，交會的格子是 '+p+' 元。',fig(f));}},
  {family:'3b-u9-fare-table',key:'pic-fare-return',skill:'table',lv:4,build(){const {f,to,from,p}=ride(),k=R(2,3);
   return Q('看票價表（單位：元），'+k+' 個人從'+N[from]+'到'+N[to]+'，再一起坐回來。每人每趟買一張票，一共要多少元？',p*k*2,[p*k,p*(k+2),p*k*2+10,p*k*2-10],'一張票 '+p+' 元，'+k+' 個人來回共 '+2*k+' 張，'+p+'×'+2*k+'＝'+p*k*2+' 元。',fig(f));}},
  {family:'3b-u9-fare-table',key:'pic-fare-split',skill:'table',lv:5,build(){const f=table(),via=R(1,2),a=f[via-1][0],b=f[2][via],all=f[2][0],d=a+b-all;
   return Q('看票價表（單位：元），從甲站到丁站，中途在'+N[via]+'下車再重新買票，比直接買一張到丁站的票多付多少元？',d,[a+b,all,d+1,d+2],'分兩段是 '+a+'＋'+b+'＝'+(a+b)+' 元，直接買是 '+all+' 元，多付 '+d+' 元。',fig(f));}}];},
 'sci-a-u3':()=>[
  {family:'sci-a-u3-wind-origin',key:'pic-flag',skill:'看圖判斷風向',lv:2,build(){const k=one(['N','E','S','W']);
   return Q('這是從上往下看旗子的圖，尖端是旗子飄去的方向。這時候吹的是什麼風？',DIR[opposite(k)]+'風',[DIR[k],...['N','E','S','W'].filter(x=>x!==k&&x!==opposite(k)).map(x=>DIR[x])].map(x=>x+'風'),'旗子飄向'+DIR[k]+'方，風從'+DIR[opposite(k)]+'方吹來。風向用風吹來的方向命名，所以是'+DIR[opposite(k)]+'風。','flag|'+k);}},
  {family:'sci-a-u3-wind-origin',key:'pic-flag-diagonal',skill:'看圖判斷風向',lv:4,build(){const k=one(['NE','SE','SW','NW']);
   return Q('這是從上往下看旗子的圖，旗子斜斜的飄，尖端是飄去的方向。這時候吹的是什麼風？',DIR[opposite(k)]+'風',[DIR[k],...['NE','SE','SW','NW'].filter(x=>x!==k&&x!==opposite(k)).map(x=>DIR[x])].map(x=>x+'風'),'旗子飄向'+DIR[k]+'方，風從相反的'+DIR[opposite(k)]+'方吹來，所以是'+DIR[opposite(k)]+'風。','flag|'+k);}}],
 'sci-b-u3':()=>{const days=['一','二','三','四','五'],rain=()=>{const v=pick([0,0,...pick([1,2,3,4,5,6],3)]).map(x=>x*5);return {v,fig:'bars|5,30;'+days.map((d,i)=>d+':'+v[i]).join(';')};};return [
  {family:'sci-b-u3-observations',key:'pic-thermometer',skill:'讀溫度計',lv:2,build(){const base=10*R(1,3),n=R(1,9),t=base+n;
   return Q('看圖，溫度計上的氣溫是攝氏幾度？',t+' 度',[t+1,t-1,base+10,base-n].filter(x=>x>0).map(x=>x+' 度'),'每小格是 1 度。液柱頂端在 '+base+' 度往上 '+n+' 小格，是 '+t+' 度。','therm|'+[0,40,1,t]);}},
  {family:'sci-b-u3-observations',key:'pic-thermometer-change',skill:'比較氣溫變化',lv:3,build(){const t=R(12,22),d=R(4,12);
   return Q('圖中是早上 8 時的氣溫。同一天中午的氣溫是 '+(t+d)+' 度，中午比早上高幾度？',d+' 度',[t,d+1,d-1,d+2].map(x=>x+' 度'),'早上是 '+t+' 度，'+(t+d)+'－'+t+'＝'+d+'，中午高 '+d+' 度。','therm|'+[0,40,1,t]);}},
  {family:'sci-b-u3-rainfall',key:'pic-rain-gauge',skill:'讀雨量器',lv:2,build(){const {n,base,v}=reading(50,2,5);
   return Q('看圖，雨量器收集到的雨量是多少毫米？',v+' 毫米',[base+n,v+2,v-2,base+10].map(x=>x+' 毫米'),'10 毫米平分成 5 小格，每小格 2 毫米。水面在 '+base+' 往上 '+n+' 小格，是 '+v+' 毫米。','cyl|mm,'+[50,2,v]);}},
  {family:'sci-b-u3-rainfall',key:'pic-rain-most',skill:'讀雨量長條圖',lv:2,build(){const {v,fig}=rain(),m=Math.max(...v),d=days[v.indexOf(m)];
   return Q('這是星期一到星期五的雨量圖（單位：毫米）。哪一天的雨量最多？','星期'+d,pick(days.filter(x=>x!==d)).map(x=>'星期'+x),'星期'+d+'的長條最高，是 '+m+' 毫米。',fig);}},
  {family:'sci-b-u3-rainfall',key:'pic-rain-difference',skill:'讀雨量長條圖',lv:4,build(){const {v,fig}=rain(),wet=v.filter(x=>x),hi=Math.max(...wet),lo=Math.min(...wet);
   return Q('這是星期一到星期五的雨量圖（單位：毫米）。只看有下雨的日子，雨量最多和最少的兩天相差多少？',hi-lo+' 毫米',[hi,hi+lo,hi-lo+5,lo].map(x=>x+' 毫米'),'有下雨的日子裡，最多 '+hi+' 毫米，最少 '+lo+' 毫米，相差 '+(hi-lo)+' 毫米。',fig);}}];},
 'soc-b-u1':()=>{const names=['學校','公園','郵局','車站','醫院','市場','書店'];
  const make=()=>{const cells=pick(Array.from({length:20},(_,i)=>[i%5,Math.floor(i/5)]),5),p=pick(names,5).map((t,i)=>({t,x:cells[i][0],y:cells[i][1]}));return {p,fig:'map|5,4;'+p.map(a=>a.t+':'+a.x+','+a.y).join(';')};};
  const way=(a,b)=>(b.y<a.y?'N':b.y>a.y?'S':'')+(b.x>a.x?'E':b.x<a.x?'W':''),find=ok=>{for(;;){const m=make();for(const a of m.p)for(const b of m.p)if(a!==b&&ok(way(a,b),Math.abs(a.x-b.x),Math.abs(a.y-b.y)))return {...m,a,b,k:way(a,b)};}};
  const ask=(key,lv,len)=>({family:'soc-b-u1-direction-map',key,skill:'看地圖找方位',lv,build(){const {a,b,k,fig}=find((w,dx,dy)=>w.length===len&&(len===1||Math.max(dx,dy)<=2*Math.min(dx,dy))),others=KEYS.filter(x=>x.length===len&&x!==k&&x!==opposite(k));
   return Q(len===1?'看圖，'+b.t+'在'+a.t+'的哪一邊？':'看圖，從'+a.t+'看過去，'+b.t+'在哪一邊？',DIR[k]+'邊',[opposite(k),...pick(others)].map(x=>DIR[x]+'邊'),'圖的上方是北方，右邊是東方。從'+a.t+'看過去，'+b.t+'在'+DIR[k]+'邊。',fig);}});
  return [ask('pic-map',2,1),ask('pic-map-diagonal',3,2),
  {family:'soc-b-u1-direction-map',key:'pic-map-route',skill:'依方位走路線',lv:4,build(){const {p,a,b,k,fig}=find(w=>w.length===2),dx=Math.abs(b.x-a.x),dy=Math.abs(b.y-a.y),v=DIR[k[0]],h=DIR[k[1]];
   return Q('看圖，從'+a.t+'出發，先往'+h+'走 '+dx+' 格，再往'+v+'走 '+dy+' 格，會到哪裡？',b.t,p.filter(x=>x!==a&&x!==b).map(x=>x.t),'圖的上方是北方。從'+a.t+'往'+h+' '+dx+' 格、往'+v+' '+dy+' 格，就是'+b.t+'。',fig);}}];},
 'soc-b-u3':()=>[
  {family:'soc-b-u3-compare-total-cost',key:'pic-price-list',skill:'看價目表比較總價',lv:4,build(){let s,t,x;do{s=R(18,30);t=3*s-R(-6,9);x=6*s-R(-10,24);}while(new Set([6*s,2*t,x]).size<3);
   const ways=[['買 6 瓶單瓶的',6*s],['買 2 組三瓶裝',2*t],['買 1 箱六瓶裝',x]].sort((a,b)=>a[1]-b[1]);
   return Q('看價目表，同一種果汁要買 6 瓶，哪一種買法最便宜？',ways[0][0],[ways[1][0],ways[2][0],'三種買法一樣貴'],'單瓶買 6 瓶是 '+6*s+' 元，2 組三瓶裝是 '+2*t+' 元，1 箱是 '+x+' 元，所以'+ways[0][0]+'最便宜。包裝大不一定便宜，要算一算。','tag|果汁價目表;單瓶='+s+' 元;三瓶裝一組='+t+' 元;六瓶裝一箱='+x+' 元');}}],
 'soc-b-u4':()=>[
  {family:'soc-b-u4-purchase-safety',key:'pic-expired',skill:'看有效日期',lv:2,build(){const m=R(3,11),d=R(12,16),goods=pick(['牛奶','麵包','豆腐','果凍','餅乾'],4),dates=pick([[m,d-R(1,9)],[m,d+R(1,9)],[m+1,R(1,d-1)],[m+1,R(d,28)]]),i=dates.findIndex(x=>x[0]===m&&x[1]<d);
   return Q('今天是 '+m+' 月 '+d+' 日。看圖上的有效日期，哪一樣已經過期了？',goods[i],goods,goods[i]+'的有效日期是 '+dates[i].join(' 月 ')+' 日，比今天早，已經過期。比較日期要先看月，再看日。','tag|有效日期;'+goods.map((g,j)=>g+'='+dates[j].join(' 月 ')+' 日').join(';'));}},
  {family:'soc-b-u4-purchase-safety',key:'pic-allergen',skill:'看過敏原標示',lv:2,build(){const all=['花生','牛奶','雞蛋','芝麻'],[bad,other]=pick(all,2);
   return Q('小安對'+bad+'過敏。看這張商品標示，小安應該怎麼做？','不要吃，因為標示說含有'+bad,['可以吃，因為還沒有過期','可以吃，因為這是一種餅乾','先吃一大口，看看會不會不舒服'],'過敏原那一列寫著含有'+[bad,other].join('、')+'，對'+bad+'過敏的人不能吃。沒有過期不代表每個人都適合吃。','tag|商品標示;品名=小圓餅乾;內容物=麵粉、糖、'+bad+';過敏原=含有'+[bad,other].join('、')+';保存期限=六個月');}},
  {family:'soc-b-u4-transaction-check',key:'pic-receipt',skill:'核對收據',lv:4,build(){const a=R(15,40),b=R(20,60),n=R(2,4),right=a*n+b,off=one([10,20,a]);
   return Q('看收據，核對總金額後發現算錯了。店家多收了多少元？',off+' 元',[a+b,b,off+5,off+10].map(x=>x+' 元'),a+'×'+n+'＋'+b+'＝'+right+' 元，收據寫 '+(right+off)+' 元，多收了 '+off+' 元。可以拿收據請店家更正。','tag|收據;鉛筆盒 1 個='+b+' 元;筆記本 '+n+' 本='+a+' 元×'+n+';總金額='+(right+off)+' 元');}}]
};
const bank=id=>Object.hasOwn(B,id)?B[id]():[];
bank.units=Object.keys(B);
if(typeof module==='object'&&module.exports)module.exports=bank;else window.PictureBank=bank;
})();
