/* LF launcher metadata only. Do not store private App content or tokens. */
(function(root){
  'use strict';
  const ttl=24*60*60*1000;
  const key=uid=>'linfamily_offline_desktop_'+uid;
  const validUid=uid=>typeof uid==='string'&&uid.length>0&&uid.length<=128;
  const fresh=(stamp,now)=>Number.isFinite(stamp)&&stamp>0&&stamp<=now&&now-stamp<=ttl;
  function clear(storage,uid){if(validUid(uid))try{storage.removeItem(key(uid))}catch(_){}}
  function save(storage,uid,items,verifiedAt,now=Date.now()){
    if(!validUid(uid)||!fresh(verifiedAt,now)||!Array.isArray(items))return false;
    try{storage.setItem(key(uid),JSON.stringify({v:2,uid,verifiedAt,items}));return true}catch(_){return false}
  }
  function read(storage,uid,now=Date.now()){
    if(!validUid(uid))return null;
    try{const data=JSON.parse(storage.getItem(key(uid)));
      if(!data||data.v!==2||data.uid!==uid||!fresh(data.verifiedAt,now)||!Array.isArray(data.items)){clear(storage,uid);return null}
      return data;
    }catch(_){return null}
  }
  const api={key,save,read,clear,ttl};
  if(typeof module!=='undefined')module.exports=api;else root.CLCLFOfflineDesk=api;
})(typeof window!=='undefined'?window:globalThis);
