// Canonical LF Brain Dump relay: authorization-only release candidate. Capture is deliberately absent.
const LF='https://linfamily.pages.dev';
const WORKER='https://brain-dump.darren710404.workers.dev/api/dump';
const PATH='/api/brain-dump';
const HEADERS={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const MAX_BODY_BYTES=20*1024;
const MAX_WINDOW_MS=30*60*1000;
const utc=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const tokenShape=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

function windowRemaining(setting,now) {
 if(typeof setting!=='string')return 0;
 const [start,end,...extra]=setting.split('/');
 function parse(v){
   if(typeof v!=='string'||!utc.test(v)||v.length!==20)return NaN;
   const n=Date.parse(v);
   return Number.isFinite(n)&&new Date(n).toISOString().replace('.000Z','Z')===v?n:NaN;
 }
 const a=parse(start),b=parse(end);
 return extra.length===0&&Number.isFinite(a)&&Number.isFinite(b)&&b>a&&b-a<=MAX_WINDOW_MS&&now>=a&&now<b?b-now:0;
}

async function readSmall(request) {
 if(Number(request.headers.get('Content-Length')||0)>MAX_BODY_BYTES)return null;
 if(!request.body)return '';
 const reader=request.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
 let size=0,body='';
 try{
   for(;;){
     const {value,done}=await reader.read();
     if(done)return body+decoder.decode();
     size+=value.byteLength;
     if(size>MAX_BODY_BYTES){await reader.cancel();return null;}
     body+=decoder.decode(value,{stream:true});
   }
 }finally{reader.releaseLock();}
}

export async function relayDump(request,env,fetcher=fetch,clock=Date.now){
 const time=typeof clock==='function'?clock:()=>clock;
 const result=(body,status)=>Response.json(body,{status,headers:HEADERS});
 const fail=(error,status)=>result({ok:false,error},status);
 const u=new URL(request.url);
 if(u.origin!==LF||u.pathname!==PATH||u.search)return fail('not_found',404);
 if(request.method!=='POST')return fail('method',405);
 if(request.headers.get('Origin')!==LF)return fail('origin',403);
 // DX's mounted proxy can normalize Origin, but it does not rewrite the browser Referer.
 // Only this opt-in LF entry uses a fixed, privacy-preserving same-origin Referer.
 if(request.headers.get('Referer')!==LF+'/?dump=probe')return fail('origin',403);
 if(!windowRemaining(env.BRAIN_DUMP_LF_PROBE_WINDOW,time()))return fail('window_closed',503);
 if(request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json')return fail('json',415);
 let value;
 try{
   const raw=await readSmall(request);
   if(raw===null)return fail('too_large',413);
   value=JSON.parse(raw);
 }catch{return fail('invalid_request',400);}
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==2||value.probe!==true||
    typeof value.idToken!=='string'||value.idToken.length>16384||!tokenShape.test(value.idToken))return fail('invalid_request',400);

 const remaining=windowRemaining(env.BRAIN_DUMP_LF_PROBE_WINDOW,time());
 if(!remaining)return fail('window_closed',503);
 const ctrl=new AbortController();
 const timer=setTimeout(()=>ctrl.abort(),Math.min(6000,remaining));
 try{
   const upstream=await fetcher(WORKER,{
     method:'POST',headers:{Origin:LF,'Content-Type':'application/json'},
     body:JSON.stringify({idToken:value.idToken,probe:true}),redirect:'error',signal:ctrl.signal
   });
   if(upstream.status===401||upstream.status===403)return fail('authorization_denied',upstream.status);
   if(!upstream.ok||!/^application\/json\b/i.test(upstream.headers.get('Content-Type')||''))return fail('unverified',502);
   const response=await upstream.json();
   if(!windowRemaining(env.BRAIN_DUMP_LF_PROBE_WINDOW,time()))return fail('window_closed',503);
   if(response?.ok!==true)return fail('unverified',502);
   return result({ok:true,mode:'authorization-only'},200);
 }catch{return fail('unavailable',503);}
 finally{clearTimeout(timer);}
}
export const onRequest=({request,env})=>relayDump(request,env);
