import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCozyAuth,createFirebaseVerifier,LF,COZY} from '../functions/_lib/cozy-auth.mjs';

const env={COZY_AUTH_ENABLED:'true',COZY_AUTH_KEY:Buffer.alloc(32,3).toString('base64url')};
const verifier=Buffer.alloc(32,5).toString('base64url');
const challenge=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))).toString('base64url');
const entry=Buffer.alloc(32,8).toString('base64url');
const source=readFileSync(new URL('../functions/_lib/cozy-auth.mjs',import.meta.url),'utf8');
const owners=[...source.match(/superusers:lf\*\/\[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
const emails={a:owners[0],b:owners[1],c:owners[2]};
function harness(){
  const sessions=new Map(), entries=new Map(), logins=[];
  const unauthorized=()=>{throw Object.assign(new Error(),{status:401,code:'invalid'})};
  const verify=async token=>({uid:token,email:emails[token]||token+'@example.test',name:'N '+token,exp:Math.floor(Date.now()/1000)+3600});
  const store={recordLogin:async(_t,u)=>{if(u.uid==='blocked')throw Object.assign(new Error(),{status:403,code:'not_authorized'});logins.push(u)},consume:async(_t,id,uid)=>{if(sessions.has(id))unauthorized();sessions.set(id,uid)},current:async(_t,id,uid)=>{if(sessions.get(id)!==uid)unauthorized()},revoke:async(_t,id)=>sessions.delete(id),
    entryCurrent:async(_t,uid,e,issued)=>{if(e&&entries.get(uid+e)>=issued)unauthorized()},revokeEntry:async(_t,uid,e)=>entries.set(uid+e,Date.now())};
  const handle=createCozyAuth({verify,store});
  const call=async(origin,body,config=env)=>{const r=await handle(new Request(LF+'/api/cozy/auth',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)}),config);return {status:r.status,...await r.json()}};
  const issue=(token='a',e=entry)=>call(LF,{op:'issue',token,challenge,entry:e});
  const redeem=code=>call(COZY,{op:'redeem',code,verifier});
  return {call,issue,redeem,logins};
}

test('all three verified identities share the canonical owner, without exposing Firebase tokens',async()=>{
  const h=harness();
  for(const uid of ['a','b','c']){
    const {code}=await h.issue(uid);
    const s=await h.redeem(code);
    assert.equal(s.status,200);
    assert.equal(s.person,'person:owner');
    assert.equal('token' in s,false);
    assert.equal((await h.call(COZY,{op:'session',session:s.session})).person,'person:owner');
  }
});
test('any other Google account signs in as its own person and is recorded',async()=>{
  const h=harness();
  const s=await h.redeem((await h.issue('visitor')).code);
  assert.equal(s.status,200);
  assert.equal(s.person,'uid:visitor');
  assert.deepEqual(h.logins.map(u=>[u.uid,u.email,u.name]),[['visitor','visitor@example.test','N visitor']]);
});
test('deny blocked accounts, wrong origin, disabled server and invalid verifier',async()=>{
  const h=harness();
  assert.equal((await h.issue('blocked')).status,403);
  assert.equal((await h.call('https://other.test',{op:'issue'})).status,403);
  assert.equal((await h.call(LF,{op:'issue'},{})).status,503);
  const {code}=await h.issue();
  assert.equal((await h.call(COZY,{op:'redeem',code,verifier:entry})).status,401);
  assert.equal((await h.call(COZY,{op:'redeem',code:code+'bad',verifier})).status,401);
  assert.equal((await h.redeem(code)).status,200);
});
test('consume grant once, not reusable as a session; logout revokes session',async()=>{
  const h=harness(),{code}=await h.issue();
  const s=await h.redeem(code);
  assert.equal((await h.redeem(code)).status,401);
  assert.equal((await h.call(COZY,{op:'session',session:code})).status,401);
  assert.equal((await h.call(COZY,{op:'logout',session:s.session})).status,200);
  assert.equal((await h.call(COZY,{op:'session',session:s.session})).status,401);
});
test('LF entry revocation invalidates its grants and sessions, not standalone sessions',async()=>{
  const h=harness(), pending=await h.issue(), active=await h.redeem((await h.issue()).code);
  const standalone=await h.redeem((await h.issue('a',null)).code);
  assert.equal((await h.call(LF,{op:'revoke-entry',token:'a',entry})).status,200);
  assert.equal((await h.redeem(pending.code)).status,401);
  assert.equal((await h.call(COZY,{op:'session',session:active.session})).status,401);
  assert.equal((await h.call(COZY,{op:'session',session:standalone.session})).status,200);
});
test('real JWT signature, project, expiry and Google provider validation',async()=>{
  const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
  const jwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'fixture'};
  const verify=createFirebaseVerifier(async()=>Response.json({keys:[jwk]}));
  const t=Math.floor(Date.now()/1000);
  const token=async(overrides={})=>{
    const header=Buffer.from(JSON.stringify({alg:'RS256',kid:'fixture'})).toString('base64url');
    const payload=Buffer.from(JSON.stringify({sub:'a',iss:'https://securetoken.google.com/linfamily-31cb6',aud:'linfamily-31cb6',iat:t,auth_time:t,exp:t+100,email:'a@example.test',email_verified:true,firebase:{sign_in_provider:'google.com'},...overrides})).toString('base64url');
    const value=header+'.'+payload;
    const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(value));
    return value+'.'+Buffer.from(sig).toString('base64url');
  };
  assert.equal((await verify(await token())).uid,'a');
  for(const change of [{aud:'other'},{iss:'https://other.test'},{exp:t-1},{email_verified:false},{firebase:{sign_in_provider:'password'}}]) await assert.rejects(()=>token(change).then(verify));
  const good=await token();await assert.rejects(()=>verify(good.slice(0,-5)+'AAAAA'));
});
