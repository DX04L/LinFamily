// The same shared photo-input and verified member AI endpoint as checkup reports.
import {$,esc} from './dashboard.js?v=5';
import {coachAI,photo} from './input.js?v=3';
import {cleanMedications,cleanMedicationCandidates,clearTemporary,medGroup,saveMedications} from './medications-model.js?v=1';

const GROUPS=[['temporary','暫時性用藥'],['long','長期用藥']];
const title=group=>GROUPS.find(([key])=>key===group)?.[1]||GROUPS[0][1];
const button=(act,label,id='',kind='secondary')=>`<button type="button" class="${kind}" data-act="visit-med-${act}" data-id="${esc(id)}">${label}</button>`;
const empty=group=>({group,name:'',purpose:'',usage:''});
export function medicationPage(ctx){
  const {app,commit,toast}=ctx;
  let root=null,photoRoot=null,picker=null,group='',draft=null,confirm='',clearIds=[],working=false,epoch=0,controller=null;
  const active=()=>root?.isConnected;
  const list=()=>cleanMedications(app.data.medications);
  function clearPicker(){picker?.destroy();photoRoot?.remove();picker=photoRoot=null;}
  function reset(){
    epoch++;controller?.abort();controller=null;clearPicker();group='';draft=null;confirm='';clearIds=[];working=false;root?.remove();root=null;
  }
  function mountPicker(){
    const slot=root.querySelector('[data-med-photo]');
    if(!slot)return;
    if(!picker&&typeof globalThis.mountPhotoInput==='function'){
      photoRoot=document.createElement('div');photoRoot.className='report-photo-picker';
      slot.append(photoRoot);picker=globalThis.mountPhotoInput(photoRoot,{onError:toast});
    }else if(picker)slot.append(photoRoot);
    if(!picker){slot.textContent='照片引擎載入失敗，請重新整理後再試，或手動新增。';root.querySelector('[data-act="visit-med-recognize"]').disabled=true;}
    else picker.setDisabled(working);
  }
  function fields(r,i){
    return `<div class="med-fieldset">${draft.length>1?`<label class="pickrow"><input type="checkbox" data-med-row="${i}" data-med-field="keep" ${r.keep?'checked':''}>保留此筆</label>`:''}<label>分類<select data-med-row="${i}" data-med-field="group">${GROUPS.map(([key,label])=>`<option value="${key}" ${r.group===key?'selected':''}>${label}</option>`).join('')}</select></label><label>藥物名稱<input data-med-row="${i}" data-med-field="name" maxlength="120" value="${esc(r.name)}" placeholder="藥袋上的藥名"></label><label>主要功用<textarea data-med-row="${i}" data-med-field="purpose" maxlength="240" rows="2" placeholder="未標示可留空">${esc(r.purpose)}</textarea></label><label>用法<textarea data-med-row="${i}" data-med-field="usage" maxlength="300" rows="2" placeholder="依藥袋或醫師、藥師指示填寫">${esc(r.usage)}</textarea></label></div>`;
  }
  function row(r){
    return `<article class="med-row"><div class="med-row-head"><b>${esc(r.name)}</b><div class="med-actions">${button('edit','編輯',r.id,'link')}${button('delete',confirm===r.id?'確認刪除':'刪除',r.id,confirm===r.id?'link sure':'link')}</div></div><dl><div><dt>主要功用</dt><dd>${esc(r.purpose||'未填寫')}</dd></div><div><dt>用法</dt><dd>${esc(r.usage||'未填寫')}</dd></div></dl></article>`;
  }
  function draw(){
    if(!active()||picker?.isEditing())return;
    const all=list();
    root.innerHTML=`<h2 class="med-title">用藥紀錄</h2><div class="med-grid">${GROUPS.map(([key,label])=>{
      const rows=all.filter(r=>r.group===key);
      return `<section class="chunk med-group"><div class="med-group-head"><h3>${label}</h3>${key==='temporary'&&rows.length?button('clear',confirm==='clear'?'確認清空':'清空暫時用藥',key,confirm==='clear'?'link sure':'link'):''}</div><div class="med-actions med-add">${button('new','＋ 手動新增',key)}${button('photo','拍照／照片辨識',key,'primary')}</div>${confirm==='clear'&&key==='temporary'?'<p>只刪除紀錄，不代表停藥；長期用藥不受影響。'+button('undo-confirm','取消','','link')+'</p>':''}${rows.length?rows.map(row).join(''):'<p>尚無用藥紀錄。</p>'}</section>`;
    }).join('')}</div>${group? `<section class="chunk med-entry" id="med-entry"><div class="med-group-head"><h3>${draft?(draft.length>1?'確認辨識結果':'新增或編輯用藥'):'照片辨識 · '+title(group)}</h3>${button('cancel','取消','','link')}</div>${draft?`<p>請核對藥名、功用和藥袋用法；未辨識出的欄位可以手動補填。</p><div class="med-drafts">${draft.map(fields).join('')}</div><div class="med-actions">${button('save','確認儲存','','primary')}${button('cancel','取消')}</div>`:`<p>拍照、選擇或拖入藥袋照片，可先裁掉個人資料。按下 AI 辨識才送出照片，確認後只儲存文字紀錄。</p><div data-med-photo></div><div class="med-actions"><button type="button" class="primary" data-act="visit-med-recognize" ${working?'disabled':''}>${working?'正在辨識…':'AI 辨識'}</button>${button('cancel','取消')}</div>`}</section>`:''}`;
    if(group&&!draft)mountPicker();
  }
  function attach(slot){
    if(!slot)return;
    if(!root){root=document.createElement('div');root.className='medications';root.addEventListener('input',input);root.addEventListener('change',input);root.addEventListener('click',e=>{if(working&&e.target.closest('[data-act="visit-med-cancel"]')){e.stopPropagation();void run('cancel');}});}
    slot.append(root);draw();
  }
  function input(e){
    const el=e.target,k=el.dataset?.medField,i=Number(el.dataset?.medRow);
    if(!draft||!Number.isInteger(i)||!draft[i]||!['name','purpose','usage','group','keep'].includes(k))return;
    draft[i][k]=k==='keep'?el.checked:k==='group'?medGroup(el.value):el.value;
  }
  function open(key,rows=null){
    epoch++;controller?.abort();controller=null;clearPicker();group=medGroup(key);draft=rows;
    confirm='';clearIds=[];working=false;draw();$('med-entry')?.scrollIntoView({block:'nearest'});
  }
  async function recognize(){
    if(!picker||working||picker.isEditing())return;
    const items=picker.getItems();
    if(!items.length)return toast('請先加入藥袋照片。');
    if(items.length>5)return toast('每次最多辨識 5 張照片。');
    const current=++epoch;controller=new AbortController();working=true;draw();
    try{
      const files=[];
      for(const item of items){
        const data=(await photo(item.file)).split(',')[1];
        if(current!==epoch)return;
        files.push({mime:'image/jpeg',data});
      }
      const result=await coachAI({kind:'medications',files},controller.signal);
      if(current!==epoch||!active())return;
      const candidates=cleanMedicationCandidates(result.medications);
      if(!candidates.length)return toast('沒有讀到可確認的藥名，請裁切清楚後再試，或手動新增。');
      draft=candidates.map(r=>({...r,group,keep:true}));clearPicker();
    }catch(error){if(current===epoch)throw error;}
    finally{
      if(current===epoch){working=false;controller=null;draw();}
    }
  }
  async function run(key,id){
    if(!active())return;
    const record=list().find(r=>r.id===id);
    switch(key){
      case 'new':return open(id,[{...empty(medGroup(id)),keep:true}]);
      case 'photo':return open(id);
      case 'edit':if(record)return open(record.group,[{...record,keep:true}]);return;
      case 'cancel':epoch++;controller?.abort();controller=null;clearPicker();group='';draft=null;working=false;return draw();
      case 'recognize':return recognize();
      case 'undo-confirm':confirm='';clearIds=[];return draw();
      case 'save':{
        const rows=(draft||[]).filter(r=>r.keep);
        if(!rows.length)return toast('請至少保留一筆用藥。');
        if(rows.some(r=>!r.name.trim()))return toast('請填寫藥物名稱。');
        const records=rows.map(({keep,...r})=>({...r,id:r.id||crypto.randomUUID()}));
        const current=epoch;
        await commit(data=>{data.medications=saveMedications(data.medications,records);});
        if(current!==epoch||!active())return;
        group='';draft=null;confirm='';clearIds=[];draw();return toast('已儲存用藥紀錄。');
      }
      case 'clear':{
        if(confirm!=='clear'){confirm='clear';clearIds=list().filter(r=>r.group==='temporary').map(r=>r.id);return draw();}
        const ids=[...clearIds];
        await commit(data=>{data.medications=clearTemporary(data.medications,ids);});
        confirm='';clearIds=[];draw();return toast('已清空選定的暫時性用藥紀錄。');
      }
      case 'delete':
        if(!record)return;
        if(confirm!==id){confirm=id;clearIds=[];return draw();}
        await commit(data=>{data.medications=cleanMedications(data.medications).filter(r=>r.id!==id);});
        confirm='';draw();return toast('已刪除用藥紀錄。');
    }
  }
  return {attach,run,reset,isEditing:()=>Boolean(picker?.isEditing())};
}
