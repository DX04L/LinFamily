'use strict';
const cdn='https://cdn.jsdelivr.net/pyodide/v0.29.3/full/';
onmessage=async({data})=>{
  try{
    importScripts(cdn+'pyodide.js');
    const py=await loadPyodide({indexURL:cdn});
    await py.loadPackage(['opencv-python','numpy','pillow']);
    postMessage({status:'正在擷取原稿墨跡…'});
    const response=await fetch('source-proof/source_proof.py?v=607fc556',{credentials:'same-origin'});
    if(!response.ok)throw Error('source asset');
    py.FS.writeFile('source_proof.py',new Uint8Array(await response.arrayBuffer()));
    py.FS.writeFile('photo.bin',new Uint8Array(data.bytes));
    const result=py.runPython(`
import base64,io,json,sys
sys.path.insert(0,'.')
from PIL import Image,ImageOps
from source_proof import ink_mask,templates,proof
import numpy as np
def png(mask):
    image=Image.fromarray(np.where(mask,0,255).astype('uint8'))
    out=io.BytesIO();image.save(out,format='PNG')
    return 'data:image/png;base64,'+base64.b64encode(out.getvalue()).decode('ascii')
with Image.open('photo.bin') as im:
    if im.width*im.height>8_000_000:raise ValueError('PHOTO_TOO_LARGE')
    a=np.array(ImageOps.exif_transpose(im).convert('L'))
groups=templates(ink_mask(a));result,scale=proof(groups)
json.dumps(dict(groups={k:[dict(box=r['box'],image=png(r['mask'])) for r in rows] for k,rows in groups.items()},glyphs={c:dict(reason=r['reason'],image=png(r['mask']) if r['mask'] is not None else None) for c,r in result.items()}),ensure_ascii=False)
`);
    postMessage({result:JSON.parse(result)});
  }catch(e){
    postMessage({error:String(e).includes('PHOTO_TOO_LARGE')?'照片超過 800 萬像素，請先裁切。':'原稿試樣未完成，請使用清晰、分離筆畫的照片，並確認網路。'});
  }
};
