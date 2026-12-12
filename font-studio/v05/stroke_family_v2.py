"""Geometry-based stroke families; canonical path direction, not inferred pen motion."""
import numpy as np

def stroke_family(points):
    p=np.asarray(points,dtype=float)
    if len(p)<2 or not np.isfinite(p).all():
        return None
    delta=np.diff(p,axis=0)
    lengths=np.linalg.norm(delta,axis=1)
    total=float(lengths.sum())
    if total<8:
        return None
    chord=p[-1]-p[0]
    if total<24:
        return 'dot'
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
