import {weightDay} from './measurements.js?v=1';
// All dates are Taipei calendar days. Quantities refer to the meal that was confirmed.
export const today = () => new Date(Date.now() + 8*3600000).toISOString().slice(0,10);
export const offset = (day, delta) => new Date(Date.parse(day)+delta*86400000).toISOString().slice(0,10);
export const number = n => Math.round(n*10)/10;
export const fmt = n => n == null ? '—' : number(n).toLocaleString('en-US');
export const ratio = (n,max) => max ? Math.max(0,Math.min(n/max,1)) : 0;
export const percent = (n,max) => Math.round(ratio(n,max)*100)+'%';
export const port = {
  soy:['大豆蛋白','無糖豆漿、毛豆、豆腐等植物蛋白來源。'],
  fiber:['黏性纖維','燕麥、大麥等提供黏性水溶性膳食纖維。'],
  nuts:['原味堅果','可選一小把無調味核桃或杏仁果。有堅果過敏請避開。'],
  sterol:['植物固醇','僅計入明確標示添加植物固醇的食品。一般食用油或魚不自動計入。']
};
export const fields = {
  weight:['體重','kg',20,450], target:['目標體重','kg',20,450], height:['身高','cm',70,260],
  waist:['腰圍','cm',30,300],age:['年齡','歲',18,120], sex:['性別',''],
  ldl:['LDL','mg/dL',0,1000],hdl:['HDL','mg/dL',0,500],tg:['三酸甘油脂','mg/dL',0,10000],
  tc:['總膽固醇','mg/dL',0,2000],fast:['空腹血糖','mg/dL',1,2000],post:['餐後兩小時血糖','mg/dL',1,2000],
  a1c:['HbA1c','%',1,40],kcal:['熱量','kcal',1200,6000],fat:['飽和脂肪','g',1,150],
  sugar:['添加糖','g',1,250],carbs:['碳水','g',10,900]
};
export const refs = ['kcal','fat','sugar','carbs'];
export const labs = ['ldl','hdl','tg','tc','fast','post','a1c'];
// Spoken numbers such as 八十九點三. A single character stays a word, as in 一早 or 兩小時.
const spoken=text=>text.replace(/[零一二兩三四五六七八九十百]+(?:點[零一二三四五六七八九]+)?/g,run=>{
  if(run.length<2)return run;
  const digit=c=>'零一二三四五六七八九'.indexOf(c==='兩'?'二':c),[whole,part='']=run.split('點');
  let total=0,last=0,unit=0;
  if(!/[十百]/.test(whole))total=Number([...whole].map(digit).join(''));
  else {
    for(const c of whole){
      if(c==='百'||c==='十'){unit=c==='百'?100:10;total+=(last||1)*unit;last=0;}
      else {last=digit(c);if(!last)unit=0;}
    }
    total+=last*(unit===100?10:1); // 一百七 means 170, 一百零七 means 107
  }
  return total+(part&&'.'+[...part].map(digit).join(''));
});
const link='(?:\\s|:|=|,|的|是|為|成|改|調|設|定|訂|記|到|在|降|減|瘦|想|要|希望|變|大概|大約|約|差不多|今天|今早|早上|晚上|剛剛|剛才|現在|目前|量|測|有|了)*';
export function parseProfile(message) {
  const text=spoken(message.normalize('NFKC').replace(/飯後\s*[2兩]\s*(?:個)?小時(?:血糖)?|餐後\s*[2兩]\s*(?:個)?小時(?:血糖)?/g,'餐後血糖')).replace(/公斤/g,'kg').replace(/公分/g,'cm').replace(/大卡/g,'kcal')
    .replace(/體重的?目標|目標體重|(?:想|要|希望)(?:要)?(?:減|瘦|降)(?:重)?到/g,'目標').replace(/目標/g,'目標體重').replace(/餐後血糖/g,'餐後兩小時血糖')
    .replace(/糖化血色素/g,'HbA1c').replace(/碳水化合物/g,'碳水').replace(/克/g,'g');
  const patch={};
  let rest=text;
  for (const key of Object.keys(fields).sort((a,b)=>fields[b][0].length-fields[a][0].length)) {
    const [title,unit,low,high]=fields[key];
    const pattern=new RegExp(title+link+(key==='sex'?'(男|女|其他)性?':'(\\d+(?:\\.\\d+)?)\\s*(?:'+unit+')?'),'i');
    const match=rest.match(pattern);
    if (!match) continue;
    const value=key==='sex'?match[1]:Number(match[1]);
    if (value<low||value>high||(key==='age'&&!Number.isInteger(value))) return {error:title+'超出本試作支援範圍，請核對數字與單位。本版僅供成人使用。'};
    patch[key]=value;
    rest=rest.replace(pattern,' ');
  }
  // A lone number is a weight only when it says kg. Otherwise ask which field it belongs to.
  const lone=!Object.keys(patch).length&&rest.replace(/^我/,'').match(new RegExp('^'+link+'(\\d+(?:\\.\\d+)?)\\s*(kg)?[。.!]?$'));
  if(lone&&!lone[2])return {error:`${lone[1]} 是哪一項的數字？`,choices:['體重','目標體重','身高'].map(k=>k+' '+lone[1])};
  if(lone&&lone[1]>=fields.weight[2]&&lone[1]<=fields.weight[3])return {patch:{weight:Number(lone[1])}};
  if(!Object.keys(patch).length)return {error:'我沒有找到可以記錄的數字。請說出項目和數字，例如「體重 86.2，目標 80」。'};
  // Filler words are harmless because the user confirms the values. Leftover numbers, other units and unmatched fields are not.
  const missed=Object.values(fields).some(([title])=>rest.includes(title));
  if(missed||/[\da-z%]|台斤|斤|磅|毫|吋|英尺|不是|不要|別/i.test(rest))return {error:'有些內容我看不懂，所以先不記。請一項一項說，例如「體重 86.2，目標 80」。血脂、血糖請用 mg/dL。'};
  return {patch};
}
export const pauseForReading = (values={}) => [values.fast,values.post].some(x=>Number.isFinite(x)&&(x<70||x>=300));
export const activityPaused = (data,date) => pauseForReading(data.days[date]?.values)||Boolean(date===today()&&data.coach.paused);
export function caution(patch) {
  if(pauseForReading(patch)) return '血糖讀值可能需要立即處理。請確認單位、依個人照護計畫處理並立即聯絡醫療人員。若意識改變、呼吸困難或無法吞嚥，請打 119，暫停運動。';
  return labs.some(k=>k in patch)?'請與醫療人員核對檢驗值。任何慢性處方箋藥物的調整或停用，請務必諮詢您的主治醫師。':'';
}
export function totals(day={}) {
  const meals=day.meals||[], plan=day.plan||[];
  const sum=key=> number(meals.reduce((s,m)=>s+(m[key]??(key==='sugar'?m.sugarKnown:0)??0),0));
  const tags=new Set(meals.flatMap(m=>m.tags||[]));
  return {kcal:sum('kcal'),fat:sum('fat'),sugar:sum('sugar'),carbs:sum('carbs'),
    unknown:meals.some(m=>m.sugar==null),tags,done:plan.filter(p=>p.done).length,count:plan.length};
}
export function history(data,date) {
  const profile={},when={};
  let start;
  for (const d of Object.keys(data.days).sort()) {
    if(d>date) break;
    const values={...data.days[d].values};
    const value=weightDay(data.days[d], data.measurements).value;
    if(value===null) delete values.weight; else values.weight=value;
    if(values.weight && !start) start=values.weight;
    for (const k of Object.keys(values)) {profile[k]=values[k];when[k]=d;}
  }
  const {weight,target}=profile;
  const progress=!start||!target?0:(start===target?Number(weight===target):ratio(weight-start,target-start));
  return {profile,when,progress,start};
}
export const blank=()=>({days:{},coach:{}});
export function demo(date) {
  const data=blank();
  data.coach={activity:"push",equipment:"none",baseline:12,minutes:15,cleared:true};
  const examples=[
    ['燕麥無糖豆漿、蛋餅',450,3.5,0,58,['soy','fiber'],'08:10'],
    ['烤雞腿便當、燙青菜',670,4.5,4,88,[],'12:30'],
    ['微糖鮮奶茶',160,2,8,24,[],'15:20']
  ];
  const delta=[0,2,4,9,3,8,6];
  for(let i=6;i>=0;i--){
    const plan=[{id:'walk',name:'餐後散步',detail:'15 分鐘',done:true},{id:'push',name:'伏地挺身',detail:'10 下 × 3 組',done:i%2===1}];
    if (i%2) plan.pop();
    const meals=examples.map(([name,kcal,fat,sugar,carbs,tags,time],j)=>({
      name,kcal:kcal+(j===1?delta[i]*22:0),fat,sugar,carbs,tags,time,source:'示範資料',items:[name],id:'eg'+j
    }));
    data.days[offset(date,-i)]={meals,plan,values:{weight:[86.2,86.6,86.5,87,87.3,87.6,88][i]}};
  }
  data.days[offset(date,-28)]={values:{weight:90,target:80,height:175,kcal:2000,fat:15,sugar:25,carbs:250}};
  return data;
}
