"""Reviewed page samples for Font Studio v0.5 candidate.
Bounding boxes are supplied by OCR or a human, not guessed from transcription order.
"""
import re
from collections import Counter
import numpy as np
import cv2
from PIL import Image
from font_studio import normalize, generate_samples

def ensure_distinct_regions(records):
    """Reject substantial same-page overlap, including containment of a smaller crop."""
    for i, a in enumerate(records):
        x0,y0,x1,y1=a['box']; area=(x1-x0)*(y1-y0)
        for b in records[:i]:
            if a['page']!=b['page']: continue
            u0,v0,u1,v1=b['box']; other=(u1-u0)*(v1-v0)
            intersection=max(0,min(x1,u1)-max(x0,u0))*max(0,min(y1,v1)-max(y0,v0))
            if 100*intersection>=65*min(area,other):
                raise ValueError('FS-SAMPLE-006: overlapping reviewed character regions')


def extract_pages(pages, records, max_samples=160, include_indices=False):
    if not pages or not records:
        raise ValueError('FS-SAMPLE-001: no reviewed character samples')
    if len(records)>max_samples:
        raise ValueError('FS-SAMPLE-003: too many reviewed samples')
    images=[np.asarray(Image.open(path).convert('L')) for path in pages]
    labels=[]; samples=[]; rejected=[]; counts=Counter(); source_indices=[]
    for index,record in enumerate(records):
        try:
            c=record['char']
            if not isinstance(c,str) or not re.fullmatch(r'[\u3400-\u9fff]',c):
                raise ValueError('invalid character')
            page=record['page']
            if not isinstance(page,int) or not 0<=page<len(images):
                raise ValueError('invalid page')
            image=images[page]; h,w=image.shape
            x0,y0,x1,y1=record['box']
            if not all(isinstance(x,int) for x in (x0,y0,x1,y1)) or not (0<=x0<x1<=w and 0<=y0<y1<=h):
                raise ValueError('invalid box')
            crop=image[y0:y1,x0:x1]
            if min(crop.shape)<8 or max(crop.shape)>4*min(crop.shape):
                raise ValueError('unreliable glyph dimensions')
            _,ink=cv2.threshold(crop,0,255,cv2.THRESH_BINARY_INV+cv2.THRESH_OTSU)
            b=ink>0
            if not .015<=b.mean()<=.72:
                raise ValueError('unreliable foreground fraction')
            # Border lines inside a character box may be real strokes; reject instead of erasing them.
            if min(b.shape)>=12 and ((b[0].mean()>.95 and b[-1].mean()>.95) or (b[:,0].mean()>.95 and b[:,-1].mean()>.95)):
                raise ValueError('possible enclosing border')
            if counts[c]>=4:
                raise ValueError('duplicate sample limit')
            normalized=normalize(b)
            labels.append(c); samples.append(normalized); counts[c]+=1; source_indices.append(index)
        except (ValueError,KeyError,TypeError,IndexError) as exc:
            rejected.append({'index':index,'reason':str(exc)})
    ensure_distinct_regions([records[i] for i in source_indices])
    if len(set(labels))<4:
        raise ValueError('FS-SAMPLE-004: at least four distinct usable characters required')
    result=(''.join(labels),samples,rejected)
    return (*result,source_indices) if include_indices else result

def generate_pages(pages,records,candidates,target,output,name,progress=None):
    labels,samples,rejected,source_indices=extract_pages(pages,records,include_indices=True)
    report=generate_samples(labels,samples,candidates,target,output,name,True,True,progress)
    for i in report.get('excluded_base_sample_indices',[]):
        rejected.append({'index':source_indices[i],'reason':'selected base does not cover character'})
    for item in report.get('rejected_geometry_samples',[]):
        rejected.append({'index':source_indices[item['index']],'reason':item['reason']})
    report.update(version='0.5-candidate',page_count=len(pages),sample_count=report.get('accepted_sample_count',len(labels)),
                  rejected_samples=rejected,
                  limitations='reviewed OCR boxes; style geometry and topology guard, not full semantic stroke extraction')
    return report
