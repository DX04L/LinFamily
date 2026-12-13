const cdn='https://cdn.jsdelivr.net/pyodide/v0.29.3/full/'
async function asset(name){
  const res=await fetch(name)
  if(!res.ok) throw Error(name)
  return new Uint8Array(await res.arrayBuffer())
}
onmessage=async({data:{photo,text,scope}})=>{
  let stage='input'
  try{
    if(!photo||!photo.byteLength)throw Error('empty photo')
    if(typeof text!=='string'||!/^[\u3400-\u9fff]+$/.test(text))throw Error('invalid transcription')
    if(text.length>40)throw Error('Too many characters')
    if(!['proof','moe','extended'].includes(scope))throw Error('invalid scope')
    stage='runtime'
    importScripts(cdn+'pyodide.js')
    const py=await loadPyodide({indexURL:cdn})
    stage='assets'
    const [,engine,guides,sans,serif]=await Promise.all([
      py.loadPackage(['opencv-python','scikit-image','fonttools','pillow']),
      ...['engine.zip','guides.zip','Sans.otf','Serif.otf'].map(asset)
    ])
    py.unpackArchive(engine,'zip')
    py.unpackArchive(guides,'zip')
    py.FS.writeFile('Sans.otf',sans)
    py.FS.writeFile('Serif.otf',serif)
    py.FS.writeFile('input.png',new Uint8Array(photo))
    py.globals.set('labels',text)
    py.globals.set('scope',scope)
    py.globals.set('progress',(done,total)=>postMessage({done,total}))
    stage='generate'
    const report=JSON.parse(await py.runPythonAsync(`
import os,json,secrets,sys
sys.path.insert(0,os.getcwd())
from font_studio import TARGET,generate
import alignment,repertoire
from pathlib import Path
os.environ['HANZI_DATA']='guides'
Path('guides').mkdir(exist_ok=True)
data=json.loads(Path('guides.json').read_text())
original=alignment.guides
def guides(c):
    if c not in data: return None
    path=Path('guides',c+'.json')
    if not path.exists(): path.write_text(json.dumps(dict(medians=data[c])))
    return original(c)
alignment.guides=guides
target=TARGET+'春夏秋冬山川日月手寫字體' if scope=='proof' else repertoire.repertoire(scope)
r=generate('input.png',labels,[('Sans.otf',0),('Serif.otf',0)],target,'Studio.ttf','Ink Studio '+secrets.token_hex(3),True,True,progress)
json.dumps(r)
`))
    stage='audit'
    if(report.invalid.length||report.missing.length) throw Error('invalid font')
    stage='export'
    const bytes=py.FS.readFile('Studio.ttf').buffer
    postMessage({report,bytes},[bytes])
  }catch(e){
    const message=String(e)
    // Do not log OCR text or image-derived Python exceptions.
    let detail;
    if(stage==='input'&&/Too many characters/.test(message))detail='FS-SAMPLE-005：線上版本單次最多 40 字，請縮小照片及文字範圍。'
    else if(stage==='input')detail='FS-SAMPLE-001：請確認照片、中文字及生成範圍。'
    else if(stage==='runtime')detail='FS-RUNTIME-001：本機 Python 引擎無法啟動，請確認瀏覽器及網路。'
    else if(stage==='assets')detail='FS-ASSET-002：必要字庫或運算套件載入失敗，請確認網路及裝置可用記憶體。'
    else if(stage==='audit')detail='FS-AUDIT-003：字型檢查發現缺字或無效輪廓，未輸出。'
    else if(stage==='export')detail='FS-EXPORT-004：字型檔案輸出失敗。'
    else if(/Too many characters/.test(message))detail='FS-SAMPLE-005：線上版本單次最多 40 字，請縮小照片及文字範圍。'
    else if(/No candidate covers/.test(message))detail='FS-BASE-007：骨架字庫未涵蓋部分樣本字，請核對辨識文字。'
    else if(/Segmentation|Empty|transcription/.test(message))detail='FS-SEG-006：無法可靠切字。線上版本只支援清楚分隔的橫排筆跡，請確認字數與照片。'
    else detail='FS-GENERATE-008：字形計算失敗，請先用快速試樣及較少的樣本重試。'
    console.warn('Font Studio failed at '+stage)
    postMessage({error:detail,stage})
  }
}
