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
    const uid=req.headers.get('X-Owner'),id=req.headers.get('X-Message');
    let raw;try{raw=JSON.parse(decodeURIComponent(req.headers.get('X-Meta')||'null'));}catch{return json({ok:false,error:'metadata'},400);}
    const meta=raw&&attachmentMeta(raw.name,raw.mime,raw.size);
    if(!uid||uid.length>128||!/^[A-Za-z0-9]{20}$/.test(id||'')||!meta)return json({ok:false,error:'metadata'},400);
    const key='msg:'+id,objectKey='attachments/'+id,existing=await this.storage.get(key),op=new URL(req.url).pathname;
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
        await this.storage.put(key,{uid,meta,digest,ready:true});
      }
      return json({ok:true,attachment:{id,...meta}});
    }
    if(op==='/download'&&req.method==='GET'){
      if(!same||!existing.ready)return json({ok:false,error:'missing'},404);
      const object=await bucket.get(objectKey);if(!object)return json({ok:false,error:'missing'},404);
      return new Response(object.body,{headers:{'Content-Type':meta.mime,'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(meta.name).replace(/'/g,'%27'),'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
    }
    return json({ok:false,error:'method'},405);
  }
}
export default {fetch(){return new Response('Not found',{status:404});}};
