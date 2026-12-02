"""Optional browser regression: pip install playwright; playwright install chromium.
Run from repo root: python tests/ui/cell-editor.test.py
Set CHROMIUM_PATH if using a system Chromium. No Firebase or network required.
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
js=(root/'shared/ui/cell-editor.v1.js').read_text(encoding='utf-8')
css=(root/'shared/ui/cell-editor.v1.css').read_text(encoding='utf-8')
with sync_playwright() as pw:
    options={'args':['--no-sandbox']}
    if os.environ.get('CHROMIUM_PATH'):
        options['executable_path']=os.environ['CHROMIUM_PATH']
    browser=pw.chromium.launch(**options)
    for width in (320,360,390,430):
        for native in (True,False):
            page=browser.new_page(viewport={'width':width,'height':740},has_touch=True,is_mobile=True)
            page.set_content('<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font:16px Arial}#host{margin:0 16px}#table{margin:8px 16px;border:1px solid #ddd}header{height:100px}</style><header></header><div id="host"></div><div id="table">original</div>')
            page.add_style_tag(content=css)
            if not native:
                page.evaluate("CSS.supports=()=>false")
            page.add_script_tag(content=js)
            page.evaluate("window.commits=[];window.ui=CLCCellEditor.mount(document.querySelector('#host'),{maxRows:3});ui.open({label:'2月18日／敬拜',value:'甲',onPreview:v=>document.querySelector('#table').textContent=v,onCommit:v=>commits.push(v)});")
            t=page.locator('textarea')
            h1=t.bounding_box()['height']
            assert t.bounding_box()['width']>width-85
            assert page.locator('.clc-cell-editor').bounding_box()['height']<=34
            assert page.locator('[data-action=undo],[data-action=redo],.cce-label').count()==0
            t.fill('甲\n乙')
            assert t.bounding_box()['height']>h1
            t.fill('\n'.join(['甲乙丙丁']*10))
            assert t.bounding_box()['height']<=67
            assert t.evaluate('(e)=>e.scrollHeight>e.clientHeight')
            assert page.locator('#table').bounding_box()['y']>=page.locator('.clc-cell-editor').bounding_box()['y']+page.locator('.clc-cell-editor').bounding_box()['height']
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            t.press('Control+z')
            assert t.input_value()=='甲\n乙'
            assert page.evaluate('document.activeElement===ui.field')
            t.press('Control+Shift+z')
            assert len(t.input_value().splitlines())==10
            page.locator('[data-action=done]').tap()
            assert page.evaluate('commits.length')==1
            assert page.locator('.clc-cell-editor').is_hidden()
            print(width,'native' if native else 'fallback','PASS')
            page.close()
    browser.close()
