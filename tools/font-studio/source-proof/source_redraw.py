"""Source-first 0.3: smooth stroke geometry, retain local source width.
Deterministic isolated-stroke redraw; not AI semantic decomposition.
"""
import cv2
import numpy as np
from source_resolution import prepare as prepare_edges, render, UPSCALE


def _smooth(v, sigma):
    return cv2.GaussianBlur(np.asarray(v, np.float32)[None, :], (0, 0),
                            sigmaX=sigma, borderType=cv2.BORDER_REPLICATE).ravel()


def redraw(alpha):
    """Horizontal stroke, alpha coverage. Return None on unreliable evidence.
    Low-pass centerline independently from local width; retain slow curvature,
    taper and asymmetric end widths. No invented thickness or global mean.
    """
    a=np.asarray(alpha)
    if a.ndim!=2 or a.dtype!=np.uint8 or min(a.shape)<4 or a.shape[1]<32:
        return None
    m=a>=128; h,n=m.shape
    cols=np.flatnonzero(m.any(axis=0))
    if not len(cols) or len(cols)<.9*n: return None
    left,right=cols[0],cols[-1]+1
    if len(cols)!=right-left: return None
    top=[];bottom=[]
    for x in cols:
        ys=np.flatnonzero(m[:,x])
        if np.any(np.diff(ys)>1):return None
        top.append(ys[0]-.5);bottom.append(ys[-1]+.5)
    top=np.array(top);bottom=np.array(bottom);width=bottom-top;center=(top+bottom)/2
    # Approx. 1-2 native pixels: suppress scanning jitter, not large bends.
    sigma=min(len(cols)*.08, max(2.,1.8*UPSCALE))
    c=_smooth(center,sigma); w=_smooth(width,max(1.,.45*sigma))
    # Preserve endpoint detail by gently blending width at the first/last
    # few probes. Keep source-scale stroke weight, never use a base radius.
    t=np.arange(len(cols)); blend=np.minimum(1.,np.minimum(t,t[::-1])/max(1.,UPSCALE))
    w=width*(1-blend)+w*blend
    if np.max(abs(c-center))>max(2*UPSCALE,.65*np.median(width)):return None
    y=np.arange(h,dtype=float)[:,None]
    lo=c-w/2; hi=c+w/2
    out=np.zeros_like(a)
    coverage=np.maximum(0.,np.minimum(y+.5,hi)-np.maximum(y-.5,lo))
    out[:,left:right]=np.rint(255*coverage).astype(np.uint8)
    area=float(out.sum())/max(1.,float(a.sum()))
    if not .8<=area<=1.2:return None
    count,_=cv2.connectedComponents((out>=128).astype('uint8'),connectivity=8)
    if count!=2:return None
    return out


def prepare(gray):
    groups,meta=prepare_edges(gray); redrawn=0
    for d,rows in groups.items():
        keep=[]
        for r in rows:
            a=r['alpha']; cleaned=redraw(a if d=='horizontal' else a.T)
            if cleaned is None:meta['rejected']+=1;continue
            keep.append(dict(r,alpha=cleaned if d=='horizontal' else cleaned.T));redrawn+=1
        groups[d]=keep
    return groups,dict(meta,redrawn=redrawn,method='local-contour-redraw')
