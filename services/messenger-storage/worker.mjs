// Bound Durable Object only. Deployment must be explicitly provisioned; no public Worker route.
import {attachmentMeta} from '../../functions/_lib/messenger-attachments.mjs';
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
export class MessengerQuota {
  constructor(state,env){this.storage=state.storage;this.env=env;this.tail=Promise.resolve();}
  fetch(req){const job=this.tail.then(()=>this.handle(req));this.tail=job.catch(()=>{});return job;}
  async handle(req){
    const {MESSENGER_FILES:bucket,MESSENGER_MAX_BYTES:cap}=this.env;
    const limit=Number(cap);if(!bucket||!Number.isSafeInteger(limit)||limit<1)return json({ok:false,error:'disabled'},503);
    const op=new URL(req.url).pathname;
    if(op==='/quota'&&req.method==='GET')return json({ok:true,used:Number(await this.storage.get('used')||0),limit});
    if(op==='/candidates'&&req.method==='GET'){
      const cursor=await this.storage.get('cleanupCursor');
      let rows=await this.storage.list({prefix:'msg:',limit:12,...(cursor?{startAfter:cursor}:{})});
      if(!rows.size&&cursor)rows=await this.storage.list({prefix:'msg:',limit:12});
      await this.storage.put('cleanupCursor',[...rows.keys()].at(-1)||'');
      return json({items:[...rows].filter(([,v])=>!v.deleted).map(([k,v])=>({id:k.slice(4),uid:v.uid,published:v.published===true}))});
    }
    const uid=req.headers.get('X-Owner'),id=req.headers.get('X-Message');
    if(op==='/cleanup'&&req.method==='POST'){
      if(!uid||!/^[A-Za-z0-9]{20}$/.test(id||''))return json({ok:false,error:'metadata'},400);
      const key='msg:'+id,record=await this.storage.get(key);
      if(!record||record.deleted||record.uid!==uid)return json({ok:true,removed:false});
      // Delete bytes before releasing capacity. Keep a tombstone so a late retry cannot restore them.
      await bucket.delete('attachments/'+id);
      const used=Number(await this.storage.get('used')||0);
      await this.storage.put({[key]:{uid,deleted:true},used:Math.max(0,used-record.meta.size)});
      return json({ok:true,removed:true});
    }
    let raw;try{raw=JSON.parse(decodeURIComponent(req.headers.get('X-Meta')||'null'));}catch{return json({ok:false,error:'metadata'},400);}
    const meta=raw&&attachmentMeta(raw.name,raw.mime,raw.size);
    if(!uid||uid.length>128||!/^[A-Za-z0-9]{20}$/.test(id||'')||!meta)return json({ok:false,error:'metadata'},400);
    const key='msg:'+id,objectKey='attachments/'+id,existing=await this.storage.get(key);
    if(existing?.deleted)return json({ok:false,error:'removed'},410);
    const same=existing&&existing.uid===uid&&existing.meta.name===meta.name&&existing.meta.mime===meta.mime&&existing.meta.size===meta.size;
    if(op==='/upload'&&req.method==='POST'){
      const bytes=await req.arrayBuffer();if(bytes.byteLength!==meta.size)return json({ok:false,error:'size'},400);
      const digest=await hash(bytes);
      if(existing&&(!same||existing.digest!==digest))return json({ok:false,error:'conflict'},409);
      if(!existing){
        const used=Number(await this.storage.get('used')||0);
        if(used+meta.size>limit)return json({ok:false,error:'quota'},507);
        // Reserve before writing R2. Failed writes remain reserved, never undercount quota.
        await this.storage.put({[key]:{uid,meta,digest,ready:false},used:used+meta.size});
      }
      if(!existing?.ready){
        await bucket.put(objectKey,bytes,{httpMetadata:{contentType:meta.mime}});
        await this.storage.put(key,{uid,meta,digest,ready:true,published:existing?.published===true});
      }
      return json({ok:true,attachment:{id,...meta}});
    }
    if(op==='/confirm'&&req.method==='POST'){
      if(!same||!existing.ready)return json({ok:false,error:'missing'},404);
      await this.storage.put(key,{...existing,published:true});
      return json({ok:true});
    }
    if(op==='/download'&&req.method==='GET'){
      if(!same||!existing.ready)return json({ok:false,error:'missing'},404);
      const object=await bucket.get(objectKey);if(!object)return json({ok:false,error:'missing'},404);
      if(!existing.published)await this.storage.put(key,{...existing,published:true});
      return new Response(object.body,{headers:{'Content-Type':meta.mime,'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(meta.name).replace(/'/g,'%27'),'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
    }
    return json({ok:false,error:'method'},405);
  }
}
export default {fetch(){return new Response('Not found',{status:404});}};
