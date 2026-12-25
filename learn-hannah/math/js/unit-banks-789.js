(function(){'use strict';const configs={"division":{"id":7,"name":"七、除法","desc":["平分、分裝、認識除法","商、餘數、直式與驗算","生活應用與餘數推理"],"skills":{"meaning":"除法意義","calc":"商與餘數","apply":"生活應用","verify":"驗算與推理"},"concept":[["除法","平分求每人幾個；分裝求可分幾組。"],["商與餘數","餘數一定小於除數。"],["驗算","除數 × 商＋餘數＝被除數。"],["應用","最多裝滿取商；全部裝完而有餘數要多一個容器。"]]},"capacity":{"id":8,"name":"八、公升和毫升","desc":["容量量感、刻度、單位","換算、比較與加減","複名數進退位與應用"],"skills":{"unit":"容量量感","read":"刻度報讀","convert":"單位換算","calc":"容量加減","apply":"應用"},"concept":[["容量","1 公升（L）＝1000 毫升（mL）。"],["刻度","先看最大刻度和小格數，再看水面。"],["換算","2公升35毫升＝2035毫升。"],["加減","毫升滿1000進1公升；不夠減借1公升。"]]},"fraction":{"id":9,"name":"九、分數","desc":["等分、分子與分母","連續量、離散量及數詞序列","同分母比較、圖形操作及應用"],"skills":{"equal":"等分概念","symbol":"分數讀寫","quantity":"連續量與離散量","sequence":"數詞序列","compare":"同分母比較"},"concept":[["等分","整體每一份都一樣大，才能用分數表示。"],["分子分母","分母是等分數，分子是取的份數。"],["離散量","把一盒物品平分成幾份，再取其中幾份。"],["比較","同一整體、同分母時，分子越大，分數越大。"]]}};
function bank(unit,lv,data){
 const B=[],R=(a,b)=>Math.floor(Math.random()*(b-a+1))+a,P=a=>a[R(0,a.length-1)],s=data.seeds;
 const q=(q,ans,h,ex,media)=>({type:'number',q,ans,fieldLabels:['答案'],hint1:h,hint2:ex,ex,media,diagnose:()=>h});
 const fill=(q,ans,fieldLabels,h,ex,media)=>({type:'fill-many',q,ans,fieldLabels,hint1:h,hint2:ex,ex,media,diagnose:()=>h});
 const ch=(q,yes,no,h,ex,media)=>({type:'choice',q,opts:[yes,...[...new Set(no)].filter(x=>x!==yes)],a:0,hint1:h,hint2:ex,ex,media,diagnose:()=>h});
 const multi=(q,yes,no,h,ex)=>({type:'multi',q,opts:[...yes,...no],correct:yes.map((_,i)=>i),hint1:h,hint2:ex,ex,diagnose:()=>h});
 const add=(k,skill,l,source,fn)=>{if(l===lv)B.push({key:'curr-'+k,topic:k,skill,level:l,build:()=>({...fn(),source})});};
 const cmp=(text,a,b,h,media)=>ch(text,a>b?'＞':a<b?'＜':'＝',['＞','＜','＝'],h,`${a} ${a>b?'＞':a<b?'＜':'＝'} ${b}`,media);
 const pair=(rem=false)=>{if(R(0,3)===0)return P(rem?s.rem:s.exact);let d=R(2,9),k=R(2,9);return [d*k+(rem?R(1,d-1):0),d];};
 const H="先找除數乘幾最接近被除數，又不超過它。",C="1 公升＝1000 毫升，先統一單位。",F="先確認整體平分幾份，再數取了幾份。";
 const strip=(d,n,disc=false,label='')=>{let w=24,h=27,c=Math.min(d,10),rows=Math.ceil(d/c);return `<svg role="img" aria-label="${d} 等份" viewBox="0 0 ${c*w+12} ${rows*h+24}" width="${c*w+12}" style="max-width:100%;height:auto">${Array.from({length:d},(_,i)=>disc?`<circle cx="${18+i%c*w}" cy="${18+Math.floor(i/c)*h}" r="10" fill="${i<n?'#77b9a2':'var(--card)'}" stroke="var(--sub)"/>`:`<rect x="${6+i%c*w}" y="${5+Math.floor(i/c)*h}" width="${w}" height="${h}" fill="${i<n?'#77b9a2':'var(--card)'}" stroke="var(--sub)"/>`).join('')}<text x="6" y="${rows*h+18}" fill="currentColor" font-size="12">${label}</text></svg>`;};
 const cup=(max,n)=>{let y=v=>15+150*(1-v/max);return `<svg width="205" viewBox="0 0 205 190" role="img" aria-label="十等格量杯"><rect x="42" y="${y(n)}" width="85" height="${150*n/max}" fill="#77b9d8"/><path d="M42 15V165H127V15" fill="none" stroke="currentColor" stroke-width="2"/>${Array.from({length:11},(_,i)=>`<path d="M127 ${y(i*max/10)}h${i%2?7:13}" stroke="currentColor"/>${i%2?'':`<text x="145" y="${y(i*max/10)+4}" font-size="12" fill="currentColor">${i*max/10}</text>`}`).join('')}<text x="145" y="182" fill="currentColor" font-size="12">mL</text></svg>`;};
 const QR=(n,d)=>[Math.floor(n/d),n%d];
 if(unit==='division'){
  add('read','meaning',1,'Y I-1',()=>{let [n,d]=pair(),k=n/d;return ch(`${n} ÷ ${d} = ${k} 的正確讀法？`,`${n} 除以 ${d} 等於 ${k}`,[`${d} 除以 ${n} 等於 ${k}`,`${n} 乘以 ${d} 等於 ${k}`],"÷讀作除以。","被除數在前，除數在後。");});
  for(const [k,phrase] of [['share','平均分給'],['group','每組放']])add(k,'meaning',1,'Y I-2; S IX',()=>{let [n,d]=pair();return q(k==='share'?`${n} 顆貼紙${phrase} ${d} 人，每人幾顆？`:`${n} 顆積木，${phrase} ${d} 顆，可以分幾組？`,n/d,H,`${n} ÷ ${d} = ${n/d}。`);});
  add('one','meaning',1,'K 7-4',()=>{let n=R(2,81);return fill(`${n} ÷ 1 與 ${n} ÷ ${n} 各是多少？`,[n,1],['第一題','第二題'],"除以1不變；非零數除以自己是1。",`${n} 和1。`);});
  add('exact','calc',1,'Y I-1',()=>{let [n,d]=pair();return q(`${n} ÷ ${d} = ？`,n/d,H,`${d} × ${n/d} = ${n}。`);});
  add('remainder','calc',2,'Y IV; S X',()=>{let [n,d]=pair(true),[a,b]=QR(n,d);return fill(`${n} ÷ ${d} = ？`,[a,b],['商','餘數'],H,`${d} × ${a} + ${b} = ${n}。`);});
  add('rule','verify',2,'Y I-3; S VIII-4',()=>{let d=R(3,9);return ch(`除以 ${d} 時，哪個可能是非零餘數？`,String(d-1),[String(d),String(d+1),String(d+2)],"餘數一定比除數小。",`最大餘數是 ${d-1}。`);});
  add('divisible','verify',2,'Y I-4; S XI',()=>{let d=R(3,9),k=R(2,8);return multi(`哪些數能被 ${d} 整除？`,[String(d*k),String(d*(k+1))],[String(d*k+1),String(d*k+2)],"餘數為0才是整除。",`${d*k} 和 ${d*(k+1)} 都是 ${d} 的倍數。`);});
  add('visual','meaning',2,'S IX',()=>{let d=R(2,4),k=R(2,4);return q(`圖中的球每 ${d} 顆一組，可以分幾組？`,k,H,`${d*k} ÷ ${d} = ${k}。`,strip(d*k,d*k,true));});
  add('compare','calc',3,'S VIII-2',()=>{let a=R(2,8),b=R(2,8),d=R(2,9),e=R(2,9);return cmp(`${a*d} ÷ ${d} □ ${b*e} ÷ ${e}`,a,b,"先算兩個商。");});
  add('long','calc',3,'Y III; S X',()=>{let [n,d]=pair(true),[a,b]=QR(n,d);return fill("完成除法直式：填商、除數乘商的積、餘數。",[a,a*d,b],['商','積','餘數'],H,`${d} × ${a} = ${a*d}；${n} − ${a*d} = ${b}。`,`<svg width="140" viewBox="0 0 140 115"><text x="75" y="20" fill="currentColor">?</text><path d="M45 34h85M45 34v35" fill="none" stroke="currentColor" stroke-width="2"/><text x="20" y="54" fill="currentColor">${d}</text><text x="70" y="54" fill="currentColor">${n}</text><text x="65" y="76" fill="currentColor">− ?</text><path d="M55 82h75" stroke="currentColor"/><text x="75" y="103" fill="currentColor">?</text></svg>`);});
  add('full','apply',3,'S XII-2',()=>{let [n,d]=pair(true),[a,b]=QR(n,d);return q(`${n} 個飯糰，每 ${d} 個一盒，最多裝滿幾盒？`,a,"只算裝滿的盒。",`${n} ÷ ${d} = ${a} 餘 ${b}。`);});
  add('left','apply',3,'Y IV-2',()=>{let [n,d]=pair(true),[a,b]=QR(n,d);return fill(`${n} 顆橘子，每 ${d} 顆一袋，可裝滿幾袋？剩幾顆？`,[a,b],['袋','顆'],H,`${n} ÷ ${d} = ${a} 餘 ${b}。`);});
  add('ceil','apply',4,'S XII-1',()=>{let [n,d]=pair(true),[a,b]=QR(n,d);return q(`${n} 位學生搭車，每輛最多 ${d} 人，至少幾輛能全部搭走？`,a+1,"有餘數要多一輛。",`${a} 輛坐滿，另有 ${b} 人，因此要 ${a+1} 輛。`);});
  add('verify','verify',4,'S X',()=>{let [n,d]=pair(true),[a,b]=QR(n,d);return q(`商 ${a}、除數 ${d}、餘數 ${b}，被除數是多少？`,n,"除數×商＋餘數。",`${d} × ${a} + ${b} = ${n}。`);});
  add('wrong','verify',4,'S X; AI extension',()=>{let [n,d]=pair(true),[a,b]=QR(n,d);return ch(`${n} ÷ ${d} 的正確答案？`,`${a} 餘 ${b}`,[`${a+1} 餘 ${b}`,`${a} 餘 ${d}`,`${a-1} 餘 ${b}`],"檢查餘數與乘法驗算。",`${d} × ${a} + ${b} = ${n}。`);});
  add('range','verify',5,'Y I-3; AI extension',()=>{let d=R(2,9),a=R(2,8);return fill(`除以 ${d} 的商是 ${a}，被除數最小及最大可能是多少？`,[d*a,d*a+d-1],['最小','最大'],"餘數可從0到除數減1。",`${d*a} 至 ${d*a+d-1}。`);});
  add('two-context','apply',5,'S IX',()=>{let d=R(2,8),a=R(2,8),n=d*a;return fill(`${n} 個蛋糕平分給 ${d} 人，每人幾個？每 ${a} 個裝一袋又是幾袋？`,[a,d],['每人','袋數'],"分清兩個除數。",`${n} ÷ ${d} = ${a}；${n} ÷ ${a} = ${d}。`);});
  // 2026-12-25: odd/even family. Six of the seven upper-final papers reviewed on 12/18 ask it; every number here is original.
  const par=(k,skill,l,fn)=>add('parity-'+k,skill,l,'三上期末卷對照 2026-12-18（原創題）',()=>({...fn(),parentPatternId:'7-parity'})),word=n=>n%2?'奇數':'偶數',uniq=(n,f)=>{const o=new Set();while(o.size<n)o.add(f());return [...o];},HP='看個位：0、2、4、6、8 是偶數，1、3、5、7、9 是奇數。';
  par('pick','meaning',1,()=>{let odd=R(0,1),yes=R(6,49)*2+odd,no=uniq(3,()=>R(6,49)*2+1-odd);return ch(`下面哪一個數是${word(odd)}？`,String(yes),no.map(String),HP,`${yes} 的個位是 ${yes%10}，所以是${word(odd)}。`);});
  par('divide','meaning',2,()=>{let n=R(11,99);return ch(`${n} 除以 2 的餘數是多少？${n} 是奇數還是偶數？`,`餘數 ${n%2}，是${word(n)}`,[`餘數 ${1-n%2}，是${word(n+1)}`,`餘數 ${n%2}，是${word(n+1)}`,`餘數 ${1-n%2}，是${word(n)}`],'除以 2 沒有餘數是偶數，餘 1 是奇數。',`${n} ÷ 2 ＝ ${Math.floor(n/2)} 餘 ${n%2}，所以是${word(n)}。`);});
  par('next','meaning',2,()=>{let n=R(10,97),t=word(n);return ch(`${n} 是${t}。比 ${n} 大的下一個${t}是多少？`,String(n+2),[String(n+1),String(n+3),String(n+4)],'相鄰的兩個偶數相差 2，相鄰的兩個奇數也相差 2。',`${n}＋2＝${n+2}。`);});
  par('digit','verify',3,()=>{let t=R(2,9),odd=R(0,1),less=R(0,1),c=R(3,6),all=[0,1,2,3,4,5,6,7,8,9],hit=f=>all.filter(f).join('、'),side=x=>less?x<c:x>c,yes=hit(x=>side(x)&&x%2===odd);return ch(`「${t}□」是一個兩位數，它是${word(odd)}，而且比 ${t}${c} ${less?'小':'大'}。□ 可以填哪些數字？`,yes,[hit(x=>side(x)&&x%2!==odd),hit(x=>!side(x)&&x!==c&&x%2===odd),hit(side)],'先找符合大小的數字，再從裡面挑出奇數或偶數。',`□ 要比 ${c} ${less?'小':'大'}，又要讓個位是${word(odd)}，所以是 ${yes}。`);});
  par('seat','apply',3,()=>{let n=R(21,32),odd=R(0,1),a=odd?Math.ceil(n/2):Math.floor(n/2);return q(`全班 ${n} 人，座號從 1 號排到 ${n} 號，每個號碼都有人。座號是${odd?'單號（奇數）':'雙號（偶數）'}的有幾人？`,a,'從 1 號開始，每 2 個號碼有 1 個單號、1 個雙號。',n%2?`${n} ÷ 2 ＝ ${(n-1)/2} 餘 1，多出來的 ${n} 號是單號，所以有 ${a} 人。`:`${n} ÷ 2 ＝ ${a}，單號和雙號各 ${a} 人。`);});
  par('between','verify',4,()=>{let a=R(11,60),b=a+R(6,15),odd=R(0,1),l=[];for(let x=a+1;x<b;x++)if(x%2===odd)l.push(x);return q(`比 ${a} 大、比 ${b} 小的${word(odd)}有幾個？`,l.length,`${a} 和 ${b} 不能算進去，把中間的${word(odd)}一個一個寫出來。`,`有 ${l.join('、')}，共 ${l.length} 個。`);});
  par('pairs','apply',5,()=>{let lo=R(5,20)*2,hi=lo+4,yes=lo+1+2*R(0,1),other=yes===lo+1?lo+3:lo+1;return ch(`一盒彈珠每 2 顆排一排，最後剩 1 顆。彈珠比 ${lo} 顆多、比 ${hi} 顆少，而且不是 ${other} 顆。彈珠有幾顆？`,`${yes} 顆`,[`${lo+2} 顆`,`${other} 顆`,`${hi+1} 顆`],'2 顆一排還剩 1 顆，表示總數是奇數。',`${lo} 和 ${hi} 之間的奇數是 ${lo+1}、${lo+3}，不是 ${other}，所以是 ${yes} 顆。`);});
 }else if(unit==='capacity'){
  add('unit','unit',1,'C I; S I',()=>{let [t,u]=P([['眼藥水一小瓶約10','毫升'],['大水桶約12','公升'],['隨身水壺約750','毫升'],['一大鍋湯約4','公升']]);return ch(`${t}，適合的單位？`,u,['公升','毫升'],"少量用毫升，大容量用公升。",`${t} ${u}較合理。`);});
  add('one','convert',1,'D p162',()=>q('1 公升等於幾毫升？',1000,C,'1 L = 1000 mL。'));
  for(const k of ['l-to-ml','ml-to-l'])add(k,'convert',1,'D p162–163',()=>{let n=R(2,9);return q(k==='l-to-ml'?`${n} 公升＝幾毫升？`:`${n*1000} 毫升＝幾公升？`,k==='l-to-ml'?n*1000:n,C,`${n} 公升＝${n*1000} 毫升。`);});
  add('read','read',1,'C II',()=>{let [m,n]=P(s.cup);return q('量杯有多少毫升水？',n,'看水面的刻度。',`水面是 ${n} mL。`,cup(m,n));});
  add('split','convert',2,'S II; C III',()=>{let n=R(0,3)===0?P(s.vol):R(1,9)*1000+R(1,999);return fill(`${n} 毫升＝幾公升幾毫升？`,[Math.floor(n/1000),n%1000],['公升','毫升'],C,`${Math.floor(n/1000)} 公升 ${n%1000} 毫升。`);});
  add('combine','convert',2,'S II; C III',()=>{let l=R(1,9),m=R(1,999);return q(`${l} 公升 ${m} 毫升＝幾毫升？`,l*1000+m,C,`${l*1000}+${m}=${l*1000+m}。`);});
  add('compare','calc',2,'S III; C IV',()=>{let a=R(1,9)*1000+R(1,999),b=a+R(-1,1)*R(1,500);return cmp(`${Math.floor(a/1000)} 公升 ${a%1000} 毫升 □ ${b} 毫升`,a,b,C);});
  add('tick','read',2,'C II',()=>{let m=P([200,500,1000,2000]);return q(`量杯從0到${m}毫升分成10小格，一格多少毫升？`,m/10,'總容量除以格數。',`${m}÷10=${m/10}。`,cup(m,0));});
  add('water-level','read',3,'C II',()=>{let m=P([200,500,1000,2000]),n=R(1,9)*m/10;return q('看圖讀出水量（毫升）。',n,'先找一格的容量。',`每格${m/10}毫升，水量${n}毫升。`,cup(m,n));});
  add('add','calc',3,'S IV-3',()=>{let [a,b]=R(0,2)===0?P(s.sum):[R(100,950),R(100,950)];return q(`${a} 毫升加 ${b} 毫升，共多少毫升？`,a+b,'同單位直接相加。',`${a}+${b}=${a+b}。`);});
  add('carry','calc',3,'S IV-3',()=>{let a=R(1,5)*1000+R(600,999),b=R(1,4)*1000+R(400,999),n=a+b;return fill(`${Math.floor(a/1000)} 公升 ${a%1000} 毫升＋${Math.floor(b/1000)} 公升 ${b%1000} 毫升＝？`,[Math.floor(n/1000),n%1000],['公升','毫升'],'毫升滿1000進1公升。',`${a}+${b}=${n} mL。`);});
  add('subtract','calc',3,'S IV-2',()=>{let a=R(2,8)*1000,b=R(100,1999);return q(`原有 ${a/1000} 公升水，剩下 ${b} 毫升，用掉幾毫升？`,a-b,C,`${a}−${b}=${a-b}。`);});
  add('borrow','calc',4,'S IV-1',()=>{let [a,b]=R(0,2)===0?P(s.sub):[R(5,10)*1000+R(0,400),R(1,4)*1000+R(500,999)],n=a-b;return fill(`${Math.floor(a/1000)} 公升 ${a%1000} 毫升減 ${Math.floor(b/1000)} 公升 ${b%1000} 毫升＝？`,[Math.floor(n/1000),n%1000],['公升','毫升'],'不夠減時借1公升，等於1000毫升。',`${a}−${b}=${n} mL。`);});
  add('cups','apply',4,'S II-3',()=>{let l=R(2,7),n=R(1,15),v=l*1000+n*100;return fill(`水壺可倒滿 ${l} 個1公升杯和 ${n} 個100毫升杯，容量是多少？`,[v,Math.floor(v/1000),v%1000],['總毫升','公升','剩餘毫升'],C,`${l*1000}+${n*100}=${v}。`);});
  add('estimate','unit',4,'S I',()=>multi('哪些容量估測合理？',['大瓶飲料約2公升','小量杯約50毫升'],['水桶只有5毫升','一口水約10公升'],'想像實際物品大小。','少量用毫升，桶裝多用公升。'));
  add('compare-sum','calc',5,'S III-2',()=>{let a=R(1,6)*1000,b=R(100,3500),c=a+b+R(-1,1)*R(1,99);return cmp(`${a/1000} 公升＋${b} 毫升 □ ${c} 毫升`,a+b,c,C);});
  add('table','apply',5,'C V',()=>{let a=R(1,3)*1000+R(10,999),b=R(1,2)*1000+R(10,999);return q(`甲店的水每瓶 ${a} 毫升，乙店每瓶 ${b} 毫升，各買一瓶共幾毫升？`,a+b,'兩瓶容量相加。',`${a}+${b}=${a+b}。`);});
 }else{
  const nd=()=>R(0,3)===0?P(s.frac):(()=>{let d=R(3,12);return [R(1,d-1),d]})();const fq=(t,n,d,m)=>fill(t,[n,d],['分子','分母'],F,`取${n}份，共${d}等份，記作${n}/${d}。`,m);
  add('equal','equal',1,'Y III; S XIII-5',()=>ch('哪個情況能用四分之一表示？','一張紙平分4份取1份',['隨意剪成4塊取1塊','平分3份取1份','平分4份取2份'],'每份必須一樣大。','四等份取一份就是1/4。'));
  add('shaded','symbol',1,'S XIII-1',()=>{let [n,d]=nd();return fq('塗色部分是整體的幾分之幾？',n,d,strip(d,n));});
  add('unit','symbol',1,'Y III-5',()=>{let d=R(2,12);return fq('塗色的一份是整體的幾分之幾？',1,d,strip(d,1));});
  for(const k of ['numerator','denominator'])add(k,'symbol',1,'Y III-12/13',()=>{let [n,d]=nd();return q(`${n}/${d} 的${k==='numerator'?'分子':'分母'}是多少？`,k==='numerator'?n:d,'分子在上，分母在下。',`分子${n}，分母${d}。`);});
  add('reading','symbol',2,'Y III-12/13',()=>{let [n,d]=nd(),cn=['零','一','二','三','四','五','六','七','八','九','十','十一','十二','十三'];return ch(`${n}/${d} 讀作？`,`${cn[d]}分之${cn[n]}`,[`${cn[n]}分之${cn[d]}`,`${cn[d]}分之${cn[n+1]}`,`${cn[d+1]}分之${cn[n]}`],'先讀分母再讀分子。',`讀作${cn[d]}分之${cn[n]}。`);});
  add('remaining','quantity',2,'S XIII-4',()=>{let [n,d]=nd();return fq('沒有塗色的部分是整體的幾分之幾？',d-n,d,strip(d,n));});
  add('discrete','quantity',2,'Y I-7; S XIII-2',()=>{let [n,d]=nd();return fq(`一盒有${d}顆球，拿了${n}顆，占幾分之幾盒？`,n,d,strip(d,n,true));});
  add('unit-count','sequence',2,'Y III-5',()=>{let [n,d]=nd();return q(`${n}/${d} 裡有幾個 1/${d}？`,n,'分子表示單位分數的個數。',`${n}/${d} 是${n}個1/${d}。`);});
  add('parts-to-count','quantity',3,'Y II-2; S XIII-3',()=>{let [n,d]=nd(),k=R(1,3);return q(`一袋有${d*k}顆糖，平分${d}份。${n}/${d}袋有幾顆？`,n*k,'先算每份有幾顆。',`每份${k}顆，${n}份有${n*k}顆。`);});
  add('count-to-parts','quantity',3,'Y II-2',()=>{let [n,d]=nd(),k=R(2,4);return fq(`一盒${d*k}顆珠子，平分${d}份，拿${n*k}顆，是幾分之幾盒？`,n,d);});
  add('compare','compare',3,'Y I-8; K 9-4',()=>{let d=R(3,12),a=R(1,d-1),b=R(1,d-1);return cmp(`${a}/${d} □ ${b}/${d}`,a,b,'同分母比較分子。',strip(d,a,false,'圖一')+strip(d,b,false,'圖二'));});
  add('next','sequence',3,'K 9-3',()=>{let d=R(5,12),n=R(2,d-2);return fq(`${n-1}/${d}、${n}/${d}、下一個分數是？`,n+1,d);});
  add('whole','equal',4,'Y III; S XIII-3',()=>{let d=R(2,12);return fq(`整條色帶平分${d}份，全部塗色是幾分之幾條？`,d,d,strip(d,d));});
  add('which','equal',4,'S XIII-5',()=>{let d=R(3,8),n=R(1,d-2);return ch(`哪一圖表示 ${n}/${d}？`,'圖一',['圖二','圖三'],F,`圖一${d}等份，塗${n}份。`,strip(d,n,false,'圖一')+strip(d,n+1,false,'圖二')+strip(d+1,n,false,'圖三'));});
  add('missing','sequence',4,'K 9-3',()=>{let d=R(5,12),n=R(2,d-2);return q(`${n-1}/${d}、□/${d}、${n+1}/${d}，空格分子是多少？`,n,'每次多一個單位分數。',`分子是${n}。`);});
  add('paint','quantity',4,'Y II-2; S XIII-5',()=>{let [n,d]=nd();return {type:'area-paint',q:`把${d}個等大的方格當成整體，塗出${n}/${d}。`,ans:n,cols:d%2===0?d/2:d,rows:d%2===0?2:1,paintLabel:'每格是一個等份',hint1:F,hint2:`塗${n}格。`,ex:`${d}等份中塗${n}份就是${n}/${d}。`,diagnose:()=>F};});
  add('compare-discrete','compare',5,'Y I-8',()=>{let [a,b,d]=R(0,3)===0?P(s.fcompare):[R(1,8),R(1,8),10];return cmp(`一袋有${d}顆糖，${a}顆 □ ${b}/${d}袋（比較數量）`,a,b,'把分數換成顆數。');});
  add('largest','compare',5,'K 9-4',()=>{let d=R(5,12),a=R(1,d-3);return ch('同一個整體，哪個分數最大？',`${a+2}/${d}`,[`${a}/${d}`,`${a+1}/${d}`],'分母相同，分子越大取的份數越多。',`${a+2}/${d}最大。`);});
  add('grouped','quantity',5,'Y II-2; AI extension',()=>{let d=R(3,8),n=R(1,d-1),k=R(2,4);return fill(`一盒${d*k}顆糖平分${d}份，取${n}/${d}盒，拿了幾顆？剩幾顆？`,[n*k,(d-n)*k],['拿走','剩下'],'先求一份幾顆。',`每份${k}顆，拿${n*k}顆，剩${(d-n)*k}顆。`);});
 }
 return B;
}
// Shared with the school mock exam, which reuses these builders without a unit page.
window.MATH_UNIT_BANK_789=(slug,l)=>configs[slug]?bank(slug,l,window.MATH_SOURCE_DATA):[];
const slug=location.pathname.split('/').filter(Boolean).filter(x=>x!=='index.html').pop();if(configs[slug])window.MATH_LESSON={...configs[slug],slug,bank:l=>bank(slug,l,window.MATH_SOURCE_DATA)};else if(!/\/school\//.test(location.pathname))throw Error('Unknown unit');})();
