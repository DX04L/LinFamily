// Private visit records and report-extraction candidates. Taiwan local time.
const trim = (v,n=100) => typeof v==='string' ? v.trim().slice(0,n) : '';
export function visitDate(v) {
  if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return '';
  const d=new Date(v+'T00:00:00Z');
  return Number.isFinite(+d)&&d.toISOString().slice(0,10)===v&&v>='1900-01-01'?v:'';
}
export const visitTime = v => typeof v==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v)?v:'';
const id = v => typeof v==='string'&&/^[a-z0-9][a-z0-9-]{0,39}$/.test(v)?v:'';
const fields = r => ({date:visitDate(r?.date),time:visitTime(r?.time),item:trim(r?.item),clinic:trim(r?.clinic,60)});
export const visitKey = r => JSON.stringify([r.date,r.time,r.item.trim().toLowerCase(),r.clinic.trim().toLowerCase()]);
export function cleanVisitCandidates(raw) {
  const seen=new Set();
  return (Array.isArray(raw)?raw:[]).slice(0,20).map(fields).filter(r=>r.item&&!seen.has(visitKey(r))&&seen.add(visitKey(r)));
}
export function cleanVisits(raw) {
  const seen=new Set();
  return (Array.isArray(raw)?raw:[]).slice(0,500).map(r=>({...fields(r),id:id(r?.id),source:id(r?.source),done:r?.done===true})).filter(r=>r.id&&r.item&&!seen.has(r.id)&&seen.add(r.id));
}
export function addVisitCandidates(existing,candidates,source,makeId) {
  const list=cleanVisits(existing),known=new Set(list.map(visitKey));
  for(const c of cleanVisitCandidates(candidates))if(!known.has(visitKey(c))&&list.length<500){list.push({...c,id:makeId(),source,done:false});known.add(visitKey(c));}
  return list;
}
export const sortedVisits = list => [...list].sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||(a.time||'99').localeCompare(b.time||'99'));
export const taipeiDay = (now=Date.now()) => new Date(now+8*3600000).toISOString().slice(0,10);
export const shiftDay=(date,n)=>new Date(Date.parse(date+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
export const dueVisits=(list,day=taipeiDay())=>sortedVisits(cleanVisits(list).filter(v=>!v.done&&(v.date===day||v.date===shiftDay(day,1))));
export function reminderTimes(v){
  if(!visitDate(v.date))return [];
  const at=visitTime(v.time)?Date.parse(v.date+'T'+v.time+':00+08:00'):null;
  const midnight=Date.parse(v.date+'T00:00:00+08:00');
  return [Date.parse(shiftDay(v.date,-1)+'T09:00:00+08:00'),at===null?midnight+8*3600000:Math.max(midnight,Math.min(midnight+8*3600000,at-3600000))];
}
const icsDate=n=>new Date(n).toISOString().replace(/[-:]|\.\d{3}/g,'');
const icsText=s=>String(s).replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
// Fold by UTF-8 octets, never split a codepoint.
function fold(line){let result='',count=0;for(const ch of line){const n=new TextEncoder().encode(ch).length;if(count+n>75){result+='\r\n ';count=1;}result+=ch;count+=n;}return result;}
export function visitCalendar(v,now=Date.now()){
  if(!visitDate(v.date)||!visitTime(v.time)||!id(v.id)||v.done)return '';
  const start=Date.parse(v.date+'T'+v.time+':00+08:00');
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Vital-X//Visit//ZH-TW','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+v.id+'@vital-x','DTSTAMP:'+icsDate(now),'DTSTART:'+icsDate(start),'DTEND:'+icsDate(start+30*60000),'SUMMARY:'+icsText(v.item),'LOCATION:'+icsText(v.clinic),'CLASS:PRIVATE',...reminderTimes(v).flatMap(t=>['BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:看診／回診提醒','TRIGGER;VALUE=DATE-TIME:'+icsDate(t),'END:VALARM']),'END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n');
}
