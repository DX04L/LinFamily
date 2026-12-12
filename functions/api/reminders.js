// Same-origin LF adapter. The independently deployed service must verify the Firebase
// bearer token, authorize the source, and isolate each UID. Never fall back to another store.
export async function onRequestPost({request,env}){
 const reply=(error,status)=>Response.json({error},{status,headers:{'Cache-Control':'no-store'}});
 if(request.headers.get('Origin')!==new URL(request.url).origin)return reply('origin',403);
 const authorization=request.headers.get('Authorization')||'';
 if(!/^Bearer [\w.-]+$/.test(authorization))return reply('authentication',401);
 if(request.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json')return reply('json',415);
 if(!env.REMINDER_SERVICE?.fetch)return reply('unconfigured',503);
 const body=await request.text();if(body.length>4096)return reply('too large',413);
 try{
  const res=await env.REMINDER_SERVICE.fetch(new Request('https://reminder.internal/reminders',{method:'POST',headers:{Authorization:authorization,'Content-Type':'application/json'},body,redirect:'error'}));
  return new Response(res.body,{status:res.status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
 }catch{return reply('unavailable',503)}
}
