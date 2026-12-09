// Private, disabled-by-default attachment pilot. No public R2 URLs or bearer-token links.
const PROJECT='linfamily-31cb6';
const ROOT='https://firestore.googleapis.com/v1/projects/'+PROJECT+'/databases/(default)/documents/lf_chat_messages';
const ID=/^[A-Za-z0-9]{20}$/;
const MIME=/^(audio\/(webm|ogg|mp4|mpeg|wav|aac)|video\/(mp4|webm|quicktime)|application\/(pdf|zip|octet-stream|vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet|presentationml\.presentation))|text\/plain)$/;
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export function attachmentMeta(name,type,size){
  const clean=String(name||'').replace(/[\u0000-\u001f\u007f/\\]/g,'_').trim();
  const mime=String(type||'application/octet-stream').split(';')[0].toLowerCase();
  const max=mime.startsWith('audio/')?8*1024*1024:20*1024*1024;
  if(!clean||clean.length>120||!MIME.test(mime)||!Number.isSafeInteger(size)||size<1||size>max)return null;
  return {name:clean,mime,size};
}
function uidOf(token){
  try {const p=token.split('.')[1];const v=JSON.parse(atob(p.replace(/-/g,'+').replace(/_/g,'/')));return typeof v.sub==='string'&&v.sub.length<=128?v.sub:null;}catch{return null;}
}
export async function handleAttachment(request,env,fetcher=fetch){
  if(env.MESSENGER_STORAGE_ENABLED!=='1'||!env.MESSENGER_QUOTA)return json({ok:false,error:'disabled'},503);
  const u=new URL(request.url),op=u.searchParams.get('op'),id=u.searchParams.get('id')||'';
  const token=request.headers.get('Authorization')||'';
  if(!/^Bearer [A-Za-z0-9._-]+$/.test(token)||token.length>8192)return json({ok:false,error:'auth'},401);
  const headers={Authorization:token};
  // Firestore validates the token and membership using its current rules, before any blob access.
  const gate=await fetcher(ROOT+'?pageSize=1',{headers});
  if(!gate.ok)return json({ok:false,error:'member'},403);
  const uid=uidOf(token.slice(7));if(!uid)return json({ok:false,error:'auth'},401);
  if(op==='status'&&request.method==='GET')return json({ok:true});
  const stub=env.MESSENGER_QUOTA.get(env.MESSENGER_QUOTA.idFromName('family-v1'));
  // Bounded maintenance uses the caller's live authorization, never a stored ID token.
  if(op==='quota'&&request.method==='GET')return stub.fetch(new Request('https://internal/quota'));
  if(op==='cleanup'&&request.method==='POST'){
    const candidates=await stub.fetch(new Request('https://internal/candidates'));
    if(!candidates.ok)return candidates;
    const {items=[]}=await candidates.json();let removed=0,retained=0,failed=0;
    for(const item of items.slice(0,12)){
      try{
        const check=await fetcher(ROOT+'/'+item.id,{headers});
        // Never infer deletion from a transient HTTP failure or an unconfirmed upload.
        let eligible=check.status===404&&item.published===true;
        if(check.ok){
          const f=(await check.json()).fields||{};
          eligible=f.uid?.stringValue===item.uid&&f.unsent?.booleanValue===true;
        }
        if(!eligible){retained++;continue;}
        const result=await stub.fetch(new Request('https://internal/cleanup',{method:'POST',headers:{'X-Message':item.id,'X-Owner':item.uid}}));
        if(result.ok){const d=await result.json();if(d.removed)removed++;else retained++;}
        else failed++;
      }catch{failed++;}
    }
    return json({ok:true,removed,retained,failed,checked:items.length});
  }
  if(!ID.test(id))return json({ok:false,error:'id'},400);
  if(op==='discard'&&request.method==='POST'){
    // A durable client transaction has marked this ID as abandoned. The create rule
    // rejects a late message write, so an unknown upload cannot be deleted mid-send.
    const marker='https://firestore.googleapis.com/v1/projects/'+PROJECT+'/databases/(default)/documents/lf_attachment_abandoned/'+encodeURIComponent(uid)+'/items/'+id;
    const [mark,check]=await Promise.all([fetcher(marker,{headers}),fetcher(ROOT+'/'+id,{headers})]);
    if(!mark.ok||check.status!==404)return json({ok:false,error:'not abandoned'},409);
    const fields=(await mark.json()).fields||{};
    if(fields.owner?.stringValue!==uid)return json({ok:false,error:'owner'},403);
    return stub.fetch(new Request('https://internal/cleanup',{method:'POST',headers:{'X-Message':id,'X-Owner':uid}}));
  }
  if(op==='upload'&&request.method==='POST'){
    const size=Number(request.headers.get('Content-Length')||request.headers.get('X-Attachment-Size'));
    let name;try{name=decodeURIComponent(request.headers.get('X-Attachment-Name')||'');}catch{return json({ok:false,error:'name'},400);}
    const meta=attachmentMeta(name,request.headers.get('Content-Type'),size);
    if(!meta)return json({ok:false,error:'metadata'},400);
    // Bounded stream read; never allocate an unbounded request body.
    if(!request.body)return json({ok:false,error:'size'},400);
    const reader=request.body.getReader(),chunks=[];let total=0;
    while(true){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>size){await reader.cancel();return json({ok:false,error:'size'},400);}chunks.push(value);}
    if(total!==size)return json({ok:false,error:'size'},400);
    const bytes=new Uint8Array(total);let offset=0;for(const part of chunks){bytes.set(part,offset);offset+=part.byteLength;}
    return stub.fetch(new Request('https://internal/upload',{method:'POST',headers:{'X-Owner':uid,'X-Message':id,'X-Meta':encodeURIComponent(JSON.stringify(meta))},body:bytes}));
  }
  if((op==='download'&&request.method==='GET')||(op==='confirm'&&request.method==='POST')){
    const check=await fetcher(ROOT+'/'+id,{headers});
    if(!check.ok)return json({ok:false,error:'missing'},404);
    const fields=(await check.json()).fields||{};
    const a=fields.attachment?.mapValue?.fields||{};
    if(fields.unsent?.booleanValue===true||a.id?.stringValue!==id||!fields.uid?.stringValue)return json({ok:false,error:'missing'},404);
    const meta=attachmentMeta(a.name?.stringValue,a.mime?.stringValue,Number(a.size?.integerValue));
    if(!meta)return json({ok:false,error:'metadata'},404);
    if(op==='confirm'&&fields.uid.stringValue!==uid)return json({ok:false,error:'owner'},403);
    return stub.fetch(new Request('https://internal/'+op,{method:op==='confirm'?'POST':'GET',headers:{'X-Owner':fields.uid.stringValue,'X-Message':id,'X-Meta':encodeURIComponent(JSON.stringify(meta))}}));
  }
  return json({ok:false,error:'method'},405);
}
