/* Logical Messenger person identity. Source of aliases must be the rules-protected
 * lf_chat_owner_aliases collection, NOT the editable lf_chat_profiles email.
 * The Firebase UID remains the author/audit/session key. */
(function(root){
  'use strict';
  const EMAILS = Object.freeze(['darren710404@gmail.com','darren.lin@twclc.org','henrylin710404@gmail.com']);
  function create(bindings, profiles){
    const aliases=Object.keys(bindings||{}).filter(id=>EMAILS.includes(bindings[id]?.email))
      .sort((a,b)=>EMAILS.indexOf(bindings[a].email)-EMAILS.indexOf(bindings[b].email)||a.localeCompare(b));
    const ids=new Set(aliases), primary=aliases.find(id=>Object.prototype.hasOwnProperty.call(profiles||{},id))||aliases[0];
    const key=id=>ids.has(id)?'owner:darren':'uid:'+id;
    const same=(a,b)=>key(a)===key(b);
    const representative=id=>ids.has(id)?primary:id;
    const members=()=>[...new Set(Object.keys(profiles||{}).map(representative))];
    const keysFor=id=>ids.has(id)?aliases.slice():[id];
    const readAt=(id,reads)=>Math.max(0,...keysFor(id).map(k=>Number(reads[k])||0));
    function countRead(author,at,reads){
      return new Set(Object.keys(reads).filter(id=>!same(author,id)&&reads[id]>=at).map(key)).size;
    }
    function reactions(values){
      const result={};
      for(const id of [...aliases,...Object.keys(values||{}).filter(id=>!ids.has(id))]){
        const k=key(id); if(values&&values[id]&&!Object.prototype.hasOwnProperty.call(result,k))result[k]=values[id];
      }
      return result;
    }
    function phone(id,phones){
      const a=keysFor(id);return a.map(k=>phones[k]||'').find(Boolean)||'';
    }
    return {aliases,primary,key,same,representative,members,keysFor,readAt,countRead,reactions,phone};
  }
  const api={create};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.LFChatIdentity=api;
})(typeof window!=='undefined'?window:globalThis);
