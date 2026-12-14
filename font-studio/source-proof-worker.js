'use strict';
const cdn='https://cdn.jsdelivr.net/pyodide/v0.29.3/full/';
let runtime;
async function setup(){
    importScripts(cdn+'pyodide.js');
    const py=await loadPyodide({indexURL:cdn});
    await py.loadPackage(['opencv-python','numpy','pillow']);
    postMessage({status:'正在重繪筆畫輪廓、保留原稿粗細…'});
    const response=await fetch('source-proof/source_proof.py?v=607fc556',{credentials:'same-origin'});
    if(!response.ok)throw Error('source asset');
    py.FS.writeFile('source_proof.py',new Uint8Array(await response.arrayBuffer()));
    const refinement=await fetch('source-proof/source_resolution.py?v=proof-ttf1',{credentials:'same-origin'});
    if(!refinement.ok)throw Error('source refinement asset');
    py.FS.writeFile('source_resolution.py',new Uint8Array(await refinement.arrayBuffer()));
    const redraw=await fetch('source-proof/source_redraw.py?v=787fa852',{credentials:'same-origin'});
    if(!redraw.ok)throw Error('source redraw asset');
    py.FS.writeFile('source_redraw.py',new Uint8Array(await redraw.arrayBuffer()));
    return py;
}
onmessage=async({data})=>{
  try{
    const py=await (runtime ||= setup());
    if (data.fontStep === 'export') {
      py.globals.set('reviewed_json',JSON.stringify(data.reviewed));
      const characters=py.runPython(`
font_bytes, characters = compile_proof(proof_result | proof_approved, json.loads(reviewed_json))
with open('source-proof.ttf','wb') as output:
    output.write(font_bytes)
characters
`);
      const font=py.FS.readFile('source-proof.ttf');
      postMessage({result:{font,characters}},[font.buffer]);
      return;
    }
    if (data.fontStep === 'repair') {
      py.globals.set('reviewed_json',JSON.stringify(data.reviewed));
      const result=py.runPython(`
proof_approved = {c:proof_result[c] for c in json.loads(reviewed_json) if c in proof_result}
proof_result = {c:r for c,r in reconstruct(proof_groups[1]).items() if c not in proof_approved}
font_preview(proof_result)
`);
      postMessage({result:JSON.parse(result)});
      return;
    }
    if (data.fontStep === 'draft') {
      await py.loadPackage('fonttools');
      for (const file of ['source-proof/source_font_proof.py?v=1','v05/delivery_quality.py?v=0.5-preview4']) {
        const res=await fetch(file,{credentials:'same-origin'});
        if(!res.ok)throw Error('source font asset');
        py.FS.writeFile(file.split('/').pop().split('?')[0],new Uint8Array(await res.arrayBuffer()));
      }
      py.globals.set('proof_boxes_json',JSON.stringify(data.boxes));
    }
    py.FS.writeFile('photo.bin',new Uint8Array(data.bytes));
    py.globals.set('stroke_samples_only',data.strokeSamplesOnly===true);
    py.globals.set('font_draft',data.fontStep==='draft');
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
def glyph_previews(result):
    return {c:dict(reason=r['reason'],image=png(r['alpha']) if r['alpha'] is not None else None) for c,r in result.items()}
def font_preview(result):
    return json.dumps(dict(glyphs=glyph_previews(result)),ensure_ascii=False)
def prepare_result():
    global proof_result,proof_groups,proof_approved,compile_proof,reconstruct
    if font_draft:
        from source_font_proof import candidates,compile_proof,reconstruct
        proof_groups=candidates(a,json.loads(proof_boxes_json))
        proof_approved={}
        proof_result=reconstruct(proof_groups[0])
        return font_preview(proof_result)
    groups,meta=prepare(a)
    if stroke_samples_only:
        groups={k:rows[:3] for k,rows in groups.items()}
        result={}
    else:
        result,_=render(groups)
    return json.dumps(dict(meta=meta,groups={k:[dict(box=r['box'],image=png(r['alpha'])) for r in rows] for k,rows in groups.items()},glyphs=glyph_previews(result)),ensure_ascii=False)
prepare_result()
`);
    postMessage({result:JSON.parse(result)});
  }catch(e){
    postMessage({error:String(e).includes('PHOTO_TOO_LARGE')?'照片超過 800 萬像素，請先裁切。':String(e).includes('NO_REVIEWED_GLYPHS')?'本次沒有足夠的審核筆畫可編成字型。':'原稿試樣未完成，請使用清晰、分離筆畫的照片，並確認網路。'});
  }
};
