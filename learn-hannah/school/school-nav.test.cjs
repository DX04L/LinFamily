// Node regression check for navigation identity changes (no Firebase or network).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const src = fs.readFileSync(__dirname + '/school-shared.js', 'utf8');
const start = src.indexOf('  function syncIdentity(user)');
const end = src.indexOf('  // ready is retained', start);
assert(start >= 0 && end > start);
const elements = {who:{textContent:''},out:{before(el){elements[el.id]=el}}};
const document = {
  getElementById(id){return elements[id] || null},
  createElement(tag){return {tag,remove(){delete elements[this.id]}}}
};
const ctx = vm.createContext({document,URL,base:new URL('https://example.invalid/learn-hannah/school/'),mounted:true,identity:null});
vm.runInContext(src.slice(start,end),ctx);
const auth=ctx.syncIdentity;
assert(!elements.adm);
for(const role of ['student','guardian','lf']) {
  auth({email:role+'@example.invalid',isAdmin:false});
  assert(!elements.adm, role+' must not see admin');
}
auth({email:'admin@example.invalid',name:'Admin',isAdmin:true});
assert.equal(elements.adm.href,'https://example.invalid/learn-hannah/admin-users.html');
assert.equal(elements.who.textContent,'Admin・admin@example.invalid');
const first=elements.adm;
auth({email:'super@example.invalid',isAdmin:true,isSuper:true});
assert.equal(elements.adm,first,'no duplicate admin link');
auth({email:'student@example.invalid',isAdmin:false});
assert(!elements.adm,'role switch must remove admin link');
auth({email:'admin@example.invalid',isAdmin:true});auth(null);
assert(!elements.adm,'logout must remove admin link');
assert.equal(elements.who.textContent,'');
assert(src.includes('position:sticky;top:0;z-index:45'));
assert(src.includes("brand.href=new URL('../',base).href"));
console.log('PASS: student/guardian/LF/admin/superuser/logout/switch, home link, sticky shell');
