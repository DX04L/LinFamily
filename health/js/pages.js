import {details} from './details.js?v=5';
import {$,pageTop} from './dashboard.js?v=5';

export function pages(ctx){
  const routes=['ledger','plan','bp','checkup','visits','weight','devices','profile','week','port','heart','energy'];
  const isPage=key=>routes.includes(key);
  const page=$('page');
  function draw(){
    const hash=location.hash.slice(1);
    const key=isPage(hash)?hash:'home';
    const tab=['port','heart','energy'].includes(key)?'ledger':['week','profile','weight','devices','bp'].includes(key)?'home':key==='visits'?'checkup':key;
    document.querySelectorAll('#vx-menu [data-act]').forEach(b=>{
      if(b.dataset.act===key)b.setAttribute('aria-current','page');
      else b.removeAttribute('aria-current');
    });
    document.querySelectorAll('nav button').forEach(b=>{
      b.classList.toggle('selected',b.dataset.act===tab);
      if(b.dataset.act===tab)b.setAttribute('aria-current','page');
      else b.removeAttribute('aria-current');
    });
    page.hidden=key==='home';
    const wide=['ledger','plan','bp','checkup','visits','weight','devices'].includes(key);
    page.classList.toggle('wide',wide);
    if(!['ledger','plan'].includes(key))ctx.workspace.leave();
    if(!['bp','checkup'].includes(key))ctx.clinic.leave();
    if(key!=='visits')ctx.visits.leave();
    if(key!=='weight')ctx.weight.leave();
    if(key!=='devices')ctx.devices.leave();
    document.body.classList.toggle('subpage',!page.hidden);
    if(!wide)page.replaceChildren();
    document.title='Vital-X · LinFamily';
    if(page.hidden)return;
    if(key==='ledger'||key==='plan')return ctx.workspace.draw(key);
    if(key==='bp'||key==='checkup')return ctx.clinic.draw(key);
    if(key==='visits')return ctx.visits.draw();
    if(key==='weight')return ctx.weight.draw();
    if(key==='devices')return ctx.devices.draw();
    const show=(title,body,buttons='')=>{
      document.title=title+' · Vital-X';
      page.innerHTML=pageTop(title)+
        '<div class="flow">'+body+'</div>'+(buttons?'<div class="foot">'+buttons+'</div>':'');
    };
    details({...ctx,show},key);
  }
  function enter(){
    ctx.close();draw();window.scrollTo(0,0);
    page.querySelector('h1')?.focus({preventScroll:true});
  }
  function go(key){
    const next=key==='home'?'':'#'+key;
    if(location.hash!==next)history.pushState(null,'',location.pathname+location.search+next);
    enter();
  }
  window.addEventListener('popstate',enter);
  window.addEventListener('hashchange',enter);
  page.addEventListener('click',e=>{if(e.target.closest('[data-act="overview"]'))go('home');});
  return {go,isPage,draw};
}
