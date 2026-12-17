/* Local family album index. Photos remain in original chat documents, not copied into albums. */
(function(global){
  'use strict';
  const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(id);
  const safePhoto=m=>m&&!m.unsent&&validId(m.id)&&typeof m.img==='string'&&m.img.length<=950000&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(m.img);
  const millis=m=>m.t||m.ts?.toMillis?.()||0;
  const month=m=>{const d=new Date(millis(m));return d.getFullYear()+' 年 '+(d.getMonth()+1)+' 月'};
  function groupPhotos(photos){
    const map=new Map();
    for(const p of photos.filter(safePhoto).sort((a,b)=>millis(b)-millis(a)||b.id.localeCompare(a.id))){
      const k=month(p);if(!map.has(k))map.set(k,[]);map.get(k).push(p);
    }
    return [...map.entries()];
  }
  const combineIds=(a,b)=>[...new Set([...a,...b].filter(validId))];
  let zipPromise;
  function zipLibrary(){
    if(global.JSZip?.version==='3.10.2')return Promise.resolve(global.JSZip);
    if(!zipPromise)zipPromise=new Promise((resolve,reject)=>{
      const s=document.createElement('script');s.src='vendor/jszip/jszip-3.10.2.min.js';s.onload=()=>global.JSZip?.version==='3.10.2'?resolve(global.JSZip):reject(Error('ZIP version mismatch'));
      s.onerror=()=>reject(Error('ZIP library unavailable'));document.head.append(s);
    }).catch(e=>{zipPromise=null;throw e});
    return zipPromise;
  }
  function create(opt){
    const {db,feature,h,getUser,getSession,getPhotos,isHidden,loadOlder,historyEnd,viewer,now}=opt;
    const albums=()=>db.collection('lf_family_albums'),messages=()=>db.collection('lf_chat_messages');
    // Same person across verified aliases (Identity Engine); falls back to this login only.
    const mine=(owner,uid)=>opt.isMine?opt.isMine(owner):owner===uid;
    const keys=uid=>{const k=opt.ownerKeys?.();return Array.isArray(k)&&k.length?k:[uid]};
    function open(){
      const user=getUser();if(!user||feature.open)return;
      const uid=user.uid,session=getSession();
      feature.setAttribute('data-photo','');feature.setAttribute('closedby','any');
      const shell=h('<div class="lf-album-shell"><h3 id="lfFamilyFeatureTitle">Photo</h3><p class="lf-note-status" role="status"></p><div class="lf-family-actions" data-tabs><button type="button" class="lfc-gbtn" data-all>所有照片</button><button type="button" class="lfc-gbtn" data-albums>自訂相簿</button></div><div class="lf-album-content"></div><div class="lf-family-actions"><button class="lfc-gbtn" type="button" data-close>關閉</button></div></div>');
      feature.replaceChildren(shell);feature.showModal();
      const content=shell.querySelector('.lf-album-content'),status=shell.querySelector('[role=status]');
      const current=()=>feature.open&&feature.contains(shell)&&getUser()?.uid===uid&&getSession()===session;
      let gen=0,selected=new Set(),album=null,photos=[],busy=false;
      const active=g=>current()&&g===gen;
      const reset=()=>{++gen;selected.clear();content.replaceChildren();status.textContent='';return gen};
      const button=(text,action,cls='lfc-gbtn')=>{const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=text;b.onclick=action;return b};
      const setTabs=isAlbum=>{shell.querySelector('[data-all]').setAttribute('aria-pressed',String(!isAlbum));shell.querySelector('[data-albums]').setAttribute('aria-pressed',String(isAlbum));};
      const fail=e=>e?.code==='permission-denied'?'尚未開放或沒有權限，請確認 Firebase 規則已發布。':'操作失敗，請再試一次。';
      shell.querySelector('[data-close]').onclick=()=>feature.close();
      shell.querySelector('[data-all]').onclick=()=>{if(!busy)showAll()};
      shell.querySelector('[data-albums]').onclick=()=>{if(!busy)showAlbums()};
      async function resolvePhotos(ids,g){
        const results=[];
        for(let i=0;i<ids.length;i+=6){
          if(!active(g))return [];
          const batch=await Promise.all(ids.slice(i,i+6).filter(validId).map(async id=>{
            if(isHidden(id))return null;
            const d=await messages().doc(id).get({source:'server'});
            if(!d.exists)return null;const m={...d.data(),id};
            return safePhoto(m)?m:null;
          }));
          results.push(...batch.filter(Boolean));
        }
        return results;
      }
      function showAll(){
        reset();album=null;setTabs(false);photos=getPhotos().filter(safePhoto);
        paint();
      }
      async function showAlbums(){
        const g=reset();album=null;setTabs(true);status.textContent='載入相簿…';
        try{
          const docs=await albums().get();if(!active(g))return;
          status.textContent='';
          const list=h('<div class="lf-note-list"></div>');content.append(list);
          const rows=docs.docs.map(d=>({...d.data(),id:d.id})).sort((a,b)=>(b.updatedAt?.toMillis?.()||0)-(a.updatedAt?.toMillis?.()||0));
          for(const a of rows){const row=button(a.title+'（'+a.photoIds.length+' 張索引）',()=>showAlbum(a),'lf-note-row');list.append(row)}
          if(!rows.length)list.textContent='尚無自訂相簿。在所有照片中選取照片，即可建立家庭共用相簿。';
        }catch(e){if(active(g))status.textContent=fail(e);}
      }
      async function showAlbum(a){
        const g=reset();album=a;photos=[];setTabs(true);status.textContent='載入 '+a.title+'…';
        try{photos=await resolvePhotos(a.photoIds||[],g);if(!active(g))return;status.textContent='';paint();}
        catch(e){if(active(g))status.textContent=fail(e);}
      }
      function paint(){
        const g=gen;if(!active(g))return;
        content.replaceChildren();const visible=photos.filter(p=>safePhoto(p)&&!isHidden(p.id));const valid=new Set(visible.map(p=>p.id));
        selected=new Set([...selected].filter(id=>valid.has(id)));
        const summary=h('<p class="lf-note-status" aria-live="polite"></p>');
        const tools=h('<div class="lf-family-actions lf-album-tools"></div>'),grid=h('<div class="lf-album-months"></div>');
        content.append(summary,tools,grid);
        const download=button('下載 ZIP',async()=>{
          if(busy||!selected.size)return;
          busy=true;refresh();status.textContent='驗證照片並準備下載…';
          try{
            const latest=await resolvePhotos([...selected],g);if(!active(g))return;
            if(!latest.length){status.textContent='沒有可下載的照片。';return;}
            const Zip=await zipLibrary();if(!active(g))return;
            const zip=new Zip();
            for(const p of latest){const split=p.img.indexOf(','),type=p.img.slice(0,split).includes('png')?'png':p.img.slice(0,split).includes('webp')?'webp':'jpg';
              zip.file('LinFamily-'+millis(p)+'-'+p.id+'.'+type,p.img.slice(split+1),{base64:true});}
            const blob=await zip.generateAsync({type:'blob',compression:'STORE'});if(!active(g))return;
            const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='LinFamily-Photos.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
            status.textContent='已準備 '+latest.length+' 張照片'+(latest.length<selected.size?'（已收回、刪除或不可用的照片已略過）':'')+'。';
          }catch(e){if(active(g))status.textContent=fail(e);}
          finally{busy=false;if(active(g))refresh();}
        });
        const createAlbum=button('建立相簿',()=>{
          if(busy||!selected.size)return;
          const form=h('<form class="lf-note-editor"><label>家庭共用相簿名稱<input name="name" required maxlength="120"></label><div class="lf-family-actions"><button type="button" class="lfc-gbtn" data-cancel>取消</button><button type="submit" class="lfc-pbtn">建立</button></div></form>');
          tools.after(form);createAlbum.disabled=true;form.querySelector('[data-cancel]').onclick=()=>{form.remove();refresh()};
          form.onsubmit=async e=>{
            e.preventDefault();if(busy||!active(g))return;const title=form.elements.namedItem('name').value.trim();if(!title)return;
            busy=true;refresh();form.querySelector('[type=submit]').disabled=true;
            try{const a={owner:uid,title,photoIds:[...selected],createdAt:now(),updatedAt:now()};const ref=await albums().add(a);if(active(g)){busy=false;await showAlbum({...a,id:ref.id})}}
            catch(e){if(active(g)){status.textContent=fail(e);form.querySelector('[type=submit]').disabled=false;}}
            finally{busy=false;if(active(g))refresh();}
          };
        });
        const addToAlbum=button('加到相簿',async()=>{
          if(busy||!selected.size)return;busy=true;refresh();
          try{
            const snaps=await Promise.all(keys(uid).map(k=>albums().where('owner','==',k).get()));if(!active(g))return;const docs={docs:snaps.flatMap(x=>x.docs)};
            const form=h('<form class="lf-note-editor"><label>選擇自己建立的相簿<select required></select></label><div class="lf-family-actions"><button type="button" class="lfc-gbtn" data-cancel>取消</button><button type="submit" class="lfc-pbtn">加入</button></div></form>');
            const sel=form.querySelector('select');for(const d of docs.docs){const o=document.createElement('option');o.value=d.id;o.textContent=d.data().title;sel.append(o)}
            if(!sel.options.length){status.textContent='先建立一個自己的相簿。';return;}
            tools.after(form);form.querySelector('[data-cancel]').onclick=()=>form.remove();
            form.onsubmit=async e=>{
              e.preventDefault();if(busy||!active(g))return;busy=true;refresh();
              try{await db.runTransaction(async tx=>{const ref=albums().doc(sel.value),d=await tx.get(ref);if(!d.exists||!mine(d.data().owner,uid))throw Error('owner changed');const ids=combineIds(d.data().photoIds,[...selected]);if(ids.length>100)throw Error('album limit');tx.update(ref,{photoIds:ids,updatedAt:now()})});if(active(g)){form.remove();status.textContent='已加入相簿。';}}
              catch(e){if(active(g))status.textContent=e?.message==='album limit'?'每個相簿最多 100 張。':fail(e);}
              finally{busy=false;if(active(g))refresh();}
            };
          }catch(e){if(active(g))status.textContent=fail(e);}
          finally{busy=false;if(active(g))refresh();}
        });
        const remove=button('移出相簿',async()=>{
          if(busy||!selected.size||!album||!mine(album.owner,uid))return;busy=true;refresh();
          try{
            const a=album,ids=new Set(selected);let next;
            await db.runTransaction(async tx=>{const ref=albums().doc(a.id),d=await tx.get(ref);if(!d.exists||!mine(d.data().owner,uid))throw Error('owner changed');next=d.data().photoIds.filter(id=>!ids.has(id));tx.update(ref,{photoIds:next,updatedAt:now()})});
            if(active(g)){busy=false;await showAlbum({...a,photoIds:next});}
          }catch(e){if(active(g))status.textContent=fail(e);}
          finally{busy=false;if(active(g))refresh();}
        });
        const older=button('載入更早照片',async()=>{
          if(busy||album)return;busy=true;refresh();status.textContent='搜尋更早照片…';
          try{for(let n=0;n<3;n++){const r=await loadOlder();if(!active(g))return;if(r!=='loaded'||historyEnd())break;}
            photos=getPhotos().filter(safePhoto);status.textContent='';
          }catch(e){if(active(g))status.textContent=fail(e);}
          finally{busy=false;if(active(g))paint();}
        });
        const refresh=()=>{
          summary.textContent=(album?album.title+'｜':'')+visible.length+' 張照片；已選 '+selected.size+' 張（每批最多 30 張）'+(!album&&!historyEnd()?'｜還有更早歷史':'');
          for(const b of [download,createAlbum,addToAlbum,remove])b.disabled=busy||!selected.size;
          older.disabled=busy||historyEnd();
          grid.querySelectorAll('input[type=checkbox]').forEach(c=>c.disabled=busy);
        };
        tools.append(download);if(!album){tools.append(createAlbum,addToAlbum,older)}else{
          tools.append(button('返回相簿',()=>{if(!busy)showAlbums()}));
          if(mine(album.owner,uid)){
            tools.append(remove);
            let armed=false;const del=button('刪除相簿',async()=>{if(busy)return;if(!armed){armed=true;del.textContent='再次確認刪除相簿';return;}busy=true;refresh();try{await albums().doc(album.id).delete();if(active(g)){busy=false;await showAlbums()}}catch(e){if(active(g))status.textContent=fail(e)}finally{busy=false;if(active(g))refresh()}});
            tools.append(del);
            tools.append(button('重新命名',()=>{if(busy)return;const form=h('<form class="lf-note-editor"><label>相簿名稱<input required maxlength="120"></label><div class="lf-family-actions"><button type="button" class="lfc-gbtn" data-cancel>取消</button><button type="submit" class="lfc-pbtn">儲存</button></div></form>');form.querySelector('input').value=album.title;tools.after(form);form.querySelector('[data-cancel]').onclick=()=>form.remove();form.onsubmit=async e=>{e.preventDefault();if(busy)return;const title=form.querySelector('input').value.trim();if(!title)return;busy=true;refresh();try{await albums().doc(album.id).update({title,updatedAt:now()});if(active(g)){album.title=title;form.remove();refresh()}}catch(e){if(active(g))status.textContent=fail(e)}finally{busy=false;if(active(g))refresh()}}}));
          }
        }
        for(const [label,items] of groupPhotos(visible)){
          const section=h('<section><h4></h4><div class="lf-family-gallery"></div></section>');section.querySelector('h4').textContent=label;
          const gallery=section.querySelector('.lf-family-gallery');
          for(const p of items){
            const cell=h('<div class="lf-album-cell"><button type="button" aria-label="查看照片"><img alt="聊天照片" loading="lazy"></button><label><input type="checkbox" aria-label="選取照片"></label></div>');
            cell.querySelector('img').src=p.img;
            cell.querySelector('button').onclick=()=>{if(busy)return;feature.close();viewer(p.id,p,visible)};
            const check=cell.querySelector('input');check.checked=selected.has(p.id);
            check.onchange=()=>{if(check.checked&&selected.size>=30){check.checked=false;status.textContent='每批最多選 30 張。';return;}if(check.checked)selected.add(p.id);else selected.delete(p.id);refresh()};
            gallery.append(cell);
          }
          grid.append(section);
        }
        if(!visible.length)grid.textContent='沒有可顯示的照片。';
        refresh();
      }
      showAll();
    }
    return {open};
  }
  global.LFFamilyAlbum={create,groupPhotos,combineIds,safePhoto};
})(window);
