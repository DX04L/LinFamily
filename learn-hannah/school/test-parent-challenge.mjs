import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import vm from 'node:vm';
const code=await readFile('learn-hannah/school/parent-challenge.js','utf8');
const records=new Map();
let user,role,readsAllowed=true,writesAllowed=true,online=true;
let actor='parent@example.com';
const switchUser=(email,r)=>{actor=email;role=r;user={email,uid:email};};
switchUser(actor,'admin');
const db={collection(name){assert.equal(name,'school_challenge_pins');return {doc(id){return {
 async get(options){assert.equal(options.source,'server');if(!online)throw Error('offline');if(!readsAllowed)throw Object.assign(Error(),{code:'permission-denied'});const data=records.get(id);if(role!=='admin'&&actor!==id&&!(role==='guardian'&&data?.guardian===actor))throw Object.assign(Error(),{code:'permission-denied'});return {exists:!!data,data:()=>data};},
 async set(data){if(!writesAllowed||role==='student'||(role==='guardian'&&records.get(id)?.guardian!==actor))throw Object.assign(Error(),{code:'permission-denied'});records.set(id,data);}
};}};}};
const win={firebase:true,SchoolAuth:{db,get ready(){return Promise.resolve({email:actor,role,isAdmin:role==='admin'});}}};
const ctx=vm.createContext({window:win,firebase:{auth:()=>({currentUser:user})},crypto:webcrypto,TextEncoder,Uint8Array});
vm.runInContext(code,ctx);
const request=win.SchoolChallenge.request;
assert.equal((await request({action:'set',student:'child@example.com',guardian:'parent@example.com',pin:'123456'})).ok,true);
const record=records.get('child@example.com');
assert.equal(record.verifier.length,64);
assert.equal(record.salt.length,32);
assert.equal(JSON.stringify(record).includes('123456'),false);
switchUser('child@example.com','student');
assert.equal((await request({action:'verify',pin:'123456'})).ok,true);
assert.equal((await request({action:'verify',pin:'123455'})).error,'wrong_pin');
assert.equal((await request({action:'set',student:actor,pin:'999999'})).error,'permission');
assert.equal((await request({action:'verify',pin:'123'})).error,'invalid');
online=false;assert.equal((await request({action:'verify',pin:'123456'})).error,'unavailable');online=true;
switchUser('other@example.com','student');assert.equal((await request({action:'verify',pin:'123456'})).error,'not_set');
switchUser('other@example.com','guardian');assert.equal((await request({action:'set',student:'child@example.com',pin:'777777'})).error,'permission');
switchUser('parent@example.com','guardian');assert.equal((await request({action:'set',student:'child@example.com',pin:'654321'})).ok,true);
assert.notEqual(records.get('child@example.com').salt,record.salt);
switchUser('child@example.com','student');assert.equal((await request({action:'verify',pin:'123456'})).error,'wrong_pin');
assert.equal((await request({action:'verify',pin:'654321'})).ok,true);
user=null;assert.equal((await request({action:'verify',pin:'654321'})).error,'login');
console.log('Parent challenge Firebase adapter mock tests passed');
