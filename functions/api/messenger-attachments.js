import {handleAttachment} from '../_lib/messenger-attachments.mjs';
export async function onRequest({request,env}){try{return await handleAttachment(request,env);}catch(e){console.error('messenger-attachments',e?.name);return new Response('Unavailable',{status:503,headers:{'Cache-Control':'no-store'}});}}
