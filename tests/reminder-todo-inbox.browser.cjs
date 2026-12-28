const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const LF='https://linfamily.pages.dev';
const fakeApp=`window.firebase={apps:[],initializeApp(){this.apps.push({})}}; const lfFixtureUser={email:'fixture@example.test',emailVerified:true,getIdToken:async()=> 'test-token'};`;
const fakeAuth=`firebase.auth=()=>({onAuthStateChanged(fn){window.setFixtureAccount=fn;fn(lfFixtureUser)}});`;
const fakeFirestore=`const data=[{id:'a',data:()=>({title:'未完成測試',done:false,due:'2027-01-01',time:'09:00'})},{id:'b',data:()=>({title:'已完成測試',done:true})},{id:'c',data:()=>({title:'無期限測試',done:false})}]; const q={orderBy(){return this},limit(){return this},async get(opt){if(opt.source!=='server')throw Error('cache');if(window.fixtureDenied)throw Object.assign(Error('denied'),{code:'permission-denied'});return {docs:data}}};firebase.firestore=()=>({collection(n){if(n!=='users')throw Error('unexpected path');return {doc(id){if(id!=='darren')throw Error('unexpected uid');return {collection(n){if(n!=='todos')throw Error('unexpected collection');return q}}}}}});firebase.firestore.FieldPath={documentId:()=> '__name__'};`;
for(const viewport of [{width:390,height:844},{width:1200,height:900}]){
 test('actual Reminder page, isolated '+viewport.width+'px',async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
  try{
   const page=await browser.newPage({viewport});const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.hostname==='www.gstatic.com'){
     const body=u.pathname.endsWith('firebase-app-compat.js')?fakeApp:u.pathname.endsWith('firebase-auth-compat.js')?fakeAuth:u.pathname.endsWith('firebase-firestore-compat.js')?fakeFirestore:null;
     return body?route.fulfill({contentType:'application/javascript',body}):route.abort();
    }
    if(u.origin!==LF)return route.abort();
    if(u.pathname==='/api/reminders')return route.fulfill({status:503,contentType:'application/json',body:'{"error":"unconfigured"}'});
    if(u.pathname==='/js/firebase-config.js')return route.fulfill({contentType:'application/javascript',body:'const lfFirebaseConfig={};'});
    const relative=u.pathname==='/reminder/'?'reminder/index.html':u.pathname.slice(1);
    const file=path.resolve(root,relative);
    if(!file.startsWith(root+'/reminder/')||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();
    const contentType=file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':file.endsWith('.mjs')?'application/javascript':'image/svg+xml';
    return route.fulfill({contentType,body:fs.readFileSync(file)});
   });
   await page.goto(LF+'/reminder/');
   await page.getByText('未完成測試',{exact:true}).waitFor();
   assert.equal(await page.getByText('已完成測試',{exact:true}).count(),0);
   assert.ok(await page.getByText('未指定期限',{exact:true}).isVisible());
   assert.ok(await page.getByText('待辦期限：2027-01-01 09:00',{exact:true}).isVisible());
   await page.getByText('Reminder Engine 尚未啟用或服務暫時無法使用。',{exact:true}).waitFor();
   assert.ok(await page.locator('#add').isDisabled());
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.evaluate(()=>{window.fixtureDenied=true;window.setFixtureAccount({...lfFixtureUser,email:'ordinary@example.test'})});
   await page.locator('#todoInbox').waitFor({state:'hidden'});
   assert.equal(await page.getByText('未完成測試',{exact:true}).count(),0);
   await page.evaluate(()=>{window.fixtureDenied=false;window.setFixtureAccount(lfFixtureUser)});
   await page.getByText('未完成測試',{exact:true}).waitFor();
   await page.evaluate(()=>window.setFixtureAccount(null));
   await page.locator('#todoInbox').waitFor({state:'hidden'});
   assert.equal(await page.getByText('未完成測試',{exact:true}).count(),0);
   assert.deepEqual(errors,[]);
  }finally{await browser.close();}
 });
}
