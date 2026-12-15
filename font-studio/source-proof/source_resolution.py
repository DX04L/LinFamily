"""Source-first proof 0.2: native evidence plus crop-level grayscale enlargement.
Not AI super-resolution: interpolation cannot recover unobserved handwriting.
"""
import cv2
import numpy as np
from source_proof import GUIDES, ink_mask, templates

UPSCALE = 4
OUTPUT_SCALE = 4


def _single_body(tile):
    """Reject ambiguous branches and narrow zigzag character clusters.
    A conservative geometric gate, not semantic stroke recognition.
    """
    centers=[]; widths=[]; multi=0
    for col in tile.T:
        ys=np.flatnonzero(col)
        if not len(ys): return False
        multi+=int(np.any(np.diff(ys)>1))
        centers.append((ys[0]+ys[-1])/2); widths.append(len(ys))
    c=np.asarray(centers); w=np.asarray(widths)
    if multi>max(1,.08*len(c)) or np.median(w)<2: return False
    # Ignore raster stair-step noise and permit a smooth bend, but reject
    # multiple pronounced reversals (e.g. a narrow multi-stroke character).
    k=max(3,int(round(len(c)*.15))|1)
    c=cv2.GaussianBlur(c.reshape(1,-1).astype('float32'),(k,1),0).ravel()
    step=np.diff(c); travel=float(np.sum(abs(step))); displacement=abs(float(c[-1]-c[0]))
    return travel-displacement <= max(2.,1.5*float(np.median(w)))


def prepare(gray):
    """Keep native source and component coordinates; enlarge gray crops before
    final edge thresholding. Budget scales with selected crops, not whole page.
    """
    a=np.asarray(gray); native=ink_mask(a)
    threshold,_=cv2.threshold(a,0,255,cv2.THRESH_BINARY_INV|cv2.THRESH_OTSU)
    raw=templates(native); groups={d:[] for d in raw}; rejected=0
    bg=float(np.percentile(a,85))
    for d,rows in raw.items():
        for r in rows:
            tile=r['mask']; oriented=tile if d=='horizontal' else tile.T
            if not _single_body(oriented): rejected+=1;continue
            x,y,X,Y=r['box']; h,w=tile.shape
            if h*w>250_000: rejected+=1;continue
            # Only source pixels within this component or its antialiased
            # edge neighborhood; no adjacent dark connected component.
            crop=a[y:Y,x:X].copy(); other=native[y:Y,x:X]&~tile
            support=cv2.dilate(tile.astype('uint8'),np.ones((3,3),np.uint8))>0
            crop[~support|other]=int(bg)
            # Normalize gray around the native Otsu separator, preserving
            # the fractional edge rather than enlarging 0/1 pixel blocks.
            dark=float(np.median(crop[tile])); white=max(bg,dark+1.)
            # Otsu may equal the darkest level for binary images; use a
            # bounded midpoint to prevent the stroke interior vanishing.
            cut=float(np.clip(threshold,dark+.25*(white-dark),dark+.75*(white-dark)))
            enlarged=cv2.resize(crop.astype('float32'),(w*UPSCALE,h*UPSCALE),interpolation=cv2.INTER_CUBIC)
            allowed=cv2.resize(support.astype('uint8'),(w*UPSCALE,h*UPSCALE),interpolation=cv2.INTER_NEAREST)>0
            band=max(8.,.15*(white-dark))
            alpha=np.clip((cut+band-enlarged)/(2*band),0,1)*allowed
            alpha=np.rint(alpha*255).astype('uint8')
            # Do not keep a refinement that disconnects or erases evidence.
            n,_=cv2.connectedComponents((alpha>=128).astype('uint8'),connectivity=8)
            if n!=2 or not .55<=float(alpha.sum())/(255*UPSCALE**2*tile.sum())<=1.65:
                rejected+=1;continue
            groups[d].append(dict(r,alpha=alpha))
    return groups,dict(upscale=UPSCALE,output_px=192*OUTPUT_SCALE,rejected=rejected)


def render(groups, guides=None):
    rows=[r for group in groups.values() for r in group]
    if not rows:return {},None
    scale=120/float(np.median([r['length'] for r in rows])); s=OUTPUT_SCALE
    results={}
    for char,strokes in (GUIDES if guides is None else guides).items():
        canvas=np.zeros((192*s,192*s),np.uint8);used=[];reason=None
        counts={'horizontal':0,'vertical':0}
        for d,x,y,length in strokes:
            candidates=groups[d]
            if not candidates:reason='缺少可靠'+('橫' if d=='horizontal' else '豎')+'筆樣本';break
            ranked=sorted(candidates,key=lambda r:abs(np.log(length/(r['length']*scale))))
            r=ranked[counts[d]%min(3,len(ranked))];counts[d]+=1
            factor=length/(r['length']*scale)
            if not .45<=factor<=2.2:reason='原稿筆畫長度證據不足';break
            h,w=r['mask'].shape
            W,H=(length*s,max(1,round(h*scale*s))) if d=='horizontal' else (max(1,round(w*scale*s)),length*s)
            patch=cv2.resize(r['alpha'],(W,H),interpolation=cv2.INTER_LINEAR)
            X,Y=(x*s,y*s-H//2) if d=='horizontal' else (x*s-W//2,y*s)
            if X<2*s or Y<2*s or X+W>190*s or Y+H>190*s:reason='原稿筆畫超出試樣範圍';break
            region=canvas[Y:Y+H,X:X+W];np.maximum(region,patch,out=region);used.append(r['box'])
        if not reason:
            n,_=cv2.connectedComponents((canvas>=128).astype('uint8'),connectivity=8)
            if n-1!=(len(strokes) if char in '一二三丨' else 1):reason='筆畫相接或分離不符合試樣結構'
        results[char]=dict(alpha=None if reason else canvas,reason=reason,sources=used)
    return results,scale
