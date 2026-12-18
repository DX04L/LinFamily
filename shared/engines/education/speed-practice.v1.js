/* EDU-ENGINE-001 / Speed Practice v1.2.0. Pure model; host owns identity, storage and UI.
 * v1.2.0: math modes (multiply/divide/mixed) no longer end on wrong or timeout. A missed question
 * returns after three more answered questions; `cum` counts all correct answers, `count` is the
 * consecutive streak (reset by a miss). punctuation keeps the v1.1.0 behaviour. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.EduSpeedPractice=api;})(typeof globalThis!=="undefined"?globalThis:this,function speedEngine() {
  'use strict';
  const VERSION='1.2.0';
  const target={punctuation:20,multiply:50,divide:50,mixed:100};
  const RETRY_AFTER=3;
  function seconds(a,b,division=false){
    const easy=a===1||b===1||a===10||b===10;
    const base=easy?4:(a===2||b===2||a===5||b===5)?5:Math.max(a,b)<=5?6:Math.min(a,b)>=6?8:7;
    return base+(division?1:0);
  }
  function facts(mode){
    if(mode==='mixed')return [...facts('multiply'),...facts('divide')];
    if(!['multiply','divide'].includes(mode))throw Error('Invalid mode');
    const items=[];
    for(let a=1;a<=10;a++)for(let b=1;b<=10;b++){
      const div=mode==='divide';
      items.push({id:mode+'-'+a+'-'+b,skill:mode+'-'+Math.min(a,b)+'-'+Math.max(a,b),prompt:div?`${a*b} ÷ ${a} = ?`:`${a} × ${b} = ?`,answer:String(div?b:a*b),limit:seconds(a,b,div)});
    }
    return items;
  }
  function fresh(){return {seq:0,stats:{},best:null,bestTargetMs:null,best60:0};}
  function pick(items,state,last,rng=Math.random){
    if(!items.length)throw Error('Empty bank');
    const other=items.filter(q=>q.id!==last);
    const list=other.length?other:items;
    const due=list.filter(q=>!(state.stats[q.id]?.next>state.seq));
    const pool=due.length?due:list;
    const weight=q=>{const s=state.stats[q.id];return !s?5:Math.max(.4,2/(1+(s.streak||0)) + 7*(s.w||0)/Math.max(1,(s.r||0)+(s.w||0)) + Math.min(4,Math.max(0,state.seq-(s.next||0))*.15));};
    let n=rng()*pool.reduce((sum,q)=>sum+weight(q),0);
    for(const q of pool){n-=weight(q);if(n<0)return q;}
    return pool[pool.length-1];
  }
  function record(state,q,ok,timeout=false){
    state.seq++;
    const s=state.stats[q.id]||(state.stats[q.id]={r:0,w:0,streak:0,timeouts:0,next:0});
    if(ok){s.r++;s.streak++;s.next=state.seq+Math.min(24,2+s.streak*3);}
    else{s.w++;s.streak=0;s.next=state.seq+2;if(timeout)s.timeouts++;}
    return s;
  }
  function better(a,b){return !b||a.count>b.count||(a.count===b.count&&a.ms<b.ms);}
  function finish(state,count,ms,count60){
    const score={count,ms:Math.max(0,Math.round(ms))};
    if(better(score,state.best))state.best=score;
    state.best60=Math.max(state.best60||0,count60||0);
    return score;
  }
  function create(mode,items,state=fresh(),now=()=>Date.now(),rng=Math.random){
    if(!target[mode])throw Error('Invalid mode');
    const adaptive=mode!=='punctuation';
    let q=null,last=null,start=0,questionStart=0,count=0,cum=0,asked=0,retry=[],lastResult=null,count60=0,done=true,reason='',targetMs=null,finalMs=0;
    function next(){
      // Missed questions come back once RETRY_AFTER other questions have been answered.
      if(adaptive){const k=retry.findIndex(r=>r.due<=asked);if(k>=0){q=retry.splice(k,1)[0].q;last=q.id;questionStart=now();return;}}
      // In mixed mode, each pair contains one multiplication and one division;
      // first operation is adaptive/random, second is the opposite. Thus 100 = 50 + 50.
      // Questions waiting in the retry queue are not drawn at random, so they return on schedule.
      const waiting=new Set(retry.map(r=>r.q.id));const base=adaptive&&items.some(i=>!waiting.has(i.id))?items.filter(i=>!waiting.has(i.id)):items;
      const pool=mode==='mixed'&&asked%2===1&&q?base.filter(item=>item.id.startsWith(q.id.startsWith('multiply-')?'divide-':'multiply-')):base;
      q=pick(pool,state,last,rng);last=q.id;questionStart=now();
    }
    function snapshot(){const t=now();return {mode,q,count,cum,lastResult,count60,done,reason,target:target[mode],targetMs,elapsed:done?finalMs:Math.max(0,t-start),remaining:q&&q.limit?Math.max(0,q.limit*1000-(t-questionStart)):null};}
    function stop(why,t){done=true;reason=why;finalMs=Math.max(0,t-start);finish(state,count,finalMs,count60);return snapshot();}
    function answer(value){
      if(done)return snapshot();
      const t=now(),expired=!!q.limit&&t-questionStart>=q.limit*1000;
      const ok=!expired&&String(value).trim()===q.answer;
      record(state,q,ok,expired);
      if(adaptive){
        asked++;lastResult={ok,expired,answer:q.answer};
        if(ok){
          cum++;count++;
          if(count===target[mode]){targetMs=t-start;if(state.bestTargetMs===null||state.bestTargetMs===undefined||targetMs<state.bestTargetMs)state.bestTargetMs=targetMs;}
          if(count>=target[mode])return stop('goal',t);
        }else{count=0;retry.push({q,due:asked+RETRY_AFTER});}
        next();return snapshot();
      }
      if(!ok)return stop(expired?'timeout':'wrong',expired?questionStart+q.limit*1000:t);
      count++;if(t-start<=60000)count60++;
      if(count===target[mode]){targetMs=t-start;if(state.bestTargetMs===null||state.bestTargetMs===undefined||targetMs<state.bestTargetMs)state.bestTargetMs=targetMs;}
      if(mode!=='punctuation'&&count>=target[mode])return stop('goal',t);
      next();return snapshot();
    }
    return {start(){count=0;cum=0;asked=0;retry=[];lastResult=null;count60=0;targetMs=null;reason='';done=false;start=now();finalMs=0;next();return snapshot();},answer,tick(){if(!done&&q.limit&&now()-questionStart>=q.limit*1000)return answer('');return snapshot();},snapshot,quit(){return done?snapshot():stop('quit',now());},state};
  }
  return {VERSION,target,seconds,facts,fresh,pick,record,better,finish,create};
});
