// Called before LF logout/account replacement. It only revokes the Cozy
// sessions associated with this LF browser entrance, never standalone sessions.
window.revokeCozyLfEntry=async function(user){
  try{
    const key='cozy-lf-entry',entry=localStorage.getItem(key);
    if(!entry||!user)return true;
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),3000);
    try{
      const token=await Promise.race([user.getIdToken(),new Promise((_,reject)=>controller.signal.addEventListener('abort',()=>reject(Error('timeout')),{once:true}))]);
      const response=await fetch('/api/cozy/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'revoke-entry',entry,token}),signal:controller.signal,cache:'no-store'});
      if(!response.ok)return false;
      if(localStorage.getItem(key)===entry)localStorage.removeItem(key);
      return true;
    }finally{clearTimeout(timeout)}
  }catch{return false}
};
