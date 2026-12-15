"""Font Studio v0.1 technical pilot: deterministic raster skeleton restyling."""
import argparse, json, re, os
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps
from scipy.ndimage import distance_transform_edt
from skimage.morphology import skeletonize
from fontTools.fontBuilder import FontBuilder
import stroke_style, alignment, repertoire
import shape_style
import topology_guard
import input_quality
from delivery_quality import name_records, geometry_issue, sample_issue
from fontTools.pens.ttGlyphPen import TTGlyphPen

N=160
TARGET='天地玄黃宇宙洪荒日月盈昃辰宿列張寒來暑往秋收冬藏閏餘成歲律呂調陽雲騰致雨露結為霜金生麗水玉出崑岡劍號巨闕珠稱夜光果珍李柰菜重芥薑海鹹河淡鱗潛羽翔龍師火帝鳥官人皇始制文字乃服衣裳推位讓國有虞陶唐弔民伐罪周發殷湯坐朝問道垂拱平章愛心永木林森你好世界風雪春花家書樂'

def mask(im):
    a=np.asarray(ImageOps.grayscale(ImageOps.exif_transpose(im)))
    if max(a.shape)>2400:
        f=2400/max(a.shape); a=cv2.resize(a,None,fx=f,fy=f,interpolation=cv2.INTER_AREA)
    _,b=cv2.threshold(a,0,255,cv2.THRESH_BINARY_INV+cv2.THRESH_OTSU)
    if np.mean(b>0)>.5: b=255-b
    return b>0

def normalize(b):
    yy,xx=np.where(b)
    if len(xx)<8: raise ValueError('Empty or tiny glyph')
    b=b[yy.min():yy.max()+1,xx.min():xx.max()+1]; h,w=b.shape
    factor=132/max(h,w); h,w=max(1,round(h*factor)),max(1,round(w*factor))
    b=cv2.resize(b.astype('uint8'),(w,h),interpolation=cv2.INTER_NEAREST)>0
    out=np.zeros((N,N),bool); y,x=(N-h)//2,(N-w)//2; out[y:y+h,x:x+w]=b
    return out

def runs(v):
    a=np.flatnonzero(np.diff(np.r_[False,v,False].astype(int)))
    return list(zip(a[::2],a[1::2]))

def split(b):
    # A clean, horizontally written sample with separated characters. Do not guess touching glyphs.
    rows=runs(b.sum(1)>1); out=[]
    for y,z in rows:
        if z-y<4: continue
        line=b[y:z]; cols=runs(line.sum(0)>0)
        # Merge narrow internal gaps; character spacing should be larger.
        merged=[]; gap=max(2,round((z-y)*.085))
        for x,w in cols:
            if merged and x-merged[-1][1]<=gap: merged[-1]=(merged[-1][0],w)
            else: merged.append((x,w))
        out.extend(normalize(line[:,x:w]) for x,w in merged if line[:,x:w].sum()>=8)
    return out

def ocr(im):
    import pytesseract
    s=pytesseract.image_to_string(im,lang='chi_tra',config='--psm 6')
    return ''.join(re.findall(r'[\u3400-\u9fff]',s))

def render(font,c):
    # A generously padded canvas prevents clipping for ordinary horizontal CJK faces.
    box=font.getbbox(c); w,h=box[2]-box[0],box[3]-box[1]
    im=Image.new('L',(max(1,w)+16,max(1,h)+16),255)
    ImageDraw.Draw(im).text((8-box[0],8-box[1]),c,font=font,fill=0)
    return normalize(np.asarray(im)<128)

def geo(b):
    s=skeletonize(b); d=distance_transform_edt(b)
    # Local structure tensor on the skeleton: horizontal vs vertical tangent.
    a=s.astype('float32'); k=9
    x=np.arange(k,dtype='float32')-k//2; X,Y=np.meshgrid(x,x)
    den=cv2.filter2D(a,-1,np.ones((k,k),np.float32))+1e-5
    mx=cv2.filter2D(a,-1,X)/den; my=cv2.filter2D(a,-1,Y)/den
    vx=cv2.filter2D(a,-1,X*X)/den-mx*mx; vy=cv2.filter2D(a,-1,Y*Y)/den-my*my
    q=(vx-vy)/(np.maximum(vx+vy,1e-5))
    return s,d,q

def width(b):
    s,d,q=geo(b); allr=d[s]
    if not len(allr): raise ValueError('No skeleton')
    def med(z): return float(np.median(d[z])) if z.sum()>=5 else float(np.median(allr))
    return np.array([med(s&(q>.35)),med(s&(q<-.35)),med(s)])

