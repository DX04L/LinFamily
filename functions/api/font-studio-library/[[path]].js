// Same-origin relay. No public bucket URL or client-supplied authority.
export async function onRequest({request,env}){
 const fail=(status,error)=>Response.json({error},{status,headers:{'Cache-Control':'no-store'}});
 const url=new URL(request.url),prefix='/api/font-studio-library/';
 if(!url.pathname.startsWith(prefix)||!/^Bearer \S+$/.test(request.headers.get('Authorization')||''))return fail(401,'登入必要');
 const path=url.pathname.slice(prefix.length);
 if(!/^(?:list|(?:font|hide)\/[0-9a-f-]{36})$/.test(path))return fail(404,'無效操作');
 if(!env.FONT_STUDIO_LIBRARY)return fail(503,'共用字型庫尚未部署');
 const headers=new Headers();for(const k of ['Authorization','Content-Type','X-FS-Scope'])if(request.headers.has(k))headers.set(k,request.headers.get(k));
 const out=new URL('https://font-library.internal/'+path);out.search=url.search;
 return env.FONT_STUDIO_LIBRARY.fetch(new Request(out,{method:request.method,headers,body:['GET','HEAD'].includes(request.method)?undefined:request.body}));
}
