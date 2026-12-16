// LinFamily same-origin gateway for text-only Brain Dump. No DX fallback.
const CANONICAL='https://linfamily.pages.dev';
const PATH='/api/brain-dump-text';
const TARGET='https://brain-dump.darren710404.workers.dev/api/dump/text-v1';
const HEADERS={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const MAX_AUDIO=4*1024*1024;
const MAX=MAX_AUDIO+256*1024;
const codes=new Map([
 ['request_invalid',400],['origin_denied',403],['authorization_denied',403],['request_too_large',413],
 ['transcription_unavailable',503],['write_disabled',503],['capture_conflict',409],['receipt_unconfirmed',502],['auth_unavailable',503],['storage_unavailable',503],['service_unavailable',503]
]);
const result=(body,status)=>Response.json(body,{status,headers:HEADERS});
const fail=(error,status)=>result({ok:false,error},status);
const jwt=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
async function body(request){
 if(Number(request.headers.get('Content-Length')||0)>MAX)return null;
 if(!request.body)return '';
 const reader=request.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
 let size=0,out='';
 try{
   for(;;){
     const part=await reader.read();
     if(part.done)return out+decoder.decode();
     size+=part.value.byteLength;
     if(size>MAX){await reader.cancel();return null;}
     out+=decoder.decode(part.value,{stream:true});
   }
 }finally{reader.releaseLock();}
}
export async function relayNativeLFText(request,env,send=fetch){
 const u=new URL(request.url);
 if(u.origin!==CANONICAL||u.pathname!==PATH||u.search)return fail('route_invalid',404);
 if(request.method!=='POST')return fail('method_invalid',405);
 // Referer can be shortened/omitted by app windows or privacy policy; it is not an auth boundary.
 // Browser Origin is still exact. When Fetch Metadata is supplied it may only indicate same-origin.
 const fetchSite=request.headers.get('Sec-Fetch-Site');
 if(request.headers.get('Origin')!==CANONICAL||(fetchSite!==null&&fetchSite!=='same-origin'))return fail('origin_denied',403);
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))return fail('request_invalid',415);
 const mode=env.BRAIN_DUMP_NATIVE_LF;
 if(!['probe-only','text-v1'].includes(mode))return fail('service_unavailable',503);
 let value;
 try {const raw=await body(request);if(raw===null)return fail('request_too_large',413);value=JSON.parse(raw);}
 catch{return fail('request_invalid',400);}
 if(!value||typeof value!=='object'||Array.isArray(value)||typeof value.idToken!=='string'||value.idToken.length>16384||!jwt.test(value.idToken))return fail('request_invalid',400);
 const keys=Object.keys(value).sort().join(',');
 const isProbe=keys==='idToken,probe'&&value.probe===true;
 const isText=keys==='captureId,idToken,tag,text'&&typeof value.captureId==='string'&&uuid.test(value.captureId)&&typeof value.text==='string'&&value.text.length<=20000&&value.text.trim()&&['','devotion','idea'].includes(value.tag);
 const isVoice=keys==='audio,captureId,idToken,mime,tag,text'&&typeof value.captureId==='string'&&uuid.test(value.captureId)&&
   typeof value.text==='string'&&value.text.length<=20000&&['','devotion','idea'].includes(value.tag)&&
   ['audio/webm','audio/mp4','audio/ogg'].includes(value.mime)&&typeof value.audio==='string'&&
   value.audio.length>0&&value.audio.length<=MAX_AUDIO&&value.audio.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(value.audio);
 if(!isProbe&&!isText&&!isVoice)return fail('request_invalid',400);
 if((isText||isVoice)&&mode!=='text-v1')return fail('write_disabled',503);
 const ctrl=new AbortController();
 const timer=setTimeout(()=>ctrl.abort(),isVoice?50000:10000);
 try {
   const response=await send(TARGET,{method:'POST',headers:{Origin:CANONICAL,'Content-Type':'application/json'},body:JSON.stringify(value),signal:ctrl.signal,redirect:'manual'});
   if(response.status>=300&&response.status<400)return fail(isProbe?'service_unavailable':'receipt_unconfirmed',isProbe?503:502);
   if(!/^application\/json(?:\s*;|$)/i.test(response.headers.get('Content-Type')||''))return fail(isProbe?'service_unavailable':'receipt_unconfirmed',isProbe?503:502);
   const reply=await response.json();
   if(!response.ok){
     if(codes.get(reply?.error)===response.status)return fail(reply.error,response.status);
     return fail(isProbe?'service_unavailable':'receipt_unconfirmed',isProbe?503:502);
   }
   if(isProbe&&reply?.ok===true&&['probe-only','text-v1'].includes(reply.mode))return result({ok:true,mode:mode==='text-v1'&&reply.mode==='text-v1'?'text-v1':'probe-only',...(reply.voice===true&&mode==='text-v1'?{voice:true}:{})},200);
   if((isText||isVoice)&&reply?.ok===true&&reply.captureId===value.captureId)return result({ok:true,captureId:reply.captureId,replayed:reply.replayed===true},200);
   return fail(isProbe?'service_unavailable':'receipt_unconfirmed',isProbe?503:502);
 }catch{return fail(isProbe?'service_unavailable':'receipt_unconfirmed',isProbe?503:502);}
 finally{clearTimeout(timer);}
}
export async function onRequest({request,env}){
 let stage='gateway';
 const response=await relayNativeLFText(request,env,async (url,init)=>{
   const service=env.BRAIN_DUMP_SERVICE;
   if(typeof service?.fetch!=='function'){
     stage='binding-missing';
     return fail('service_unavailable',503);
   }
   stage='binding-call';
   try{
     const upstream=await service.fetch(url,init);
     stage='worker-'+upstream.status;
     return upstream;
   }catch(error){
     const name=['TypeError','AbortError','Error'].includes(error?.name)?error.name:'UnknownError';
     const message=String(error?.message||'');
     const reason=/not (?:found|deployed)|no such service/i.test(message)?'target-unavailable':
       /overload|limit/i.test(message)?'runtime-limit':
       /invalid|unsupported/i.test(message)?'invalid-request':
       /internal/i.test(message)?'runtime-error':'unclassified';
     stage='binding-'+name.toLowerCase()+'-'+reason;
     console.warn('BrainDump binding failed',stage);
     throw error;
   }
 });
 if(response.status===503||response.status===502)response.headers.set('X-Brain-Dump-Stage',stage);
 return response;
}