def distance(a,b):
    a=skeletonize(a); b=skeletonize(b)
    return float((distance_transform_edt(~a)[b].mean()+distance_transform_edt(~b)[a].mean())/2)

def restyle(b,ratio):
    s,d,q=geo(b); out=np.zeros((N,N),np.uint8)
    for y,x in np.argwhere(s):
        t=ratio[0] if q[y,x]>.35 else ratio[1] if q[y,x]<-.35 else ratio[2]
        r=max(1,min(22,round(d[y,x]*t)))
        cv2.circle(out,(int(x),int(y)),r,255,-1)
    return cv2.GaussianBlur(out,(3,3),.65)>127

def glyph(b):
    p=TTGlyphPen(None)
    contours,_=cv2.findContours(b.astype('uint8'),cv2.RETR_TREE,cv2.CHAIN_APPROX_SIMPLE)
    for contour in contours:
        pts=cv2.approxPolyDP(contour,.7,True).reshape(-1,2)
        if len(pts)<3 or abs(cv2.contourArea(pts))<1: continue
        # y flip reverses both contour orientations, keeping holes opposite outer paths.
        xy=[(round(65+x*5.4),round(800-y*5.4)) for x,y in pts]
        p.moveTo(xy[0]); [p.lineTo(t) for t in xy[1:]]; p.closePath()
    return p.glyph()

def compile_font(masks,path,name,symbols=None):
    return compile_glyphs({c:glyph(b) for c,b in masks.items()},path,name,symbols)

def compile_glyphs(outlines,path,name,symbols=None):
    glyphs={'.notdef':TTGlyphPen(None).glyph(),'space':TTGlyphPen(None).glyph()}; cmap={32:'space'}
    for c,g in outlines.items():
        key=f'uni{ord(c):04X}'; glyphs[key]=g; cmap[ord(c)]=key
    metrics,names=repertoire.add_symbols(*symbols,glyphs,cmap) if symbols else ({},{})
    fb=FontBuilder(1000,isTTF=True); fb.setupGlyphOrder(list(glyphs)); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics({k:(1000,getattr(g,'xMin',0)) for k,g in glyphs.items()} | metrics)
    fb.setupHorizontalHeader(ascent=850,descent=-150)
    fb.setupNameTable(name_records(name) | names)
    fb.setupOS2(sTypoAscender=850,sTypoDescender=-150,usWinAscent=850,usWinDescent=150); fb.setupPost(); fb.save(path)

def generate(image,labels,candidates,target,output,name='Font Studio Pilot',guard_topology=False,delivery=False,progress=None):
    from fontTools.ttLib import TTFont
    im=Image.open(image); source_type="manual" if labels else "ocr"; ocr_confidence=None
    if not labels: labels,ocr_confidence=input_quality.read_ocr(im)
    labels=''.join(re.findall(r'[\u3400-\u9fff]',labels))
    if delivery and len(labels)>40: raise ValueError("Too many characters")
    binary=mask(im)
    samples=split(binary)
    if labels and len(samples)!=len(labels):
        grouped=input_quality.group_by_count(binary,len(labels))
        if grouped is not None: samples=[normalize(b) for b in grouped]
    if len(samples)!=len(labels) or not labels: raise ValueError(f'Segmentation found {len(samples)} glyphs; transcription has {len(labels)}. Use clear spacing, or correct transcription.')
    return generate_samples(labels,samples,candidates,target,output,name,guard_topology,delivery,progress,source_type,ocr_confidence)

