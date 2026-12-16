// Read-only LF task projection. Firestore rules, not client roles or emails, authorize users/darren/todos.
const PAGE_SIZE=100, MAX_PAGES=10;
const datePattern=/^\d{4}-\d{2}-\d{2}$/;
const timePattern=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
export function projectTodo(doc){
 const d=doc?.data?.();
 if(!d||d.done!==false||typeof d.title!=='string'||!d.title.trim()||typeof doc.id!=='string')return null;
 return {id:doc.id,source:'lf-todo',title:d.title.trim(),due:typeof d.due==='string'&&datePattern.test(d.due)?d.due:'',time:typeof d.time==='string'&&timePattern.test(d.time)?d.time:''};
}
export async function readLfTodos(db,documentId,isCurrent=()=>true){
 const base=db.collection('users').doc('darren').collection('todos').orderBy(documentId).limit(PAGE_SIZE);
 const rows=new Map();let query=base;
 for(let page=0;page<MAX_PAGES;page++){
  if(!isCurrent())throw Error('Session changed');
  const snapshot=await query.get({source:'server'});
  if(!isCurrent()||snapshot.metadata?.fromCache===true)throw Error('Live read unavailable');
  for(const doc of snapshot.docs){const row=projectTodo(doc);if(row)rows.set(row.id,row);}
  if(snapshot.docs.length<PAGE_SIZE)return {rows:sortTodos(rows),limited:false};
  query=base.startAfter(snapshot.docs.at(-1));
 }
 return {rows:sortTodos(rows),limited:true};
}
function sortTodos(rows){return [...rows.values()].sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||(a.time||'99:99').localeCompare(b.time||'99:99')||a.title.localeCompare(b.title,'zh-Hant')||a.id.localeCompare(b.id));}
// Latest request wins; clear prior private data before account switch, reload or a failed read.
export function createTodoInbox({read,show}){
 let account=null,revision=0;
 async function refresh(){
  const current=account,request=++revision;
  const active=()=>current===account&&request===revision;
  if(!current){show({state:'signed-out',rows:[]});return;}
  show({state:'loading',rows:[]});
  try{
   const result=await read(active);
   if(active())show({state:'ready',...result});
  }catch(err){if(active())show({state:err?.code==='permission-denied'?'denied':'unavailable',rows:[]});}
 }
 function setAccount(next){account=next?.email&&next.emailVerified?next:null;return refresh();}
 return {setAccount,refresh};
}
export function mountTodoInbox({section,status,list,read}){
 const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 return createTodoInbox({read,show:({state,rows,limited})=>{
  list.replaceChildren();
  section.hidden=state==='signed-out'||state==='denied';
  if(section.hidden){status.textContent='';return;}
  status.textContent=state==='loading'?'正在讀取 LF 待辦…':state==='unavailable'?'無法讀取 LF 待辦，請重新整理。':rows.length?'共 '+rows.length+' 筆未完成待辦'+(limited?'（僅顯示讀取範圍內資料）':''):'目前沒有未完成待辦'+(limited?'（僅限讀取範圍）':'')+'。';
  for(const row of rows){
   const item=make('div',null,'todo-inbox-item');
   const detail=make('div',null,'detail');
   detail.append(make('strong',row.title),make('span',row.due?'待辦期限：'+row.due+(row.time?' '+row.time:''):row.time?'待辦時間：'+row.time+'（未指定日期）':'未指定期限','source'));
   item.append(detail);list.append(item);
  }
 }});
}
