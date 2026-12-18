// Allowlisted, explicit-click preview. Never fetch an arbitrary URL or follow redirects.
const BASE='https://firestore.googleapis.com/v1/projects/linfamily-31cb6/databases/(default)/documents/lf_chat_messages?pageSize=1';
const ID=/^[A-Za-z0-9_-]{11}$/;
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function bounded(res,max){
  if(!res.body)throw Error('empty');
  const rd=res.body.getReader(),chunks=[];let n=0;
  while(true){const {done,value}=await rd.read();if(done)break;n+=value.byteLength;if(n>max){await rd.cancel();throw Error('limit');}chunks.push(value);}
  const out=new Uint8Array(n);let at=0;for(const c of chunks){out.set(c,at);at+=c.byteLength;}return out;
}
export async function handlePreview(request,fetcher=fetch){
  if(request.method!=='POST')return json({ok:false,error:'method'},405);
  let p;try{p=JSON.parse(new TextDecoder().decode(await bounded(request,12000)));}catch{return json({ok:false,error:'request'},400);}
  if(p?.provider!=='youtube'||typeof p.id!=='string'||!ID.test(p.id)||!['metadata','thumbnail'].includes(p.op))return json({ok:false,error:'unsupported'},400);
  const token=request.headers.get('Authorization')||'Bearer '+String(p.idToken||'');
  if(!/^Bearer [A-Za-z0-9._-]+$/.test(token)||token.length>8192)return json({ok:false,error:'auth'},401);
  try{
    const gate=await fetcher(BASE,{headers:{Authorization:token},redirect:'error',signal:AbortSignal.timeout(5000)});
    if(!gate.ok)return json({ok:false,error:'member'},403);
    // The only forwarded input is a validated public video ID. No user token, original URL or query string.
    const watch='https://www.youtube.com/watch?v='+p.id;
    const target=p.op==='metadata'?'https://www.youtube.com/oembed?format=json&url='+encodeURIComponent(watch):'https://i.ytimg.com/vi/'+p.id+'/hqdefault.jpg';
    const res=await fetcher(target,{redirect:'error',signal:AbortSignal.timeout(8000),headers:{Accept:p.op==='metadata'?'application/json':'image/jpeg'}});
    if(!res.ok)return json({ok:false,error:'unavailable'},404);
    if(p.op==='thumbnail'){
      if((res.headers.get('Content-Type')||'').split(';')[0]!=='image/jpeg')return json({ok:false,error:'format'},502);
      const bytes=await bounded(res,512*1024);
      if(bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)return json({ok:false,error:'format'},502);
      return new Response(bytes,{headers:{'Content-Type':'image/jpeg','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
    }
    const data=JSON.parse(new TextDecoder().decode(await bounded(res,32*1024)));
    if(typeof data.title!=='string'||!data.title.trim())return json({ok:false,error:'unavailable'},404);
    return json({ok:true,title:data.title.slice(0,200),author:typeof data.author_name==='string'?data.author_name.slice(0,100):'',provider:'YouTube'});
  }catch{return json({ok:false,error:'unavailable'},502);}
}
