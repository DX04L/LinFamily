"""Geometry-based stroke families; canonical path direction, not inferred pen motion."""
import numpy as np

def short_terminal_knot(points):
    """Find a short terminal hook or corner in a canonical median.

    Return a direction-specific family and arc position; do not mix probe layouts.
    Conservative thresholds intentionally leave ambiguous curves unclassified.
    """
    p=np.asarray(points,dtype=float)
    if p.ndim!=2 or p.shape[1]!=2 or len(p)<3 or not np.isfinite(p).all():
        return None
    t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
    total=t[-1]
    best=None
    for i in range(1,len(p)-1):
        body,tail=t[i],total-t[i]
        if body<24 or tail<5 or tail>.25*total:
            continue
        a,b=p[i]-p[0],p[-1]-p[i]
        na,nb=np.linalg.norm(a),np.linalg.norm(b)
        if na<.9*body or nb<.85*tail:
            continue
        cosine=float(np.dot(a,b)/(na*nb))
        lateral=np.linalg.norm(b-np.dot(b,a/na)*(a/na))
        if cosine<=.25 and lateral>=max(2.,.35*tail) and (best is None or cosine<best[0]):
            # Absolute canonical direction matters: offsets are in image coordinates.
            heading=int(np.round(np.arctan2(a[1],a[0])*4/np.pi))%8
            side='left' if a[0]*b[1]-a[1]*b[0]<0 else 'right'
            kind='hook-short' if cosine<=-.2 else 'turn-short'
            best=(cosine,(f'{kind}-{heading}-{side}',float(t[i])))
    return None if best is None else best[1]


def stroke_family(points):
    p=np.asarray(points,dtype=float)
    if p.ndim!=2 or p.shape[1]!=2 or len(p)<2 or not np.isfinite(p).all():
        return None
    delta=np.diff(p,axis=0)
    lengths=np.linalg.norm(delta,axis=1)
    total=float(lengths.sum())
    if total<8:
        return None
    chord=p[-1]-p[0]
    if total<24:
        return 'dot'
    terminal=short_terminal_knot(p)
    if terminal is not None:
        return terminal[0]
    # Test sustained changes in canonical direction instead of treating all bends alike.
    n=len(p)
    if n==2:
        p=np.linspace(p[0],p[-1],9)
        n=len(p)
    first=p[max(1,n//3)]-p[0]
    middle=p[max(2,2*n//3)]-p[max(1,n//3)]
    last=p[-1]-p[max(2,2*n//3)]
    def cosine(a,b):
        return float(np.dot(a,b)/max(1e-6,np.linalg.norm(a)*np.linalg.norm(b)))
    if np.linalg.norm(last)>=3 and cosine(first,last)<-.15 and np.linalg.norm(chord)<.85*total:
        return 'hook'
    if min(cosine(first,middle),cosine(middle,last))<.45 and np.linalg.norm(chord)<.9*total:
        return 'turn'
    x,y=chord
    if abs(y)<=.45*abs(x):
        return 'horizontal'
    if abs(x)<=.45*abs(y):
        return 'vertical'
    if x<0 and y>0:
        return 'left-fall'
    if x>0 and y>0:
        return 'right-fall'
    if x>0 and y<0:
        return 'rising'
    return 'other-diagonal'
