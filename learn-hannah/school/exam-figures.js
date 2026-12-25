/* Mock exam figures. A question stores only a short text spec in `fig`; the SVG is drawn here
   while answering and again when a saved paper is reviewed, so saved papers never hold images.
   Specs (at most 400 characters):
     ang|deg,rot,len;deg,rot,len   one angle, or several labelled 角1, 角2 …
     poly|x,y x,y x,y …            one polygon on a dot grid (grid units 0–8)
     grid|甲:110/11h;乙:111/111    one or more square-grid figures; 1 full, 0 empty, h/j half cells
     flag|E                       flag seen from above, flying towards one of 8 directions
     cyl|ml,200,10,130            measuring cylinder: unit, top mark, value of one small mark, water level
     therm|0,40,1,27              thermometer: lowest, highest, value of one small mark, reading
     bars|5,30;一:10;二:0          bar chart: value of one grid line, top, then label:value
     map|5,4;學校:1,2;公園:3,2     street map in cells (column, row from the top), north is up
     tag|商品標示;品名=牛奶;…       label, receipt or price list as rows of name=value
     line|3,10,17                 number line: whole units, parts in each unit, arrow position in parts
     circ|甲:d,20;乙:r,75;丙:c,105,175   circle with diameters, radii and chords (angles in degrees)
     clock|2,15;3,40              one clock, or a start clock and an end clock
     scale|3000,100,1300          kitchen scale: full turn, value of one small mark, reading (grams)
     tri|甲站,乙站,丙站;15;40 25    triangular fare table: stations, then the fares below the diagonal */
