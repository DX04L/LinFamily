// Read only public Firebase SDK config and Identity Toolkit public project configuration.
// No private keys, account credentials, auth tokens, sign-in, or writes.
const LF='linfamily.pages.dev',DX='clc-dx04.pages.dev',YA='clc-ya-portal.pages.dev',SR='clc-sr-portal.pages.dev';
const projects=[
  {id:'linfamily-31cb6',host:LF,file:'/js/firebase-config.js',others:[DX]},
  {id:'clc-dx04',host:DX,file:'/header.js',others:[LF]},
  {id:'clc-ya-portal',host:YA,file:'/header.js',others:[DX,LF]},
  {id:'clc-sr-portal',host:SR,file:'/header.js',others:[DX,LF]},
];
let unknown=0,missing=0;
async function check(p){
  try {
    const origin='https://integration-offline-release.'+p.host;
    const sr=await fetch(origin+p.file,{redirect:'error',signal:AbortSignal.timeout(15000)});
    if(!sr.ok)throw new Error('client config HTTP '+sr.status);
    const src=await sr.text();
    const key=/apiKey\s*:\s*["'](AIza[A-Za-z0-9_-]+)["']/.exec(src)?.[1];
    const id=/projectId\s*:\s*["']([^"']+)["']/.exec(src)?.[1];
    const domain=/authDomain\s*:\s*["']([^"']+)["']/.exec(src)?.[1];
    if(!key||id!==p.id||domain!==p.id+'.firebaseapp.com')throw new Error('client configuration not recognized');
    const u=new URL('https://identitytoolkit.googleapis.com/v1/projects');u.searchParams.set('key',key);
    const response=await fetch(u,{headers:{Referer:origin+'/',Origin:origin},redirect:'error',signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw new Error('public config HTTP '+response.status);
    const cfg=await response.json();if(!Array.isArray(cfg.authorizedDomains))throw new Error('authorizedDomains unavailable');
    const hosts=new Set(cfg.authorizedDomains);
    const required=[p.host,'integration-offline-release.'+p.host];
    const observed=Object.fromEntries([...required,...p.others.flatMap(h=>[h,'integration-offline-release.'+h])].map(h=>[h,hosts.has(h)]));
    console.log(JSON.stringify({project:p.id,authDomain:domain,directEntryRequired:required,mountedOriginCoverage:observed,missingDirectEntry:required.filter(h=>!hosts.has(h))}));
    missing+=required.filter(h=>!hosts.has(h)).length;
  }catch(e){unknown++;console.log(JSON.stringify({project:p.id,status:'unknown',reason:String(e.message).replace(/AIza[A-Za-z0-9_-]+/g,'[redacted]').slice(0,150)}));}
}
(async()=>{await Promise.all(projects.map(check));console.log(JSON.stringify({unknown,missingDirectEntry:missing}));if(unknown||missing)process.exitCode=1;})().catch(()=>{process.exitCode=1;});
