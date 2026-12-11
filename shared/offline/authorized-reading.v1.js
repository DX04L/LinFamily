/* Low-risk gated static study material only. NOT a vault for private records.
 * Online callers must freshly verify server access before save. Cached Firebase
 * identity + short lease restricts normal UI access, not a hostile browser profile. */
(function(root){
 'use strict';
 const TTL=24*60*60*1000,MAX_DOCS=64,MAX_TEXT=20000,MAX_TOTAL=800000;
 const validIdentity=u=>u?.emailVerified===true&&typeof u.uid==='string'&&u.uid.length>0&&u.uid.length<=128&&!/[\x00-\x1f]/.test(u.uid);
 const fresh=(stamp,now)=>Number.isFinite(stamp)&&stamp>0&&stamp<=now&&now-stamp<TTL;
 const validGroup=g=>typeof g==='string'&&/^[a-z0-9-]{1,40}$/.test(g);
 function project(doc){
  if(!doc||typeof doc.id!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(doc.id)||typeof doc.title!=='string'||!doc.title.trim()||doc.title.length>200||typeof doc.text!=='string'||!doc.text.trim()||doc.text.length>MAX_TEXT)throw Error('Invalid study text');
  return {id:doc.id,title:doc.title,text:doc.text};
 }
 function createAuthorizedReadingStore(storage,scope,collection){
  const u=new URL(scope);if(!/^https?:$/.test(u.protocol)||u.username||u.password||u.search||u.hash||!u.pathname.endsWith('/')||!validGroup(collection))throw Error('Invalid scope');
  const key='clc-offline-authorized-v1:'+u.origin+u.pathname+':'+collection;
  function clear(){try{storage.removeItem(key)}catch(_){}}
  function raw(){try{return JSON.parse(storage.getItem(key))}catch(_){return null}}
  function read(identity,now=Date.now()){
   if(!validIdentity(identity)){clear();return []}
   const r=raw();if(!r||r.v!==1||r.uid!==identity.uid||!Array.isArray(r.groups)){clear();return []}
   try{
    const out=[],groups=new Set();let n=0,bytes=0;
    for(const g of r.groups){if(!validGroup(g.name)||groups.has(g.name)||!fresh(g.verifiedAt,now)||!Array.isArray(g.docs))continue;
      const ids=new Set(),docs=g.docs.map(project);for(const d of docs){if(ids.has(d.id))throw Error('Duplicate doc');ids.add(d.id);n++;bytes+=d.title.length+d.text.length}
      if(n>MAX_DOCS||bytes>MAX_TOTAL)throw Error('Capacity');groups.add(g.name);out.push({name:g.name,verifiedAt:g.verifiedAt,docs});
    }
    if(!out.length){clear();return []}
    return out;
   }catch(_){clear();return []}
  }
  function save(identity,verifiedAt,group,docs,now=Date.now()){
   if(!validIdentity(identity)||!fresh(verifiedAt,now)||!validGroup(group)||!Array.isArray(docs)||!docs.length||docs.length>MAX_DOCS)throw Error('Fresh server authorization required');
   const projected=docs.map(project),ids=new Set(projected.map(d=>d.id));if(ids.size!==projected.length)throw Error('Duplicate doc');
   const groups=[{name:group,verifiedAt,docs:projected},...read(identity,now).filter(g=>g.name!==group)];
   let count=0,bytes=0;for(const g of groups)for(const d of g.docs){count++;bytes+=d.title.length+d.text.length}
   if(count>MAX_DOCS||bytes>MAX_TOTAL)throw Error('Study pack exceeds capacity');
   storage.setItem(key,JSON.stringify({v:1,uid:identity.uid,groups}));return groups[0];
  }
  return {key,read,save,clear};
 }
 const api={createAuthorizedReadingStore,TTL};if(typeof module!=='undefined')module.exports=api;else root.CLCOfflineAuthorized=api;
})(typeof window!=='undefined'?window:globalThis);
