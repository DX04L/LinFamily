"""Run with the checked-out shared-engines root, Noto CJK directory and verified hanzi-writer-data 2.0.1 directory."""
import sys,subprocess,json
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
from fontTools.ttLib import TTFont
from fontTools import subset
root,noto,data=map(Path,sys.argv[1:])
rev='5506aaf5d80e5a729bff3c294aa705a91ed34fc8'
dest=Path(__file__).parent
with ZipFile(dest/'engine.zip','w',ZIP_DEFLATED) as z:
 for name in 'alignment.py font_studio.py input_quality.py repertoire.py shape_style.py stroke_registration.py stroke_style.py topology_guard.py moe4808.txt OFL.txt'.split():
  z.writestr(name,subprocess.check_output(['git','-C',root,'show',rev+':utilities/font-studio/'+name]))
with ZipFile(dest/'guides.zip','w',ZIP_DEFLATED) as z:
 z.write(data/'ARPHICPL.TXT','ARPHICPL.TXT')
 z.writestr('NOTICE.txt','Hanzi Writer Data 2.0.1, Make Me a Hanzi, Arphic Technology. Modified by Font Studio: retained median coordinates only, grouped into JSON for local stroke registration.')
 z.writestr('guides.json',json.dumps({p.stem:json.loads(p.read_text())['medians'] for p in data.glob('?.json') if 0x3400<=ord(p.stem)<=0x9fff},separators=(',',':')))
for face in ('Sans','Serif'):
 f=TTFont(noto/f'Noto{face}CJK-Regular.ttc',fontNumber=3)
 opts=subset.Options()
 opts.name_IDs=['*']
 opts.layout_features=[]
 sub=subset.Subsetter(options=opts)
 sub.populate(unicodes=[cp for cp in f.getBestCmap() if cp<0xa000 or 0xff00<=cp<=0xffef])
 sub.subset(f)
 f.save(dest/f'{face}.otf')
