/* LF-only Second Brain session. The homepage owns auth; no child Firebase or token in URL. */
(function(root){
 'use strict';
 const base='/api/second-brain',paths=['/','/management','/architecture'];
 const codes=new Set(['AUTH_EMAIL','AUTH_CONFIG','AUTH_KEYS','AUTH_TOKEN_INVALID','AUTH_TOKEN_MISSING','TOKEN_TOO_LARGE','PORTAL_ACCESS_REDIRECT','PORTAL_UNAVAILABLE','PORTAL_SESSION_INVALID','RELAY_UNAVAILABLE','LF_COOKIE_MISSING','LF_AUTH_STATE','LF_SESSION_REPLACED']);
 function create({getAuth,getRole,fetcher,ready,error,lost}){
  let epoch=0,active=null,queue=Promise.resolve(),unsub=null,timer=null;
  async function request(method,body){
   let r;try{r=await fetcher(base+'/session',{method,credentials:'same-origin',cache:'no-store',...(method==='POST'?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})}catch(_){throw Error('RELAY_UNAVAILABLE')}
   let v;try{v=await r.json()}catch(_){throw Error('RELAY_UNAVAILABLE')}
   if(!r.ok||v?.ok!==true)throw Error(codes.has(v?.diagnostic)?v.diagnostic:'RELAY_UNAVAILABLE');
  }
  const clear=()=>request('POST',{logout:true}).catch(()=>{});
  const enqueue=fn=>{queue=queue.catch(()=>{}).then(fn);return queue};
  function dispose(){unsub?.();unsub=null;if(timer!==null)clearInterval(timer);timer=null}
  function end(){const was=active;active=null;epoch++;dispose();if(was)enqueue(clear)}
  function fail(g,code){if(g!==epoch)return;const opened=active?.opened;active=null;epoch++;dispose();enqueue(clear);(opened?lost:error)(codes.has(code)?code:'LF_AUTH_STATE')}
  function authorize(g,first){
   return enqueue(async()=>{
    if(g!==epoch||!active)return;
    const a=getAuth(),u=a?.currentUser;
    if(getRole()!=='superuser'||!u||u.uid!==active.uid){fail(g,'LF_SESSION_REPLACED');return}
    try{
     const token=await u.getIdToken();if(g!==epoch)return;
     if(getAuth()?.currentUser?.uid!==u.uid)throw Error('LF_SESSION_REPLACED');
     await request('POST',{token});if(g!==epoch){await clear();return}
     // Read back the HttpOnly cookie through the same origin and verify it upstream.
     await request('GET');if(g!==epoch){await clear();return}
     if(getAuth()?.currentUser?.uid!==u.uid||getRole()!=='superuser')throw Error('LF_SESSION_REPLACED');
     if(first){active.opened=true;ready(base+active.path+active.place,active.replace)}
    }catch(e){fail(g,e.message)}
   });
  }
  // place: the page's own query and hash (tab, folder, open file), so a reload reopens the same place.
  function begin(path,replace,place=''){
   if(!paths.includes(path))return false;
   if(typeof place!=='string'||place.length>2048||!/^(?:\?[^#\s]*)?(?:#\S*)?$/.test(place))place='';
   end();const a=getAuth(),u=a?.currentUser;
   if(getRole()!=='superuser'||!u||!u.uid){error('LF_AUTH_STATE');return false}
   const g=epoch;active={uid:u.uid,path,place,replace,opened:false};
   authorize(g,true);
   // Ignore the SDK's immediate initial callback. Refresh on subsequent token changes.
   let initial=true;
   unsub=a.onIdTokenChanged(next=>{
    if(g!==epoch||!active)return;
    if(!next||next.uid!==active.uid){fail(g,'LF_SESSION_REPLACED');return}
    if(initial){initial=false;return}
    if(active.opened)authorize(g,false);
   },()=>fail(g,'LF_AUTH_STATE'));
   timer=setInterval(()=>{if(g===epoch&&active?.opened)authorize(g,false)},300000);
   return true;
  }
  return {begin,end,isActive:()=>!!active};
 }
 root.LFSecondBrainSession={create};
})(typeof window!=='undefined'?window:globalThis);
