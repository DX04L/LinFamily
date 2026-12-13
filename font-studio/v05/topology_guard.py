import alignment
"""Conservative glyph topology guard; detects obvious merged/lost strokes and holes."""
import cv2
import numpy as np
import shape_style
import stroke_style


def signature(mask):
    a=np.ascontiguousarray(mask,dtype=np.uint8)
    if not a.any(): return (0,0)
    _,_,stats,_=cv2.connectedComponentsWithStats(a,connectivity=8)
    components=int(np.sum(stats[1:,cv2.CC_STAT_AREA]>=6))
    contours,hierarchy=cv2.findContours(a,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_SIMPLE)
    holes=sum(1 for i,c in enumerate(contours) if hierarchy[0,i,3]>=0 and abs(cv2.contourArea(c))>=8) if hierarchy is not None else 0
    return components,holes


def guarded_apply(base,shape,profile):
    # Neutral learned style must not rasterize a perfect base outline again.
    ap=shape.get('alignment',{})
    if (not ap.get('enabled') and abs(shape['shear'])<1e-9
            and abs(profile['global_ratio']-1.)<1e-9
            and np.allclose(profile['ratios'],1.,rtol=0,atol=1e-9)):
        return np.asarray(base,dtype=bool).copy(),0.
    method=stroke_style.apply
    if profile.get("width_transfer",{}).get("method")=="contour" and not ap.get("enabled") and abs(shape["shear"])<1e-9:
        import contour_style
        method=contour_style.apply
    expected=signature(base)
    for strength in (1.,.75,.5,.25):
        p=dict(profile)
        p['global_ratio']=1.+strength*(profile['global_ratio']-1.)
        p['ratios']=(1.+strength*(np.asarray(profile['ratios'])-1.)).tolist()
        aligned=alignment.warp(shape_style.warp(base,shape['shear']*strength),shape.get('alignment',{}),strength)
        out=method(aligned,p)
        if expected[0]>0 and signature(out)==expected and not (out[0].any() or out[-1].any() or out[:,0].any() or out[:,-1].any()):
            return out,strength
    return np.asarray(base,dtype=bool).copy(),0.
