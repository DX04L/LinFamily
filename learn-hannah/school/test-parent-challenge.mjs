import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import vm from 'node:vm';
const api=await readFile('functions/api/learn-challenge.js','utf8');
let record=null,actor='parent@example.com',limited=true,readsAllowed=true,writesAllowed=true;
const fetchMock=async(url,options)=>{
 if(url.includes('accounts:lookup'))return Response.json({users:[{email:actor,emailVerified:true,localId:'fake-user'}]});
 if(!readsAllowed&&options.method!=='PATCH')return new Response(null,{status:403});
 if(options.method==='PATCH'){
  if(!writesAllowed)return new Response(null,{status:403});
  record=JSON.parse(options.body);return Response.json(record);
 }
 return record?Response.json(record):new Response(null,{status:404});
};
const ctx=vm.createContext({fetch:fetchMock,crypto:webcrypto,Response,TextEncoder,Uint8Array});
vm.runInContext(api.replace('export async function onRequestPost','async function onRequestPost'),ctx);
const env={LEARN_CHALLENGE_SECRET:'unit-test-only-secret-not-for-production-1234',LEARN_CHALLENGE_LIMITER:{limit:async()=>({success:limited})}};
const send=async(body,settings=env,token='fake')=>{
 const request=new Request('https://unit.test/api/learn-challenge',{method:'POST',headers:{Authorization:token?'Bearer '+token:''},body:JSON.stringify(body)});
 const response=await ctx.onRequestPost({request,env:settings});
 return {status:response.status,...await response.json()};
};
assert.equal((await send({action:'verify',pin:'123456'},{})).status,503);
assert.equal((await send({action:'verify',pin:'123456'},env,'')).status,401);
assert.equal((await send({action:'set',student:'child@example.com',guardian:'parent@example.com',pin:'123456'})).ok,true);
assert.equal(record.fields.verifier.stringValue.length,64);
assert.equal(JSON.stringify(record).includes('123456'),false);
actor='child@example.com';
assert.equal((await send({action:'verify',pin:'123456'})).ok,true);
assert.equal((await send({action:'verify',pin:'123455'})).error,'wrong_pin');
actor='other@example.com';
assert.equal((await send({action:'verify',pin:'123456'})).error,'wrong_pin');
limited=false;assert.equal((await send({action:'verify',pin:'123456'})).status,429);limited=true;
writesAllowed=false;assert.equal((await send({action:'set',student:'child@example.com',pin:'999999'})).status,403);
readsAllowed=false;assert.equal((await send({action:'verify',pin:'123456'})).status,403);readsAllowed=true;
record=null;assert.equal((await send({action:'verify',pin:'123456'})).error,'not_set');
console.log('Parent challenge API mock tests passed');