(function(){
'use strict';
const MAX=400,LABEL=/^[\u4e00-\u9fff0-9]{1,3}$/;
const num=(v,lo,hi)=>{const n=Number(v);return Number.isFinite(n)&&n>=lo&&n<=hi?n:null;};
// Drawn 1.5× larger than the viewBox so small grids stay readable on a phone; max-width keeps wide figures inside the card.
const wrap=(w,h,body,label)=>`<svg role="img" aria-label="${label}" viewBox="0 0 ${w} ${h}" width="${Math.round(w*1.5)}" style="max-width:100%;height:auto">${body}</svg>`;
function angles(spec){
 const parts=spec.split(';');if(!parts.length||parts.length>4)return '';
 const items=parts.map(p=>p.split(',').map(Number));
 if(items.some(x=>x.length!==3||num(x[0],1,179)===null||num(x[1],0,359)===null||num(x[2],20,64)===null))return '';
 const C=150,many=items.length>1;let body='';
 const cols=items.length>2?2:items.length;
 items.forEach(([d,r,L],i)=>{const cx=(i%cols)*C+C/2,oy=Math.floor(i/cols)*C,cy=oy+72,rad=a=>a*Math.PI/180,pt=(a,l)=>[cx+l*Math.cos(rad(a)),cy-l*Math.sin(rad(a))].map(v=>v.toFixed(1)).join(' ');
  const arcR=16,large=d>180?1:0;
  body+=`<path d="M${pt(r,L)} L${cx} ${cy} L${pt(r+d,L)}" fill="none" stroke="var(--text,#222)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  body+=d===90?`<path d="M${pt(r,12)} L${(cx+12*Math.SQRT2*Math.cos(rad(r+45))).toFixed(1)} ${(cy-12*Math.SQRT2*Math.sin(rad(r+45))).toFixed(1)} L${pt(r+90,12)}" fill="none" stroke="#d1495b" stroke-width="1.8"/>`
   :`<path d="M${pt(r,arcR)} A${arcR} ${arcR} 0 ${large} 0 ${pt(r+d,arcR)}" fill="none" stroke="#d1495b" stroke-width="1.8"/>`;
  body+=`<circle cx="${cx}" cy="${cy}" r="3" fill="var(--text,#222)"/>`;
  if(many)body+=`<text x="${cx}" y="${oy+C-6}" text-anchor="middle" font-size="16" fill="var(--text,#222)">角${i+1}</text>`;});
 return wrap(cols*C,many?Math.ceil(items.length/cols)*C:C-10,body,many?items.length+' 個角':'一個角');
}
function polygon(spec){
 const pts=spec.trim().split(/\s+/).map(p=>p.split(',').map(Number));
 if(pts.length<3||pts.length>8||pts.some(p=>p.length!==2||num(p[0],0,8)===null||num(p[1],0,6)===null))return '';
 const S=24,P=12,w=8*S+2*P,h=6*S+2*P;let dots='';
 for(let x=0;x<=8;x++)for(let y=0;y<=6;y++)dots+=`<circle cx="${P+x*S}" cy="${P+y*S}" r="1.6" fill="var(--sub,#999)"/>`;
 return wrap(w,h,dots+`<polygon points="${pts.map(([x,y])=>(P+x*S)+','+(P+y*S)).join(' ')}" fill="rgba(119,185,162,.35)" stroke="var(--text,#222)" stroke-width="2.5" stroke-linejoin="round"/>`,'點格紙上的圖形');
}
function grids(spec){
 const parts=spec.split(';');if(!parts.length||parts.length>4)return '';
 const figs=parts.map(p=>{const m=p.match(/^(?:([^:]{1,3}):)?([01hj]{1,8}(?:\/[01hj]{1,8}){0,7})$/);return m&&(!m[1]||LABEL.test(m[1]))?{t:m[1]||'',rs:m[2].split('/')}:null;});
 if(figs.some(f=>!f))return '';
 const S=20,G=18,per=figs.length>2?2:figs.length,H=Math.max(...figs.map(f=>f.rs.length))*S,rowH=H+(figs.some(f=>f.t)?34:14),colW=Math.max(...figs.map(f=>Math.max(...f.rs.map(r=>r.length))))*S;let body='';
 figs.forEach((f,i)=>{const cols=Math.max(...f.rs.map(r=>r.length)),x=6+(i%per)*(colW+G),oy=Math.floor(i/per)*rowH;
  f.rs.forEach((r,y)=>[...r].forEach((v,c)=>{const X=x+c*S,Y=oy+6+y*S;
   body+=`<rect x="${X}" y="${Y}" width="${S}" height="${S}" fill="${v==='1'?'#77b9a2':'none'}" stroke="var(--sub,#999)"/>`;
   if(v==='h'||v==='j')body+=`<path d="M${X} ${Y}${v==='h'?'h'+S+'v'+S:'v'+S+'h'+S}Z" fill="#77b9a2" stroke="var(--sub,#999)"/>`;}));
  if(f.t)body+=`<text x="${x+cols*S/2}" y="${oy+H+26}" text-anchor="middle" font-size="16" fill="var(--text,#222)">${f.t}</text>`;});
 return wrap(Math.max(12+per*colW+(per-1)*G,120),Math.ceil(figs.length/per)*rowH,body,'方格圖，每格 1 平方公分');
}
// Shared by the 2026-12-25 figures. Labels are drawn as text, so only plain characters are allowed.
const INK='var(--text,#222)',SOFT='var(--sub,#999)',RED='#d1495b',BLUE='#5b9bd5';
const plain=t=>typeof t==='string'&&/^[\u4e00-\u9fff0-9 .、／×＝（）：]{1,16}$/.test(t);
const text=(x,y,t,size=14,anchor='middle')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" fill="${INK}">${t}</text>`;
const stroke=(x1,y1,x2,y2,w=1.5,c=INK)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
const ints=(t,n)=>{const v=t.split(',').map(Number);return v.length===n&&v.every(Number.isInteger)?v:null;};
// 0 degrees points up and angles turn clockwise, as on a clock or a compass.
const polar=(cx,cy,r,deg)=>{const a=deg*Math.PI/180;return [+(cx+r*Math.sin(a)).toFixed(1),+(cy-r*Math.cos(a)).toFixed(1)];};
const DIRS=['N','NE','E','SE','S','SW','W','NW'];
function flag(spec){
 const i=DIRS.indexOf(spec);if(i<0)return '';
 const C=90,a=i*45,tip=polar(C,C,56,a),l=polar(C,C,16,a-90),r=polar(C,C,16,a+90);
 const names=[['北',0],['東',90],['南',180],['西',270]].map(([t,d])=>{const p=polar(C,C,76,d);return text(p[0],p[1]+5,t,16);}).join('');
 return wrap(180,180,`<circle cx="${C}" cy="${C}" r="62" fill="none" stroke="${SOFT}" stroke-dasharray="3 4"/>`+names+`<polygon points="${l} ${tip} ${r}" fill="${RED}" opacity=".85"/><circle cx="${C}" cy="${C}" r="5" fill="${INK}"/>`,'從上往下看的旗子，圖上標出東西南北');
}
// Vertical scale used by the cylinder and the thermometer: a numbered mark every 5 or 10 small marks.
function marks(lo,hi,step,every,x,yOf){let out='';for(let v=lo,i=0;v<=hi;v+=step,i++){const big=i%every===0;out+=stroke(x,yOf(v),x+(big?14:8),yOf(v),big?1.8:1);if(big)out+=text(x+19,yOf(v)+5,v,13,'start');}return out;}
function cylinder(spec){
 const m=spec.match(/^(ml|mm),(\d+),(\d+),(\d+)$/);if(!m)return '';
 const top=+m[2],step=+m[3],v=+m[4],n=top/step;if(!(step>0)||!Number.isInteger(n)||n%5||n>50||v>top)return '';
 const y=q=>180-150*q/top;
 return wrap(150,200,`<rect x="40" y="${y(v)}" width="50" height="${180-y(v)}" fill="${BLUE}" opacity=".55"/><path d="M40 14V180H90V14" fill="none" stroke="${INK}" stroke-width="2.5"/>`+stroke(28,181,102,181,3)+marks(0,top,step,5,90,y)+text(116,16,m[1]==='ml'?'毫升':'毫米',13),m[1]==='ml'?'量筒和水面':'雨量器和水面');
}
function thermometer(spec){
 const v=ints(spec,4);if(!v||v[0]<0||v[1]>50||v[2]<1||(v[1]-v[0])%(10*v[2])||v[3]<v[0]||v[3]>v[1])return '';
 const [lo,hi,step,t]=v,y=q=>190-165*(q-lo)/(hi-lo);
 return wrap(130,235,`<rect x="42" y="14" width="16" height="190" rx="8" fill="none" stroke="${INK}" stroke-width="2"/><circle cx="50" cy="212" r="14" fill="${RED}"/><rect x="46" y="${y(t)}" width="8" height="${206-y(t)}" fill="${RED}"/>`+marks(lo,hi,step,10,60,y)+text(20,24,'℃',14),'溫度計');
}
function bars(spec){
 const [head,...rest]=spec.split(';'),h=ints(head,2),data=rest.map(x=>x.split(':'));
 if(!h||h[0]<1||h[1]%h[0]||h[1]/h[0]>10||data.length<2||data.length>7||data.some(d=>d.length!==2||!plain(d[0])||num(d[1],0,h[1])===null))return '';
 const [step,top]=h,y=v=>160-140*v/top,w=34,W=44+data.length*w;let body='';
 for(let v=0;v<=top;v+=step)body+=stroke(34,y(v),W,y(v),v?.8:1.8,v?SOFT:INK)+text(29,y(v)+4,v,12,'end');
 data.forEach(([t,v],i)=>{const x=42+i*w;body+=(+v?`<rect x="${x}" y="${y(+v)}" width="20" height="${160-y(+v)}" fill="${BLUE}"/>`:'')+text(x+10,177,t,13);});
 return wrap(W+4,184,body,'長條圖');
}
function map(spec){
 const [head,...rest]=spec.split(';'),h=ints(head,2),places=rest.map(x=>{const m=x.match(/^([^:]+):(\d),(\d)$/);return m&&plain(m[1])&&m[1].length<=3?{t:m[1],x:+m[2],y:+m[3]}:null;});
 if(!h||h[0]<2||h[0]>6||h[1]<2||h[1]>5||places.length<2||places.length>8||places.some(p=>!p||p.x>=h[0]||p.y>=h[1])||new Set(places.map(p=>p.x+','+p.y)).size!==places.length)return '';
 const S=46,L=6,T=30,W=h[0]*S+2*L;let body='';
 for(let x=0;x<=h[0];x++)body+=stroke(L+x*S,T,L+x*S,T+h[1]*S,1,SOFT);for(let y=0;y<=h[1];y++)body+=stroke(L,T+y*S,L+h[0]*S,T+y*S,1,SOFT);
 for(const p of places)body+=`<rect x="${L+p.x*S+2}" y="${T+p.y*S+10}" width="${S-4}" height="26" rx="5" fill="rgba(119,185,162,.35)"/>`+text(L+p.x*S+S/2,T+p.y*S+28,p.t,13);
 const n=W-16;return wrap(W,T+h[1]*S+6,body+`<path d="M${n} 6l-5 12h10Z" fill="${INK}"/>`+text(n-16,18,'北',14),'街道圖，上方是北方');
}
function tag(spec){
 const [title,...rest]=spec.split(';'),rows=rest.map(x=>x.split('='));
 if(!plain(title)||!rows.length||rows.length>6||rows.some(r=>r.length!==2||!plain(r[0])||!plain(r[1])))return '';
 const H=26,W=230;let body=`<rect x="4" y="4" width="${W-8}" height="${(rows.length+1)*H+4}" rx="6" fill="none" stroke="${INK}" stroke-width="1.8"/>`+text(W/2,23,title,15);
 rows.forEach((r,i)=>{const y=(i+1)*H+4;body+=stroke(4,y,W-4,y,.8,SOFT)+text(14,y+19,r[0],14,'start')+text(W-14,y+19,r[1],14,'end');});
 return wrap(W,(rows.length+1)*H+12,body,title);
}
function numberLine(spec){
 const v=ints(spec,3);if(!v||v[0]<1||v[0]>4||v[1]<2||v[1]>20||v[0]*v[1]>40||v[2]<1||v[2]>=v[0]*v[1])return '';
 const [units,parts,pos]=v,n=units*parts,x=i=>16+248*i/n;let body=stroke(16,62,264,62,2);
 for(let i=0;i<=n;i++){const big=i%parts===0;body+=stroke(x(i).toFixed(1),big?52:57,x(i).toFixed(1),big?72:67,big?2:1.2);if(big)body+=text(x(i).toFixed(1),90,i/parts,15);}
 const a=x(pos).toFixed(1);return wrap(280,96,body+stroke(a,16,a,46,2.5,RED)+`<path d="M${a} 54l-6-10h12Z" fill="${RED}"/>`,'數線，箭頭指著一個位置');
}
function circle(spec){
 const parts=spec.split(';').map(x=>x.match(/^([甲乙丙丁]):(?:([dr]),(\d{1,3})|(c),(\d{1,3}),(\d{1,3}))$/));if(parts.length>4||parts.some(m=>!m))return '';
 const C=90,Rr=62;let body=`<circle cx="${C}" cy="${C}" r="${Rr}" fill="none" stroke="${INK}" stroke-width="2.2"/>`;
 for(const m of parts){const a=+(m[3]??m[5]),p=polar(C,C,Rr,a),q=m[2]==='d'?polar(C,C,Rr,a+180):m[2]==='r'?[C,C]:polar(C,C,Rr,+m[6]),t=polar(C,C,Rr+14,a);body+=stroke(...p,...q,2.2,RED)+text(t[0],t[1]+5,m[1],15);}
 return wrap(180,180,body+`<circle cx="${C}" cy="${C}" r="3.5" fill="${INK}"/>`,'圓、圓心和幾條線段');
}
function clocks(spec){
 const cs=spec.split(';').map(x=>ints(x,2));if(cs.length>2||cs.some(c=>!c||c[0]<1||c[0]>12||c[1]<0||c[1]>59))return '';
 let body='';cs.forEach(([h,m],i)=>{const cx=70+i*140,cy=68;body+=`<circle cx="${cx}" cy="${cy}" r="58" fill="none" stroke="${INK}" stroke-width="2.2"/>`;
  for(let k=0;k<60;k++)body+=stroke(...polar(cx,cy,k%5?55:52,k*6),...polar(cx,cy,58,k*6),k%5?.8:2);
  for(let k=1;k<=12;k++){const p=polar(cx,cy,42,k*30);body+=text(p[0],p[1]+5,k,13);}
  body+=stroke(cx,cy,...polar(cx,cy,25,h%12*30+m/2),4)+stroke(cx,cy,...polar(cx,cy,48,m*6),2.2,RED)+`<circle cx="${cx}" cy="${cy}" r="3.5" fill="${INK}"/>`;
  if(cs.length===2)body+=text(cx,144,i?'結束':'開始',15);});
 return wrap(cs.length*140,cs.length===2?150:134,body,cs.length===2?'開始和結束的時鐘':'時鐘');
}
function scale(spec){
 const v=ints(spec,3);if(!v||v[1]<1||v[0]%v[1]||v[0]/v[1]>60||v[2]<0||v[2]>=v[0])return '';
 const [full,step,g]=v,n=full/step,kg=full>1000,major=kg?1000:100,C=92;if(major%step||full%major)return '';
 let body=`<circle cx="${C}" cy="${C}" r="80" fill="none" stroke="${INK}" stroke-width="2.4"/>`;
 for(let i=0;i<n;i++){const w=i*step,a=360*i/n,big=w%major===0,mid=w%(major/2)===0;body+=stroke(...polar(C,C,big?66:mid?70:74,a),...polar(C,C,80,a),big?2.2:1.1);if(big){const p=polar(C,C,54,a);body+=text(p[0],p[1]+5,kg?w/1000:w,kg?16:12);}}
 return wrap(184,184,body+text(C,C+28,kg?'公斤':'公克',13)+stroke(C,C,...polar(C,C,72,360*g/full),2.6,RED)+`<circle cx="${C}" cy="${C}" r="5" fill="${INK}"/>`,'秤面和指針');
}
function fares(spec){
 const [head,...rest]=spec.split(';'),names=head.split(','),rows=rest.map(r=>r.split(' ').map(Number));
 if(names.length<3||names.length>5||rows.length!==names.length-1||names.some(n=>!plain(n)||n.length>3)||rows.some((r,i)=>r.length!==i+1||r.some(v=>num(v,1,999)===null)))return '';
 const W=50,H=30;let body='';
 names.forEach((t,i)=>{(rows[i-1]||[]).forEach((v,j)=>{body+=`<rect x="${4+j*W}" y="${4+i*H}" width="${W}" height="${H}" fill="none" stroke="${SOFT}"/>`+text(4+j*W+W/2,4+i*H+20,v,14);});body+=`<rect x="${4+i*W}" y="${4+i*H}" width="${W}" height="${H}" fill="rgba(119,185,162,.35)" stroke="${SOFT}"/>`+text(4+i*W+W/2,4+i*H+20,t,14);});
 return wrap(8+names.length*W,8+names.length*H,body,'票價三角表，單位是元');
}
const KINDS={ang:angles,poly:polygon,grid:grids,flag,cyl:cylinder,therm:thermometer,bars,map,tag,line:numberLine,circ:circle,clock:clocks,scale,tri:fares};
function draw(fig){
 if(typeof fig!=='string'||!fig||fig.length>MAX)return '';
 const i=fig.indexOf('|'),kind=fig.slice(0,i),spec=fig.slice(i+1);
 try{return Object.hasOwn(KINDS,kind)?KINDS[kind](spec):'';}catch{return '';}
}
const api={MAX,draw,valid:fig=>draw(fig)!==''};
if(typeof module==='object'&&module.exports)module.exports=api;else window.ExamFigures=api;
})();
