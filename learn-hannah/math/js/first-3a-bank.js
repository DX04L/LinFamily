function firstBank(u,l){const R=(a,b)=>a+Math.floor(Math.random()*(b-a+1)),B=[],add=(k,s,build)=>B.push({key:'3a-'+u+'-'+k+'-'+l,topic:s,skill:s,level:l,build}),num=(q,ans,ex,s,extra)=>({type:'number',q,ans,fieldLabels:['答案'],ex,hint1:ex,hint2:ex,diagnose:()=>ex,parentPatternId:'3a-u'+u+'-'+s,...extra}),ch=(q,a,wrong,ex,s)=>({type:'choice',q,opts:[String(a),...new Set(wrong.map(String).filter(x=>x!==String(a)))],a:0,ex,hint1:ex,hint2:ex,diagnose:()=>ex,parentPatternId:'3a-u'+u+'-'+s});
if(u===1){
add('line-unmarked-tick','sequence',()=>{const step=[10,20,50,100][R(l<3?0:1,l<3?1:3)],start=R(2,14)*500,steps=6,k=R(1,5),end=start+step*steps,x=i=>26+i*43,title='數線從 '+start+' 到 '+end+'，等分成 '+steps+' 大小相同的格子。從左端往右數第 '+k+' 格的終點是幾？',media='<svg viewBox="0 0 310 85" width="310" role="img" aria-label="整數數線"><line x1="26" y1="41" x2="294" y2="41" stroke="currentColor" stroke-width="2"/><path d="M294 41l-8 -4v8z" fill="currentColor"/>'+Array.from({length:steps+1},(_,i)=>'<path d="M'+x(i)+' 32v18" stroke="currentColor" stroke-width="2"/>').join('')+'<path d="M'+x(k)+' 21l-7 -10h14z" fill="#b44"/><text x="26" y="71" text-anchor="middle" fill="currentColor">'+start+'</text><text x="'+x(steps)+'" y="71" text-anchor="middle" fill="currentColor">'+end+'</text></svg>';return num(title,start+step*k,'先算每格是多少：用兩端的差除以格數。再從左端往右加 '+k+' 個這樣的格。','sequence',{parentPatternId:'3a-u1-line-unmarked-tick',sourceStatus:'cross-edition-source-form',media});});

add('digit-range-difference','compare',()=>{let a=R(1,3),b=R(4,6),c=R(7,9),hi=c*1000+b*100+a*10,lo=a*1000+b*10+c;return num('用 0、'+a+'、'+b+'、'+c+' 各一次排成最大和最小四位數，兩數相差多少？',hi-lo,'最大數 '+hi+'，最小數 '+lo+'（千位不能是0），再相減。','compare');});
add('mixed-regroup','place',()=>{let a=R(1,6),b=R(10,19),c=R(1,9);return num(a+' 個千、'+b+' 個百和 '+c+' 個十合起來是多少？',a*1000+b*100+c*10,'10個百可以換成1個千，各位值合併。','place');});
add('inverse-line','sequence',()=>{let s=R(1,50),k=R(1,9);return num('小動物沿數線往右移 '+k+' 格，停在 '+(s+k)+'，牠原本在哪個數？（每格1）',s,'由終點向左退回原本移動的格數。','sequence')});
add('zero-min','compare',()=>{let a=R(1,3),b=R(4,6),c=R(7,9);return num('用 0、'+a+'、'+b+'、'+c+' 各一次排成最小的四位數。',1000*a+10*b+c,'千位不能是0；先放最小非零數，再放0，最後由小到大。','compare')});
add('readzero','place',()=>{let a=R(1,9),d=R(1,9),n=a*1000+d;return ch('「'+n+'」的正確讀法是哪一個？',['','一','二','三','四','五','六','七','八','九'][a]+'千零'+['','一','二','三','四','五','六','七','八','九'][d],[a+'千'+d+'十',a+'百零'+d,a+'千'+d+'百'],'百位、十位都是0，讀一個零。','place')});
add('place','place',()=>{let a=R(1000,9999),p=[1,10,100,1000][R(0,3)];return num(a+' 的'+({1:'個',10:'十',100:'百',1000:'千'}[p])+'位數字是多少？',Math.floor(a/p)%10,'依位值讀取數字。','place')});
add('compose','place',()=>{let a=R(1,9),b=R(0,9),c=R(0,9),d=R(0,9);return num(a+' 個千、'+b+' 個百、'+c+' 個十、'+d+' 個一合起來是多少？',a*1000+b*100+c*10+d,'依位值相加。','place')});
add('regroup','place',()=>{let a=R(10,90),b=R(0,9);return num(a+' 個百和 '+b+' 個十合起來是多少？',100*a+10*b,'每個百是100，每個十是10。','place')});
add('compare','compare',()=>{let a=R(1000,9999),b=R(1000,9999);return ch(a+' □ '+b,a>b?'＞':a<b?'＜':'＝',['＞','＜','＝'],'從千位開始比較。','compare')});
add('sequence','sequence',()=>{let a=R(2,8)*1000,b=l<3?100:10;return num(a+'、'+(a-b)+'、'+(a-2*b)+'、□，空格是多少？',a-3*b,'每次減少 '+b+'。','sequence')});
add('line','sequence',()=>{let a=R(100,900)*10,b=10*R(1,5);return num('數線從 '+a+' 向右移 '+b+'，到達哪個數？',a+b,'向右表示增加。','sequence')});
add('digits','compare',()=>{let d=[R(1,3),R(4,5),R(6,7),R(8,9)];return num('用 '+d.slice().reverse().join('、')+' 各一次排出最小四位數。',Number(d.join('')),'由小到大排列。','compare')});}
if(u===2){
add('enough-money','apply',()=>{let a=R(200,900),b=R(200,900),d=R(10,80)*(R(0,1)?1:-1),m=a+b+d;return ch('買兩樣物品分別要 '+a+' 元和 '+b+' 元，帶 '+m+' 元夠不夠？',d>=0?'夠':'不夠',['夠','不夠'],'先算總價 '+(a+b)+' 元，再與帶的錢比較。','apply');});
add('original-price','apply',()=>{let p=R(1200,4500),d=R(100,1800);return num('商品特價 '+p+' 元，比原價便宜 '+d+' 元。原價是多少元？',p+d,'原價＝特價＋減少的金額。','apply')});
add('round-add','calc',()=>{let a=R(2,7)*1000+R(1,49),b=R(1,2)*1000+R(1,49),s=Math.round((a+b)/1000)*1000;return ch('估算 '+a+'＋'+b+'，最接近哪個整千數？',s,[s-1000,s+1000,s+2000],'兩個數都接近整千數，先估算再相加。','calc')});
add('plus','calc',()=>{let a=R(1000,4500),b=R(1000,4500);return num(a+' ＋ '+b+' ＝？',a+b,'位值對齊，逐位相加，滿十進一。','calc')});
add('minus','calc',()=>{let a=R(4000,9999),b=R(1000,a-1);return num(a+' － '+b+' ＝？',a-b,'位值對齊，不夠減向前借一。','calc')});
add('money','apply',()=>{let a=R(1200,8000),b=R(1000,a);return num('有 '+a+' 元，買物品花 '+b+' 元，還剩多少元？',a-b,'總金額減支出。','apply')});
add('total','apply',()=>{let a=R(1000,4000),b=R(1000,4000);return num('兩組各募集 '+a+' 元、'+b+' 元，共多少元？',a+b,'把兩部分相加。','apply')});
add('compare','apply',()=>{let a=R(1000,7000),b=R(100,2000);return num('甲有 '+a+' 張票，乙比甲多 '+b+' 張，乙有幾張？',a+b,'乙較多，使用加法。','apply')});
add('inverse','inverse',()=>{let a=R(1000,4500),b=R(1000,4500);return num('□ ＋ '+a+' ＝ '+(a+b)+'，□是多少？',b,'用總數減去已知部分。','inverse')});}
if(u===3){
add('visual-ruler-offset','measure',()=>{const a=R(2,8),b=R(12,19),scale=R(1,5),base=10*scale,dx=i=>22+12*i,title='紙帶左端在 '+scale+' 公分刻度右邊 '+a+' 小格，右端在 '+(scale+1)+' 公分刻度右邊 '+(b-10)+' 小格。每小格是 1 毫米。這條紙帶長幾毫米？',media='<svg viewBox="0 0 284 92" width="284" role="img" aria-label="紙帶兩端都沒有對齊零點的直尺示意"><rect x="'+dx(a)+'" y="12" width="'+(dx(b)-dx(a))+'" height="14" fill="#be5858"/><line x1="'+dx(a)+'" x2="'+dx(a)+'" y1="24" y2="39" stroke="currentColor" stroke-dasharray="2 2"/><line x1="'+dx(b)+'" x2="'+dx(b)+'" y1="24" y2="39" stroke="currentColor" stroke-dasharray="2 2"/><line x1="22" x2="262" y1="40" y2="40" stroke="currentColor" stroke-width="2"/>'+Array.from({length:21},(_,i)=>'<path d="M'+dx(i)+' 40v'+(i%10===0?20:i%5===0?14:8)+'" stroke="currentColor"/>'+(i%10===0?'<text x="'+dx(i)+'" y="77" text-anchor="middle" fill="currentColor">'+(scale+i/10)+'</text>':'')).join('')+'<text x="144" y="90" text-anchor="middle" fill="currentColor" font-size="9">公分（圖供判讀，不按實物大小）</text></svg>';return num(title,b-a,'把兩端讀數換成毫米：'+(base+b)+' 減 '+(base+a)+'，得到紙帶長度。','measure',{parentPatternId:'3a-u3-visual-ruler-offset',sourceStatus:'curriculum-supplement',media});});

add('mixed-subtract','apply',()=>{let c=R(15,80),m=R(1,c*10-1);return num('一條 '+c+' 公分長的繩子，剪掉 '+m+' 毫米，剩下幾毫米？',c*10-m,'先把公分乘10換成毫米，再減。','apply')});
add('overlap','apply',()=>{let a=R(45,100),b=R(30,90),c=R(5,20);return num('兩條紙帶分別長 '+a+'、'+b+' 毫米，黏合時重疊 '+c+' 毫米，接好後共長幾毫米？',a+b-c,'兩段長度相加後扣掉重疊長度。','apply')});
add('convert','convert',()=>{let a=R(1,30),b=R(0,9);return num(a+' 公分 '+b+' 毫米等於多少毫米？',10*a+b,'1公分＝10毫米。','convert')});
add('reverse','convert',()=>{let a=R(1,30),b=R(0,9);return ch(10*a+b+' 毫米等於多少？',a+' 公分 '+b+' 毫米',[a+' 公分 '+(b+1)+' 毫米',(a+1)+' 公分 '+b+' 毫米',b+' 公分 '+a+' 毫米'],'每10毫米換成1公分。','convert')});
add('ruler','measure',()=>{let a=R(1,30),b=a+R(1,80);return num('物品左端對準尺上 '+a+' 毫米，右端 '+b+' 毫米，長多少毫米？',b-a,'右端刻度減左端刻度。','measure')});
add('compare','compare',()=>{let a=R(1,30),b=R(1,300);return ch(a+' 公分 □ '+b+' 毫米',a*10>b?'＞':a*10<b?'＜':'＝',['＞','＜','＝'],'先換成同一單位。','compare')});
add('add','apply',()=>{let a=R(10,150),b=R(10,150);return num('兩段繩長 '+a+' 毫米、'+b+' 毫米，接起來共多少毫米（不重疊）？',a+b,'長度相加。','apply')});
add('unit','measure',()=>ch('測量一張紙的厚度，哪個單位比較適合？','毫米',['公升','公斤','公里'],'短小長度適合用毫米。','measure'));}
if(u===4){
add('buy-get-free','apply',()=>{let p=R(100,250),k=R(2,4),g=R(1,3);return num('每包商品 '+p+' 元，店家每買 '+k+' 包送 1 包。要帶回 '+((k+1)*g)+' 包，按活動購買最少須付幾元？',p*k*g,'每組取得 '+(k+1)+' 包，只需支付 '+k+' 包的費用。','apply');});
add('max-product-digits','calc',()=>{let a=R(1,3),b=R(4,6),c=R(7,9),k=R(2,8);return num('用 '+a+'、'+c+'、'+b+' 各一次排成一個三位數，再乘 '+k+'，最大的乘積是多少？',(100*c+10*b+a)*k,'乘數固定且為正數，先排出最大的三位數再相乘。','calc');});
add('missing-digit','calc',()=>{let a=R(1,9),b=R(0,9),c=R(1,9),k=R(2,9),n=100*a+10*b+c;return num(a+'□'+c+' × '+k+' ＝ '+(n*k)+'，□中應填哪個數字？',b,'用乘積除以乘數得到原數，找出十位數字。','calc')});
add('subtract-then-multiply','apply',()=>{let a=R(450,950),b=R(100,a-50),k=R(2,8);return num('每天收到 '+a+' 元，花掉 '+b+' 元，剩下全部存起來。'+k+' 天共存多少元？', (a-b)*k,'先求每天存多少，再乘天數。','apply')});
add('three-factors','apply',()=>{let a=R(2,5),b=R(2,5),c=R(3,8);return num('有 '+a+' 個班，每班排 '+b+' 排，每排 '+c+' 人，共有多少人？',a*b*c,'先求一班的人數，再乘班級數。','apply')});
add('budget','apply',()=>{let p=R(120,350),k=R(2,5),cash=p*k+R(1,200);return num('一盒文具 '+p+' 元，買 '+k+' 盒，付 '+cash+' 元，找回幾元？',cash-p*k,'先算總價，再從付款扣除。','apply')});
add('product','calc',()=>{let a=R(l<3?10:100,l<3?99:999),b=R(2,9);return num(a+' × '+b+' ＝？',a*b,'從個位開始乘，滿十進位。','calc')});
add('groups','apply',()=>{let a=R(12,99),b=R(2,9);return num('每盒有 '+a+' 個零件，'+b+' 盒共有多少個？',a*b,'每份量×份數。','apply')});
add('twogroups','apply',()=>{let a=R(10,80),b=R(10,80),c=R(2,5),d=R(2,5);return num('甲種每袋 '+a+' 個，有 '+c+' 袋；乙種每袋 '+b+' 個，有 '+d+' 袋，共幾個？',a*c+b*d,'分別相乘，再相加。','apply')});
add('multiple','apply',()=>{let a=R(10,90),b=R(2,9);return num('小安有 '+a+' 張貼紙，小明是他的 '+b+' 倍，小明有幾張？',a*b,'用原數乘倍數。','apply')});
add('zero','calc',()=>{let a=10*R(10,90),b=R(2,9);return num(a+' × '+b+' ＝？',a*b,'注意個位的0及進位。','calc')});
add('estimate','estimate',()=>{let a=R(2,8)*100,b=R(2,9);return ch('估算 '+(a+1)+' × '+b+'，最接近哪個數？',a*b,[a*b+100*b,a*b-100*b,a*b+100],'先把被乘數看成接近的整百數。','estimate')});}return B;}
const FIRST_UNITS={"1":{"id":1,"slug":"a-u1","name":"一、10000以內的數","desc":["位值與組成","比較與數線"],"skills":{"place":"位值","compare":"比較","sequence":"數線與數列"},"concept":[["位值","千、百、十、個依序排列。"],["比較","從最高位比較。"],["數線","向右增加，向左減少。"]]},"2":{"id":2,"slug":"a-u2","name":"二、四位數的加減","desc":["直式加減","生活應用"],"skills":{"calc":"加減計算","apply":"生活應用","inverse":"未知數"},"concept":[["加法","對齊位值，滿十進位。"],["減法","不夠減就借位。"]]},"3":{"id":3,"slug":"a-u3","name":"三、毫米","desc":["公分與毫米","尺的使用"],"skills":{"convert":"換算","measure":"測量","compare":"比較","apply":"應用"},"concept":[["換算","1公分＝10毫米。"],["測量","末端刻度減起點刻度。"]]},"4":{"id":4,"slug":"a-u4","name":"四、乘法","desc":["二、三位數乘一位數","倍數、兩組合計"],"skills":{"calc":"乘法計算","apply":"應用","estimate":"估算"},"concept":[["乘法","相同份量重複相加。"],["直式","逐位相乘並進位。"]]}};
if(typeof module==='object'&&module.exports)module.exports={firstBank,FIRST_UNITS};else{window.First3ABank=firstBank;const slug=location.pathname.split('/').filter(Boolean).filter(x=>x!=='index.html').pop();const e=Object.entries(FIRST_UNITS).find(([n,u])=>u.slug===slug);if(e){const [n,u]=e;window.MATH_LESSON={...u,term:'3 上・研究試行',storeKey:'linfamily_learn_math_3a_u'+n+'_v1',bank:l=>firstBank(+n,l)};}}