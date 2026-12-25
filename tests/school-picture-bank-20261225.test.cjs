// Every picture answer is worked out again here from the figure spec and the question text only.
const test=require('node:test'),assert=require('node:assert/strict');
const F=require('../learn-hannah/school/exam-figures.js'),P=require('../learn-hannah/school/picture-bank.js'),A=require('../learn-hannah/school/exam-engine.js');
const subjects=require('../learn-hannah/school/subject-bank.json');
const ROUNDS=300,DIRS=['北','東北','東','東南','南','西南','西','西北'],CODES=['N','NE','E','SE','S','SW','W','NW'];
const kg=t=>{const m=t.match(/^(?:(\d+) 公斤)? ?(?:(\d+) 公克)?$/);assert(m&&(m[1]||m[2]),t);return (+m[1]||0)*1000+(+m[2]||0);};
const mins=t=>{const m=t.match(/^(?:(\d+) 小時)? ?(?:(\d+) 分鐘)?$/);assert(m&&(m[1]||m[2]),t);return (+m[1]||0)*60+(+m[2]||0);};
const int=t=>{const m=t.match(/^(\d+)( 度| 毫米| 元)?$/);assert(m,t);return +m[1];};
const cells=spec=>Object.fromEntries(spec.split(';').slice(1).map(x=>{const [t,xy]=x.split(':');return [t,xy.split(',').map(Number)];}));
const side=(a,b)=>DIRS[Math.round(((Math.atan2(b[0]-a[0],a[1]-b[1])*180/Math.PI+360)%360)/45)%8];
const rows=spec=>spec.split(';').slice(1).map(x=>x.split('='));
const nums=t=>[...t.matchAll(/\d+/g)].map(x=>+x[0]);
// Each solver returns a check of one option, so exactly one of the options has to be right.
const S={
 'pic-cylinder':(q,s)=>o=>int(o)===+s.split(',')[3],
 'pic-cylinder-add':(q,s)=>o=>int(o)===+s.split(',')[3]+nums(q)[0],
 'pic-line':(q,s)=>{const [,d,n]=s.split(',').map(Number);return o=>o.includes('/')?+o.split('/')[0]*d===n*+o.split('/')[1]:Math.round(+o*d)===n;},
 'pic-diameter':(q,s)=>o=>s.includes(o+':d'),'pic-radius':(q,s)=>o=>s.includes(o+':r'),
 'pic-scale':(q,s)=>o=>kg(o)===+s.split(',')[2],'pic-scale-small':(q,s)=>o=>kg(o)===+s.split(',')[2],
 'pic-scale-basket':(q,s)=>o=>kg(o)===+s.split(',')[2]-nums(q)[0],
 'pic-clocks':(q,s)=>{const [a,b]=s.split(';').map(x=>x.split(',').map(Number)).map(([h,m])=>h*60+m);assert(b>a&&b<720);return o=>mins(o)===b-a;},
 'pic-flag':(q,s)=>o=>o===DIRS[(CODES.indexOf(s)+4)%8]+'風','pic-flag-diagonal':(q,s)=>S['pic-flag'](q,s),
 'pic-thermometer':(q,s)=>o=>int(o)===+s.split(',')[3],
 'pic-thermometer-change':(q,s)=>o=>int(o)===+q.match(/氣溫是 (\d+) 度/)[1]-+s.split(',')[3],
 'pic-rain-gauge':(q,s)=>o=>int(o)===+s.split(',')[3],
 'pic-rain-most':(q,s)=>{const d=s.split(';').slice(1).map(x=>x.split(':')),m=Math.max(...d.map(x=>+x[1]));return o=>+d.find(x=>'星期'+x[0]===o)[1]===m;},
 'pic-rain-difference':(q,s)=>{const d=s.split(';').slice(1).map(x=>+x.split(':')[1]).filter(Boolean);return o=>int(o)===Math.max(...d)-Math.min(...d);},
 'pic-map':(q,s)=>{const [,b,a]=q.match(/^看圖，(..)在(..)的哪一邊？$/),c=cells(s);return o=>o===side(c[a],c[b])+'邊';},
 'pic-map-diagonal':(q,s)=>{const [,a,b]=q.match(/^看圖，從(..)看過去，(..)在哪一邊？$/),c=cells(s);return o=>o===side(c[a],c[b])+'邊';},
 'pic-map-route':(q,s)=>{const m=q.match(/從(..)出發，先往(.)走 (\d) 格，再往(.)走 (\d) 格/),c=cells(s),p=[...c[m[1]]],go=(d,n)=>{p[0]+=d==='東'?n:d==='西'?-n:0;p[1]+=d==='南'?n:d==='北'?-n:0;};go(m[2],+m[3]);go(m[4],+m[5]);return o=>c[o].join()===p.join();},
 'pic-price-list':(q,s)=>{const [a,b,c]=rows(s).map(r=>nums(r[1])[0]),cost={'買 6 瓶單瓶的':6*a,'買 2 組三瓶裝':2*b,'買 1 箱六瓶裝':c},low=Math.min(...Object.values(cost));assert.equal(new Set(Object.values(cost)).size,3);return o=>cost[o]===low;},
 'pic-expired':(q,s)=>{const [m,d]=nums(q),r=Object.fromEntries(rows(s));return o=>{const [a,b]=nums(r[o]);return a*100+b<m*100+d;};},
 'pic-allergen':(q,s)=>{const bad=q.match(/小安對(..)過敏/)[1];assert(rows(s).find(r=>r[0]==='過敏原')[1].includes(bad));return o=>o==='不要吃，因為標示說含有'+bad;},
 'pic-receipt':(q,s)=>{const r=rows(s),b=nums(r[0][1])[0],[a,n]=nums(r[1][1]);assert.equal(nums(r[1][0])[0],n);return o=>int(o)===nums(r[2][1])[0]-a*n-b;},
 'pic-fare':(q,s)=>{const f=fare(s),m=q.match(/從(..)到(..)/);return o=>int(o)===f(m[1],m[2]);},
 'pic-fare-return':(q,s)=>{const f=fare(s),m=q.match(/(\d) 個人從(..)到(..)/);return o=>int(o)===f(m[2],m[3])*m[1]*2;},
 'pic-fare-split':(q,s)=>{const f=fare(s),v=q.match(/中途在(..)下車/)[1];return o=>int(o)===f('甲站',v)+f(v,'丁站')-f('甲站','丁站');}
};
function fare(s){const [h,...r]=s.split(';'),n=h.split(',');return (a,b)=>{const [i,j]=[n.indexOf(a),n.indexOf(b)].sort((x,y)=>x-y);return +r[j-1].split(' ')[i];};}

