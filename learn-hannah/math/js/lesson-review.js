(function review(win){
 const grid=(c,r,n,half=false)=>`<svg width="200" viewBox="0 0 ${c*24+8} ${r*24+8}" style="max-width:100%;height:auto" role="img" aria-label="${n}個完整方格${half?'和兩個半格':''}">${Array.from({length:c*r},(_,i)=>{let x=4+i%c*24,y=4+Math.floor(i/c)*24;return `<rect x="${x}" y="${y}" width="24" height="24" stroke="currentColor" fill="${i<n?'#77b9a2':'none'}"/>${half&&i>=n&&i<n+2?`<path d="M${x} ${y}h24v24Z" fill="#77b9a2" stroke="currentColor"/>`:''}`}).join('')}</svg>`;
 const angle=(d,len=45)=>{let rad=d*Math.PI/180;return `<svg width="95" viewBox="0 0 100 100" role="img" aria-label="${d===90?'直角':d<90?'銳角':'鈍角'}"><path d="M${50+len} 75H50L${50+len*Math.cos(rad)} ${75-len*Math.sin(rad)}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="75" r="3" fill="#77b9a2"/>${d===90?'<path d="M50 62h13v13" stroke="#77b9a2" fill="none" stroke-width="2"/>':''}</svg>`};
 const frac=(d,n)=>`<svg width="240" viewBox="0 0 ${d*28+8} 40" role="img" aria-label="${d}等份，塗${n}份" style="max-width:100%">${Array.from({length:d},(_,i)=>`<rect x="${4+i*28}" y="4" width="28" height="28" fill="${i<n?'#77b9a2':'none'}" stroke="currentColor"/>`).join('')}</svg>`;
 const cup=`<svg width="170" viewBox="0 0 170 150" role="img" aria-label="量杯每小格100毫升，水面700毫升"><rect x="23" y="42" width="65" height="77" fill="#77b9d8"/><path d="M23 9V119H88V9" fill="none" stroke="currentColor" stroke-width="2"/>${Array.from({length:11},(_,i)=>`<path d="M88 ${119-i*11}h${i%2?7:14}" stroke="currentColor"/>${i%2===0?`<text x="108" y="${123-i*11}" font-size="11" fill="currentColor">${i*100}</text>`:''}`).join('')}<text x="108" y="142" font-size="12" fill="currentColor">mL</text></svg>`;
 const dots=`<svg width="240" viewBox="0 0 240 80" role="img" aria-label="三組各四顆，合計十二顆">${[0,1,2].map(g=>`<rect x="${g*80+4}" y="8" width="72" height="64" rx="8" fill="none" stroke="currentColor"/>${Array.from({length:4},(_,i)=>`<circle cx="${g*80+25+i%2*30}" cy="${25+Math.floor(i/2)*30}" r="9" fill="#77b9a2"/>`).join('')}`).join('')}</svg>`;
 const lessons={
 5:{name:"五、角",summary:"認識角的部位・比較角的大小・三種角・正方形與長方形",items:[
 ["認識角","一個角由一個頂點與兩條從頂點出發的直邊組成。用手指找出兩條邊相交的地方。","例如剪刀張開的兩片刀刃可看成角的兩邊。",angle(60)],
 ["角的大小","只看兩邊張開的程度，不看邊長，也不看圖形朝哪個方向。","用透明紙描下角，讓兩個頂點和一條邊重合，再比另一條邊。",angle(45,28)+angle(45,45)],
 ["直角、銳角、鈍角","拿三角板的直角比一比：比直角小是銳角，一樣大是直角，比直角大但小於平角是鈍角。","旋轉後的直角仍是直角。",angle(45)+angle(90)+angle(135)],
 ["正方形和長方形","兩種圖形都有四個直角。正方形四邊等長；長方形兩組對邊分別等長。","畫圖時先找直角，再數方格間隔確認邊長。",`<svg width="220" viewBox="0 0 220 85" role="img" aria-label="正方形及長方形"><rect x="10" y="10" width="65" height="65" fill="none" stroke="currentColor" stroke-width="2"/><rect x="100" y="20" width="110" height="45" fill="none" stroke="currentColor" stroke-width="2"/></svg>`],
 ["常見易錯","不要把邊長當角的大小；數圖形的直角要逐一檢查。剪開或拼合圖形後，重新確認每個新頂點。","遇到不確定的角，用三角板比對，不只靠看起來像不像。"]]},
 6:{name:"六、面積",summary:"平方公分・方格點數・切割拼湊・面積估測",items:[
 ["認識平方公分","邊長1公分的正方形面積是1平方公分，記成 cm²。面積是平面占的大小，不是周圍的長度。","每一個完整的單位格都算1平方公分。",grid(1,1,1)],
 ["數格子算面積","整齊排列的方格可以用每排格數乘排數；不規則圖形要只數覆蓋的格。","每排4格、有3排：4 × 3＝12平方公分。",grid(4,3,12)],
 ["切割與拼湊","兩個恰好一半的單位格可合成一整格。剪開再拼起來，沒有遺失或重疊時面積不變。","6個整格加2個半格＝7平方公分。",grid(4,2,6,true)],
 ["比較與估測","比較圖形時先數格數；不規則邊界可把接近半格的部分配對估算。","形狀不同，面積仍可能一樣；估算不一定等於精確值。",grid(4,2,6)+grid(3,3,6)],
 ["常見易錯","不要把周長和面積混淆，也不要把沒有塗色的格算進去。","估測先數整格，再處理零碎的部分。"]]},
 7:{name:"七、除法",summary:"平分與分裝・商與餘數・直式驗算・生活應用",items:[
 ["平分和分裝","平分知道幾人，求每人幾個；分裝知道每組幾個，求可分幾組。","12顆球分給3人，每人4顆；每4顆裝一組，可分3組。",dots],
 ["除法算式","17 ÷ 5＝3 餘 2。17是被除數、5是除數、3是商、2是餘數。","餘數必須比除數小；0除以非零數等於0，除數不能是0。"],
 ["直式與驗算","用乘法找商：5 × 3＝15，再從17減15，剩2。","驗算：5 × 3＋2＝17。",`<svg width="160" viewBox="0 0 160 120" role="img" aria-label="17除以5商3餘2"><text x="84" y="20" fill="currentColor">3</text><path d="M49 30h95M49 30v36" fill="none" stroke="currentColor" stroke-width="2"/><text x="25" y="52" fill="currentColor">5</text><text x="75" y="52" fill="currentColor">17</text><text x="61" y="74" fill="currentColor">− 15</text><path d="M55 82h85" stroke="currentColor"/><text x="84" y="104" fill="currentColor">2</text></svg>`],
 ["最多與至少","17顆球，每5顆裝一盒，最多裝滿3盒，剩2顆；要全部裝起來則至少需要4盒。","看題目問「裝滿」還是「全部裝完」，不要一律加1。"],
 ["常見易錯","餘數是0就剛好分完；用商與餘數反推被除數時，要先乘除數再加餘數。","除以1仍是原數；非零數除以自己等於1。"]]},
 8:{name:"八、公升和毫升",summary:"容量量感・量杯刻度・單位換算・比較與加減",items:[
 ["容量與單位","公升（L）用於較大容量，毫升（mL）用於較小容量。1公升＝1000毫升。","例如水壺750毫升，水桶10公升。"],
 ["讀量杯刻度","先找兩個標示刻度的差，再除以中間的小格間隔數；眼睛平視水面。","圖中每格100毫升，水面是700毫升。",cup],
 ["公升毫升換算","先把公升換成毫升，再加上剩餘毫升。","2公升35毫升＝2000＋35＝2035毫升。反過來，3040毫升＝3公升40毫升。"],
 ["比較與加減","不同單位先統一。滿1000毫升進1公升；不夠減時向公升借1，換成1000毫升。","1公升800毫升＋500毫升＝2公升300毫升。3公升－1850毫升＝1公升150毫升。"],
 ["常見易錯","不要把2公升5毫升寫成2500毫升；它是2005毫升。","先寫單位再計算，看清題目要求的是公升、毫升，還是兩者都填。"]]},
 9:{name:"九、分數",summary:"等分・分子分母・連續量與離散量・同分母比較",items:[
 ["先找整體和等份","分數表示把一個整體平分後取了幾份。每份必須一樣大。","一條紙帶平分成4份，取1份就是四分之一。",frac(4,1)],
 ["分子與分母","3/8讀作八分之三；下面的8是分母，表示平分8份，上面的3是分子，表示取3份。","3/8是3個1/8；8/8代表整個。",frac(8,3)],
 ["連續量與離散量","整條色帶可平分，一盒物品也可平分。例如12顆球平分成4份，每份3顆。","取其中2份，就是2/4盒，也就是6顆。",`<svg width="240" viewBox="0 0 240 70" role="img" aria-label="四組各三顆，其中兩組塗色">${Array.from({length:4},(_,g)=>`<rect x="${g*60+3}" y="4" width="54" height="62" rx="8" fill="none" stroke="currentColor"/>${Array.from({length:3},(_,i)=>`<circle cx="${g*60+30}" cy="${16+i*19}" r="7" fill="${g<2?"#77b9a2":"none"}" stroke="currentColor"/>`).join("")}`).join("")}</svg>`],
 ["分數的順序與大小","同一整體且分母相同，分子越大，分數越大。","1/5、2/5、3/5依序增加；3/5比2/5大。",frac(5,3)+frac(5,2)],
 ["常見易錯","先確認是哪個整體，再數等份，不要只看物品總數。不同大小的整體，即使分數相同，實際份量也不一定相同。","例如半個大蛋糕和半個小蛋糕不一定一樣多。"]]}
 };
 win.MATH_REVIEW={
 home:id=>{const u=lessons[id];return `<section class="card" aria-labelledby="reviewTitle" style="margin-bottom:14px;text-align:left"><h3 id="reviewTitle" style="margin:0 0 6px;color:var(--main)">📖 先學習・本課重點</h3><p style="line-height:1.65;margin:0 0 10px">${u.summary}</p><button class="btn" id="conceptBtn" style="width:100%">閱讀重點與解題範例</button><p class="muted" style="font-size:13px;margin:8px 0 0">已經熟悉了？也可以直接選下方關卡。</p></section>`;},
 page:id=>{const u=lessons[id];return `<div class="hero"><h2>📖 ${u.name}</h2><p>先理解、看範例，再開始練習</p></div><div class="concept-grid">${u.items.map(([h,p,ex,svg],i)=>`<section class="concept-item"><h4>${i+1}. ${h}</h4><p>${p}</p>${svg?`<div class="mini-fig" style="flex-wrap:wrap">${svg}</div>`:''}<p style="border-left:3px solid var(--main);padding-left:10px;margin-top:10px"><b>${i===u.items.length-1?'提醒':'例子'}</b>：${ex}</p></section>`).join('')}</div><div class="row" style="justify-content:center;margin:20px 0;flex-wrap:wrap"><a class="btn" href="#/">✓ 看完了・選擇關卡</a><a class="btn ghost" href="#/play">繼續目前關卡</a></div>`;}
 };
})(window);
