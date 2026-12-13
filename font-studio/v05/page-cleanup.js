'use strict';
function cleanPagePixels(gray,w,h){
  if(w*h!==gray.length||w<8||h<8)throw Error('invalid page dimensions');
  // Estimate paper color from the brightest portions of coarse cells.
  const step=64,nx=Math.ceil(w/step),ny=Math.ceil(h/step),paper=new Float32Array(nx*ny);
  for(let cy=0;cy<ny;cy++)for(let cx=0;cx<nx;cx++){
    const hist=new Uint32Array(256);let n=0;
    for(let y=cy*step;y<Math.min(h,(cy+1)*step);y+=2)for(let x=cx*step;x<Math.min(w,(cx+1)*step);x+=2){hist[gray[y*w+x]]++;n++;}
    let count=0,v=255;for(;v>0;v--){count+=hist[v];if(count>=n*.25)break;}
    paper[cy*nx+cx]=Math.max(48,v);
  }
  const out=new Uint8Array(gray.length);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const gx=Math.max(0,Math.min(nx-1,x/step-.5)),gy=Math.max(0,Math.min(ny-1,y/step-.5));
    const ix=Math.floor(gx),iy=Math.floor(gy),jx=Math.min(nx-1,ix+1),jy=Math.min(ny-1,iy+1),fx=gx-ix,fy=gy-iy;
    const bg=(paper[iy*nx+ix]*(1-fx)+paper[iy*nx+jx]*fx)*(1-fy)+(paper[jy*nx+ix]*(1-fx)+paper[jy*nx+jx]*fx)*fy;
    out[y*w+x]=Math.min(255,Math.round(gray[y*w+x]*255/bg));
  }
  // Remove only near-edge, nearly uninterrupted rules. Avoid interior text strokes.
  const rows=[],cols=[];
  for(let y=0;y<h;y++){if(y>h*.10&&y<h*.90)continue;let n=0;for(let x=0;x<w;x++)if(out[y*w+x]<105)n++;if(n>=w*.86)rows.push(y);}
  for(let x=0;x<w;x++){if(x>w*.10&&x<w*.90)continue;let n=0;for(let y=0;y<h;y++)if(out[y*w+x]<105)n++;if(n>=h*.86)cols.push(x);}
  for(const y of rows)out.fill(255,y*w,(y+1)*w);
  for(const x of cols)for(let y=0;y<h;y++)out[y*w+x]=255;
  return {pixels:out,removedRows:rows.length,removedCols:cols.length};
}
function estimatePageSkew(gray,w,h){
  // Compare projection concentration at small angles, both horizontal and vertical.
  const points=[],stride=Math.max(1,Math.ceil(Math.sqrt(w*h/50000)));
  for(let y=0;y<h;y+=stride)for(let x=0;x<w;x+=stride)if(gray[y*w+x]<115)points.push([x-w/2,y-h/2]);
  if(points.length<100)return 0;
  const size=Math.ceil(Math.hypot(w,h))+4,mid=Math.floor(size/2);
  function score(angle){
    const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),u=new Uint32Array(size),v=new Uint32Array(size);
    for(const [x,y] of points){u[Math.round(x*c-y*s)+mid]++;v[Math.round(x*s+y*c)+mid]++;}
    const energy=arr=>arr.reduce((n,x)=>n+x*x,0);
    return Math.max(energy(u),energy(v));
  }
  const base=score(0);let best=0,value=base;
  for(let a=-5;a<=5;a+=.5){const z=score(a);if(z>value){best=a;value=z;}}
  return value>=base*1.12&&Math.abs(best)<5?best:0;
}
function prepareFontPage(canvas){
  const ctx=canvas.getContext('2d'),{width:w,height:h}=canvas,im=ctx.getImageData(0,0,w,h),gray=new Uint8Array(w*h);
  for(let i=0;i<gray.length;i++)gray[i]=Math.round(.299*im.data[i*4]+.587*im.data[i*4+1]+.114*im.data[i*4+2]);
  const cleaned=cleanPagePixels(gray,w,h);
  for(let i=0;i<gray.length;i++)im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=cleaned.pixels[i];
  ctx.putImageData(im,0,0);
  const angle=estimatePageSkew(cleaned.pixels,w,h);
  if(angle){
    const out=document.createElement('canvas'),r=angle*Math.PI/180;
    out.width=Math.ceil(Math.abs(w*Math.cos(r))+Math.abs(h*Math.sin(r)));
    out.height=Math.ceil(Math.abs(h*Math.cos(r))+Math.abs(w*Math.sin(r)));
    const c=out.getContext('2d');c.fillStyle='white';c.fillRect(0,0,out.width,out.height);c.translate(out.width/2,out.height/2);c.rotate(r);c.drawImage(canvas,-w/2,-h/2);
    return {canvas:out,angle,removedRows:cleaned.removedRows,removedCols:cleaned.removedCols};
  }
  return {canvas,angle,removedRows:cleaned.removedRows,removedCols:cleaned.removedCols};
}
if(typeof module!=='undefined')module.exports={cleanPagePixels,estimatePageSkew};
