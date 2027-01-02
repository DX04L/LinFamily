import {$,esc} from './dashboard.js?v=5';
import {icon} from './icons.js?v=3';
import {today} from './model.js?v=4';
import {CATALOG,KINDS,STATUS,compare,sorted,reportFiles,referenceFlag} from './reports.js?v=4';
import {applyReportEdits,applyEventEdits,updateResult} from './report-edit-model.js?v=2';

const copy=structuredClone, equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const labels={H:'偏高',L:'偏低',A:'異常'};
const attr=(field,report='',key='',finding='',event='')=>`data-re-field="${field}" data-re-report="${esc(report)}" data-re-key="${esc(key)}" data-re-finding="${esc(finding)}" data-re-event="${esc(event)}"`;
const field=(value,field,label,{report='',key='',finding='',event='',max=60,placeholder='—',type='text'}={})=>`<input class="report-inline" type="${type}" ${attr(field,report,key,finding,event)} aria-label="${esc(label)}" maxlength="${max}" placeholder="${esc(placeholder)}" value="${esc(value??'')}" ${type==='date'?'max="'+today()+'"':''}>`;
const noteField=(value,event)=>`<textarea class="report-inline" ${attr('note','','','',event)} aria-label="處置方式" maxlength="300" rows="2" placeholder="處置方式（選填）">${esc(value??'')}</textarea>`;
const select=(value,field,label,options,loc)=>`<select class="report-inline" ${attr(field,loc.report,loc.key,loc.finding,loc.event)} aria-label="${esc(label)}">${Object.entries(options).map(([k,v])=>`<option value="${esc(k)}" ${String(value)===k?'selected':''}>${esc(v)}</option>`).join('')}</select>`;
const btn=(action,label,id='',cls='secondary')=>`<button type="button" class="${cls}" data-act="cl-re-${action}" data-id="${esc(id)}">${label}</button>`;
const flag=x=>x?.flag?(referenceFlag(x.value,x.ref,x.unit)===null?'原報告：':'')+(labels[x.flag]||''):'';
const delta=cells=>{const n=cells.filter(c=>c&&c.value!==null),a=n.at(-2),b=n.at(-1);if(!a||!b||a.unit.toLowerCase()!==b.unit.toLowerCase())return '—';const d=Math.round((b.value-a.value)*100)/100;return d===0?'持平':(d>0?'▲ ':'▼ ')+Math.abs(d);};