test('every picture question draws, has one right option, and that option is the answer',()=>{
 const keys=new Set(),wording=new Map();
 for(const unit of P.units)for(const b of P(unit)){
  assert(S[b.key],'no solver for '+b.key);assert(!keys.has(unit+b.key));keys.add(unit+b.key);assert(Number.isInteger(b.lv)&&b.lv>=1&&b.lv<=5);
  if(/^(sci|soc)-/.test(unit))assert(subjects.units[unit].some(q=>q.parentPatternId===b.family),b.family+' is not a family of '+unit);
  for(let i=0;i<ROUNDS;i++){
   const q=b.build(),label=unit+' '+b.key+' '+JSON.stringify(q);
   assert(F.valid(q.fig),label);assert(q.fig.length<=F.MAX,label);assert(q.opts.length>=3&&q.opts.length<=4,label);assert.equal(new Set(q.opts).size,q.opts.length,label);
   const ok=S[b.key](q.q,q.fig.slice(q.fig.indexOf('|')+1));assert.deepEqual(q.opts.map(o=>ok(o)),q.opts.map((_,j)=>j===0),label);
   const w=unit+q.q;assert.equal(wording.get(w)??b.key,b.key,'same wording as another type: '+label);wording.set(w,b.key);
   assert(q.ex.length>=12&&!/NaN|undefined/.test(q.q+q.opts+q.ex),label);
  }
 }
 assert.equal(keys.size,27);
});
test('bad figure specs draw nothing, and saved papers keep the new specs',()=>{
 for(const bad of ['flag|X','cyl|ml,100,0,5','cyl|ml,100,10,200','therm|0,40,3,5','bars|5,30;<b>:3;二:4','bars|0,30;一:1;二:2','map|5,4;學校:9,1;公園:1,1','map|5,4;學校:1,1;公園:1,1','tag|標示;品名=<img>','line|1,5,5','circ|甲:z,20','clock|13,0','scale|3000,70,100','tri|甲站,乙站,丙站;15'])assert(!F.valid(bad),bad);
 const base={id:'x',lesson:'b-time',family:'f',q:'Q',opts:['a','b'],a:0,ex:''},saved=A.snapshot('math',{questions:[{...base,fig:'clock|2,15;3,40'},{...base,fig:'other|1'}]},{},0,1,1,'p').questions;
 assert.equal(saved[0].fig,'clock|2,15;3,40');assert(!('fig' in saved[1]));
});
