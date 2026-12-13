'use strict'
const $=id=>document.getElementById(id)
let active, face, revision=0, supported, picker, currentPhoto=null, currentFile=null, ready=false, generating=false
const labelsByPhoto=new Map()
function message(s){$('msg').textContent=s}
function busy(active){
  generating=active
  picker?.setDisabled(active)
  for(const id of ['scope','labels']) $(id).disabled=active
  $('go').disabled=active||!ready
  $('stop').hidden=$('bar').hidden=!active
  $('bar').removeAttribute('value')
}
function clearResult(){
  $('result').hidden=true
  if(face) document.fonts.delete(face)
  for(const id of ['save','report']) URL.revokeObjectURL($(id).href)
}
async function selectPhoto(item){
  if(currentPhoto!==null) labelsByPhoto.set(currentPhoto,{file:currentFile,text:$('labels').value})
  currentPhoto=item?.id??null
  currentFile=item?.file??null
  clearResult()
  ready=false
  $('go').disabled=true
  const saved=labelsByPhoto.get(currentPhoto)
  $('labels').value=saved?.file===currentFile?saved.text:''
  const file=currentFile
  if(!file){revision++;$('canvas').hidden=true;message('');return}
  const canvas=$('canvas'),ctx=canvas.getContext('2d'), rev=++revision
  canvas.hidden=true
  try{
    const img=await createImageBitmap(file)
    if(rev!==revision){img.close();return}
    const scale=Math.min(1,2400/Math.max(img.width,img.height))
    canvas.width=Math.max(1,img.width*scale)
    canvas.height=Math.max(1,img.height*scale)
    ctx.fillStyle='white'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(img,0,0,canvas.width,canvas.height)
    img.close()
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height)
    const d=pixels.data
    let sum=0
    for(let i=0;i<d.length;i+=4) sum+=d[i]=.299*d[i]+.587*d[i+1]+.114*d[i+2]
    const cutoff=sum*4/d.length*.76
    let count=0
    for(let i=0;i<d.length;i+=4){
      const black=d[i]<cutoff
      if(black)count++
      d[i]=d[i+1]=d[i+2]=black?0:255
    }
    ctx.putImageData(pixels,0,0)
    canvas.hidden=false
    if(count<80||count>d.length/8)return message('筆跡不清楚，請更換照片。')
    message('請確認筆跡清晰。')
    ready=true
    $('go').disabled=generating
  }catch{if(rev===revision)message('讀不到圖片，請改用 JPEG 或 PNG。')}
}
picker=mountPhotoInput($('photo-picker'),{onChange:item=>void selectPhoto(item),onError:message})
$('stop').onclick=()=>{
  revision++
  active?.terminate()
  active=null
  busy(false)
  message('已取消，可重新生成。')
}
$('phrase').oninput=()=>{
  $('ink').textContent=$('phrase').value
  const missing=[...new Set([...$('phrase').value].filter(c=>!supported.has(c)))]
  $('note').textContent=missing.length?'以下字元由系統字體顯示：'+missing.join(''):'試寫字元均在檔案內'
}
$('go').onclick=async()=>{
  if(!ready||generating||picker.isEditing())return message('請先完成照片選擇或裁切。')
  let text=$('labels').value.replace(/\s/g,'')
  if(!/^[一-鿿㐀-䶿]*$/.test(text))return message('請只填中文，移除標點與數字。')
  if(text.length>40)return message('FS-SAMPLE-005：線上版本單次最多 40 字，請同步縮小照片及文字範圍。')
  const rev=++revision
  clearResult()
  busy(true)
  message('正在辨識與比對筆跡…')
  let worker
  try{
    const body=await new Promise(resolve=>$('canvas').toBlob(resolve))
    if(rev!==revision)return
    if(!body)throw Error('FS-SAMPLE-001：無法讀取照片，請重新選擇。')
    if(!text){
      message('正在本機辨識，亦可取消後直接輸入文字…')
      const ocr=await Tesseract.createWorker('chi_tra',1,{
        langPath:new URL('./',location.href).href,gzip:false,
        workerPath:'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/worker.min.js',
        corePath:'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0'
      })
      if(rev!==revision){ocr.terminate();return}
      active=ocr
      try{
        await ocr.setParameters({tessedit_pageseg_mode:'6'})
        const {data}=await ocr.recognize(body,{}, {blocks:true})
        if(rev!==revision)return
        text=data.text.replace(/[^一-鿿㐀-䶿]/g,'')
        const words=(data.blocks||[]).flatMap(b=>b.paragraphs.flatMap(p=>p.lines.flatMap(l=>l.words)))
        if(text.length>40){
          throw Error('FS-SAMPLE-005：自動辨識超過 40 字，線上版本不支援整頁生成，請縮小照片範圍。')
        }
        if(!text||!Number.isFinite(data.confidence)||data.confidence<85||!words.length||words.some(w=>!Number.isFinite(w.confidence)||w.confidence<80)){
          throw Error('FS-OCR-001：文字辨識不可靠。請手動輸入照片中的正確文字；目前只支援橫排分隔筆跡。')
        }
        $('labels').value=text
      } finally {ocr.terminate()}
    }
    if(rev!==revision)return
    message('正在載入本機字體引擎，首次使用需要一些時間…')
    worker=active=new Worker('engine.js?v=0.4-hotfix1')
    const photo=await body.arrayBuffer()
    if(rev!==revision)return
    const {report:r,bytes}=await new Promise((resolve,reject)=>{
      worker.onerror=()=>reject(Error('引擎啟動失敗，請重試。'))
      worker.onmessage=({data})=>{
        if(rev!==revision)return
        if(data.error)return reject(Error(data.error))
        if(data.report)return resolve(data)
        $('bar').value=data.done/data.total
        message('生成與檢查字形中　'+data.done+' / '+data.total)
      }
      worker.postMessage({photo,text,scope:$('scope').value},[photo])
    })
    if(rev!==revision)return
      const font=await new FontFace('Studio'+rev,bytes).load()
      if(rev!==revision)return
      document.fonts.add(face=font)
      $('ink').style.fontFamily=font.family
      $('save').href=URL.createObjectURL(new Blob([bytes],{type:'font/ttf'}))
      $('report').href=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:'application/json'}))
      supported=new Set(r.characters+' ')
      $('phrase').oninput()
      $('labels').value=r.sample_text
      $('summary').textContent='收錄中文 '+r.target_count+' 字，直接取樣 '+r.direct_count+' 字，降低強度 '+r.style_reduced.length+' 字，沿用基礎字形 '+r.style_fallback.length+' 字。'
      $('result').hidden=false
      message('生成完成，請核對辨識文字。')
      $('result').scrollIntoView({behavior:'smooth'})
  }catch(e){
    if(rev===revision)message(e.message?.startsWith('FS-')||text?e.message:'FS-OCR-001：無法自動辨識，請手動輸入照片中的正確文字。')
  }finally{
    worker?.terminate()
    if(rev===revision){busy(false);active=null}
  }
}
