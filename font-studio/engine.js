const cdn='https://cdn.jsdelivr.net/pyodide/v0.29.3/full/'
async function asset(name){
  const res=await fetch(name.startsWith('v05/')?name+'?v=0.5-preview4':name)
  if(!res.ok) throw Error(name)
  return new Uint8Array(await res.arrayBuffer())
}
async function optionalSkeleton(){
  const source='https://raw.githubusercontent.com/lxgw/LxgwWenkaiTC/v1.530/fonts/TTF/LXGWWenKaiTC-Regular.ttf';
  const expected='badae37821982559892cd32082e139b248f8490a';
  const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),25000);
  try{
    const res=await fetch(source,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if(!res.ok)throw Error('download');
    const bytes=new Uint8Array(await res.arrayBuffer());
    if(bytes.length<1000000||bytes.length>22000000)throw Error('size');
    const header=new TextEncoder().encode('blob '+bytes.length+'\0');
    const git=new Uint8Array(header.length+bytes.length);git.set(header);git.set(bytes,header.length);
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1',git)),x=>x.toString(16).padStart(2,'0')).join('');
    if(digest!==expected)throw Error('checksum');
    const license=await asset('v05/WenKaiTC-OFL.txt');
    return {bytes,license,status:'verified'};
  }catch(e){return {status:'unavailable'};}
  finally{clearTimeout(timeout);}
}
onmessage=async({data:{photo,text,fontName,scope,pages,records,pageDiagnostics,ocrModelFailures}})=>{
  let stage='runtime';
  try{
    importScripts(cdn+'pyodide.js')
    const py=await loadPyodide({indexURL:cdn})
    stage='assets';
    const [,engine,guides,sans,serif,core,sampleModule,familyModule,registrationModule,repertoireModule,alignmentModule,legacyRegistrationModule,topologyModule,contourModule,selectionModule,qualityModule]=await Promise.all([
      py.loadPackage(['opencv-python','scikit-image','fonttools','pillow']),
      ...['engine.zip','guides.zip','Sans.otf','Serif.otf','v05/font_studio.py','v05/page_samples.py','v05/stroke_family_v2.py','v05/stroke_registration_v2.py','v05/repertoire.py','v05/alignment.py','v05/stroke_registration.py','v05/topology_guard.py','v05/contour_style.py','v05/base_selection.py','v05/delivery_quality.py'].map(asset)
    ])
    py.unpackArchive(engine,'zip')
    py.unpackArchive(guides,'zip')
    py.FS.writeFile('Sans.otf',sans)
    py.FS.writeFile('Serif.otf',serif)
    py.FS.writeFile('font_studio.py',core)
    py.FS.writeFile('page_samples.py',sampleModule)
    py.FS.writeFile('stroke_family_v2.py',familyModule)
    py.FS.writeFile('stroke_registration_v2.py',registrationModule)
    py.FS.writeFile('repertoire.py',repertoireModule)
    py.FS.writeFile('alignment.py',alignmentModule)
    py.FS.writeFile('stroke_registration.py',legacyRegistrationModule)
    py.FS.writeFile('topology_guard.py',topologyModule)
    py.FS.writeFile('contour_style.py',contourModule)
    py.FS.writeFile('base_selection.py',selectionModule)
    py.FS.writeFile('delivery_quality.py',qualityModule)
    let extra={status:'not-requested'};
    if(pages&&scope!=='extended'){
      postMessage({status:'正在準備額外楷體骨架（無法下載時使用既有字庫）…'});
      extra=await optionalSkeleton();
      if(extra.status==='verified'){
        py.FS.writeFile('WenKaiTC.ttf',extra.bytes);
        py.FS.writeFile('WenKaiTC-OFL.txt',extra.license);
      }
    }
    else if(pages&&scope==='extended')extra={status:'insufficient-13000-coverage'};
    py.globals.set('extra_skeleton',extra.status==='verified');
    if(pages){for(let i=0;i<pages.length;i++)py.FS.writeFile('page'+i+'.png',new Uint8Array(pages[i]));}
    else py.FS.writeFile('input.png',new Uint8Array(photo))
    py.globals.set('records_json',JSON.stringify(records||[]))
    py.globals.set('page_count',pages?.length||0)
    stage='generate';
    py.globals.set('labels',text||'')
    py.globals.set('scope',scope)
    py.globals.set('font_name',fontName||'')
    py.globals.set('progress',(done,total)=>postMessage({done,total}))
    const report=JSON.parse(await py.runPythonAsync(`
import os,json,sys
sys.path.insert(0,os.getcwd())
from font_studio import TARGET,generate
from page_samples import generate_pages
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
candidates=[('Sans.otf',0),('Serif.otf',0)]
if extra_skeleton: candidates.append(('WenKaiTC.ttf',0))
from delivery_quality import name_records
name=name_records(font_name)['familyName']
if page_count:
    r=generate_pages(['page'+str(i)+'.png' for i in range(page_count)],json.loads(records_json),candidates,target,'Studio.ttf',name,progress)
else:
    r=generate('input.png',labels,candidates,target,'Studio.ttf',name,True,True,progress)
json.dumps(r)
`))
    report.optional_skeleton=extra.status;
    if(pages){report.page_diagnostics=pageDiagnostics||[];report.ocr_model_failures=ocrModelFailures||[];}
    stage='audit';
    if(report.invalid.length||report.missing.length) throw Error('invalid font')
    stage='export';
    const bytes=py.FS.readFile('Studio.ttf').buffer
    postMessage({report,bytes},[bytes])
  }catch(e){
    const message=String(e);
    // Never echo source transcription or image data in browser diagnostics.
    let detail;
    if(stage==='runtime') detail='FS-RUNTIME-001：本機 Python 引擎無法啟動。';
    else if(stage==='assets') detail='FS-ASSET-002：必要字庫或運算套件載入失敗。';
    else if(stage==='audit') detail='FS-AUDIT-003：字型檢查發現缺字或無效輪廓，未輸出。';
    else if(stage==='export') detail='FS-EXPORT-004：字型檔案輸出失敗。';
    else if(/FS-NAME-001/.test(message)) detail='FS-NAME-001：請輸入有效字體名稱。';
    else if(/FS-SAMPLE-006/.test(message)) detail='FS-SAMPLE-006：同一照片有重疊的單字框，請取消重複樣本或調整範圍。';
    else if(/FS-SAMPLE-004/.test(message)) detail='FS-SAMPLE-004：有效單字少於四種，請確認更多清晰字塊。';
    else if(/FS-SAMPLE-/.test(message)) detail='FS-SAMPLE-001：樣本與文字對應無效，請重新確認。';
    else if(/Too many characters/.test(message)) detail='FS-SAMPLE-005：單張手動模式最多 40 字，請改用整頁辨識。';
    else if(/Segmentation|Empty/.test(message)) detail='FS-SEG-006：無法可靠切字，請改用逐字確認或裁切圖片。';
    else if(/FS-BASE-008/.test(message)) detail='FS-BASE-008：沒有同時涵蓋目標字庫與四種有效樣本的骨架，請增加常用字樣本。';
    else if(/No candidate covers/.test(message)) detail='FS-BASE-007：目前骨架字庫未涵蓋樣本中的字，請排除罕見字後重試。';
    else detail='FS-GENERATE-008：字形計算失敗，請先以較少的有效樣本及快速試樣重試。';
    console.warn('Font Studio failed at '+stage);
    postMessage({error:detail,stage});
  }
}
