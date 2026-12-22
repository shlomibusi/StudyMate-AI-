// Test-only outbound firewall. Never selects a model by guessing free-tier availability.
// The owner must confirm the API project and each selected model in AI Studio.
const MODEL=/^gemini-[\w.-]*flash[\w.-]*$/i;
export function modelName(value){
 const name=String(value??'').trim().replace(/^models\//,'');
 if(!MODEL.test(name)||/(image|audio|tts|live|experimental|exp-)/i.test(name))
  throw Error('Select an exact, supported Flash text model verified on your project free tier');
 return name;
}
export function createLiveGeminiPolicy({key,budget,models,confirmed,freeTier,transport,simulatePrimary503=false}){
 if(!key||!confirmed||!freeTier||!Number.isInteger(budget)||budget<1||budget>12||typeof transport!=='function')
  throw Error('Explicit consent, confirmed free tier and bounded budget are required');
 const selected=models.map(modelName);
 if(!selected.length||selected.length>2||new Set(selected).size!==selected.length||simulatePrimary503&&selected.length!==2)
  throw Error('Select one model, or two distinct approved models for fallback');
 const events=[];let calls=0,listings=0,halt=null;
 const event=(model,status,kind)=>events.push({model,status,kind});
 function local(model,status,kind){
  event(model,status,kind);
  return Response.json({error:{status}},{status});
 }
 async function send(input,options={}){
  const url=new URL(String(input));
  if(url.origin!=='https://generativelanguage.googleapis.com'||options.headers?.['x-goog-api-key']!==key)
   throw Error('Unexpected provider destination or credential');
  const listing=url.pathname==='/v1beta/models';
  const match=url.pathname.match(/^\/v1beta\/models\/([\w.-]+):generateContent$/);
  if(!listing&&!match)throw Error('Unexpected Gemini endpoint');
  if(halt)return local(match?.[1]??null,halt,'blocked-after-provider-limit');
  if(listing){
   if(++listings>3)return local(null,429,'blocked-list-budget');
   const response=await transport(input,{...options,redirect:'error'});
   event(null,response.status,'provider-list');
   if([401,403,429].includes(response.status))halt=response.status;
   if(!response.ok)return response;
   const data=await response.json();
   return Response.json({...data,models:(data.models||[]).filter(m=>selected.includes(m.name?.replace(/^models\//,'')))});
  }
  const name=match[1];
  if(!selected.includes(name))return local(name,403,'blocked-unapproved-model');
  if(simulatePrimary503&&name===selected[0])return local(name,503,'simulated-primary-overload');
  if(calls>=budget)return local(name,429,'blocked-generation-budget');
  calls++;
  try{
   const response=await transport(input,{...options,redirect:'error'});
   event(name,response.status,'provider-generation');
   // A real quota or credential rejection stops all further external transport.
   if([401,403,429].includes(response.status))halt=response.status;
   return response;
  }catch(error){event(name,504,'provider-network-error');throw error}
 }
 return {send,selected,get calls(){return calls},get events(){return structuredClone(events)}};
}