export function reportEditor(ctx,redraw){
  let mode='',baseline=null,drafts=null,removed=new Set(),pending=null,saving=false;
  const active=()=>Boolean(mode);
  const dirty=()=>active()&&(removed.size>0||!equal(baseline,drafts));
  const reset=()=>{mode='';baseline=drafts=null;removed.clear();};
  function ask(message,choices){
    if(pending)return pending;
    pending=new Promise(resolve=>{
      const dialog=document.createElement('dialog');
      dialog.className='report-edit-confirm';
      dialog.innerHTML=`<h3>${esc(message)}</h3><div class="inline">${choices.map(([key,label,style])=>`<button type="button" class="${style}" data-choice="${key}">${label}</button>`).join('')}</div>`;
      const finish=value=>{dialog.close();dialog.remove();resolve(value);};
      dialog.addEventListener('click',e=>{const b=e.target.closest('[data-choice]');if(b)finish(b.dataset.choice);});
      dialog.addEventListener('cancel',e=>{e.preventDefault();finish('stay');});
      document.body.append(dialog);dialog.showModal();
    }).finally(()=>pending=null);
    return pending;
  }
  async function save(){
    if(!active()||saving)return false;
    if(!dirty()){reset();redraw();return true;}
    if(removed.size){
      const msg=mode==='list'?`確認刪除 ${removed.size} 份報告及其原始檔？`:`確認刪除 ${removed.size} 筆狀況更新？`;
      if(await ask(msg,[['yes','確認刪除並儲存','primary'],['stay','繼續編輯','secondary']])!=='yes')return false;
    }
    saving=true;
    const kind=mode,base=copy(baseline),next=copy(drafts),marked=new Set(removed);
    let files=[];
    try{
      await ctx.commit(data=>{
        if(kind==='events')applyEventEdits(data,base,next,marked,today());
        else files=applyReportEdits(data,base,next,marked,today());
      });
      reset();redraw();
      let failed=false;
      if(ctx.app.mode==='cloud'){
        const kept=new Set(Object.values(ctx.app.data.checkups||{}).flatMap(reportFiles).map(f=>f.key));
        for(const f of files)if(!kept.has(f.key))try{await ctx.cloud.removeFile(f);}catch{failed=true;}
      }
      ctx.toast(failed?'已儲存；部分原始檔未能清除。':'已儲存修改。');
      return true;
    }catch(error){ctx.toast(ctx.explain(error));return false;}
    finally{saving=false;}
  }
  async function confirmLeave(){
    if(!active())return true;
    if(saving)return false;
    if(!dirty()){reset();redraw();return true;}
    const choice=await ask('尚未儲存修改，要如何處理？',[['save','儲存','primary'],['discard','捨棄修改','secondary'],['stay','繼續編輯','secondary']]);
    if(choice==='save')return save();
    if(choice==='discard'){reset();redraw();return true;}
    return false;
  }
  async function begin(kind){
    if(active()&&!(await confirmLeave()))return;
    mode=kind;removed=new Set();
    if(kind==='events')baseline=copy(ctx.app.data.events||[]);
    else{
      const rows=kind==='compare'?sorted(ctx.app.data.checkups).slice(-6):sorted(ctx.app.data.checkups);
      baseline=Object.fromEntries(rows.map(r=>[r.id,copy(r)]));
    }
    drafts=copy(baseline);redraw();
  }
  function header(kind,title){
    return `<div class="measure-head report-edit-head"><h3>${title}</h3><div class="report-edit-actions">${mode===kind?btn('save','儲存','','primary')+btn('cancel','取消','','link'):btn('begin',icon('pencil'),kind,'icon report-pencil').replace('<button ','<button title="編輯'+title+'" aria-label="編輯'+title+'" ')}</div></div>`;
  }
  const markButton=id=>btn('mark',removed.has(id)?'復原':icon('x'),id,'icon report-remove').replace('<button ','<button aria-label="'+(removed.has(id)?'取消刪除':'標記刪除')+'" aria-pressed="'+removed.has(id)+'" ');
  const markClass=id=>removed.has(id)?' report-marked':'';
  function itemFor(id,key,create=false){
    const r=drafts?.[id];if(!r)return null;
    let x=r.items.find(x=>x.key===key);
    if(!x&&create){
      const template=Object.values(drafts).flatMap(r=>r.items).find(x=>x.key===key);
      if(!template)return null;
      x={key,name:template.name,group:template.group,...(template.displayName?{displayName:template.displayName}:{}),...(template.displayGroup?{displayGroup:template.displayGroup}:{}),unit:template.unit,ref:'',value:null,text:'',flag:''};r.items.push(x);
    }
    return x;
  }
  const itemFields=(x,id,key)=>`<div class="report-cell-edit">${field(x?.value??x?.text??'','result','檢查結果',{report:id,key,max:60})}<small data-re-flag="${esc(id)}" data-key="${esc(key)}" class="report-edit-flag">${flag(x)}</small><small class="report-edit-sub">${field(x?.unit??'','unit','單位',{report:id,key,max:14,placeholder:'單位'})}</small><small class="report-edit-sub">${field(x?.ref??'','ref','參考範圍',{report:id,key,max:60,placeholder:'參考值'})}</small></div>`;
  const reportMeta=r=>`<div class="report-edit-meta">${field(r.date,'date','檢查日期',{report:r.id,max:10,placeholder:'YYYY-MM-DD'})}${field(r.clinic,'clinic','院所',{report:r.id,max:40,placeholder:'院所'})}</div>`;
  function compareTable(){
    const {columns,lines,groups}=compare(baseline);
    const grouped=groups.map(g=>({g,items:lines.filter(x=>x.group===g)}));
    const common=x=>`<div class="report-edit-name">${field(x.name,'name','項目名稱',{key:x.key,max:40})}<small>${field(x.group,'group','分類',{key:x.key,max:12})}</small></div>`;
    const change=x=>`<span data-re-delta="${esc(x.key)}">${delta(x.cells)}</span>`;
    const desktop=`<div class="tablewrap report-compare-table"><table class="report-edit-table"><thead><tr><th>項目</th>${columns.map(r=>`<th>${reportMeta(drafts[r.id])}</th>`).join('')}${columns.length>1?'<th>變化</th>':''}</tr></thead><tbody>${grouped.map(({g,items})=>`<tr class="group"><th colspan="${columns.length+(columns.length>1?2:1)}">${esc(g)}</th></tr>`+items.map(x=>`<tr><th>${common(x)}</th>${columns.map(r=>`<td>${itemFields(itemFor(r.id,x.key),r.id,x.key)}</td>`).join('')}${columns.length>1?'<td>'+change(x)+'</td>':''}</tr>`).join('')).join('')}</tbody></table></div>`;
    const mobile=`<div class="report-compare-mobile"><div class="report-edit-dates">${columns.map(r=>reportMeta(drafts[r.id])).join('')}</div>${grouped.map(({g,items})=>`<section class="report-compare-group"><h4>${esc(g)}</h4>${items.map(x=>`<div class="report-compare-item">${common(x)}<dl class="report-compare-values">${columns.map(r=>`<div><dt data-re-date-label="${esc(r.id)}">${esc(drafts[r.id].date)}</dt><dd>${itemFields(itemFor(r.id,x.key),r.id,x.key)}</dd></div>`).join('')}</dl>${columns.length>1?`<small>變化 ${change(x)}</small>`:''}</div>`).join('')}</section>`).join('')}</div>`;
    return desktop+mobile;
  }
  function listRows(originalControls){
    return Object.values(drafts).slice().reverse().map(r=>`<div class="report-list-edit${markClass(r.id)}"><div class="mealrow">${reportMeta(r)}<div class="report-originals">${originalControls(baseline[r.id])}</div>${markButton(r.id)}</div>${removed.has(r.id)?'<p>已標記刪除，儲存前可復原。</p>':`<details class="report-detail-edit"><summary>編輯 ${r.items.length} 項檢查資料及追蹤事項</summary>${r.items.map(x=>`<div class="report-detail-item"><div class="report-edit-name">${field(x.name,'name','項目名稱',{report:r.id,key:x.key,max:40})}<small>${field(x.group,'group','分類',{report:r.id,key:x.key,max:12})}</small></div>${itemFields(x,r.id,x.key)}</div>`).join('')}${r.findings.map(f=>`<div class="report-detail-item"><label>追蹤事項${field(f.title,'title','追蹤事項',{report:r.id,finding:f.id,max:80})}</label><label>報告建議${field(f.advice,'advice','報告建議',{report:r.id,finding:f.id,max:240})}</label><label>科別${field(f.dept,'dept','科別',{report:r.id,finding:f.id,max:40})}</label><label>期限${field(f.due,'due','追蹤期限',{report:r.id,finding:f.id,max:10,placeholder:'YYYY-MM-DD'})}</label><label>追蹤進度${select(f.status,'status','追蹤進度',STATUS,{report:r.id,finding:f.id})}</label><label>追蹤優先度${select(f.level,'level','追蹤優先度',{1:'優先',2:'近期',3:'一般'},{report:r.id,finding:f.id})}</label></div>`).join('')}</details>`}</div>`).join('');
  }
  function eventRows(){
    return drafts.map(e=>`<div class="report-event-edit${markClass(e.id)}"><div class="mealrow"><div class="report-edit-meta">${field(e.date,'date','日期（YYYY-MM-DD 或 YYYY-MM）',{event:e.id,max:10,placeholder:'日期／年月'})}${select(e.kind,'kind','類型',KINDS,{event:e.id})}</div>${markButton(e.id)}</div>${field(e.title,'title','發生了什麼',{event:e.id,max:80})}<label class="report-disposition">處置方式${noteField(e.note,e.id)}</label>${removed.has(e.id)?'<small>已標記刪除，儲存前可復原。</small>':''}</div>`).join('');
  }
  function sync(el){
    const d=el.dataset;
    document.querySelectorAll('[data-re-field]').forEach(other=>{
      if(other!==el&&['reField','reReport','reKey','reFinding','reEvent'].every(k=>other.dataset[k]===d[k]))other.value=el.value;
    });
    if(mode==='events')return;
    document.querySelectorAll('[data-re-flag]').forEach(node=>{node.textContent=flag(itemFor(node.dataset.reFlag,node.dataset.key));});
    document.querySelectorAll('[data-re-delta]').forEach(node=>{node.textContent=delta(Object.values(drafts).map(r=>itemFor(r.id,node.dataset.reDelta)));});
    document.querySelectorAll('[data-re-date-label]').forEach(node=>{node.textContent=drafts[node.dataset.reDateLabel]?.date||'';});
  }
  document.addEventListener('input',e=>{
    if(!active())return;const el=e.target,d=el.dataset;
    if(!d?.reField)return;
    const k=d.reField,v=el.value;
    if(mode==='events'){const row=drafts.find(r=>r.id===d.reEvent);if(row&&['date','kind','title','note'].includes(k))row[k]=v;}
    else if(d.reFinding){const f=drafts[d.reReport]?.findings.find(x=>x.id===d.reFinding);if(f&&['title','advice','dept','due','status','level'].includes(k))f[k]=k==='level'?Number(v):v;}
    else if(d.reKey){
      if(d.reReport){const x=itemFor(d.reReport,d.reKey,true);if(x)updateResult(x,k,v);}
      else if(['name','group'].includes(k))for(const r of Object.values(drafts)){const x=itemFor(r.id,d.reKey);if(x)updateResult(x,k,v);}
    }else if(drafts[d.reReport]&&['date','clinic'].includes(k))drafts[d.reReport][k]=v;
    sync(el);
  });
  window.addEventListener('beforeunload',e=>{if(dirty()){e.preventDefault();e.returnValue='';}});
  async function run(action,id){
    if(action==='begin')return begin(id);
    if(action==='save')return save();
    if(action==='cancel')return confirmLeave();
    if(action==='mark'&&['list','events'].includes(mode)){removed.has(id)?removed.delete(id):removed.add(id);return redraw();}
  }
  return {active,dirty,mode:()=>mode,header,compareTable,listRows,eventRows,run,confirmLeave,reset};
}
