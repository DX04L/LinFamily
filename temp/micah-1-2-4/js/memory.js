/* Pure, dependency-free training data and scoring; no network or personal data. */
(function(root){
  'use strict';
  const verses=[
    {n:2, title:'廣場與聖殿', anchor:'聽 · 見證', symbol:'👂',
      story:'在廣場看見萬民同時側耳；大地也變成一隻耳朵。轉向聖殿，想像主耶和華作證。',
      chunks:[
        ['萬民哪，你們都要聽！','萬…／你…','廣場所有人'],
        ['地和其上所有的，也都要側耳而聽！','地…／也…','大地側耳'],
        ['主耶和華從他的聖殿','主…／從…','聖殿'],
        ['要見證你們的不是。','要…／你…','見證不是']
      ], contrast:'萬民「都要聽」；地和其上所有的「也都要側耳而聽」。'},
    {n:3, title:'聖殿門與高處', anchor:'出 · 降臨 · 步行', symbol:'⛰️',
      story:'想像聖殿的門打開，主耶和華離開居所，由高而下降臨，步行在地的高處。',
      chunks:[
        ['看哪，耶和華出了他的居所，','看…／耶…','門打開'],
        ['降臨步行地的高處。','降…／步…','走在高處']
      ], contrast:'第 2 節「從他的聖殿」；第 3 節「出了他的居所」。'},
    {n:4, title:'山、谷、火與水', anchor:'山 · 谷 · 蠟 · 水', symbol:'🔥',
      story:'看見眾山消化、諸谷崩裂；一根蠟燭在火中融化，水從山坡往下沖。',
      chunks:[
        ['眾山在他以下必消化，','眾…／在…／必…','山消化'],
        ['諸谷必崩裂，','諸…／必…','谷崩裂'],
        ['如蠟化在火中，','如蠟…／在…','火中蠟'],
        ['如水沖下山坡。','如水…／沖…','下坡水']
      ], contrast:'眾山「消化」、諸谷「崩裂」；蠟在「火中」、水沖下「山坡」。'}
  ];
  const chunks=verses.flatMap(v=>v.chunks.map(c=>({verse:v.n,text:c[0],cue:c[1],image:c[2]})));
  chunks.forEach((c,i)=>c.id=i);
  const full=verses.map(v=>v.chunks.map(c=>c[0]).join('')).join('\n');
  const normalize=s=>String(s||'').normalize('NFC').replace(/[\[［【](?:2|3|4)[\]］】]/gu,'').replace(/[\p{P}\p{Z}\s]/gu,'');
  const equal=(a,b)=>normalize(a)===normalize(b);
  function shuffle(a,random=Math.random){ const result=[...a];for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}return result; }
  // Ordered character-level minimum edit distance. Highlight replacements, omissions, additions.
  function compare(expected,actual){
    const a=[...normalize(expected)],b=[...normalize(actual)].slice(0,1000);
    const dp=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));
    for(let i=0;i<=a.length;i++)dp[i][0]=i;
    for(let j=0;j<=b.length;j++)dp[0][j]=j;
    for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
    let i=a.length,j=b.length,out=[];
    while(i||j){
      if(i&&j&&a[i-1]===b[j-1]&&dp[i][j]===dp[i-1][j-1]){out.push({type:'same',expected:a[--i],actual:b[--j]});}
      else if(i&&j&&dp[i][j]===dp[i-1][j-1]+1){out.push({type:'replace',expected:a[--i],actual:b[--j]});}
      else if(i&&dp[i][j]===dp[i-1][j]+1){out.push({type:'missing',expected:a[--i],actual:''});}
      else{out.push({type:'extra',expected:'',actual:b[--j]});}
    }
    const errors=dp[a.length][b.length];return {errors,exact:errors===0&&normalize(actual).length<=1000,percent:Math.max(0,Math.round(100*(1-errors/Math.max(1,a.length)))),parts:out.reverse()};
  }
  function weakCards(result){
    let pos=0;const ends=[];let end=0;
    for(const c of chunks){end+=normalize(c.text).length;ends.push(end);}
    const weak=new Set();
    for(const part of result.parts){
      if(part.type!=='same'){
        const i=ends.findIndex(x=>pos<x);
        weak.add(i<0?chunks.length-1:i);
      }
      if(part.expected)pos++;
    }
    return [...weak];
  }
  function blankStats(){return chunks.map(()=>({attempts:0,errors:0,hints:0,streak:0,last:0}));}
  function scoreCard(stats,id,{correct,hint},turn){
    const s=stats[id];s.attempts++;s.last=turn;
    if(hint)s.hints++;
    if(!correct)s.errors++;
    s.streak=correct&&!hint?s.streak+1:0;
    return s;
  }
  function pickCard(stats,lastId,turn,random=Math.random){
    const eligible=chunks.filter(c=>c.id!==lastId);
    let weighted=eligible.map(c=>{
      const s=stats[c.id],age=turn-s.last;
      const weight=s.attempts===0?10:(s.streak===0?Math.max(1,4+s.errors+s.hints)*(age>=3?2:.15):Math.max(.2,2/(s.streak+1))*(age>=6?2:.2));
      return {...c,weight};
    });
    const sum=weighted.reduce((s,c)=>s+c.weight,0);let r=random()*sum;
    return weighted.find(c=>(r-=c.weight)<0)||weighted[weighted.length-1];
  }
  const INTERVALS=[10*60e3,86400e3,3*86400e3,7*86400e3,14*86400e3,30*86400e3];
  function updateReview(record,passed,now=Date.now()){
    if(!passed)return {...record,level:0,due:now+2*60e3,failed:true};
    if(record?.failed)return {...record,level:0,due:now+INTERVALS[0],failed:false};
    // Repeating before the scheduled time must not skip future spaced reviews.
    const level=record?.due&&now<record.due?Math.max(0,record.level||0):Math.min(INTERVALS.length-1,record?.due?(record.level||0)+1:0);
    return {...record,level,due:record?.due&&now<record.due&&record.level===level?record.due:now+INTERVALS[level]};
  }
  const api={verses,chunks,full,normalize,equal,shuffle,compare,weakCards,blankStats,scoreCard,pickCard,updateReview};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MicahMemory=api;
})(typeof globalThis!=='undefined'?globalThis:this);
