(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ExamSourceRegistry=api;})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
const STATUS={pending:'待分析','partial-analysis':'部分分析','prior-analysis-reuse':'沿用既有分析','prior-evidence-candidate':'既有來源待比對','read-blocked':'讀取待處理','answer-review-pending':'答案卷待核對','answer-partial-review':'答案卷部分核對','duplicate-text-confirmed':'文字相同・不重複計數','duplicate-binary-confirmed':'原檔相同・不重複計數'};
const normalize=s=>String(s??'').normalize('NFKC').trim().replace(/\s+/g,' ');
function validate(meta){const x={};if(typeof meta.sourceBatch==='string'&&/^[a-f0-9-]{36}$/.test(meta.sourceBatch))x.sourceBatch=meta.sourceBatch;
if(typeof meta.sourceFingerprint==='string'&&/^[a-f0-9]{64}$/.test(meta.sourceFingerprint))x.sourceFingerprint=meta.sourceFingerprint;
if(['photo','text','manual'].includes(meta.sourceKind))x.sourceKind=meta.sourceKind;
if(typeof meta.sourceLabel==='string')x.sourceLabel=meta.sourceLabel.trim().slice(0,80);return x;}
async function fingerprint(meta,text,image){if(!globalThis.crypto?.subtle)return '';const data=JSON.stringify([meta.subject,meta.term,normalize(text),image?.data||'']);const bytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(data));return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');}
function groups(items){const m=new Map();for(const q of items){const key=q.sourceBatch||'legacy';let g=m.get(key);if(!g){g={id:key,label:q.sourceLabel|| (key==='legacy'?'舊版匯入':'未命名補充來源'),items:[]};m.set(key,g);}g.items.push(q);}return [...m.values()];}
function existing(items,hash){return hash?items.filter(q=>q.sourceFingerprint===hash):[];}
return {STATUS,normalize,validate,fingerprint,groups,existing};
});