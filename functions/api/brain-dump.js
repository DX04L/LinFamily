// LF-owned entry to the personal Brain Dump worker. No DX storage fallback.
// Set BRAIN_DUMP_ENABLED=probe for authorization-only cutover verification.
// The downstream Worker independently verifies the signed Firebase ID token and allowlist.
const target='https://brain-dump.darren710404.workers.dev/api/dump';
export async function relayDump(request,env,fetcher=fetch){
 const reply=(error,status)=>Response.json({ok:false,error},{status,headers:{'Cache-Control':'no-store'}});
 const u=new URL(request.url);
 if(u.origin!=='https://linfamily.pages.dev'||u.pathname!=='/api/brain-dump'||u.search)return reply('not_found',404);
 if(request.method!=='POST')return reply('method',405);
 if(request.headers.get('Origin')!==u.origin)return reply('origin',403);
 if(request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply('json',415);
 const mode=env.BRAIN_DUMP_ENABLED;
 if(mode!=='1'&&mode!=='probe')return reply('Brain Dump 尚未完成個人服務接線。',503);
 const limit=mode==='probe'?32*1024:15*1024*1024;
 if(Number(request.headers.get('Content-Length')||0)>limit)return reply('too_large',413);
 try{
  const body=await request.text();
  if(new TextEncoder().encode(body).length>limit)return reply('too_large',413);
  let value;try{value=JSON.parse(body)}catch{return reply('invalid_json',400)}
  if(!value||typeof value.idToken!=='string'||value.idToken.length>16384||!(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value.idToken)))return reply('authentication',401);
  let payload=body;
  if(mode==='probe'){
   if(value.probe!==true||Object.keys(value).length!==2)return reply('Brain Dump 目前只開放權限驗證，尚未開放寫入。',503);
   payload=JSON.stringify({idToken:value.idToken,probe:true});
  }
  const response=await fetcher(target,{method:'POST',headers:{Origin:u.origin,'Content-Type':'application/json'},body:payload,redirect:'manual'});
  if(response.status>=300&&response.status<400)return reply('upstream_redirect',502);
  if(!/^application\/json\b/i.test(response.headers.get('Content-Type')||''))return reply('upstream_response',502);
  const headers={'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
  if(mode==='probe'){
   if(response.status===401||response.status===403)return reply('authorization_denied',response.status);
   if(!response.ok)return reply('probe_unavailable',502);
   const confirmation=await response.json().catch(()=>null);
   if(confirmation?.ok!==true)return reply('probe_unverified',502);
   return Response.json({ok:true,mode:'authorization-only'},{headers});
  }
  return new Response(response.body,{status:response.status,headers});
 }catch{return reply('unavailable',503)}
}
export const onRequest=({request,env})=>relayDump(request,env);
