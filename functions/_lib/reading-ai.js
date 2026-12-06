// Reading AI provider boundary. Frontend and auth remain independent of model vendors.
// Future adapters implement the same {system,context} -> text contract.
const providers={gemini:async(env,{system,context})=>{
 if(!env.GEMINI_API_KEY)return null;
 const models=['gemini-2.5-flash','gemini-3.5-flash-lite','gemini-3.5-flash'];
 const body=JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text:JSON.stringify(context)}]}],generationConfig:{temperature:.25,maxOutputTokens:650,responseMimeType:'application/json'}});
 for(const model of models){try{const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),6500);let res;try{res=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':env.GEMINI_API_KEY},body,signal:ac.signal})}finally{clearTimeout(timer)}if(!res.ok)continue;const j=await res.json();const result=JSON.parse((j.candidates?.[0]?.content?.parts||[]).filter(x=>!x.thought).map(x=>x.text||'').join(''));if(typeof result.message==='string'&&result.message.trim())return result.message.trim().slice(0,180)}catch{}}
 return null;
}};
export async function generateReadingReply(env,request){const provider=env.READING_AI_PROVIDER||'gemini';return Object.hasOwn(providers,provider)?providers[provider](env,request):null}
