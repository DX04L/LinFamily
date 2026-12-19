"""Small source-first proof. Only original ink patches, no reference outlines.
Research only: simple horizontal/vertical guides, no TTF or semantic decomposition.
"""
import cv2
import numpy as np

GUIDES = {
    '一': [('horizontal',16,96,160)],
    '二': [('horizontal',45,60,102),('horizontal',22,132,148)],
    '三': [('horizontal',36,40,120),('horizontal',45,96,102),('horizontal',22,152,148)],
    '十': [('horizontal',22,86,148),('vertical',96,22,148)],
    '工': [('horizontal',33,37,126),('vertical',96,37,118),('horizontal',19,155,154)],
    '王': [('horizontal',29,37,134),('horizontal',39,96,114),('vertical',96,37,118),('horizontal',19,155,154)],
}


def ink_mask(gray):
    """Simple native-resolution threshold for clean page/crop proof only."""
    a=np.asarray(gray)
    if a.ndim!=2 or a.dtype!=np.uint8 or min(a.shape)<32 or a.size>8_000_000:
        raise ValueError('請使用清晰的灰階照片，32px 以上、800 萬像素以內。')
    _, m=cv2.threshold(a,0,255,cv2.THRESH_BINARY_INV|cv2.THRESH_OTSU)
    if np.mean(m>0)>.4: raise ValueError('背景與墨跡無法可靠區分，請裁切較清楚的區域。')
    return m>0


def templates(mask, max_each=12):
    """Conservative isolated axis-aligned ink patches; do not split intersections.
    Native raster contour is kept, including endpoint irregularity. No width model.
    """
    a=np.asarray(mask,dtype=bool)
    if a.ndim!=2 or min(a.shape)<32 or a.size>8_000_000: raise ValueError('invalid mask')
    h,w=a.shape
    n,labels,stats,_=cv2.connectedComponentsWithStats(a.astype('uint8'),connectivity=8)
    groups={'horizontal':[],'vertical':[]}
    for i,(x,y,bw,bh,area) in enumerate(stats[1:],1):
        if area<30 or x==0 or y==0 or x+bw>=w or y+bh>=h:continue
        if max(bw,bh)<18 or max(bw,bh)/max(1,min(bw,bh))<2.4:continue
        if max(bw,bh)>min(.80*(w if bw>=bh else h),max(32,.60*max(w,h))):continue
        d='horizontal' if bw>=bh else 'vertical'
        tile=labels[y:y+bh,x:x+bw]==i
        oriented=tile if d=='horizontal' else tile.T
        yy,xx=np.where(oriented)
        cov=np.cov(np.stack([xx,yy])); vals,vec=np.linalg.eigh(cov)
        if vals[-1]<6*max(vals[0],.25) or abs(vec[1,-1])>.32:continue
        # Branchy or sparse components are not suitable single stroke evidence.
        heights=[]; centers=[]
        for col in range(oriented.shape[1]):
            ys=np.flatnonzero(oriented[:,col])
            if len(ys):heights.append(len(ys));centers.append((ys[0]+ys[-1])/2)
        if len(heights)<.9*oriented.shape[1] or np.quantile(heights,.9)>3.0*max(1,np.median(heights)):continue
        if np.ptp(centers)>.65*oriented.shape[0]:continue
        if np.median(heights)<2:continue
        groups[d].append({'box':[int(x),int(y),int(x+bw),int(y+bh)],'mask':tile,'length':oriented.shape[1]})
    for d,rows in groups.items():
        # Prefer substantial source exemplars rather than specks, keep variants.
        rows.sort(key=lambda z:(-z['length'],z['box']))
        groups[d]=rows[:max_each]
    return groups


def proof(groups):
    """Reassemble simple guide characters. Common source scale; longitudinal
    stretch only, no base-font-derived stroke width. No silent fallback.
    """
    all_rows=[r for rows in groups.values() for r in rows]
    if not all_rows:return {},None
    scale=120/float(np.median([r['length'] for r in all_rows]))
    results={}
    for char,strokes in GUIDES.items():
        canvas=np.zeros((192,192),bool); used=[]; reason=None
        counts={'horizontal':0,'vertical':0}
        for d,x,y,length in strokes:
            rows=groups[d]
            if not rows:reason='缺少'+('橫' if d=='horizontal' else '豎')+'筆樣本';break
            # Choose near-length source variant without matching base thickness.
            ranked=sorted(rows,key=lambda r:abs(np.log(length/(r['length']*scale))))
            r=ranked[counts[d]%min(3,len(ranked))];counts[d]+=1
            factor=length/(r['length']*scale)
            if not .45<=factor<=2.2:reason='原稿筆畫長度證據不足';break
            a=r['mask'];h,w=a.shape
            W,H=(length,max(1,round(h*scale))) if d=='horizontal' else (max(1,round(w*scale)),length)
            patch=cv2.resize(a.astype('uint8'),(W,H),interpolation=cv2.INTER_NEAREST)>0
            X,Y=(x,y-H//2) if d=='horizontal' else (x-W//2,y)
            if X<2 or Y<2 or X+W>190 or Y+H>190:reason='原稿筆畫超出試樣範圍';break
            canvas[Y:Y+H,X:X+W]|=patch
            used.append(r['box'])
        if not reason:
            # Expected connectivity only, not a general semantic validation.
            n,_=cv2.connectedComponents(canvas.astype('uint8'),connectivity=8)
            expected=len(strokes) if char in '一二三' else 1
            if n-1!=expected:reason='筆畫相接或分離不符合試樣結構'
        results[char]={'mask':None if reason else canvas,'reason':reason,'sources':used}
    return results,scale
