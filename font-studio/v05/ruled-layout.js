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
    for(let j=0;j<merged.length;j++){
      const [y0,y1]=merged[j];
      if(y0<2||y1>h-2||y1-y0>pitch*1.25)continue;
      let l=x1,r=x0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(gray[y*w+x]<140){l=Math.min(l,x);r=Math.max(r,x+1);}
      const width=r-l,height=y1-y0;
      // Permit isolated thin horizontal strokes as candidates, not inferred characters.
      const thin=height<pitch*.13&&width>=pitch*.24&&height>=2;
      if(width<pitch*.15||(!thin&&(height<pitch*.13||Math.min(width,height)<8||Math.max(width,height)>4*Math.min(width,height))))continue;
      const top=j?merged[j-1][1]:0,bottom=j+1<merged.length?merged[j+1][0]:h;
      const pad=thin?Math.max(4,Math.ceil((width+4)/3)-height):2;
      const box=[Math.max(x0,l-2),Math.max(top,y0-pad),Math.min(x1,r+2),Math.min(bottom,y1+pad)];
      const bw=box[2]-box[0],bh=box[3]-box[1];
      if(Math.min(bw,bh)>=8&&Math.max(bw,bh)<=4*Math.min(bw,bh))boxes.push(box);
    }
  }
  return {rules,boxes};
}
function supplementRuledRows(rows,boxes,page,limit=160){
  if(!boxes.length)return rows.slice();
  // On ruled pages, no OCR confidence alone is sufficient to confirm calligraphy.
  // A multi-glyph OCR rectangle must not suppress independently located glyphs.
  const area=b=>(b[2]-b[0])*(b[3]-b[1]);
  const overlap=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
  const comparable=(a,b)=>{const n=overlap(a,b);return n>=.80*area(a)&&n>=.65*area(b);};
  const matches=boxes.map(box=>rows.map((row,i)=>row.page===page&&comparable(box,row.box)?i:-1).filter(i=>i>=0));
  const counts=new Map();for(const ids of matches)for(const i of ids)counts.set(i,(counts.get(i)||0)+1);
  const out=rows.map(row=>row.page===page?{...row,checked:false}:row);
  for(let j=0;j<boxes.length;j++){
    const box=boxes[j],ids=matches[j];
    if(ids.length===1&&counts.get(ids[0])===1){
      // Geometry locates the crop; OCR supplies a suggestion, never a confirmed label.
      out[ids[0]]={...out[ids[0]],box:box.slice(),source:'ruled-ocr'};
      continue;
    }
    if(out.length>=limit)continue;
    out.push({page,char:'',box,confidence:null,checked:false,source:'ruled-layout'});
  }
  return out;
}
if(typeof module!=='undefined')module.exports={ruledColumnBoxes,supplementRuledRows};
