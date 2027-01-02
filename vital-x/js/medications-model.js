// Private medication records. Extracted fields are transcription only; no inferred dosage or indication.
export const MED_LIMIT=200;
const trim=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
const id=value=>typeof value==='string'&&/^[a-z0-9][a-z0-9-]{0,39}$/.test(value)?value:'';
export const medGroup=value=>value==='long'?'long':'temporary';
export const NOTE_MAX=200;
const fields=r=>({name:trim(r?.name,120),purpose:trim(r?.purpose,240),usage:trim(r?.usage,300)});
// Optional personal note, kept only when filled so older records stay byte-for-byte the same.
const withNote=(r,raw)=>{const note=trim(raw?.note,NOTE_MAX);return note?{...r,note}:r;};
export const medicationKey=r=>JSON.stringify([r.group,r.name.toLowerCase(),r.purpose.toLowerCase(),r.usage.toLowerCase()]);
export function cleanMedicationCandidates(raw){
  const seen=new Set();
  return (Array.isArray(raw)?raw:[]).slice(0,40).map(fields).filter(r=>r.name&&!seen.has(medicationKey({...r,group:''}))&&seen.add(medicationKey({...r,group:''})));
}
export function cleanMedications(raw){
  const seen=new Set();
  return (Array.isArray(raw)?raw:[]).slice(0,MED_LIMIT).map(r=>withNote({...fields(r),id:id(r?.id),group:medGroup(r?.group)},r)).filter(r=>r.id&&r.name&&!seen.has(r.id)&&seen.add(r.id));
}
// Clear only the temporary records explicitly selected at confirmation, protecting new writes on other devices.
export function clearTemporary(raw,ids){
  const selected=new Set(ids);
  return cleanMedications(raw).filter(r=>r.group!=='temporary'||!selected.has(r.id));
}
export function saveMedications(raw,records){
  const rows=cleanMedications(raw);
  // Preserve unrelated records, reject overflow before truncation, and skip exact duplicate additions.
  for(const input of records){
    const r=cleanMedications([input])[0];
    if(!r)throw Error('請填寫藥物名稱。');
    const at=rows.findIndex(x=>x.id===r.id);
    if(at>=0)rows[at]=r;
    else if(!rows.some(x=>medicationKey(x)===medicationKey(r))){
      if(rows.length>=MED_LIMIT)throw Error('用藥紀錄已達上限。');
      rows.push(r);
    }
  }
  return rows;
}
