export function typeOf(source){if(source==='manual')return 'manual';if(/brain|dump|pinky/.test(source))return 'brain';if(/calendar|event/.test(source))return 'calendar';if(/todo|task/.test(source))return 'todo';return 'other'}
export function visibleRows(rows,{source='',type='',state='pending'}={}){
 return rows.filter(r=>r.state!=='cancelled'&&Number.isFinite(r.due)&&(!source||r.source===source)&&(!type||typeOf(r.source)===type)&&(!state||(state==='history'?r.state!=='pending':r.state===state))).sort((a,b)=>a.due-b.due||a.id.localeCompare(b.id));
}
export function setCommand(row,title,at,id){
 if(!title.trim()||title.length>150||!Number.isFinite(Date.parse(at))||Date.parse(at)<=Date.now())throw Error('請輸入內容與未來的提醒時間');
 return {action:'set',id:row?.id||id,source:row?.source||'manual',rev:row?row.rev+1:1,title:title.trim(),at:new Date(at).toISOString()};
}
export function cancelCommand(row){return {action:'cancel',id:row.id,source:row.source,rev:row.rev+1}}
export function localInput(ms){const d=new Date(ms);return new Date(ms-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
const names=Object.freeze({'manual':'Reminder · 手動新增','lf-todo':'LF · 待辦事項','dx-todo':'DX · 待辦事項','pinky-brain-dump':'Pinky · Brain Dump','brain-dump':'Brain Dump','second-brain':'Second Brain','calendar':'行事曆'});
export const sourceName=s=>Object.hasOwn(names,s)?names[s]:s;