def generate_samples(labels,samples,candidates,target,output,name='Font Studio Pilot',guard_topology=False,delivery=False,progress=None,source_type='reviewed_samples',ocr_confidence=None):
    """Fit existing style engine to already identified, normalized glyph masks."""
    from fontTools.ttLib import TTFont
    if not labels or len(labels)!=len(samples): raise ValueError('FS-SAMPLE-001: invalid sample pairing')
    if any(b.shape!=(N,N) or b.sum()<8 for b in samples): raise ValueError('FS-SAMPLE-002: invalid glyph masks')
    sources=[]; full_cjk=target is None; wanted=list(dict.fromkeys((target or "")+labels))
    reviewed=source_type=='reviewed_samples'
    required=set(target or '')|set(repertoire.EXTRA+' ') if reviewed and target is not None else set()
    candidate_diagnostics=[]
    if reviewed:
        import base_selection
    for path,index in candidates:
        if reviewed:
            source,detail=base_selection.reviewed_candidate(path,index,labels,samples,required,wanted,full_cjk,render,distance,N)
            candidate_diagnostics.append(detail)
            if source is not None:
                sources.append(source)
            continue
        with TTFont(path,fontNumber=index,lazy=True) as tt: cmap=tt.getBestCmap()
        if required and any(ord(c) not in cmap for c in required): continue
        accepted=[i for i,c in enumerate(labels) if ord(c) in cmap]
        if reviewed:
            if len({labels[i] for i in accepted})<4: continue
        elif len(accepted)!=len(labels): continue
        f=ImageFont.truetype(str(path),N,index=index)
        bases=[render(f,labels[i]) for i in accepted]
        score=float(np.mean([distance(samples[i],b) for i,b in zip(accepted,bases)]))
        coverage=sum(0x3400<=cp<=0x9fff for cp in cmap) if full_cjk else sum(ord(c) in cmap for c in wanted)
        sources.append((score,-coverage,str(path),index,f,cmap,bases,accepted))
    if not sources:
        if reviewed: raise ValueError('FS-BASE-008: no base covers the target repertoire and four distinct samples')
        raise ValueError('No candidate covers the sample transcription')
    if reviewed:
        sources=base_selection.rank_reviewed(sources,candidate_diagnostics,labels)
    else:
        sources.sort(key=(lambda a:(a[0],a[1])) if full_cjk else (lambda a:(a[1],a[0])))
    score,_,path,index,f,cmap,bases,accepted=sources[0]
    excluded=[i for i in range(len(labels)) if i not in set(accepted)]
    if reviewed:
        labels=''.join(labels[i] for i in accepted)
        samples=[samples[i] for i in accepted]
        wanted=list(dict.fromkeys((target or "")+labels))
    # Reject catastrophic sample geometry before fitting. Never force uncertain
    # reviewed OCR crops into the output cmap as observed glyphs.
    selected_indices=accepted
    checks=[sample_issue(a,b,distance) for a,b in zip(samples,bases)]
    rejected_geometry=[dict(index=selected_indices[i],reason=reason) for i,reason in enumerate(checks) if reason]
    keep=[i for i,reason in enumerate(checks) if not reason]
    labels=''.join(labels[i] for i in keep)
    samples=[samples[i] for i in keep]
    bases=[bases[i] for i in keep]
    if len(set(labels))<4 and reviewed:
        raise ValueError('FS-SAMPLE-004: too few geometrically reliable samples')
    if not samples:
        raise ValueError('FS-SAMPLE-001: no geometrically reliable samples')
    wanted=list(dict.fromkeys((target or "")+labels))
    if full_cjk: wanted=list(dict.fromkeys(labels+"".join(chr(cp) for cp in sorted(cmap) if 0x3400<=cp<=0x9fff)))
    ratios=np.clip(np.median([width(a)/width(b) for a,b in zip(samples,bases)],axis=0),.4,2.4)
    shape=shape_style.fit(samples,bases)
    profile=stroke_style.fit(samples,[shape_style.warp(b,shape['shear']) for b in bases])
    if guard_topology:
        warped=[shape_style.warp(b,shape["shear"]) for b in bases]
        shape["alignment"]=alignment.validated(labels,warped,samples,distance)
        shape["alignment"]["family_scheme"]="v1"
        if source_type=='reviewed_samples':
            import stroke_registration_v2 as v2
            previous=alignment.strokes
            try:
                alignment.strokes=v2
                alternative=alignment.validated(labels,warped,samples,distance)
            finally:
                alignment.strokes=previous
            baseline=shape["alignment"]
            if alternative.get("enabled") and (not baseline.get("enabled") or alternative.get("validation_gain",0)>baseline.get("validation_gain",0)+.02):
                alternative["family_scheme"]="v2"
                shape["alignment"]=alternative
            shape["alignment_comparison"]={"v1_gain":baseline.get("validation_gain"),"v2_gain":alternative.get("validation_gain"),"selected":shape["alignment"]["family_scheme"]}
    # Contour transfer has only been validated in the width-only case.
    if reviewed and guard_topology and not shape["alignment"].get("enabled") and abs(shape["shear"])<1e-9:
        import contour_style
        profile["width_transfer"]=contour_style.choose(labels,bases,samples,topology_guard.signature)
    known=dict(zip(labels,samples))
    if source_type=='reviewed_samples':
        # Pick a representative observed glyph, not an average image which can add phantom strokes.
        for char in dict.fromkeys(labels):
            group=[b for c,b in zip(labels,samples) if c==char]
            if len(group)>1:
                known[char]=min(group,key=lambda a:sum(distance(a,b) for b in group))
    if reviewed: known={}
    generated={}; missing=[]; direct=[]; inferred=[]; reduced=[]; fallback=[]; geometry_fallback=[]
    registered=[]
    for i,c in enumerate(wanted):
        if progress and i%32==0: progress(i,len(wanted))
        if c in known: generated[c]=glyph(known[c]); direct.append(c)
        elif ord(c) in cmap:
            base=render(f,c)
            if guard_topology:
                ap=shape["alignment"]
                field=None
                if ap["enabled"]:
                    if ap.get("family_scheme")=="v2":
                        lines=alignment.guides(c)
                        if lines and ap.get("families"):
                            field=v2.local_field(lines,ap["families"])
                    else:
                        field=alignment.guide_field(c,ap)
                if field is not None: registered.append(c)
                specific=dict(shape,alignment=dict(shape['alignment'],local=field))
                mask_out,strength=topology_guard.guarded_apply(base,specific,profile)
                pass
            else: mask_out,strength=stroke_style.apply(shape_style.warp(base,shape['shear']),profile),1.
            issue=geometry_issue(mask_out,base)
            if issue:
                geometry_fallback.append(dict(char=c,reason=issue))
                mask_out,strength=base,0.
            if np.array_equal(mask_out,base): strength=0.
            generated[c]=glyph(mask_out)
            inferred.append(c)
            if strength==0: fallback.append(c)
            elif strength<1: reduced.append({'char':c,'strength':strength})
        else: missing.append(c)
    compile_glyphs(generated,output,name,(path,index) if delivery else None)
    report={'version':'0.4','transcription_source':source_type,'ocr_min_word_confidence':ocr_confidence,'topology_guard_enabled':guard_topology,'style_full_count':len(inferred)-len(reduced)-len(fallback),'style_reduced':reduced,'style_fallback':fallback,'shape_profile':shape,'stroke_profile':profile,'sample_text':labels,'selected':{'file':Path(path).name,'face':index,'distance':score},'candidates':[{'file':Path(a[2]).name,'face':a[3],'distance':a[0],'coverage':-a[1]} for a in sources],'width_ratio':ratios.tolist(),'charset_scope':'selected base font BMP CJK (U+3400–U+9FFF)' if full_cjk else 'explicit target','target_count':len(wanted),'direct_count':len(direct),'inferred_count':len(inferred),'missing':missing,'method':'four-direction endpoint/body radius profile; not individual semantic stroke extraction','limitations':'clean separated horizontal text; no complex connection, full stroke shape fitting or automatic license verification'}
    report.update(font_name=name_records(name)['familyName'], rejected_geometry_samples=rejected_geometry,
                  geometry_fallback=geometry_fallback, quality_status='preview-unverified-style')
    if reviewed:
        report['base_selection']=candidate_diagnostics
        report['excluded_base_sample_indices']=excluded
        report['accepted_sample_count']=len(labels)
    if delivery:
        report['method']='paired skeleton landmarks, optional median-guided curvature and endpoint profiles, topology guard'
        report['guide_applied']=[c for c in registered if c not in fallback]
        report.update(repertoire.audit(output,wanted+list(repertoire.EXTRA)),characters="".join(generated)+repertoire.EXTRA,unstyled_symbols=repertoire.EXTRA)
        report['moe_covered']=sum(c in generated and c not in report['invalid'] for c in repertoire.MOE)
    Path(str(output)+'.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8'); return report

def main():
    p=argparse.ArgumentParser(); p.add_argument('image'); p.add_argument('--text',default=''); p.add_argument('--base',action='append',required=True,help='FONT_PATH or FONT_PATH::TTC_FACE_INDEX'); charset=p.add_mutually_exclusive_group(); charset.add_argument('--target-file'); charset.add_argument('--all-cjk',action='store_true'); p.add_argument('--out',default='FontStudioPilot.ttf'); p.add_argument('--name',default='Font Studio Pilot'); p.add_argument('--guard-topology',action='store_true'); a=p.parse_args()
    candidates=[]
    for v in a.base:
        path,sep,index=v.rpartition('::'); candidates.append((path,int(index)) if sep else (v,0))
    target=None if a.all_cjk else Path(a.target_file).read_text(encoding='utf-8') if a.target_file else TARGET
    if target is not None: target=''.join(re.findall(r'[\u3400-\u9fff]',target))
    print(json.dumps(generate(a.image,a.text,candidates,target,a.out,a.name,guard_topology=a.guard_topology),ensure_ascii=False,indent=2))
if __name__=='__main__': main()
