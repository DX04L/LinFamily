/* Identity Engine v1 — pure logical-person projection. The host is responsible
 * for loading verified, rules-protected bindings, and for enforcing authorization.
 * A session UID is never substituted in an author or authentication field.
 * This module stores no account addresses and does not grant privileges. */
(function(root){
  'use strict';
  const OWNER_KEY = 'person:owner';
  const own = (o,k) => Object.prototype.hasOwnProperty.call(o||{},k);
  function create(bindings, profiles, allowedEmails){
    const order = Array.isArray(allowedEmails) ? allowedEmails : [];
    const aliases=Object.keys(bindings||{}).filter(id=>order.includes(bindings[id]?.email))
      .sort((a,b)=>order.indexOf(bindings[a].email)-order.indexOf(bindings[b].email)||a.localeCompare(b));
    const ids=new Set(aliases), primary=aliases.find(id=>own(profiles,id))||aliases[0];
    const key=id=>ids.has(id)?OWNER_KEY:'uid:'+id;
    const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&key(a)===key(b);
    const representative=id=>ids.has(id)?primary:id;
    const members=()=>[...new Set(Object.keys(profiles||{}).map(representative))];
    const keysFor=id=>ids.has(id)?aliases.slice():[id];
    const readAt=(id,reads)=>Math.max(0,...keysFor(id).map(k=>Number(reads?.[k])||0));
    function countRead(author,at,reads){
      return new Set(Object.keys(reads||{}).filter(id=>!same(author,id)&&reads[id]>=at).map(key)).size;
    }
    function reactions(values){
      const result={};
      for(const id of [...aliases,...Object.keys(values||{}).filter(id=>!ids.has(id))]){
        const k=key(id); if(values&&values[id]&&!own(result,k))result[k]=values[id];
      }
      return result;
    }
    function phone(id,phones){
      return keysFor(id).map(k=>phones?.[k]||'').find(Boolean)||'';
    }
    return {aliases:Object.freeze(aliases),primary,key,same,representative,members,keysFor,readAt,countRead,reactions,phone};
  }
  const api=Object.freeze({create});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CLCIdentity=api;
})(typeof window!=='undefined'?window:globalThis);
