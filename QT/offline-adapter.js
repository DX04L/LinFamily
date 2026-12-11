/* QT public devotional text adapter; no private annotation/preferences objects. */
(function(root){
 'use strict';
 const plain=v=>typeof v==='string'?v.replace(/<ruby>([^<>]+)<rt>[^<>]*<\/rt><\/ruby>/g,'$1').replace(/\uE01E[12]?/g,'').trim():'';
 function project(entry){
  const date=entry?.date,b=entry?.scripture;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||!plain(b?.reference)||!Array.isArray(b.verses)||!b.verses.length)return null;
  const adult=entry.grownUpContent||entry['grown-up_content']||entry.adult_content||{},kids=entry.kids_content||{};
  const heading=(title,value)=>plain(value)?title+'\n'+plain(value):'';
  const verses=b.verses.map(v=>[String(v.chapter??'')+(v.chapter?':':'' )+String(v.verse??''),plain(v.text),plain(v.niv)?'NIV: '+plain(v.niv):''].filter(Boolean).join(' ')).join('\n');
  const kidsVerses=b.verses.map(v=>[String(v.verse??''),plain(v.ruby||v.text),plain(v.nirv)?'NIrV: '+plain(v.nirv):''].filter(Boolean).join(' ')).join('\n');
  const text=[heading('經文',verses),heading('前文',b.context_before),heading('後文',b.context_after),heading('全書背景',adult.book_background),heading('文化與上下文',adult.daily_context),heading('重要解經',adult.key_exegesis),...(Array.isArray(adult.theology_points)?adult.theology_points.map(p=>heading(plain(p.title)||'神學議題',p.summary)):[]),heading('提醒',entry.mismatch_warning),heading('兒童經文',kidsVerses),heading('聖經故事：'+plain(kids.bible_story_title_ruby||kids.bible_story_title),kids.bible_story_ruby||kids.bible_story),heading('今日小禱告',kids.prayer_ruby||kids.prayer),heading('資料來源',entry.source_channel)].filter(Boolean).join('\n\n');
  const title=date+'｜'+plain(b.reference);
  if(!text||text.length>20000||title.length>200)return null;
  return {id:date,title,text};
 }
 const api={project};if(typeof module!=='undefined')module.exports=api;else root.CLCQTOffline=api;
})(typeof window!=='undefined'?window:globalThis);
