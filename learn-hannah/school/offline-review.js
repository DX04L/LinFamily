/* Only existing static course material; no grades, imported questions or private stats. */
(function(){
 const kind=document.currentScript.dataset.kind,btn=document.getElementById('schoolOfflineSave'),hint=document.getElementById('schoolOfflineStatus');
 if(!btn||!hint||!['math','chinese'].includes(kind))return;
 const school=new URL(location.pathname.replace(/learn-hannah\/.*$/,'learn-hannah/'),location.origin),scope=new URL('../',school);
 const store=CLCOfflineAuthorized.createAuthorizedReadingStore(localStorage,scope.href,'school-review');
 const clean=x=>typeof x==='string'?x.replace(/<[^>]*>/g,'').replace(/\{\d+\}/g,'').trim():'';
 async function getJson(path){const r=await fetch(new URL(path,school),{cache:'no-store',credentials:'same-origin',redirect:'error'});if(!r.ok)throw Error('教材未能讀取');const raw=await r.text();if(raw.length>2*1024*1024)throw Error('教材超過容量');return JSON.parse(raw)}
 function math(){return [...document.querySelectorAll('.course-term')].map((t,i)=>{
  const title=clean(t.querySelector('.course-heading h2')?.textContent),lines=[...t.querySelectorAll('.course-card')].map(c=>[clean(c.querySelector('h3')?.textContent),clean(c.querySelector('.description')?.textContent)].filter(Boolean).join('：')).filter(Boolean);
  return {id:'math-term-'+(i+1),title:'數學｜'+title,text:lines.join('\n\n')};
 }).filter(x=>x.text)}
 async function chinese(){const list=await getJson('chinese/3gd/lessons/index.json');if(!Array.isArray(list)||!list.length||list.length>48)throw Error('課程清單格式異常');const docs=[];
  for(let i=0;i<list.length;i+=4)docs.push(...await Promise.all(list.slice(i,i+4).map(async item=>{
   if(!/^(?:b-)?l\d{2}$/.test(item.id||''))throw Error('教材識別錯誤');
   const L=await getJson('chinese/3gd/lessons/'+item.id+'.json');if(L.id!==item.id)throw Error('教材識別不符');
   const chars=(Array.isArray(L.chars)?L.chars:[]).slice(0,80).map(c=>[clean(c.c),clean(c.zy),clean(c.rad)?'部首：'+clean(c.rad):'',...(Array.isArray(c.words)?c.words.slice(0,6).map(clean):[])].filter(Boolean).join('　'));
   const words=(Array.isArray(L.ci)?L.ci:[]).slice(0,100).map(w=>[clean(w.w),clean(w.zy),clean(w.mean)].filter(Boolean).join('　'));
   const text=[clean(item.desc),'生字與注音',...chars,'詞語與解釋',...words].filter(Boolean).join('\n');
   return{id:item.id,title:(item.term==='b'||item.id.startsWith('b-')?'下':'上')+'學期・第 '+(Number(item.no)||'')+' 課｜'+clean(item.title),text};
  })));
  return docs;
 }
 btn.onclick=async()=>{if(btn.disabled)return;btn.disabled=true;hint.textContent='確認目前帳號的線上授權…';try{
   await SchoolAuth.ready;const grant=await SchoolAuth.verifyOfflineAccess?.();if(!grant){store.clear();throw Error('目前帳號沒有授權');}
   const docs=kind==='math'?math():await chinese();if(!docs.length)throw Error('沒有可儲存的教材');
   const finalGrant=await SchoolAuth.verifyOfflineAccess();if(!finalGrant||finalGrant.uid!==grant.uid){store.clear();throw Error('帳號或權限已變更');}
   store.save(finalGrant,finalGrant.verifiedAt,kind,docs);
   hint.textContent='已儲存 '+docs.length+' 組複習教材（24 小時有效）。請在線上開啟離線複習並確認頁面已準備。';
 }catch(e){hint.textContent='未儲存：'+(e.message||'請重新連線');}finally{btn.disabled=false}};
 if(kind==='chinese'){const section=document.getElementById('schoolOfflineSection');const show=()=>{if(section)section.hidden=!!location.hash.replace(/^#\/?/,'')};addEventListener('hashchange',show);show()}
})();