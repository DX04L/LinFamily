import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FontLibrary,createHandler,fontHeader} from './worker.mjs';
const id='00000000-0000-4000-8000-000000000001',id2='00000000-0000-4000-8000-000000000002';
function fixture(){
 const tags=['cmap','head','maxp','glyf','loca','name','hmtx'],bytes=new Uint8Array(12+tags.length*16+4),v=new DataView(bytes.buffer);
 v.setUint32(0,0x10000);v.setUint16(4,tags.length);
 tags.forEach((tag,i)=>{let p=12+i*16;for(let j=0;j<4;j++)bytes[p+j]=tag.charCodeAt(j);v.setUint32(p+8,124);v.setUint32(p+12,4);});
 return bytes;
}
function setup(quota=1000000000){
 const data=new Map(),objects=new Map();
 const storage={get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v)),list:async({prefix})=>new Map([...data].filter(([k])=>k.startsWith(prefix)).map(([k,v])=>[k,structuredClone(v)]))};
 const bucket={put:async(k,v)=>objects.set(k,v.slice()),get:async k=>objects.has(k)?{body:objects.get(k)}:null,delete:async k=>objects.delete(k)};
 const object=new FontLibrary({storage},{FONTS:bucket,FONT_LIBRARY_QUOTA_BYTES:String(quota)});
 const handler=createHandler(async r=>r.headers.get('Authorization')==='Bearer member'?{superuser:false}:r.headers.get('Authorization')==='Bearer super'?{superuser:true}:null);
 const env={FONT_LIBRARY:{idFromName:()=>1,get:()=>object}};
 const call=(path,method='GET',role='member',body,extra={})=>handler.fetch(new Request('https://internal/'+path,{method,headers:{Authorization:'Bearer '+role,...extra},body}),env);
 const upload=(key=id,role='member',bytes=fixture())=>call('font/'+key,'PUT',role,bytes,{'X-FS-Scope':'moe'});
 return {call,upload,objects,data};
}
test('shared library: logged-in member publishes, another member can list and download',async()=>{
 const {call,upload,objects}=setup();assert.equal((await upload()).status,201);assert.equal(objects.size,1);
 const list=await (await call('list')).json();assert.equal(list.fonts.length,1);assert.equal(list.superuser,false);
 assert.equal((await call('font/'+id)).status,200);assert.equal((await call('list','GET','guest')).status,401);
});
test('member cannot hide/delete, even with spoofed authority header',async()=>{
 const {call,upload}=setup();await upload();
 assert.equal((await call('hide/'+id+'?value=1','PUT','member',undefined,{'X-FS-Super':'true'})).status,403);
 assert.equal((await call('font/'+id,'DELETE')).status,403);
 assert.equal((await call('font/'+id)).status,200);
});
test('superuser hide/unhide, delete, and retry does not resurrect deleted font',async()=>{
 const {call,upload,objects}=setup();await upload();
 assert.equal((await call('hide/'+id+'?value=1','PUT','super')).status,200);
 assert.equal((await (await call('list')).json()).fonts.length,0);
 assert.equal((await call('font/'+id)).status,404);
 assert.equal((await (await call('list','GET','super')).json()).fonts[0].hidden,true);
 assert.equal((await call('hide/'+id+'?value=0','PUT','super')).status,200);
 assert.equal((await call('font/'+id)).status,200);
 assert.equal((await call('font/'+id,'DELETE','super')).status,200);assert.equal(objects.size,0);
 assert.equal((await upload()).status,410);
});
test('retry is idempotent and quota is serialized',async()=>{
 const {upload,objects}=setup(fixture().length);
 const [a,b]=await Promise.all([upload(id),upload(id2)]);
 assert.equal(a.status,201);assert.equal(b.status,409);assert.equal((await upload(id)).status,200);assert.equal(objects.size,1);
});
test('reject invalid TTF header',async()=>{
 const {upload}=setup();assert.equal(fontHeader(fixture()),true);assert.equal(fontHeader(new Uint8Array(64)),false);
 assert.equal((await upload(id,'member',new Uint8Array(64))).status,400);
});