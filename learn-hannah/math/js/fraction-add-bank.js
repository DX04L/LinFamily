function fractionBank(level){
 const R=(a,b)=>a+Math.floor(Math.random()*(b-a+1)),F=(n,d)=>n===d?'1':n+'/'+d,B=[];
 const add=(key,skill,fn)=>B.push({key:'3b-'+key+'-'+level,topic:key,skill,level,build:fn});
 const ch=(q,yes,no,ex,skill)=>({type:'choice',q,opts:[yes,...new Set(no.filter(x=>x!==yes))],a:0,ex,hint1:'分母相同時，分母不變，分子加減。',hint2:ex,diagnose:()=>ex,parentPatternId:'3b-u1-'+skill});
 add('whole','whole',()=>{let d=R(3,20);return ch('1 和哪個分數一樣大？（整體平分成 '+d+' 份）',d+'/'+d,[1+'/'+d,(d-1)+'/'+d,d+'/'+(d+1)],'全部 '+d+' 等份就是 1。','whole')});
 add('add','add',()=>{let d=R(5,20),a=R(1,d-2),b=R(1,d-a);return ch(a+'/'+d+' ＋ '+b+'/'+d+' ＝？',F(a+b,d),[F(a+b,d*2),F(a,d),F(a+b-1,d)],'分子相加，分母不變。','add')});
 add('subtract','subtract',()=>{let d=R(5,20),a=R(2,d-1),b=R(1,a-1);return ch(a+'/'+d+' － '+b+'/'+d+' ＝？',F(a-b,d),[F(a-b,d*2),F(a,d),F(a-b+1,d)],'分子相減，分母不變。','subtract')});
 add('remain','subtract',()=>{let d=R(4,20),a=R(1,d-1);return ch('1 － '+a+'/'+d+' ＝？',F(d-a,d),[F(a,d),F(d-a,d+1),F(d-a+1,d)],'1＝'+d+'/'+d+'，再減去 '+a+'/'+d+'。','subtract')});
 add('story','apply',()=>{let d=R(6,20),a=R(1,d-2),b=R(1,d-a);return ch('一張貼紙卡分成 '+d+' 格，上午貼了 '+a+' 格，下午又貼 '+b+' 格，共貼了幾張卡的份量？',F(a+b,d),[F(a,d),F(b,d),F(a+b,d*2)],'先將格數換成同分母分數，再相加。','apply')});
 add('story-sub','apply',()=>{let d=R(5,20),a=R(2,d-1),b=R(1,a-1);return ch('有 '+a+'/'+d+' 公升果汁，倒出 '+b+'/'+d+' 公升，還有多少公升？',F(a-b,d),[F(a,d),F(a-b,d*2),F(a-b+1,d)],'剩下的量用減法，分母不變。','apply')});
 add('count-to-fraction','apply',()=>{let d=R(8,16),a=R(1,d-3),b=R(1,d-a-1);return ch('一盒有 '+d+' 個點心，妹妹吃了 '+a+'/'+d+' 盒，哥哥比妹妹多吃 '+b+' 個，哥哥吃了幾盒？',F(a+b,d),[F(a,d),F(b,d),F(a+b-1,d)],'每個是 '+1+'/'+d+' 盒，先把多吃的個數換成分數，再相加。','apply');});
 return B;
}
window.FractionAddBank=fractionBank;
if(location.pathname.includes('/fraction-add/'))window.MATH_LESSON={id:31,slug:'fraction-add',term:'3 下',storeKey:'linfamily_learn_math_3b_u1_v1',name:'一、分數的加減',desc:['和 1 一樣大的分數','同分母分數加減','生活應用與整體推理'],skills:{whole:'和 1 一樣大',add:'同分母加法',subtract:'同分母減法',apply:'生活應用'},concept:[['和 1 一樣大的分數','把整體平分成 8 份，8/8 就是 1。'],['同分母加法','2/7＋3/7＝5/7，分母不變。'],['同分母減法','6/8－2/8＝4/8，分母不變。'],['從 1 減去分數','1－3/9＝9/9－3/9＝6/9。'],['易錯提醒','先確認整體及單位相同，不可以直接加減分母。']],bank:fractionBank};