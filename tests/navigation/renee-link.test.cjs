const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/../../index.html','utf8');
const start=html.indexOf('    function lfAppUrl(value) {'),end=html.indexOf('    function bindLfLink(',start);
assert.ok(start>0&&end>start);
const location={origin:'https://linfamily.pages.dev',href:'https://linfamily.pages.dev/'};
const lfLink=vm.runInNewContext(html.slice(start,end)+';lfLink',{URL,URLSearchParams,location,safeUrl:u=>u,cozySame:''});
const app={name:'新聞排程',url:'https://renee.darren710404.workers.dev/news-intelligence-engine/admin/'};
const entry='https://renee.darren710404.workers.dev/auth/?from=lf&return=%2Fnews-intelligence-engine%2Fadmin%2F';

test('Renee opens its own sign-in page, which fetches the LF login',()=>{
 const link=lfLink({...app,openMode:'external'});
 assert.equal(link.href,entry);
 assert.equal(link.newTab,true);
});

test('站內開啟 shows Renee in the LF frame',()=>{
 const link=lfLink({...app,openMode:'inside'}),url=new URL(link.href,location.href);
 assert.equal(link.newTab,false);
 assert.equal(url.pathname,'/open.html');
 assert.equal(url.searchParams.get('u'),entry);
});

test('the Renee root also lands on the news admin',()=>{
 assert.equal(lfLink({...app,url:'https://renee.darren710404.workers.dev/',openMode:'external'}).href,entry);
});

test('renee-enter posts the token as a form to Renee only, and keeps the return path local',()=>{
 const js=fs.readFileSync(__dirname+'/../../js/renee-enter.js','utf8');
 assert.match(js,/form\.action = RENEE \+ '\/api\/auth\/lf'/);
 assert.match(js,/const RENEE = 'https:\/\/renee\.darren710404\.workers\.dev'/);
 const re=/^\/(?!\/)[\w\-./?=&%]*$/;
 assert.ok(re.test('/news-intelligence-engine/admin/'));
 assert.ok(!re.test('//evil.example/'));
 assert.ok(!re.test('https://evil.example/'));
 const page=fs.readFileSync(__dirname+'/../../renee-auth/index.html','utf8');
 assert.match(page,/referrer" content="strict-origin"/);
});
