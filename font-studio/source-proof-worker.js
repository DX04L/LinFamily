'use strict';
const cdn='https://cdn.jsdelivr.net/pyodide/v0.29.3/full/';
onmessage=async({data})=>{
  try{
    importScripts(cdn+'pyodide.js');
    const py=await loadPyodide({indexURL:cdn});
    await py.loadPackage(['opencv-python','numpy','pillow']);
    postMessage({status:'正在重繪筆畫輪廓、保留原稿粗細…'});
    const response=await fetch('source-proof/source_proof.py?v=607fc556',{credentials:'same-origin'});
    if(!response.ok)throw Error('source asset');
    py.FS.writeFile('source_proof.py',new Uint8Array(await response.arrayBuffer()));
    const refinement=await fetch('source-proof/source_resolution.py?v=39e0ede8',{credentials:'same-origin'});
    if(!refinement.ok)throw Error('source refinement asset');
    py.FS.writeFile('source_resolution.py',new Uint8Array(await refinement.arrayBuffer()));
    const redraw=await fetch('source-proof/source_redraw.py?v=787fa852',{credentials:'same-origin'});
    if(!redraw.ok)throw Error('source redraw asset');
    py.FS.writeFile('source_redraw.py',new Uint8Array(await redraw.arrayBuffer()));
    py.FS.writeFile('photo.bin',new Uint8Array(data.bytes));
    py.globals.set('stroke_samples_only',data.strokeSamplesOnly===true);
    const result=py.runPython(`
import base64,io,json,sys
sys.path.insert(0,'.')
from PIL import Image,ImageOps
from source_redraw import prepare,render
import numpy as np
def png(alpha):
    image=Image.fromarray(255-alpha.astype('uint8'))
    out=io.BytesIO();image.save(out,format='PNG')
    return 'data:image/png;base64,'+base64.b64encode(out.getvalue()).decode('ascii')
with Image.open('photo.bin') as im:
    if im.width*im.height>8_000_000:raise ValueError('PHOTO_TOO_LARGE')
    a=np.array(ImageOps.exif_transpose(im).convert('L'))
groups,meta=prepare(a)
if stroke_samples_only:
    groups={k:rows[:3] for k,rows in groups.items()}
    result={}
else:
    result,scale=render(groups)
json.dumps(dict(meta=meta,groups={k:[dict(box=r['box'],image=png(r['alpha'])) for r in rows] for k,rows in groups.items()},glyphs={c:dict(reason=r['reason'],image=png(r['alpha']) if r['alpha'] is not None else None) for c,r in result.items()}),ensure_ascii=False)
`);
    postMessage({result:JSON.parse(result)});
  }catch(e){
    postMessage({error:String(e).includes('PHOTO_TOO_LARGE')?'照片超過 800 萬像素，請先裁切。':'原稿試樣未完成，請使用清晰、分離筆畫的照片，並確認網路。'});
  }
};
