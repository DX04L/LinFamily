/* Mock exam figures. A question stores only a short text spec in `fig`; the SVG is drawn here
   while answering and again when a saved paper is reviewed, so saved papers never hold images.
   Specs (at most 400 characters):
     ang|deg,rot,len;deg,rot,len   one angle, or several labelled 角1, 角2 …
     poly|x,y x,y x,y …            one polygon on a dot grid (grid units 0–8)
     grid|甲:110/11h;乙:111/111    one or more square-grid figures; 1 full, 0 empty, h/j half cells */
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
function draw(fig){
 if(typeof fig!=='string'||!fig||fig.length>MAX)return '';
 const i=fig.indexOf('|'),kind=fig.slice(0,i),spec=fig.slice(i+1);
 try{return kind==='ang'?angles(spec):kind==='poly'?polygon(spec):kind==='grid'?grids(spec):'';}catch{return '';}
}
const api={MAX,draw,valid:fig=>draw(fig)!==''};
if(typeof module==='object'&&module.exports)module.exports=api;else window.ExamFigures=api;
})();
