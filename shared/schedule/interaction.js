'use strict';
const filters = [...document.querySelectorAll('#filters button')];
const days = [...document.querySelectorAll('.day')];
const summary = document.getElementById('summary');
const hasCommon = days.some(day => day.querySelector('.event[data-common]'));
function select(button) {
 const all = button.hasAttribute('data-all');
 let count = 0;
 for (const day of days) {
  let assigned = 0;
  for (const row of day.querySelectorAll('.event')) {
   const match = all || row.dataset.person === button.dataset.person;
   row.hidden = !match && !row.hasAttribute('data-common');
   if (match) assigned++;
  }
  count += assigned;
  day.querySelector('.empty').hidden = assigned > 0;
 }
 for (const filter of filters) filter.setAttribute('aria-pressed', String(filter === button));
 summary.textContent = button.textContent + ' · ' + count + ' 項安排' + (!all && hasCommon ? '（另列共同待確認事項）' : '');
}
for (const button of filters) button.addEventListener('click', () => select(button));
document.getElementById('print').addEventListener('click', () => window.print());
