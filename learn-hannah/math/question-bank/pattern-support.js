(function makeSupport(win){
 const db=win.MATH_PATTERN_BANK, sample=db.samples, pMap=new Map();
 for(const p of db.patterns)for(const k of p.keys){let key=p.unit+":"+k;const a=pMap.get(key)||[];a.push(p);pMap.set(key,a);}
 win.MATH_PATTERN_MATCH=(u,k)=>pMap.get(u+":"+k)||[];
 win.MATH_PATTERN_WEIGHT=(u,k)=>{let p=win.MATH_PATTERN_MATCH(u,k);return (p.length?1+Math.round(2*Math.max(...p.map(x=>x.frequency))):1)+Math.round(win.MATH_PAIRED_PRIORITY?.(u,k)||0);};
 win.MATH_PATTERN_BUILDERS=(u,l)=>{
  const B=[],R=(a,b)=>Math.floor(Math.random()*(b-a+1))+a,sh=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){let j=R(0,i);[a[i],a[j]]=[a[j],a[i]];}return a;};
  const add=(key,level,skill,parentPatternId,sampleId,fn)=>{if(l===level)B.push({key:"pattern-"+key,topic:"pattern-"+key,skill,level,build:()=>({...fn(),parentPatternId,sampleId,source:sample[sampleId].sourceId+" "+sample[sampleId].item})});};
  const choice=(q,opts,a,h,ex,media)=>({type:"choice",q,opts,a,hint1:h,hint2:ex,ex,media,diagnose:()=>h});
  const fill=(q,ans,fieldLabels,h,ex)=>({type:"fill-many",q,ans,fieldLabels,hint1:h,hint2:ex,ex,diagnose:()=>h});
  const seq=(q,opts,correct,h,ex,media)=>({type:"sequence",q,opts,correct,hint1:h,hint2:ex,ex,media,diagnose:()=>h});
  const grid=(n)=>`<svg width="104" viewBox="0 0 104 82" role="img" aria-label="方格圖">${Array.from({length:16},(_,i)=>`<rect x="${8+i%4*20}" y="${1+Math.floor(i/4)*20}" width="20" height="20" stroke="currentColor" fill="${i<n?'#77b9a2':'none'}"/>`).join("")}</svg>`;
  if(u===6)add("area-order",3,"compare","6-order","areaOrder",()=>{let raw=sample.areaOrder.areas.map(x=>x+R(-1,1));if(new Set(raw).size!==4)raw=sample.areaOrder.areas;let nums=sh(raw),labels=nums.map((_,i)=>"圖"+(i+1)),correct=nums.map((_,i)=>i).sort((a,b)=>nums[b]-nums[a]);return seq("每格1平方公分，將四圖面積由大到小排序。",labels,correct,"先數每張圖的塗色格，再比較。",correct.map(i=>labels[i]+"："+nums[i]+"平方公分").join("；"),nums.map((n,i)=>`<div style="display:inline-block;text-align:center">${grid(n)}<div>${labels[i]}</div></div>`).join(""));});
  if(u===7)add("div-zero",1,"meaning","7-special","divZero",()=>{let d=R(0,2)===0?sample.divZero.divisor:R(2,9);return choice(`0 ÷ ${d} ＝？`,["0",String(d),"1"],0,"沒有任何物品，平分後每人仍是0。",`0 × ${d} ＝ 0，所以答案是0。`);});
  if(u===8){
   add("cap-order",3,"calc","8-compare","capOrder",()=>{let base=R(1,7)*1000,vals=sample.capOrder.values.map(x=>x-4000+base),labels=[`${base/1000} 公升`,`${base/1000} 公升 40 毫升`,`${base+4} 毫升`];return seq("將容量由大到小排序。",labels,[1,2,0],"先統一為毫升。",vals.slice().sort((a,b)=>b-a).join(" ＞ ")+" 毫升。");});
   add("cap-level",4,"read","8-measure","capLevel",()=>{let n=sample.capLevel.values[R(0,3)],max=n>1000?2000:1000,step=max/10;let options=sh([n,n-step,n+step]);let cup=v=>`<svg width="92" viewBox="0 0 92 130" role="img" aria-label="量杯刻度"><rect x="12" y="${110-100*v/max}" width="42" height="${100*v/max}" fill="#77b9d8"/><path d="M12 10V110H54V10" stroke="currentColor" fill="none"/>${Array.from({length:11},(_,i)=>`<path d="M54 ${110-i*10}h7" stroke="currentColor"/>${i%2===0?`<text x="64" y="${113-i*10}" font-size="9" fill="currentColor">${i*step}</text>`:""}`).join("")}<text x="64" y="126" font-size="9" fill="currentColor">mL</text></svg>`;return choice(`哪個量杯的水量是 ${n} 毫升？`,["圖1","圖2","圖3"],options.indexOf(n),"找出每小格容量，再對照水面。",`每格${step}毫升，指定水量是${n}毫升。`,options.map((v,i)=>`<div style="display:inline-block;text-align:center">${cup(v)}<div>圖${i+1}</div></div>`).join(""));});
  }
  if(u===9)add("frac-month",2,"quantity","9-quantity","fracMonth",()=>{let d=sample.fracMonth.whole,n=R(0,2)===0?sample.fracMonth.parts[0]:R(1,11);return fill(`一年有${d}個月，${n}個月是幾分之幾年？`,[n,d],["分子","分母"],"以一年為整體，月份是等份。",`${n}個月是${n}/${d}年。`);});
  return B;
 };
})(window);
