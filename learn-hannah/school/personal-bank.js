(function(root){'use strict';const catalog={"chinese":{"a":[["l01","第1課"],["l02","第2課"],["l03","第3課"],["l04","第4課"],["l05","第5課"],["l06","第6課"],["l07","第7課"],["l08","魔髮哥哥"],["l09","穿白袍的醫生伯伯"],["l10","第10課"],["l11","石虎的告白"],["l12","昆蟲的保命妙招"]],"b":[["b-l01","第1課 最美的模樣"],["b-l02","第2課 玩玩具"],["b-l03","第3課 愛玉的變身術"],["b-l04","第4課 楊修猜字"],["b-l05","第5課 唱反調"],["b-l06","第6課 一飛沖天"],["b-l07","第7課 井仔腳鹽田"],["b-l08","第8課 和魚一起游泳"],["b-l09","第9課 三峽老街樂藍染"],["b-l10","第10課 地球的眼淚"],["b-l11","第11課 枯木是大飯店"],["b-l12","第12課 騎樓"]]},"math":{"a":[["a-u1","第1單元"],["a-u2","第2單元"],["a-u3","第3單元"],["a-u4","第4單元"],["angle","五、角"],["area","六、面積"],["division","七、除法"],["capacity","八、公升和毫升"],["fraction","九、分數"]],"b":[["fraction-add","一、分數的加減"],["b-division","二、除法"],["b-pattern","三、尋找規律"],["b-weight","四、公斤和公克"],["b-decimal","五、小數"],["b-circle","六、圓"],["b-multiply-divide","七、乘法與除法"],["b-time","八、時間"],["b-statistics","九、統計表"]]}};
function validate(q,catalog){
 const trim=(s,n)=>typeof s==="string"?s.trim().slice(0,n):"";
 if(!q||!catalog[q.subject]?.[q.term]?.some(x=>x[0]===q.lesson))return null;
 const question=trim(q.q,1500),opts=Array.isArray(q.opts)?q.opts.map(x=>trim(x,350)):[];
 if(!question||opts.length<2||opts.length>6||opts.some(x=>!x)||new Set(opts).size!==opts.length||!Number.isInteger(q.a)||q.a<0||q.a>=opts.length)return null;
 const ex=trim(q.ex,1000);if(!ex)return null;
 return {subject:q.subject,term:q.term,lesson:q.lesson,q:question,opts,a:q.a,ex,skill:trim(q.skill,80),level:[1,2,3].includes(q.level)?q.level:2,reportedWrong:q.reportedWrong===true,sourceDate:/^\d{4}-\d{2}-\d{2}$/.test(q.sourceDate||"")?q.sourceDate:"",source:"family-import"};
}
const valid=q=>validate(q,catalog);
const key=email=>'linfamily_school_personal_v1_'+email;
function local(email){try{return JSON.parse(localStorage.getItem(key(email))||'[]').filter(x=>x&&typeof x.id==='string'&&valid(x));}catch(e){return [];}}
function persist(email,list){localStorage.setItem(key(email),JSON.stringify(list));}
function ref(auth){return SchoolAuth.db.collection('school_personal_questions').doc(auth.email).collection('items');}
async function load(auth){let list=local(auth.email),cloud=true;try{const snap=await ref(auth).limit(500).get();let map=new Map(list.map(q=>[q.id,q]));snap.forEach(d=>{let q=d.data();if(valid(q))map.set(d.id,{...q,id:d.id});});list=[...map.values()].filter(q=>!q.deleted); }catch(e){cloud=false;}return {items:list,cloud};}
async function save(auth,q){const item=valid(q);if(!item)throw Error('題目、選項、答案或解析不完整');if(firebase.auth().currentUser?.email?.toLowerCase()!==auth.email)throw Error('登入帳號已變更');const list=local(auth.email);if(list.length>=500)throw Error('本機題庫已達500題上限');if(list.some(x=>x.subject===item.subject&&x.lesson===item.lesson&&x.q===item.q))throw Error('本機已有相同題目');const id=crypto.randomUUID(),record={...item,id,createdAt:Date.now()};persist(auth.email,[...list,record]);let cloud=true;try{await ref(auth).doc(id).set(record);}catch(e){cloud=false;}return {record,cloud};}
async function remove(auth,id){if(firebase.auth().currentUser?.email?.toLowerCase()!==auth.email)throw Error('登入帳號已變更');await ref(auth).doc(id).delete();persist(auth.email,local(auth.email).filter(x=>x.id!==id));}
root.PersonalBank={catalog,valid,load,save,remove};if(typeof module==='object'&&module.exports)module.exports={catalog,valid};})(typeof window==='undefined'?globalThis:window);