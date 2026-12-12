import {details} from './details.js?v=2';
import {icon} from './icons.js?v=2';
import {$} from './dashboard.js?v=2';

export function pages(ctx){
  const routes=['ledger','plan','profile','week','port','heart','energy'];
  const isPage=key=>routes.includes(key);
  const page=$('page');
  function draw(){
    const hash=location.hash.slice(1);
    const key=isPage(hash)?hash:'home';
    const tab=['port','heart','energy'].includes(key)?'ledger':key==='week'?'home':key;
    document.querySelectorAll('nav button').forEach(b=>{
      b.classList.toggle('selected',b.dataset.act===tab);
      if(b.dataset.act===tab)b.setAttribute('aria-current','page');
      else b.removeAttribute('aria-current');
    });
    page.hidden=key==='home';
    document.body.classList.toggle('subpage',!page.hidden);
    page.replaceChildren();
    document.title='Vital-X · LinFamily';
    if(page.hidden)return;
    const show=(title,body,buttons='')=>{
      document.title=title+' · Vital-X';
      page.innerHTML='<div class="pageTop"><button data-act="overview">'+icon('chevron-left')+'總覽</button><h1 tabindex="-1">'+title+'</h1></div>'+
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
