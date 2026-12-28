(async()=>{
  'use strict';
  const S=SchoolSubjects,sub=S.subject(new URLSearchParams(location.search).get('subject')),root=document.getElementById('subjectApp');
  if(!S.isNew(sub)){location.replace('../');return;}
  const auth=await SchoolAuth.ready;if(!auth?.email)return;
  const info=sub==='science'?{title:'三年級自然',edition:'翰林版',icon:'science.svg',art:'🔬'}:{title:'三年級社會',edition:'康軒版',icon:'society.svg',art:'🏠'};
  document.getElementById('title').textContent=info.title;
  const exam=document.getElementById('subjectExam');exam.href='exam.html?subject='+sub;exam.hidden=false;
  SchoolCourseList.render(root,{
    icon:info.icon,title:info.title,subtitle:info.edition,
    importHref:'question-import.html?subject='+sub,
    note:'三下校方考試進度尚未確認，請依實際範圍選擇單元。',
    sections:['a','b'].map(term=>{
      const units=S.catalog[sub][term]||[];
      return {term:term==='a'?'上學期':'下學期',meta:units.length+' 個單元',courses:units.map(([id,label])=>({
        name:label,art:info.art,
        href:S.ready.includes(id)?'exam.html?subject='+sub+'&lesson='+encodeURIComponent(id)+'&mode=mixed':null,
        desc:S.ready.includes(id)?'單元練習':'題庫研究中'
      }))};
    }).concat({term:'全年・加強練習',empty:'目前尚無全年專屬挑戰，可使用模擬考進行複習。'})
  });
})().catch(e=>{document.getElementById('subjectApp').textContent='科目載入失敗，請重新整理。';console.error(e);});
