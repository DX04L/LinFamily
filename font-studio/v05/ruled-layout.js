'use strict';
// Read layout only. Never erase ink or infer a transcription from box order.
function ruledColumnBoxes(gray,w,h){
  if(w*h!==gray.length||w<80||h<80)return {rules:[],boxes:[]};
  const stride=Math.max(1,Math.ceil(h/400)),ys=[];
  for(let y=0;y<h;y+=stride)ys.push(y);
  const hits=[];
  for(const slope of [-.016,-.012,-.008,-.004,0,.004,.008,.012,.016]){
    for(let x=2;x<w-2;x++){
      let n=0;
      for(const y of ys){const xx=Math.round(x+(y-h/2)*slope);if(xx>0&&xx<w-1&&Math.min(gray[y*w+xx-1],gray[y*w+xx],gray[y*w+xx+1])<165)n++;}
      if(n>=ys.length*.76)hits.push({x,slope,score:n/ys.length});
    }
  }
  hits.sort((a,b)=>b.score-a.score||Math.abs(a.slope)-Math.abs(b.slope));
  const rules=[];for(const r of hits){if(!rules.some(q=>Math.abs(q.x-r.x)<Math.max(5,w*.009)))rules.push(r);}
  rules.sort((a,b)=>a.x-b.x);
  if(rules.length<4||rules.length>40)return {rules:[],boxes:[]};
  const gaps=rules.slice(1).map((r,i)=>r.x-rules[i].x),sorted=gaps.slice().sort((a,b)=>a-b),pitch=sorted[Math.floor(sorted.length/2)];
  if(pitch<18||gaps.some(g=>g<pitch*.65||g>pitch*1.35))return {rules:[],boxes:[]};
  const boxes=[];
  for(let i=rules.length-2;i>=0;i--){
    const a=rules[i],b=rules[i+1],margin=Math.max(4,Math.round(pitch*.065));
    const x0=Math.ceil(Math.max(a.x-a.slope*h/2,a.x+a.slope*h/2))+margin;
    const x1=Math.floor(Math.min(b.x-b.slope*h/2,b.x+b.slope*h/2))-margin;
    if(x1-x0<pitch*.55)continue;
    const runs=[];let start=-1;
    for(let y=0;y<=h;y++){
      let ink=0;if(y<h)for(let x=x0;x<x1;x++)if(gray[y*w+x]<140)ink++;
      if(ink>=2&&start<0)start=y;
      if(ink<2&&start>=0){const end=y;start===0||end-start>=2?runs.push([start,end]):null;start=-1;}
    }
    const merged=[];
    for(const r of runs){const last=merged[merged.length-1];if(last&&r[0]-last[1]<=Math.max(2,pitch*.07))last[1]=r[1];else merged.push(r.slice());}
    for(const [y0,y1] of merged){
      if(y0<2||y1>h-2||y1-y0<pitch*.13||y1-y0>pitch*1.25)continue;
      let l=x1,r=x0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(gray[y*w+x]<140){l=Math.min(l,x);r=Math.max(r,x+1);}
      if(r-l<pitch*.15||Math.min(r-l,y1-y0)<8||Math.max(r-l,y1-y0)>4*Math.min(r-l,y1-y0))continue;
      boxes.push([Math.max(x0,l-2),Math.max(0,y0-2),Math.min(x1,r+2),Math.min(h,y1+2)]);
    }
  }
  return {rules,boxes};
}
function supplementRuledRows(rows,boxes,page,limit=160){
  // Keep OCR labels and positions; only suggest non-overlapping unlabelled boxes.
  const out=rows.slice();
  for(const box of boxes){
    if(out.length>=limit)break;
    const overlap=out.some(row=>{if(row.page!==page)return false;const b=row.box;const area=Math.max(0,Math.min(b[2],box[2])-Math.max(b[0],box[0]))*Math.max(0,Math.min(b[3],box[3])-Math.max(b[1],box[1]));return area>0;});
    if(!overlap)out.push({page,char:'',box,confidence:null,checked:false,source:'ruled-layout'});
  }
  return out;
}
if(typeof module!=='undefined')module.exports={ruledColumnBoxes,supplementRuledRows};
