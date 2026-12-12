const cdn='https://cdn.jsdelivr.net/pyodide/v0.29.3/full/'
async function asset(name){
  const res=await fetch(name)
  if(!res.ok) throw Error(name)
  return new Uint8Array(await res.arrayBuffer())
}
onmessage=async({data:{photo,text,scope}})=>{
  try{
    importScripts(cdn+'pyodide.js')
    const py=await loadPyodide({indexURL:cdn})
    const [,engine,guides,sans,serif]=await Promise.all([
      py.loadPackage(['opencv-python','scikit-image','fonttools']),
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
    const report=JSON.parse(await py.runPythonAsync(`
import os,json,secrets,sys
sys.path.insert(0,os.getcwd())
from font_studio import TARGET,generate
import alignment,repertoire
from pathlib import Path
os.environ['HANZI_DATA']='guides'
Path('guides').mkdir()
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
    if(report.invalid.length||report.missing.length) throw Error('invalid font')
    const bytes=py.FS.readFile('Studio.ttf').buffer
    postMessage({report,bytes},[bytes])
  }catch(e){
    const message=String(e)
    console.error(message.replaceAll(text,'…'))
    postMessage({error:/Segmentation|Empty|transcription/.test(message)?'分字失敗，請核對字數或拉開字距重拍。':'字體引擎載入或生成失敗，請檢查網路並重試。'})
  }
}
